import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def check_page(url):
    errors = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        context = browser.new_context(viewport={"width": 375, "height": 812},
                                      timezone_id="America/Los_Angeles",
                                      service_workers="block")
        page = context.new_page()
        page.clock.set_fixed_time("2026-12-06T01:00:00Z")
        # Example mode exercises local assets and app logic without contacting third parties.
        page.route("https://**/*", lambda route: route.fulfill(status=200, body=""))
        page.on("pageerror", lambda error: errors.append(error.stack or str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.set_default_timeout(8000)
        page.goto(url, wait_until="domcontentloaded", timeout=15000)
        assert page.evaluate("new Date().toISOString()") == "2026-12-06T01:00:00.000Z"
        skip = page.locator("#skipLogin")
        sample = page.locator("#sampleBtn")
        skip.or_(sample).filter(visible=True).first.wait_for()
        if skip.is_visible():
            skip.click()
        page.locator("#sampleBtn").click()
        assert page.evaluate("!document.querySelector('#devPanel, .devpanel')"), "Dev panel without ?dev=1"
        assert page.evaluate(NO_NOTES), "Dev notes UI or storage without ?dev=1"
        for period in ("today", "month", "year", "dae"):
            page.locator(f'#luckSeg button[data-v="{period}"]').click()
            panel = page.locator(f"#luck-{period}")
            cards = panel.locator("article.luck")
            expect(cards, f"{period} cards (page errors: {ascii(errors)})").to_have_count(6)
            checks = cards.evaluate_all("""async (nodes) => {
                for (const node of nodes) node.querySelector('details summary').click();
                await new Promise(requestAnimationFrame);
                return nodes.map(node => {
                    const emphasis = node.querySelector('.verdict strong > u');
                    const copy = [...node.querySelectorAll('details[open] .steps dd')];
                    return {
                        visible: node.getBoundingClientRect().width > 0,
                        steps: node.querySelectorAll('.chain li').length,
                        expanded: copy.length === 4 && copy.every(p => p.textContent.trim()),
                        emphasis: !!emphasis && getComputedStyle(emphasis).textDecorationLine === 'underline',
                        overflow: node.scrollWidth > node.clientWidth,
                    };
                });
            }""")
            for result in checks:
                assert result == {"visible": True, "steps": 4, "expanded": True,
                                  "emphasis": True, "overflow": False}, f"{period}: {result}"
            assert page.evaluate("document.documentElement.scrollWidth === 375"), f"Page overflow: {period}"
            evidence = os.environ.get("SAJU_SMOKE_EVIDENCE")
            if evidence and period in ("today", "dae"):
                height = min(1200, int(cards.first.evaluate("(node) => node.offsetHeight")) + 8)
                page.set_viewport_size({"width": 375, "height": height})
                cards.first.evaluate("(node) => node.scrollIntoView({block: 'start'})")
                page.screenshot(path=str(Path(evidence) / f"verified-{period}-375.png"), animations="disabled")
                page.set_viewport_size({"width": 375, "height": 812})
        page.locator('#tabs button[data-v="match"]').click()
        expect(page.locator("#matchCard .score")).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth === 375"), "Match page overflow"
        assert page.evaluate("""
            async () => {
                const { kv } = await import('./js/store.js');
                const local = await kv.get('data:local');
                return !Object.keys(local?.profiles || {}).length
                    && !localStorage.getItem('kolong-bones');
            }
        """), "Example wrote a profile or reward"
        page.reload()
        expect(page.locator("#sampleBtn")).to_be_visible()
        assert page.evaluate("!document.querySelector('#devPanel, .devpanel')"), "Dev panel after reload"
        assert page.evaluate(NO_NOTES), "Dev notes UI or storage without ?dev=1"
        check_dev(page, url + "?dev=1", errors)
        assert not errors, ascii(errors)
        browser.close()
    print("375px: 4 periods, 24 expanded cards, no overflow, no errors, no saved example, dev panel only with ?dev=1")


NO_NOTES = """!document.querySelector('#devNotes, .devnotes, #devnotesCss')
    && localStorage.getItem('kolong-devnotes') === null"""
# every cell and list item of the panel has text, and nothing is wider than the panel
PANEL_INFO = """(node) => ({
    open: node.open,
    title: node.querySelector('summary').textContent,
    cells: node.querySelectorAll('td, tbody th').length,
    empty: [...node.querySelectorAll('td, tbody th, li')].filter(c => !c.textContent.trim()).length,
    areas: node.querySelectorAll('.devarea').length,
    rules: node.querySelectorAll('li code').length,
    overflow: node.scrollWidth > node.clientWidth,
})"""


def check_dev(page, url, errors):
    page.goto(url, wait_until="domcontentloaded", timeout=15000)
    panel = page.locator("#devPanel")
    expect(panel, f"dev form (page errors: {ascii(errors)})").to_be_visible()
    info = panel.evaluate(PANEL_INFO)
    assert "입력" in info["title"] and info["cells"] >= 9 and info["empty"] == 0, f"dev form: {ascii(info)}"
    page.locator("#sampleBtn").click()
    for period in ("today", "month", "year", "dae"):
        page.locator(f'#luckSeg button[data-v="{period}"]').click()
        expect(panel, f"dev {period} (page errors: {ascii(errors)})").to_be_visible()
        info = panel.evaluate(PANEL_INFO)
        assert info["open"] and info["cells"] > 40 and info["empty"] == 0 and info["areas"] == 6 \
            and info["rules"] >= 6 * 5 and not info["overflow"], f"dev {period}: {info}"
        assert page.evaluate("document.documentElement.scrollWidth === 375"), f"Dev page overflow: {period}"
        shot = os.environ.get("SAJU_DEV_EVIDENCE")
        if shot and period == "today":
            page.set_viewport_size({"width": 375, "height": 1400})
            panel.evaluate("(node) => node.scrollIntoView({block: 'start'})")
            page.screenshot(path=str(Path(shot) / "dev-tab-375.png"), animations="disabled")
            page.set_viewport_size({"width": 375, "height": 812})
    page.locator('#tabs button[data-v="me"]').click()
    info = panel.evaluate(PANEL_INFO)
    assert "나는" in info["title"] and info["cells"] > 20 and info["empty"] == 0 and not info["overflow"], f"dev me: {ascii(info)}"
    page.locator('#tabs button[data-v="match"]').click()
    info = panel.evaluate(PANEL_INFO)
    assert "궁합" in info["title"] and info["cells"] > 30 and info["empty"] == 0 and info["rules"] >= 4 \
        and not info["overflow"], f"dev match: {ascii(info)}"
    assert page.evaluate("document.documentElement.scrollWidth === 375"), "Dev match overflow"
    shot = os.environ.get("SAJU_DEV_EVIDENCE")
    if shot:
        page.set_viewport_size({"width": 375, "height": 1300})
        panel.evaluate("(node) => node.scrollIntoView({block: 'start'})")
        page.screenshot(path=str(Path(shot) / "dev-compat-375.png"), animations="disabled")
        page.set_viewport_size({"width": 375, "height": 812})
    check_notes(page, shot)


def stored_notes(page):
    return page.evaluate("JSON.parse(localStorage.getItem('kolong-devnotes') || '{\"notes\":[]}').notes")


def check_notes(page, shot):
    box = page.locator("#devNotes .devnotes")
    expect(box).to_be_visible()
    box.locator(".dn-new textarea").fill("test memo one")
    box.locator(".dn-new button").click()
    note = box.locator(".dn-note")
    expect(note).to_have_count(1)
    saved = stored_notes(page)
    assert len(saved) == 1 and saved[0]["app"] == "사주" and saved[0]["status"] == "idea", ascii(saved)
    note.locator(".dn-acts .dn-link").nth(0).click()
    note.locator(".dn-edit textarea").fill("test memo two")
    note.locator(".dn-edit .dn-btn.main").click()
    expect(note.locator(".dn-text").first).to_have_text("test memo two")
    note.locator(".dn-acts .dn-link").nth(1).click()
    note.locator(".dn-edit textarea").fill("test reply")
    note.locator(".dn-edit .dn-btn.main").click()
    expect(note.locator(".dn-reply")).to_have_count(1)
    note.locator("select.dn-status").select_option("doing")
    saved = stored_notes(page)
    assert saved[0]["text"] == "test memo two" and saved[0]["status"] == "doing" \
        and [r["text"] for r in saved[0]["replies"]] == ["test reply"], ascii(saved)
    page.locator('#tabs button[data-v="me"]').click()
    expect(note).to_have_count(0)
    box.locator(".dn-all input").check()
    expect(note).to_have_count(1)
    assert page.evaluate("document.documentElement.scrollWidth === 375"), "Dev notes overflow"
    if shot:
        page.set_viewport_size({"width": 375, "height": 700})
        box.evaluate("(node) => node.scrollIntoView({block: 'start'})")
        page.screenshot(path=str(Path(shot) / "devnotes-375.png"), animations="disabled")
        page.set_viewport_size({"width": 375, "height": 812})
    note.locator(".dn-acts .dn-link").nth(2).click()
    expect(note).to_have_count(0)
    assert stored_notes(page) == [], "Note not deleted"


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=Path(__file__).resolve().parents[1])
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            check_page(f"http://127.0.0.1:{server.server_port}/")
        finally:
            server.shutdown()
            thread.join()
