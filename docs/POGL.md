# Pogl 업로드

오늘도 당구를 [Pogl](https://pogl.com)에도 올린다. 기존 웹(danggu.ohsangplay.com)과 iOS·Android 앱은 그대로 둔다.

## 기존 웹과 다른 점

`window.DANGGU_CONFIG.POGL === true`일 때만 바뀐다 (`body.pogl`).

| 항목 | 기존 웹·앱 | Pogl |
| --- | --- | --- |
| 휴대폰 세로 | "가로로 돌려 주세요" | 당구대를 세워서 그대로 플레이 |
| 처음 게임할 때 | 조작법 창 | 짧은 안내 한 번 (조작법 버튼은 같음) |
| 화면 배치 고르기 | 자동·PC·휴대폰 | 자동만 |
| 이용약관·개인정보처리방침 링크 | 있음 | 없음 (Pogl은 새 창을 막음) |
| 온라인 초대 | 링크 + 방 코드 | 방 코드 복사만 |
| 주소의 `?room=` | 초대 링크로 입장 | 읽지도 바꾸지도 않음 |
| 사용 기록 플랫폼 | web / ios / android | pogl |
| 글꼴 | Google Fonts | 같이 올리는 `fonts/` |

광고는 나오지 않는다. 안내선+는 혼자하기·같이하기에서 사람마다 한 판에 3번(광고 충전 없음, 온라인은 끔)이고, 다 쓴 뒤 누르면 `item_more`를 기록한다. 온라인 서버는 같이 쓴다
(`worker/wrangler.toml`의 `https://*.poglusercontent.com`, 하위 도메인 한 칸만: `worker/src/origins.ts`).

## 빌드

```sh
python3 tool/make_pogl_build.py          # build/pogl
python3 tool/make_pogl_fonts.py          # 게임에 새 글자가 생겼다고 빌드가 멈추면 (npm, fonttools, brotli)
```

`main`에 합치면 `pogl-dist` 브랜치에 빌드 결과가 올라간다 (`.github/workflows/pogl.yml`).

## 올리기

`git clone -b pogl-dist --depth 1 <저장소>`로 받아 Pogl MCP(`https://mcp.pogl.com/mcp`)의 `upload_files`로 폴더 전체를 올리고,
`get_status`·`get_screenshots`로 자동 검사를 확인한 뒤 게시한다. 서버 변경이 먼저 배포돼 있어야 온라인과 사용 기록이 동작한다.
