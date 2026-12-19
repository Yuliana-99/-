import functools, http.server, pathlib, threading, traceback

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
IMG = ROOT / "docs" / "img"
IMG.mkdir(parents=True, exist_ok=True)
PORT = 8137
BASE = f"http://127.0.0.1:{PORT}"

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass


handler = functools.partial(Quiet, directory=str(ROOT))
server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

results = []
errors_console = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("PASS " if cond else "FAIL ") + name + ((" :: " + str(detail)) if detail and not cond else ""))


def text(page, selector):
    loc = page.locator(selector)
    return loc.first.inner_text().strip() if loc.count() else ""


with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    ctx.route("**/*fonts.googleapis.com/**", lambda r: r.abort())
    ctx.route("**/*fonts.gstatic.com/**", lambda r: r.abort())
    ctx.route("**/*cdn.jsdelivr.net/**", lambda r: r.abort())
    page = ctx.new_page()
    page.on("console", lambda m: errors_console.append(m.type + ": " + m.text) if m.type in ("error",) else None)
    page.on("pageerror", lambda e: errors_console.append("pageerror: " + str(e)))

    # --- login page
    page.goto(BASE + "/index.html", wait_until="domcontentloaded", timeout=15000)
    check("login page title", "Masuk" in page.title(), page.title())
    page.screenshot(path=str(IMG / "login-desktop.png"))
    page.click("#btn-demo-fill")
    page.click("#login-form button[type=submit]")
    page.wait_for_url("**/pages/dashboard.html", timeout=10000)
    page.wait_for_selector("#kpi-saldo")
    page.wait_for_timeout(600)

    saldo = text(page, "#kpi-saldo")
    pin = text(page, "#kpi-in")
    pout = text(page, "#kpi-out")
    psur = text(page, "#kpi-surplus")
    check("KPI saldo computed 31.097.000", "31.097" in saldo, saldo)
    check("KPI pemasukan Sep 13.500.000", "13.500" in pin, pin)
    check("KPI pengeluaran Sep 2.339.000", "2.339" in pout, pout)
    check("KPI surplus Sep 11.161.000", "11.161" in psur, psur)
    check("budget snapshot pct ~32,9", "32,9" in text(page, "#budget-snapshot-pct") or "32.9" in text(page, "#budget-snapshot-pct"), text(page, "#budget-snapshot-pct"))

    check("cashflow canvas rendered", page.evaluate("() => { const c = document.getElementById('chart-cashflow'); return Boolean(c && c.width > 0 && c.height > 0); }"))
    check("category canvas rendered", page.evaluate("() => { const c = document.getElementById('chart-category'); return Boolean(c && c.width > 0 && c.height > 0); }"))
    page.screenshot(path=str(IMG / "dashboard-desktop.png"))

    # sidebar collapse desktop
    page.click("#nav-toggle")
    page.wait_for_timeout(350)
    collapsed = page.evaluate("() => document.body.classList.contains('nav-collapsed')")
    check("desktop sidebar collapse", collapsed)
    page.click("#nav-toggle")
    page.wait_for_timeout(350)
    check("desktop sidebar expand", page.evaluate("() => !document.body.classList.contains('nav-collapsed')"))

    # --- laporan read-only totals
    page.goto(BASE + "/pages/laporan.html", wait_until="networkidle")
    page.wait_for_timeout(400)
    check("laporan total masuk 25.920", "25.920" in text(page, "#report-in"), text(page, "#report-in"))
    check("laporan total keluar 4.823", "4.823" in text(page, "#report-out"), text(page, "#report-out"))
    check("laporan rows kategori >=5", page.locator("#report-category-rows tr").count() >= 5)
    check("laporan monthly 2 rows", page.locator("#report-monthly-rows tr").count() == 2, page.locator("#report-monthly-rows tr").count())

    # --- anggaran totals
    page.goto(BASE + "/pages/anggaran.html", wait_until="networkidle")
    page.wait_for_timeout(300)
    check("anggaran total pagu 7.100", "7.100" in text(page, "#total-budget-val"), text(page, "#total-budget-val"))
    check("anggaran cards 7", page.locator("#budget-cards-grid .entity-card").count() >= 7, page.locator("#budget-cards-grid .entity-card").count())

    # --- data master: counts, search, detail, esc, delete cancel
    page.goto(BASE + "/pages/data-master.html", wait_until="networkidle")
    page.wait_for_selector("#tx-rows tr")
    rows = page.locator("#tx-rows tr").count()
    check("data master 17 rows", rows == 17, rows)
    page.fill("#search-input", "kopi")
    page.wait_for_timeout(350)
    check("search kopi = 2", page.locator("#tx-rows tr").count() == 2, page.locator("#tx-rows tr").count())
    page.click("#filter-reset")
    page.wait_for_timeout(250)
    check("filter reset back to 17", page.locator("#tx-rows tr").count() == 17)

    page.locator("#tx-rows [data-action='detail']").first.click()
    page.wait_for_selector("#detail-modal:not([hidden])")
    check("detail modal open", page.is_visible("#detail-modal"))
    page.keyboard.press("Escape")
    page.wait_for_timeout(250)
    check("detail modal Esc closes", page.evaluate("() => document.getElementById('detail-modal').hidden"))

    page.screenshot(path=str(IMG / "data-master-desktop.png"))

    # --- form validation empty
    page.goto(BASE + "/pages/form.html", wait_until="networkidle")
    page.click("#submit-btn")
    page.wait_for_timeout(300)
    check("empty form err-title visible", page.is_visible("#err-title"))
    check("empty form err-amount visible", page.is_visible("#err-amount"))
    focused = page.evaluate("() => document.activeElement.id")
    check("focus first invalid = tx-title", focused == "tx-title", focused)

    # --- add valid transaction
    page.fill("#tx-title", "Uji E2E Kas")
    page.fill("#tx-merchant", "Pengujian otomatis")
    page.fill("#tx-amount", "123000")
    page.fill("#tx-date", "2026-09-16")
    page.select_option("#tx-category", "Makanan")
    page.click("#submit-btn")
    page.wait_for_url("**/pages/data-master.html", timeout=10000)
    page.wait_for_timeout(400)
    page.fill("#search-input", "Uji E2E Kas")
    try:
        page.wait_for_function("() => document.querySelectorAll('#tx-rows tr').length === 1", timeout=6000)
        found = True
    except Exception:
        found = False
    check("added tx appears", found, page.locator("#tx-rows tr").count())
    check("added amount 123.000", "123.000" in text(page, "#tx-rows"), text(page, "#tx-rows"))

    # --- edit it (+1000)
    page.locator("#tx-rows a[aria-label^='Ubah']").first.click()
    page.wait_for_selector("#tx-title")
    amt = page.input_value("#tx-amount")
    check("edit form prefilled 123000", amt == "123000", amt)
    check("edit heading", "Ubah transaksi" in text(page, "#form-title"), text(page, "#form-title"))
    page.fill("#tx-amount", "124000")
    page.click("#submit-btn")
    page.wait_for_url("**/pages/data-master.html", timeout=10000)
    page.wait_for_timeout(400)
    cnt = page.evaluate("() => JSON.parse(localStorage.getItem('oleona_transactions')).find(t => t.title === 'Uji E2E Kas').amount")
    check("edit persisted 124000", cnt == 124000, cnt)

    # --- delete cancel then confirm
    page.fill("#search-input", "Uji E2E Kas")
    page.wait_for_timeout(350)
    page.locator("#tx-rows [data-action='delete']").first.click()
    page.wait_for_selector("#confirm-modal:not([hidden])")
    check("confirm modal open", page.is_visible("#confirm-modal"))
    page.click("#confirm-cancel")
    page.wait_for_timeout(250)
    check("delete cancelled keeps row", page.evaluate("() => JSON.parse(localStorage.getItem('oleona_transactions')).some(t => t.title === 'Uji E2E Kas')"))
    page.locator("#tx-rows [data-action='delete']").first.click()
    page.wait_for_selector("#confirm-modal:not([hidden])")
    page.click("#confirm-ok")
    page.wait_for_timeout(400)
    check("delete confirmed removes", page.evaluate("() => !JSON.parse(localStorage.getItem('oleona_transactions')).some(t => t.title === 'Uji E2E Kas')"))

    # --- target deposit
    page.goto(BASE + "/pages/target-finansial.html", wait_until="networkidle")
    page.wait_for_timeout(300)
    before = page.evaluate("() => JSON.parse(localStorage.getItem('oleona_goals')).find(g => g.id === 'goal-3').currentAmount")
    page.locator("[data-action='deposit'][data-id='goal-3']").click()
    page.wait_for_selector("#deposit-modal:not([hidden])")
    page.click("[data-quick-amount='500000']")
    page.click("#deposit-confirm")
    page.wait_for_timeout(350)
    after = page.evaluate("() => JSON.parse(localStorage.getItem('oleona_goals')).find(g => g.id === 'goal-3').currentAmount")
    check("deposit +500000 persisted", after == before + 500000, f"{before}->{after}")

    # --- pengaturan threshold save
    page.goto(BASE + "/pages/pengaturan.html", wait_until="networkidle")
    page.fill("#set-threshold", "70")
    page.click("#settings-form button[type=submit]")
    page.wait_for_timeout(350)
    th = page.evaluate("() => JSON.parse(localStorage.getItem('oleona_settings')).threshold")
    check("threshold saved 70", th == 70, th)

    # --- layout page loads
    page.goto(BASE + "/layout.html", wait_until="networkidle")
    check("layout has main+footer", page.locator("main#main-content").count() == 1 and page.locator("footer.footer").count() == 1)

    # --- logout
    page.goto(BASE + "/pages/dashboard.html", wait_until="networkidle")
    page.click(".js-logout")
    page.wait_for_url("**/index.html", timeout=10000)
    check("logout returns to login", "index.html" in page.url, page.url)

    # --- mobile context
    mctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    mctx.route("**/*fonts.googleapis.com/**", lambda r: r.abort())
    mctx.route("**/*fonts.gstatic.com/**", lambda r: r.abort())
    mctx.route("**/*cdn.jsdelivr.net/**", lambda r: r.abort())
    mp = mctx.new_page()
    mp.on("pageerror", lambda e: errors_console.append("mobile pageerror: " + str(e)))
    mp.goto(BASE + "/index.html", wait_until="networkidle")
    mp.click("#btn-demo-fill")
    mp.click("#login-form button[type=submit]")
    mp.wait_for_url("**/pages/dashboard.html", timeout=10000)
    mp.wait_for_timeout(700)
    over = mp.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    check("mobile dashboard no h-overflow", over <= 1, over)
    mp.screenshot(path=str(IMG / "dashboard-mobile.png"))
    mp.click("#nav-toggle")
    mp.wait_for_timeout(400)
    check("mobile drawer opens", mp.evaluate("() => document.body.classList.contains('nav-open')"))
    mp.screenshot(path=str(IMG / "dashboard-mobile-nav.png"))
    # close via scrim tap (element click)
    mp.evaluate("() => document.getElementById('nav-scrim').click()")
    mp.wait_for_timeout(350)
    check("mobile drawer scrim closes", mp.evaluate("() => !document.body.classList.contains('nav-open')"))
    for path in ["pages/data-master.html", "pages/form.html", "pages/laporan.html", "pages/anggaran.html", "pages/target-finansial.html", "pages/pengaturan.html"]:
        mp.goto(BASE + "/" + path, wait_until="networkidle")
        mp.wait_for_timeout(250)
        ov = mp.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        check(f"mobile no overflow {path}", ov <= 1, ov)
    mctx.close()
    ctx.close()
    browser.close()

print("\n--- console errors ---")
print(errors_console if errors_console else "(none)")
fails = [r for r in results if not r[1]]
print(f"\nTOTAL {len(results)} checks, {len(fails)} failed")
for n, ok, d in fails:
    print("FAILED:", n, d)
server.shutdown()
raise SystemExit(1 if fails else 0)
