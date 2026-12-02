import { DangguRoom } from './room';
import { DangguStats } from './stats';
import { parseBatch } from './events';
import { isGameKind, isRoomCode, isTarget, randomRoomCode } from './match';
import { HttpError, json, readJson } from './http';
import { withoutPrefix } from './routing';

export { DangguRoom, DangguStats };

export interface Env {
  ROOMS: DurableObjectNamespace<DangguRoom>;
  STATS: DurableObjectNamespace<DangguStats>;
  ALLOWED_ORIGINS?: string;
  /** 기록 확인 페이지 비밀번호 (wrangler secret) */
  STATS_KEY?: string;
}

export function isAllowedOrigin(origin: string, env: Env): boolean {
  const allowed = (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.some(
    (entry) =>
      origin === entry ||
      ((entry.endsWith('://localhost') || entry.endsWith('://127.0.0.1')) && origin.startsWith(`${entry}:`)),
  );
}

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin');
  if (!origin || !isAllowedOrigin(origin, env)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

/** 방 만들기: 종목(4구·3구)과 목표 점수는 방장이 정한다. */
async function createRoom(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedOrigin(origin, env)) throw new HttpError(403, '허용되지 않은 주소예요');
  const body = await readJson(request);
  const { game, target } = body;
  if (!isGameKind(game)) throw new HttpError(400, '종목을 골라 주세요');
  if (!isTarget(target)) throw new HttpError(400, '목표 점수를 골라 주세요');
  for (let i = 0; i < 5; i++) {
    const code = randomRoomCode();
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    const res = await stub.fetch(`https://room/init?code=${code}&game=${game}&target=${target}`, { method: 'POST' });
    if (res.status === 201) return json({ code, game, target }, 201);
  }
  throw new HttpError(503, '방을 만들지 못했어요. 잠시 후 다시 시도해 주세요');
}

/** 방 WebSocket 연결을 해당 방(Durable Object)으로 넘긴다. */
function connectRoom(request: Request, env: Env, code: string, url: URL): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedOrigin(origin, env)) throw new HttpError(403, '허용되지 않은 주소예요');
  if (!isRoomCode(code)) throw new HttpError(400, '방 코드가 올바르지 않아요');
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') throw new HttpError(426, 'WebSocket 연결이 필요해요');
  const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
  return stub.fetch(`https://room/ws${url.search}`, request);
}

const statsStub = (env: Env) => env.STATS.get(env.STATS.idFromName('all'));

/** 사용 기록 받기. sendBeacon(text/plain)으로 오기도 해서 본문을 글자로 읽는다. */
async function ingestEvents(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedOrigin(origin, env)) throw new HttpError(403, '허용되지 않은 주소예요');
  const text = await request.text();
  if (text.length > 16_000) throw new HttpError(413, '너무 커요');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new HttpError(400, '요청 형식이 올바르지 않아요');
  }
  const batch = parseBatch(body);
  if (!batch) throw new HttpError(400, '요청 형식이 올바르지 않아요');
  if (batch.events.length) await statsStub(env).ingest(batch, Date.now());
  return new Response(null, { status: 204 });
}

/** 기록 보기 (비밀번호 필요) */
async function readStats(request: Request, env: Env, url: URL): Promise<Response> {
  if (!env.STATS_KEY) throw new HttpError(503, '서버에 STATS_KEY가 아직 없어요');
  const auth = request.headers.get('Authorization') ?? '';
  if (auth !== `Bearer ${env.STATS_KEY}`) throw new HttpError(401, '비밀번호가 맞지 않아요');
  const days = Math.min(90, Math.max(1, Number(url.searchParams.get('days')) || 14));
  return json(await statsStub(env).read(days, Date.now()));
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const key = `${request.method} ${url.pathname.replace(/\/+$/, '')}`;
  switch (key) {
    case 'GET /api/health':
      return json({ ok: true });
    case 'POST /api/rooms':
      return createRoom(request, env);
    case 'POST /api/events':
      return ingestEvents(request, env);
    case 'GET /api/stats':
      return readStats(request, env, url);
    default: {
      const ws = /^GET \/api\/rooms\/([A-Za-z0-9]+)\/ws$/.exec(key);
      if (ws) return connectRoom(request, env, ws[1].toUpperCase(), url);
      throw new HttpError(404, '없는 주소예요');
    }
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    // api.ohsangplay.com/danggu/… 로 들어오면 /danggu를 떼고 처리한다.
    request = withoutPrefix(request);
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let response: Response;
    try {
      response = await route(request, env);
    } catch (err) {
      if (err instanceof HttpError) response = json({ error: err.message }, err.status);
      else {
        console.error(err);
        response = json({ error: '잠시 후 다시 시도해 주세요' }, 500);
      }
    }
    // WebSocket 연결 응답(101)은 그대로 돌려준다.
    if (response.status === 101 || response.webSocket) return response;
    for (const [k, v] of Object.entries(cors)) response.headers.set(k, v);
    return response;
  },
} satisfies ExportedHandler<Env>;
