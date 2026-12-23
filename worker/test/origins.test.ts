import { describe, expect, it } from 'vitest';
import { isAllowedOrigin } from '../src/origins';

// wrangler.toml의 ALLOWED_ORIGINS와 같은 값
const LIST =
  'https://danggu.ohsangplay.com,https://today-danggu.github.io,http://localhost,http://127.0.0.1,https://localhost,capacitor://localhost,https://*.poglusercontent.com';

describe('허용 출처', () => {
  it('기존 웹·앱 주소는 그대로 통과한다', () => {
    for (const origin of [
      'https://danggu.ohsangplay.com',
      'https://today-danggu.github.io',
      'https://localhost',
      'capacitor://localhost',
      'http://localhost',
      'http://localhost:4321',
      'http://127.0.0.1:45895',
    ]) {
      expect(isAllowedOrigin(origin, LIST), origin).toBe(true);
    }
  });

  it('Pogl 게임 주소(g-<id>.poglusercontent.com)를 통과시킨다', () => {
    expect(isAllowedOrigin('https://g-abc123.poglusercontent.com', LIST)).toBe(true);
    expect(isAllowedOrigin('https://G-ABC123.poglusercontent.com', LIST)).toBe(true);
  });

  it('비슷하게 꾸민 주소는 막는다', () => {
    for (const origin of [
      'https://poglusercontent.com',
      'https://evilpoglusercontent.com',
      'https://g-1.poglusercontent.com.evil.com',
      'https://a.b.poglusercontent.com',
      'http://g-1.poglusercontent.com',
      'https://g-1.poglusercontent.com:8443',
      'https://g-1.poglusercontent.com/',
      'http://127.0.0.1.evil.com',
      'http://127.0.0.1:80.evil.com',
      'http://127.0.0.1:',
      'http://localhost.evil.com',
      'http://localhost:abc',
      'https://danggu.ohsangplay.com.evil.com',
      'null',
    ]) {
      expect(isAllowedOrigin(origin, LIST), origin).toBe(false);
    }
  });

  it('목록이 비어 있으면 모두 막는다', () => {
    expect(isAllowedOrigin('https://danggu.ohsangplay.com', undefined)).toBe(false);
    expect(isAllowedOrigin('https://g-1.poglusercontent.com', '')).toBe(false);
  });
});
