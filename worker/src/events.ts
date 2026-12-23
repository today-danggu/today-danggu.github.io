/**
 * 사용 기록(익명). 날짜별 횟수만 쌓는다. 개인을 알아볼 정보는 받지 않는다.
 * 기기마다 앱이 만든 무작위 번호(did)는 "하루에 몇 대가 썼는지" 세는 데만 쓴다.
 */
export const EVENTS = [
  'open', // 앱·페이지를 켬
  'game_start', // 게임 시작
  'game_end', // 게임 끝 (k: 걸린 시간 구간)
  'session_game', // 한 번 켜서 끝낸 n번째 판 (k: n, 10 이상은 10)
  'item_use', // 안내선+ 사용 (k: 이 판에서 몇 번째)
  'item_game', // 판이 끝났을 때 안내선+를 쓴 횟수 (k: 0~4)
  'item_more', // 안내선+를 다 쓴 뒤 더 쓰려고 누름 (Pogl, 사람·판마다 한 번)
  'reward_offer', // 보상형 버튼(AD +1)이 보임
  'reward_click', // 보상형 버튼을 누름
  'reward_notready', // 눌렀는데 광고가 준비 안 됨
  'reward_done', // 끝까지 보고 보상 받음
  'reward_skip', // 중간에 닫음 (k: fail이면 보여 주지 못함)
  'reward_load', // 보상형 광고 불러오기 (k: ok/fail)
  'inter_check', // 경기 끝에 전면 광고 판단 (k: shown/few_games/gap/not_loaded/not_ready)
  'inter_load', // 전면 광고 불러오기 (k: ok/fail)
  'inter_fail', // 띄우려다 실패
  'ad_init', // 광고 SDK 시작 (k: ok/fail)
] as const;
export type EventName = (typeof EVENTS)[number];
const EVENT_SET = new Set<string>(EVENTS);
export const MAX_EVENTS = 60;

export interface IngestEvent {
  e: EventName;
  mode: string;
  game: string;
  k: string;
}
export interface IngestBatch {
  did: string;
  plat: string;
  ver: string;
  events: IngestEvent[];
}

const dim = (v: unknown, max = 16): string => (typeof v === 'string' && /^[A-Za-z0-9._-]*$/.test(v) ? v.slice(0, max) : '');

/** 들어온 기록을 검사한다. 모르는 이름·이상한 값은 버린다. */
export function parseBatch(body: unknown): IngestBatch | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  const did = dim(b.did, 40);
  const plat = ['ios', 'android', 'web', 'pogl'].includes(b.plat as string) ? (b.plat as string) : '';
  if (!did || !plat || !Array.isArray(b.ev)) return null;
  const events: IngestEvent[] = [];
  for (const raw of b.ev.slice(0, MAX_EVENTS)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (typeof r.e !== 'string' || !EVENT_SET.has(r.e)) continue;
    events.push({ e: r.e as EventName, mode: dim(r.mode), game: dim(r.game, 4), k: dim(r.k) });
  }
  return { did, plat, ver: dim(b.ver) || '?', events };
}

/** 한국 시간 날짜 (YYYY-MM-DD) */
export function kstDay(now: number): string {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10);
}

