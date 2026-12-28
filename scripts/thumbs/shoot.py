"""Run from the project root after `npm run build`. Needs Playwright; writes public/wear/*.webp."""
import asyncio, base64, functools, http.server, shutil, subprocess, tempfile, threading
from pathlib import Path
from playwright.async_api import async_playwright

root = Path(__file__).resolve().parents[2]

async def main():
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['npx', 'esbuild', 'scripts/thumbs/thumbs.ts', '--bundle', '--format=iife', f'--outfile={tmp}/t.js'], cwd=root, check=True)
        shutil.copy(root / 'src/panda/skin.pak', f'{tmp}/skin.pak')
        Path(tmp, 'index.html').write_text('<!doctype html><script src="t.js"></script>')
        quiet = type('Q', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None})
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(quiet, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
            page = await browser.new_page()
            page.on('pageerror', lambda e: print(e))
            await page.goto(f'http://127.0.0.1:{server.server_port}/')
            shots = await page.evaluate("run('skin.pak')")
            for name, url in shots.items():
                (root / f'public/wear/{name}.webp').write_bytes(base64.b64decode(url.split(',')[1]))
            print(len(shots), 'pictures')
            await browser.close()
        server.shutdown()

asyncio.run(main())
