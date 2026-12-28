from playwright.sync_api import sync_playwright, expect
from pathlib import Path

Path("screens").mkdir(exist_ok=True)
with sync_playwright() as pw, pw.chromium.launch() as browser:
    for name, w, h in [("desktop", 1440, 1060), ("mobile", 390, 844)]:
        p = browser.new_page(viewport={"width": w, "height": h})
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto("http://localhost:8000")
        p.get_by_text("Open archive").click()
        expect(p.locator(".game")).to_have_count(15)
        p.get_by_text("Boston Red Sox", exact=True).first.wait_for()
        p.get_by_text("Pregame model").wait_for()
        p.wait_for_selector(".meter")
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        p.screenshot(path="screens/" + name + ".png")
        p.get_by_text("Next contact").click()
        field = p.locator("article").filter(has_text="Contact map")
        expect(field).to_contain_text("2 / 58")
        field.screenshot(path="screens/field-" + name + ".png")
        p.get_by_title("Spoiler mode").click()
        assert p.locator(".meter").count() == 0
        p.get_by_title("Spoiler mode").click()
        p.get_by_title("Toggle theme").click()
        p.get_by_text("Players", exact=True).first.click()
        p.locator("td button").first.wait_for()
        p.locator("td button").first.click()
        p.locator("button[aria-label^=Watch]").first.click()
        p.get_by_text("Add", exact=True).first.click()
        p.wait_for_timeout(900)
        p.screenshot(path="screens/players-" + name + ".png")
        p.locator("nav").get_by_text("Standings").click()
        p.locator("tbody tr").first.wait_for()
        expect(p.locator("tbody tr")).to_have_count(30)
        p.locator("nav").get_by_text("Ballparks").click()
        p.get_by_text("Make favorite").click()
        p.locator("nav").get_by_text("Fan zone").click()
        expect(p.get_by_text("1 watched player", exact=False)).to_be_visible()
        p.locator("nav").get_by_text("Video lab").click()
        p.get_by_label("Local video").wait_for()
        assert not errors, errors
