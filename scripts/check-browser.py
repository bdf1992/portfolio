"""Browser acceptance for the canvas page: things a contrast report can't vouch for.

Run with: python scripts/check-browser.py  (needs `pip install playwright` and `playwright install chromium`)

Checks, in a real Chromium at desktop size:
1. No page errors or console errors on load.
2. Keyboard: 40 Tab presses from the intro link; every focused control is on screen (the camera follows focus).
3. Overview: the whole canvas switches to readable section summaries, and a summary opens its section.
4. Revision replay: the early-handoff candidate is rejected for regressing the reprint request, the
   one-lookup candidate is installed, and the monitor reports limits and usefulness separately.
5. Evidence: every section links its source, and the workflow links bounded-agents and its tests.
"""
import asyncio, functools, http.server, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main() -> int:
    httpd = serve()
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and errors.append(m.text))
        await pg.goto(url, wait_until="load")
        await pg.wait_for_timeout(900)

        await pg.focus("a.intro-link")
        offscreen = []
        for _ in range(40):
            await pg.keyboard.press("Tab")
            await pg.wait_for_timeout(40)
            r = await pg.evaluate("""() => {const e=document.activeElement; if(!e||e===document.body) return null;
                const b=e.getBoundingClientRect(); return {l:(e.getAttribute('aria-label')||e.textContent||e.tagName).trim().slice(0,40),
                ok:b.right>0&&b.left<innerWidth&&b.bottom>60&&b.top<innerHeight}}""")
            if r and not r["ok"]:
                offscreen.append(r["l"])
        if offscreen:
            fails.append(f"keyboard focus left the screen at: {offscreen}")

        await pg.evaluate("document.querySelector('#jump button[data-go=\"all\"]').click()")
        await pg.wait_for_timeout(700)
        if not await pg.evaluate("document.body.classList.contains('far')"):
            fails.append("overview did not switch to section summaries")
        await pg.click('.summary[data-go="r2"]')
        await pg.wait_for_timeout(700)
        if await pg.evaluate("document.body.classList.contains('far')"):
            fails.append("opening a section from its summary left the overview on")

        click = lambda sel: pg.evaluate(f"document.querySelector('{sel}').click()")
        choose = lambda case: pg.evaluate(f"(()=>{{const s=document.getElementById('ba-case');s.value='{case}';s.dispatchEvent(new Event('change'))}})()")
        await click("#ba-author"); await choose("c1"); await click("#ba-run"); await click("#ba-approve")
        await choose("c3"); await click("#ba-run"); await click("#ba-revise"); await choose("c3"); await click("#ba-run")
        await pg.wait_for_timeout(300)
        replay = await pg.inner_text("#ba-replay")
        comparison = await pg.inner_text("#ba-frame-comparison")
        if "rejected" not in replay or "installed" not in replay:
            fails.append(f"revision replay did not show a rejected and an installed candidate: {replay[:200]!r}")
        if "limits held" not in comparison or "usefulness" not in comparison:
            fails.append(f"monitor did not separate limits from usefulness: {comparison!r}")

        # Reading view after the overview: no summaries, nothing dimmed.
        await pg.evaluate("document.querySelector('#jump button[data-go=\"all\"]').click()")
        await pg.wait_for_timeout(600)
        await pg.click("#mode")
        await pg.wait_for_timeout(300)
        leftovers = await pg.evaluate("""() => ({far: document.body.classList.contains('far'),
            summaries: [...document.querySelectorAll('.frame > .summary')].filter(e => getComputedStyle(e).display !== 'none').length,
            dimmed: [...document.querySelectorAll('.card')].filter(e => parseFloat(getComputedStyle(e).opacity) < 1).length})""")
        if leftovers["far"] or leftovers["summaries"] or leftovers["dimmed"]:
            fails.append(f"reading view kept overview state: {leftovers}")
        await pg.click("#mode")
        await pg.wait_for_timeout(300)

        html = await pg.content()
        for needle in ["github.com/bdf1992/bounded-agents", "test/bounded-model.test.cjs", "bounded-model.js",
                       "agent_api_mcp_golden_qa.py", "demos.js", "Local simulation", "Saved report"]:
            if needle not in html:
                fails.append(f"missing evidence on page: {needle}")
        if errors:
            fails.append(f"console or page errors: {errors}")
        await b.close()
    httpd.shutdown()
    for f in fails:
        print("FAIL:", f)
    print("browser acceptance:", "PASS" if not fails else f"FAIL ({len(fails)})")
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
