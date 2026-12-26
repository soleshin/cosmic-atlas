"""모든 페이지를 한국어·영어, 390px·1280px 로 열어 보고 문제만 알려 준다.

보는 것: 스크립트 오류, 없는 파일, 가로 넘침.
사용: python3 tools/check.py            전체
      python3 tools/check.py /make/     그 페이지만
필요: pip install playwright && playwright install chromium
"""
import functools
import http.server
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = ('/api/', '/_vercel/')  # 내 컴퓨터에서는 없는 것이 정상


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def pages():
    found = [p.parent.relative_to(ROOT).as_posix() for p in ROOT.rglob('index.html')
             if not {'node_modules', 'private', '.git'} & set(p.parts)]
    return sorted('/' if p == '.' else f'/{p}/' for p in found)


def main(only):
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    todo, bad = only or pages(), 0
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
        for lang in ('ko', 'en'):
            for width in (390, 1280):
                ctx = browser.new_context(viewport={'width': width, 'height': 800}, reduced_motion='reduce')
                ctx.add_init_script(f"try{{localStorage.setItem('cosmic-atlas-lang','{lang}')}}catch(e){{}}")
                ctx.route(lambda u: not u.startswith(base), lambda r: r.abort())
                for path in todo:
                    page, issues = ctx.new_page(), []
                    page.on('pageerror', lambda e: issues.append(f'오류: {e}'))
                    page.on('response', lambda r: r.status >= 400 and not any(s in r.url for s in SKIP)
                            and issues.append(f'{r.status}: {r.url[len(base):]}'))
                    page.goto(base + path, wait_until='load')
                    page.wait_for_timeout(500)
                    over = page.evaluate('document.documentElement.scrollWidth - innerWidth')
                    if over > 0:
                        issues.append(f'가로 넘침 {over}px')
                    for issue in dict.fromkeys(issues):
                        bad += 1
                        print(f'{path} [{lang} {width}] {issue}')
                    page.close()
                ctx.close()
        browser.close()
    print(f'페이지 {len(todo)}개 × 4가지 화면, 문제 {bad}건')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
