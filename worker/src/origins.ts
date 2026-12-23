/**
 * 웹 출처(Origin) 허용 목록 검사.
 *
 * ALLOWED_ORIGINS는 쉼표로 이은 목록이다. 항목 모양은 세 가지:
 * - `https://danggu.ohsangplay.com`, `capacitor://localhost` : 정확히 같은 출처만
 * - `http://localhost`, `http://127.0.0.1`, `https://localhost` : 숫자 포트가 붙은 것도 (개발용, Pogl 자동 검사도 127.0.0.1:포트에서 연다)
 * - `https://*.poglusercontent.com` : 그 도메인의 하위 도메인 한 칸 (Pogl은 게임마다 g-<id>.poglusercontent.com)
 */
export function isAllowedOrigin(origin: string, allowedList: string | undefined): boolean {
  const allowed = (allowedList ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.some((entry) => matchesEntry(origin, entry));
}

/** 포트가 붙어도 되는 항목 */
const LOCAL_ENTRY = /:\/\/(localhost|127\.0\.0\.1)$/;

function matchesEntry(origin: string, entry: string): boolean {
  if (origin === entry) return true;
  if (LOCAL_ENTRY.test(entry) && origin.startsWith(`${entry}:`)) return /^\d+$/.test(origin.slice(entry.length + 1));

  const wildcard = /^(https?):\/\/\*\.([a-z0-9.-]+)$/i.exec(entry);
  if (!wildcard) return false;
  const [, scheme, domain] = wildcard;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (url.protocol !== `${scheme.toLowerCase()}:` || url.port !== '' || origin.toLowerCase() !== url.origin) return false;
  const suffix = `.${domain.toLowerCase()}`;
  const host = url.hostname;
  if (!host.endsWith(suffix)) return false;
  // 하위 도메인 한 칸만 (a.b.poglusercontent.com은 안 됨)
  return /^[a-z0-9-]+$/.test(host.slice(0, -suffix.length));
}
