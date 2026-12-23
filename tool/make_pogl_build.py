"""web/ → build/pogl : Pogl(pogl.com)에 올릴 폴더를 만든다.

    python3 tool/make_pogl_build.py [출력 폴더]

- js/config.js: POGL:true (web/index.html의 Pogl 전용 동작이 켜진다), 광고 없음
- index.html: <html data-pogl-room="auto">, 외부 글꼴 대신 fonts/, og 태그·약관 링크 제거, pogl-ready.js 연결
- 사이트 전용 파일(stats·terms·privacy·CNAME·app-ads·apple-touch-icon)은 넣지 않는다
- pogl/pogl.json, pogl/pogl-ready.js, pogl/fonts/ 복사
- 서버 주소 말고 다른 https 주소가 남으면 실패한다
"""

import json
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / 'web'
POGL = ROOT / 'pogl'

# web/에서 가져오는 파일은 이것뿐 (새 파일이 생기면 여기에 더한다)
COPY = ['index.html', 'favicon.svg']


def replace_once(html: str, pattern: str, new: str) -> str:
    html, n = re.subn(pattern, lambda _: new, html)
    if n != 1:
        sys.exit(f'index.html에서 {pattern!r}를 한 번 찾아야 하는데 {n}번이에요')
    return html


def main(out: Path) -> None:
    config = (WEB / 'js' / 'config.js').read_text(encoding='utf-8')
    found = re.search(r"API_BASE:\s*'(https://[^']+)'", config)
    if not found:
        sys.exit('web/js/config.js에서 API_BASE를 찾지 못했어요')
    api_base = found.group(1)

    html = (WEB / 'index.html').read_text(encoding='utf-8')
    known = set((POGL / 'fonts' / 'chars.txt').read_text(encoding='utf-8'))
    missing = sorted({c for c in html if c.isprintable()} - known)
    if missing:
        sys.exit(f'글꼴에 없는 새 글자가 있어요: {"".join(missing)}\npython3 tool/make_pogl_fonts.py를 다시 돌려 주세요')

    html = replace_once(html, r'<html lang="ko">', '<html lang="ko" data-pogl-room="auto">')
    html, n = re.subn(r'<meta property="og:[^>]*>\n', '', html)
    if not n:
        sys.exit('index.html에서 og 태그를 찾지 못했어요')
    html = replace_once(html, r'<link rel="apple-touch-icon"[^>]*>\n', '')
    html = replace_once(html, r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\n', '')
    html = replace_once(html, r'<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>\n', '')
    html = replace_once(html, r'<link rel="stylesheet" href="https://fonts\.googleapis\.com/[^"]*">', '<link rel="stylesheet" href="fonts/fonts.css">')
    html = replace_once(html, r' *<div class="menu-foot">.*</div>\n', '')
    html = replace_once(html, r'</body>', '<script src="pogl-ready.js"></script>\n</body>')

    shutil.rmtree(out, ignore_errors=True)
    out.mkdir(parents=True)
    for name in COPY:
        shutil.copy(WEB / name, out / name)
    (out / 'index.html').write_text(html, encoding='utf-8')
    (out / 'js').mkdir()
    (out / 'js' / 'config.js').write_text(
        '// Pogl 빌드용 (tool/make_pogl_build.py가 만든다)\n'
        'window.DANGGU_CONFIG = {\n'
        f'  API_BASE: {json.dumps(api_base)},\n'
        "  ADSENSE_CLIENT: '',\n"
        '  ADSENSE_SLOTS: {},\n'
        '  POGL: true,\n'
        '};\n',
        encoding='utf-8',
    )
    shutil.copy(POGL / 'pogl.json', out / 'pogl.json')
    shutil.copy(POGL / 'pogl-ready.js', out / 'pogl-ready.js')
    shutil.copytree(POGL / 'fonts', out / 'fonts', ignore=shutil.ignore_patterns('chars.txt'))

    # 외부 주소가 남았는지 확인 (글꼴 라이선스 글은 빼고, SVG의 http://www.w3.org는 이름일 뿐이라 https·wss·//만 본다)
    for path in sorted(out.rglob('*')):
        if path.suffix not in ('.html', '.js', '.css', '.json', '.svg'):
            continue
        text = path.read_text(encoding='utf-8')
        urls = re.findall(r'(?:https|wss):\\?/\\?/[^\s\'"`)<]*', text)
        urls += re.findall(r'(?:src|href)=["\']//[^"\']*', text)
        bad = [u for u in urls if u != api_base]
        if bad:
            sys.exit(f'{path.relative_to(out)}에 외부 주소가 남았어요: {bad}')

    files = [p for p in out.rglob('*') if p.is_file()]
    total = sum(p.stat().st_size for p in files)
    print(f'Pogl 빌드: 파일 {len(files)}개, {total / 1024:.0f}KB → {out}')


if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'build' / 'pogl')
