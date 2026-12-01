"""App checks: the known answers of SPEC.md, the real interface, storage, offline and quality."""
import datetime
import json
import os
import pathlib
import re
from urllib.parse import urlsplit

OUT = pathlib.Path(__file__).resolve().parent / ".out"
SSO = "SSO for enterprise teams"
SHOTS = ["app-detail-1280.png", "app-board-1280.png", "app-matrix-1280.png", "app-evidence-1280.png",
         "app-board-390.png", "app-evidence-390.png", "app-sheet-390.png"]

# Text size (>= 13 px) and contrast (>= 4.5:1) of every visible piece of text.
SCAN = """() => {
  const rgb = (c) => (c.match(/[\\d.]+/g) || []).map(Number);
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b; };
  const background = (node) => { for (; node; node = node.parentElement) {
      const c = rgb(getComputedStyle(node).backgroundColor); if (c.length === 3 || c[3] === 1) return c.slice(0, 3); }
    return [247, 246, 242]; };
  const small = [], low = [];
  for (const node of document.querySelectorAll("body *")) {
    const own = [...node.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!own || !node.getClientRects().length || node.closest(".sr-only, :disabled")) continue;
    const cs = getComputedStyle(node);
    if (cs.visibility === "hidden") continue;
    const label = node.textContent.trim().slice(0, 30);
    if (parseFloat(cs.fontSize) < 12.99) small.push(label + " " + cs.fontSize);
    const a = lum(rgb(cs.color).slice(0, 3)), b = lum(background(node));
    const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (ratio < 4.5) low.push(label + " " + ratio.toFixed(2));
  }
  return {small, low};
}"""

SMALL = """() => [...document.querySelectorAll("button, a[href], input:not([type=hidden])")]
  .filter((n) => n.getClientRects().length)
  .map((n) => { const r = n.getBoundingClientRect(); return [(n.getAttribute("aria-label") || n.textContent || n.id).trim().slice(0, 30), Math.round(r.width), Math.round(r.height)]; })
  .filter(([, w, h]) => w < 43.9 || h < 43.9)"""

LOCAL_DATE = "() => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }"


def opp(n, title, reach, effort, stage="now", impact=1, confidence=100):
    return {"id": f"o_{n}", "title": title, "theme": "Growth", "stage": stage, "reach": reach, "impact": impact,
            "confidence": confidence, "effort": effort, "note": "", "created": "2026-12-01"}


def workspace(opps, version=1):
    return {"version": version, "opportunities": opps, "evidence": [], "seeded": False}


def file_of(data, name="signal-test.json"):
    raw = data if isinstance(data, str) else json.dumps(data)
    return {"name": name, "mimeType": "application/json", "buffer": raw.encode()}


def state(page):
    return json.loads(page.evaluate("() => localStorage.getItem('signal.v1')"))


def median(values):
    v = sorted(values)
    n = len(v)
    return v[n // 2] if n % 2 else (v[n // 2 - 1] + v[n // 2]) / 2


def settle(page):
    """Calm the page before a screenshot: no toast, no running animation or transition."""
    page.evaluate("() => document.querySelector('#toast').classList.remove('show')")
    page.evaluate("() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => 0)))")
    page.wait_for_timeout(350)


def shot(page, name, full=False):
    """Screenshot after the page has settled; a tall page gets a tall window first, never a mid-resize capture."""
    size = page.viewport_size
    if full:
        page.set_viewport_size({"width": size["width"], "height": min(page.evaluate("() => document.documentElement.scrollHeight"), 2400)})
        page.wait_for_timeout(300)
    settle(page)
    page.screenshot(path=str(OUT / name))
    if full:
        page.set_viewport_size(size)
        page.wait_for_timeout(200)


def run(browser, base_url, check):
    app = base_url + "app/"
    url = app + "?cb=" + os.environ.get("SIGNAL_CB", "1")
    origin = "{0.scheme}://{0.netloc}".format(urlsplit(base_url))
    errors, foreign = [], []
    OUT.mkdir(exist_ok=True)

    def open_page(width=1280, height=900, init=None, hash="", motion="no-preference"):
        context = browser.new_context(viewport={"width": width, "height": height}, locale="en-GB", timezone_id="Europe/Berlin",
                                      accept_downloads=True, reduced_motion=motion)
        context.on("request", lambda r: foreign.append(r.url)
                   if not r.url.startswith((origin + "/", "data:", "blob:")) else None)
        if init:
            context.add_init_script(init)
        page = context.new_page()
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(url + hash)
        page.wait_for_selector("#page-title")
        return context, page

    def quality(page, name, wide):
        scan = page.evaluate(SCAN)
        check(f"text is at least 13 px: {name}", not scan["small"], str(scan["small"][:5]))
        check(f"text contrast is at least 4.5:1: {name}", not scan["low"], str(scan["low"][:5]))
        if not wide:
            small = page.evaluate(SMALL)
            check(f"all tap targets are at least 44 x 44 px: {name}", not small, str(small[:6]))
            overflow = page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
            check(f"no horizontal scroll at 390 px: {name}", overflow <= 0, str(overflow))

    # ---------- files ----------
    context, page = open_page()
    bad = []
    for path in ["app/", "app/index.html", "app/app.js", "app/style.css", "app/sw.js", "app/manifest.webmanifest",
                 "app/icons/icon.svg", "assets/tokens.css", "assets/fonts/inter.woff2",
                 "assets/fonts/newsreader.woff2", "assets/fonts/newsreader-italic.woff2"]:
        status = context.request.get(base_url + path + "?cb=" + os.environ.get("SIGNAL_CB", "1")).status
        if status != 200:
            bad.append(f"{path} {status}")
    manifest = context.request.get(app + "manifest.webmanifest").json()
    for item in manifest["icons"]:
        status = context.request.get(app + item["src"]).status
        if status != 200:
            bad.append(f"{item['src']} {status}")
    check("every app file and manifest icon responds with 200", not bad, str(bad))
    check("manifest is scoped to the app with relative paths",
          manifest["start_url"] == "./" and manifest["scope"] == "./" and manifest["display"] == "standalone")
    check("index.html declares signal-version 1",
          page.get_attribute('meta[name="signal-version"]', "content") == "1")

    # ---------- first start, board ----------
    st = state(page)
    check("first start loads a sample workspace of about 10 opportunities and 16 signals",
          9 <= len(st["opportunities"]) <= 12 and 14 <= len(st["evidence"]) <= 18 and st["seeded"] is True)
    columns = {c: page.locator(f'.column[data-stage={c}] .opp').count() for c in ["now", "next", "later"]}
    check("every board column has at least one card", all(n > 0 for n in columns.values()), str(columns))
    sso = page.locator(f'.opp[data-title="{SSO}"]')
    check("seed: SSO for enterprise teams is in Next with score 640.0 and exactly 2 signals",
          page.locator(f'.column[data-stage=next] .opp[data-title="{SSO}"]').count() == 1
          and sso.get_attribute("data-score") == "640.0"
          and sso.locator(".signals").get_attribute("data-signals") == "2")
    check("seed: at least 3 evidence items are unlinked",
          sum(1 for e in st["evidence"] if e["opportunityId"] is None) >= 3)
    text = page.inner_text("body") + json.dumps(st)
    check("sample data has no money figures", not re.search(r"[$€£]|\bARR\b|revenue", text, re.I))
    orders = {c: page.locator(f".column[data-stage={c}] .opp").evaluate_all("els => els.map((e) => parseFloat(e.dataset.score))")
              for c in columns}
    check("cards are ordered by score within each column", all(v == sorted(v, reverse=True) for v in orders.values()), str(orders))
    top = max(st["opportunities"], key=lambda o: o["reach"] * o["impact"] * o["confidence"] / 100 / o["effort"])
    check("only the top-scored card carries the glow",
          page.locator(".opp.top").count() == 1 and page.locator(".opp.top").get_attribute("data-title") == top["title"])
    check("the sample banner is shown", page.is_visible("#notice-sample") and
          page.inner_text("#notice-sample").startswith("This is sample data – clear it to start your own"))

    # ---------- detail panel ----------
    page.click(f'.opp[data-title="{SSO}"] .card-open')
    page.wait_for_selector("#d-score")
    check("known answer 1: R 1200, I 2, C 80, E 3 gives 640.0 and the formula (1,200 × 2 × 80%) ÷ 3",
          page.inner_text("#d-score") == "640.0" and page.inner_text("#d-formula") == "(1,200 × 2 × 80%) ÷ 3",
          page.inner_text("#d-score") + " " + page.inner_text("#d-formula"))
    check("the detail panel lists the 2 linked quotes", page.locator("#d-quotes blockquote").count() == 2)
    pressed = page.eval_on_selector_all(".stage-btns button", "els => els.map((e) => e.dataset.stage + ':' + e.getAttribute('aria-pressed'))")
    check("stage buttons use aria-pressed", pressed == ["now:false", "next:true", "later:false"], str(pressed))
    page.fill("#d-reach", "2400")
    check("editing reach updates the score live and on the card",
          page.inner_text("#d-score") == "1,280.0" and sso.get_attribute("data-score") == "1280.0")
    page.fill("#d-reach", "1200")
    page.fill("#d-title", "  sso FOR   enterprise teams ")  # same title as itself: allowed (own id ignored)
    page.fill("#d-title", "Smarter onboarding checklist")
    check("renaming to an existing title shows an inline message and saves nothing",
          "already exists" in page.inner_text("#d-title-error") and
          [o["title"] for o in state(page)["opportunities"]].count("Smarter onboarding checklist") == 1)
    page.fill("#d-title", SSO)
    check("the board title input restores to a valid title", page.inner_text("#d-title-error") == "")
    widths = page.eval_on_selector_all(".column", "els => els.map((e) => Math.round(e.getBoundingClientRect().width))")
    move = page.evaluate("""() => { const s = document.querySelector('.opp .move'), r = s.getBoundingClientRect();
        return {width: Math.round(r.width), text: s.options[s.selectedIndex].text}; }""")
    sub = page.evaluate("() => [...document.querySelectorAll('.col-note')].map((e) => e.getBoundingClientRect().height)")
    check("an open detail panel floats over the board and does not squeeze the columns",
          min(widths) >= 300 and page.evaluate("() => document.querySelector('#panel').getBoundingClientRect().left") > 800, str(widths))
    check("the Move to… control keeps its text and column notes stay on one line",
          move["text"] == "Move to…" and move["width"] >= 110 and max(sub) < 24, str([move, sub]))
    shot(page, "app-detail-1280.png")
    quality(page, "board with detail panel at 1280", True)
    page.keyboard.press("Escape")
    page.wait_for_selector("#panel", state="hidden")
    check("Escape closes the detail panel", not page.is_visible("#panel"))
    shot(page, "app-board-1280.png", True)
    page.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
    side = page.evaluate("() => { const r = document.querySelector('#sidebar').getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; }")
    check("the sidebar stays pinned to the full height of the window while the page scrolls",
          side[0] == 0 and side[1] >= side[2] - 1, str(side))
    page.evaluate("() => window.scrollTo(0, 0)")

    # ---------- search ----------
    page.fill("#search", "enterprise")
    expected = sum(1 for o in st["opportunities"] if any("enterprise" in x.lower() for x in (o["title"], o["theme"], o["note"])))
    check("search filters cards by title, theme and note", page.locator(".opp").count() == expected and expected > 0,
          f"{page.locator('.opp').count()} vs {expected}")
    page.fill("#search", "")
    check("clearing the search shows every card again", page.locator(".opp").count() == len(st["opportunities"]))

    # ---------- matrix ----------
    page.click('#view-switch button[data-view="matrix"]')
    page.wait_for_selector("g.bubble")
    settle(page)
    seen = page.evaluate("""() => [...document.querySelectorAll('g.bubble')].map((g) => {
        const d = getComputedStyle(g.querySelector('.dot')), c = getComputedStyle(g);
        return {opacity: c.opacity, fill: d.fill, stroke: d.stroke, stage: g.dataset.stage, r: g.querySelector('.dot').getBoundingClientRect().width}; })""")
    clear = lambda v: v in ("none", "rgba(0, 0, 0, 0)", "transparent")
    check("matrix bubbles are fully opaque with a visible fill and outline once the animation has finished",
          seen and all(b["opacity"] == "1" and not clear(b["fill"]) and not clear(b["stroke"]) and b["r"] >= 10 for b in seen), str(seen[:3]))
    check("solid indigo for Now, white fill for Next, slate for Later",
          all((b["fill"] == "rgb(255, 255, 255)") == (b["stage"] == "next") for b in seen)
          and len({b["fill"] for b in seen if b["stage"] == "now"}) == 1 and len({b["fill"] for b in seen if b["stage"] == "later"}) == 1
          and {b["fill"] for b in seen if b["stage"] == "now"} != {b["fill"] for b in seen if b["stage"] == "later"})
    labelled = page.locator("text.b-label").count()
    titled = page.locator("g.bubble > title").count()
    check("at most 5 bubbles carry a text label and every bubble has a tooltip title",
          0 < labelled <= 5 and titled == len(seen), f"{labelled} labels, {titled} titles for {len(seen)}")
    sw = page.eval_on_selector_all("#view-switch button", "els => els.map((e) => e.dataset.view + ':' + e.getAttribute('aria-pressed'))")
    check("the Board|Matrix switch uses aria-pressed and the matrix is shown",
          sw == ["board:false", "matrix:true"] and page.url.endswith("#matrix"), str(sw))
    quads = page.eval_on_selector_all("g.bubble", "els => Object.fromEntries(els.map((e) => [e.dataset.title, e.dataset.quadrant]))")
    values = {o["title"]: o["reach"] * o["impact"] * o["confidence"] / 100 for o in st["opportunities"]}
    medv = median(list(values.values()))
    mede = median([o["effort"] for o in st["opportunities"]])
    want = {}
    for o in st["opportunities"]:
        high, left = values[o["title"]] > medv, o["effort"] <= mede
        want[o["title"]] = ("quick-wins" if left else "big-bets") if high else ("fill-ins" if left else "money-pits")
    check("matrix: one bubble per opportunity, quadrants match an independent calculation", quads == want, f"{quads} vs {want}")
    label = page.get_attribute("#chart-svg", "aria-label") or ""
    check("the chart has role=img with an aria-label summary",
          page.get_attribute("#chart-svg", "role") == "img" and "quick wins" in label and len(label) > 40)
    rows = page.eval_on_selector_all("#rank-body tr", "els => els.map((e) => e.querySelector('.link-btn').textContent)")
    ranked = sorted(st["opportunities"], key=lambda o: -(o["reach"] * o["impact"] * o["confidence"] / 100 / o["effort"]))
    check("the ranked table lists the top opportunities by RICE", rows == [o["title"] for o in ranked][:10], str(rows))
    page.click(f'g.bubble[data-title="{SSO}"]')
    check("selecting a bubble shows its score card with Move to Now",
          page.inner_text("#sel-title") == SSO and page.is_visible("#sel-move-now") and "640.0" in page.inner_text("#matrix-selection"))
    shot(page, "app-matrix-1280.png", True)
    quality(page, "matrix at 1280", True)

    # ---------- evidence ----------
    page.click("#nav-evidence")
    page.wait_for_selector(".ev-card")
    shot(page, "app-evidence-1280.png")
    quality(page, "evidence at 1280", True)
    before = int(page.get_attribute("#filter-unlinked", "data-count"))
    quote = "We need SAML sign-in before our next audit."
    page.fill("#ev-quote", quote)
    page.fill("#ev-who", "Test Person")
    page.fill("#ev-company", "Example Works")
    page.click('#ev-segment button[data-segment="SMB"]')
    page.click("#ev-submit")
    card = page.locator(".ev-card", has_text=quote)
    card.wait_for()
    check("known answer 3a: a captured quote arrives unlinked, with an Unlinked chip",
          int(page.get_attribute("#filter-unlinked", "data-count")) == before + 1 and card.locator(".unlinked-chip").count() == 1)
    card.locator("select.ev-link").select_option(label=SSO)
    page.wait_for_selector(f'.ev-card[data-linked="true"]:has-text("{quote}")')
    check("known answer 3b: after linking, the unlinked count is back to its starting value",
          int(page.get_attribute("#filter-unlinked", "data-count")) == before)
    page.click("#nav-board")
    page.wait_for_selector(".opp")
    check("known answer 3c: the SSO card gains one signal (2 to 3)",
          page.locator(f'.opp[data-title="{SSO}"] .signals').get_attribute("data-signals") == "3")
    page.reload()
    page.wait_for_selector(".opp")
    saved = state(page)
    linked = [e for e in saved["evidence"] if e["quote"] == quote]
    check("known answer 3d: after reload the quote, its link and the card count are still there",
          len(linked) == 1 and linked[0]["opportunityId"] and
          page.locator(f'.opp[data-title="{SSO}"] .signals').get_attribute("data-signals") == "3")
    page.click("#nav-evidence")
    page.click("#filter-unlinked")
    shown = page.eval_on_selector_all(".ev-card", "els => els.map((e) => e.dataset.linked)")
    check("the Unlinked filter shows only unlinked cards, as many as its count",
          shown and set(shown) == {"false"} and len(shown) == before, str(shown))
    page.click('#filter-smb')
    segments = page.eval_on_selector_all(".ev-card .ev-chips .chip:first-child", "els => els.map((e) => e.textContent)")
    check("a segment filter shows only that segment", segments and set(segments) == {"SMB"}, str(segments))

    # ---------- Move to… ----------
    page.click("#nav-board")
    page.wait_for_selector(".opp")
    next_before = page.locator(".column[data-stage=next] .opp").count()
    page.locator(f'.opp[data-title="{SSO}"] select.move').select_option(label="Now")
    page.wait_for_selector(f'.column[data-stage=now] .opp[data-title="{SSO}"]')
    check("known answer 4a: Move to… takes SSO from Next into Now",
          page.locator(".column[data-stage=next] .opp").count() == next_before - 1 and
          [o["stage"] for o in state(page)["opportunities"] if o["title"] == SSO] == ["now"])
    page.reload()
    page.wait_for_selector(".opp")
    check("known answer 4b: the move is still there after reload",
          page.locator(f'.column[data-stage=now] .opp[data-title="{SSO}"]').count() == 1)
    page.click("#dismiss-sample")
    check("the sample banner can be dismissed and stays dismissed",
          not page.is_visible("#notice-sample") and state(page)["seeded"] is False)
    context.close()

    # ---------- validation: add, duplicates ----------
    context, page = open_page()
    count = len(state(page)["opportunities"])
    page.click("#add-btn")
    page.click("#add-submit")
    check("known answer 5a: an empty title is rejected with a message and nothing is saved",
          page.inner_text("#add-title-error") != "" and len(state(page)["opportunities"]) == count and page.is_visible("#add-dialog"))
    page.fill("#add-title", " sso FOR  enterprise teams ")
    page.click("#add-submit")
    check("known answer 5b: a duplicate title (case and spacing ignored) is rejected, count unchanged",
          "already exists" in page.inner_text("#add-title-error") and len(state(page)["opportunities"]) == count)
    page.fill("#add-title", "x" * 81)
    page.click("#add-submit")
    check("a title of 81 characters is rejected", "80" in page.inner_text("#add-title-error") and len(state(page)["opportunities"]) == count)
    page.fill("#add-title", "  Shared   inbox ")
    page.fill("#add-effort", "0")
    page.click("#add-submit")
    page.wait_for_selector("#add-dialog", state="hidden")
    created = [o for o in state(page)["opportunities"] if o["title"] == "Shared inbox"]
    check("a valid new opportunity is added (title trimmed and collapsed, effort at least 0.5) and shown",
          len(created) == 1 and created[0]["effort"] == 0.5 and len(state(page)["opportunities"]) == count + 1
          and page.locator('.opp[data-title="Shared inbox"]').count() == 1)
    page.reload()
    page.wait_for_selector(".opp")
    check("the new opportunity is still there after reload", page.locator('.opp[data-title="Shared inbox"]').count() == 1)
    context.close()

    # ---------- validation: effort 0 and confidence 0 ----------
    context, page = open_page()
    page.click(f'.opp[data-title="{SSO}"] .card-open')
    page.wait_for_selector("#d-effort")
    page.fill("#d-effort", "0")
    page.press("#d-effort", "Tab")
    saved = [o for o in state(page)["opportunities"] if o["title"] == SSO][0]
    check("known answer 6a: effort 0 is clamped to 0.5 (field and saved value), score stays finite",
          page.input_value("#d-effort") == "0.5" and saved["effort"] == 0.5 and page.inner_text("#d-score") == "3,840.0",
          f"{page.input_value('#d-effort')} {saved['effort']} {page.inner_text('#d-score')}")
    page.evaluate("""() => { const c = document.querySelector('#d-confidence'); c.value = '0';
        c.dispatchEvent(new Event('input', {bubbles: true})); }""")
    saved = [o for o in state(page)["opportunities"] if o["title"] == SSO][0]
    check("known answer 6b: confidence 0 is clamped to the minimum of 10%",
          saved["confidence"] == 10 and page.inner_text("#d-confidence-out") == "10%", str(saved["confidence"]))
    context.close()

    # ---------- delete unlinks ----------
    context, page = open_page()
    st = state(page)
    unlinked = sum(1 for e in st["evidence"] if e["opportunityId"] is None)
    page.click(f'.opp[data-title="{SSO}"] .card-open')
    page.click("#d-delete")
    page.click("#confirm-ok")
    page.wait_for_selector(f'.opp[data-title="{SSO}"]', state="detached")
    after = state(page)
    check("deleting an opportunity asks first and unlinks its evidence instead of deleting it",
          len(after["opportunities"]) == len(st["opportunities"]) - 1 and len(after["evidence"]) == len(st["evidence"])
          and sum(1 for e in after["evidence"] if e["opportunityId"] is None) == unlinked + 2)
    context.close()

    # ---------- import / export, known answer 2 and 7 ----------
    context, page = open_page()
    page.set_input_files("#import-input", files=[file_of(workspace([
        opp(1, "Alpha", 100, 1, "next"), opp(2, "Beta", 900, 2, "later"), opp(3, "Gamma", 800, 6), opp(4, "Delta", 50, 8)]))])
    page.click("#nav-matrix")
    page.wait_for_selector("g.bubble")
    quads = page.eval_on_selector_all("g.bubble", "els => Object.fromEntries(els.map((e) => [e.dataset.title, e.dataset.quadrant]))")
    check("known answer 2: efforts [1,2,6,8] and values [100,900,800,50] give Fill-ins, Quick wins, Big bets, Money pits",
          quads == {"Alpha": "fill-ins", "Beta": "quick-wins", "Gamma": "big-bets", "Delta": "money-pits"}, str(quads))
    sub = page.inner_text("#chart-sub")
    check("known answer 2: the medians 4 (effort) and 450 (value) are shown", "median effort 4w" in sub and "median value 450" in sub, sub)
    check("import reports what it loaded", "Imported 4 opportunities" in page.inner_text("#toast"))
    page.click('g.bubble[data-title="Beta"]')
    page.click("#sel-move-now")
    check("Move to Now in the matrix selection card moves the opportunity",
          [o["stage"] for o in state(page)["opportunities"] if o["title"] == "Beta"] == ["now"])
    page.set_input_files("#import-input", files=[file_of(workspace([
        opp(1, "One", 100, 1), opp(2, "Two", 500, 2), opp(3, "Three", 900, 3)]))])
    page.wait_for_selector('g.bubble[data-title="Three"]')
    quads = page.eval_on_selector_all("g.bubble", "els => Object.fromEntries(els.map((e) => [e.dataset.title, e.dataset.quadrant]))")
    check("a point exactly on the split lines belongs to the lower left side",
          quads == {"One": "fill-ins", "Two": "fill-ins", "Three": "big-bets"}, str(quads))
    page.set_input_files("#import-input", files=[file_of(workspace([opp(1, "Solo", 100, 1)]))])
    page.wait_for_selector("#chart-empty", state="visible")
    check("fewer than 2 opportunities show an empty-state message instead of quadrants",
          page.locator("g.bubble").count() == 0 and "at least two" in page.inner_text("#chart-empty"))
    context.close()

    context, page = open_page()
    raw = page.evaluate("() => localStorage.getItem('signal.v1')")
    count = page.locator(".opp").count()
    page.set_input_files("#import-input", files=[file_of(workspace([opp(1, "Alpha", 100, 1)], version=2))])
    page.wait_for_function("document.querySelector('#toast').textContent.includes('Import failed')")
    check("known answer 7a: a version 2 file is rejected with a reason, data unchanged",
          "version" in page.inner_text("#toast") and page.evaluate("() => localStorage.getItem('signal.v1')") == raw
          and page.locator(".opp").count() == count)
    broken = opp(1, "Alpha", 100, 0)
    page.set_input_files("#import-input", files=[file_of(workspace([opp(2, "Beta", 100, 1), broken]))])
    page.wait_for_function("document.querySelector('#toast').textContent.includes('invalid effort')")
    check("known answer 7b: a malformed opportunity (effort 0) is rejected, data unchanged",
          page.evaluate("() => localStorage.getItem('signal.v1')") == raw and page.locator(".opp").count() == count)
    page.set_input_files("#import-input", files=[file_of("this is not json")])
    page.wait_for_function("document.querySelector('#toast').textContent.includes('not valid JSON')")
    check("a file that is not JSON is rejected, data unchanged",
          page.evaluate("() => localStorage.getItem('signal.v1')") == raw)
    context.close()

    # ---------- clear all, reset ----------
    context, page = open_page()
    start_errors = len(errors)
    page.click("#btn-clear")
    page.click("#confirm-ok")
    page.wait_for_selector("#empty-board", state="visible")
    st = state(page)
    check("Clear all empties the workspace and the board shows its empty state",
          st["opportunities"] == [] and st["evidence"] == [] and page.locator(".opp").count() == 0
          and "No opportunities yet" in page.inner_text("#empty-board") and page.inner_text("#count-board") == "0")
    page.click("#nav-matrix")
    matrix_msg = page.inner_text("#chart-empty") if page.is_visible("#chart-empty") else ""
    page.click("#nav-evidence")
    page.wait_for_selector("#empty-evidence")
    check("the empty matrix and empty evidence inbox render messages without errors",
          "at least two" in matrix_msg and "No signals yet" in page.inner_text("#empty-evidence") and len(errors) == start_errors)
    page.click("#btn-reset")
    page.click("#confirm-ok")
    page.click("#nav-board")
    page.wait_for_selector(".opp")
    check("Reset sample data restores the sample workspace and its banner",
          len(state(page)["opportunities"]) >= 9 and page.is_visible("#notice-sample"))
    context.close()

    # ---------- corrupt data, blocked storage, reduced motion ----------
    raw = '{"version":1,"opportunities":[oops'
    context, page = open_page(init=f"localStorage.setItem('signal.v1', {json.dumps(raw)})")
    check("known answer 8a: a corrupt saved string shows a calm notice with Start fresh",
          page.is_visible("#notice-broken") and "Saved data could not be read" in page.inner_text("#notice-broken")
          and page.is_visible("#start-fresh"))
    kept = page.evaluate("() => [localStorage.getItem('signal.v1.broken'), localStorage.getItem('signal.v1')]")
    check("known answer 8b: the raw string is kept under signal.v1.broken and not overwritten", kept == [raw, raw], str(kept))
    page.click("#start-fresh")
    check("Start fresh gives an empty workspace and still keeps the raw copy",
          not page.is_visible("#notice-broken") and page.is_visible("#empty-board") and
          page.evaluate("() => localStorage.getItem('signal.v1.broken')") == raw and state(page)["opportunities"] == [])
    context.close()

    context, page = open_page(init="localStorage.setItem('signal.v1', JSON.stringify({version: 2, opportunities: []}))")
    check("saved data of an unknown version is treated as unreadable, not overwritten",
          page.is_visible("#notice-broken") and json.loads(page.evaluate("() => localStorage.getItem('signal.v1')"))["version"] == 2)
    context.close()

    context, page = open_page(init="Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); }")
    page.locator(f'.opp[data-title="{SSO}"] select.move').select_option(label="Now")
    page.wait_for_selector(f'.column[data-stage=now] .opp[data-title="{SSO}"]')
    check("blocked storage: the app still works and says changes won't be saved",
          page.is_visible("#notice-storage") and "Changes won't be saved in this browser" in page.inner_text("#notice-storage"))
    context.close()

    context, page = open_page(motion="reduce")
    duration = page.evaluate("() => parseFloat(getComputedStyle(document.querySelector('.opp')).animationDuration)")
    check("prefers-reduced-motion switches animations off", duration <= 0.001, str(duration))
    context.close()

    # ---------- mobile ----------
    context, page = open_page(width=390, height=844)
    check("at 390 px there is no sidebar and a bottom tab bar with Board, Matrix, Evidence, More",
          not page.is_visible("#sidebar") and page.locator("#tabbar .tab").count() == 4 and page.is_visible("#tabbar"))
    check("at 390 px only the selected column is shown, chosen with the segmented switch",
          page.locator(".column:visible").count() == 1)
    page.click('#stage-switch button[data-stage="next"]')
    check("the segmented switch shows the Next column", page.is_visible(f'.opp[data-title="{SSO}"]')
          and page.get_attribute('#stage-switch button[data-stage="next"]', "aria-pressed") == "true")
    head = page.evaluate("""() => { const t = document.querySelector('.topbar-title'), s = document.querySelector('#page-sub').getBoundingClientRect();
        return {hidden: getComputedStyle(document.querySelector('#view-switch')).display === 'none', clipped: t.scrollWidth - t.clientWidth, right: Math.round(s.right), width: innerWidth}; }""")
    check("at 390 px the header shows the title and count in full, and the view switch gives way to the tab bar",
          head["hidden"] and head["clipped"] <= 0 and head["right"] <= head["width"] - 8, str(head))
    shot(page, "app-board-390.png")
    quality(page, "board at 390", False)
    page.click(f'.opp[data-title="{SSO}"] .card-open')
    page.wait_for_selector("#sheet[open] #d-score")
    check("the detail opens as a modal bottom sheet", page.evaluate("() => document.querySelector('#sheet').matches(':modal')")
          and page.inner_text("#d-score") == "640.0")
    shot(page, "app-sheet-390.png")
    quality(page, "open bottom sheet at 390", False)
    page.click('#sheet .stage-btns button[data-stage="later"]')
    check("stage buttons in the sheet move the card and keep aria-pressed",
          page.get_attribute('#sheet .stage-btns button[data-stage="later"]', "aria-pressed") == "true"
          and [o["stage"] for o in state(page)["opportunities"] if o["title"] == SSO] == ["later"])
    page.keyboard.press("Escape")
    page.wait_for_function("!document.querySelector('#sheet').open")
    check("Escape closes the bottom sheet", not page.evaluate("() => document.querySelector('#sheet').open"))
    page.click("#tab-matrix")
    page.wait_for_selector("g.bubble")
    quality(page, "matrix at 390", False)
    page.click("#tab-evidence")
    page.wait_for_selector(".ev-card")
    first = page.evaluate("""() => { const f = document.querySelector('#filter-all').getBoundingClientRect(), c = document.querySelector('.ev-card').getBoundingClientRect();
        return {chips: Math.round(f.bottom), card: Math.round(c.top), quote: Math.round(c.bottom), height: innerHeight, form: document.querySelector('#ev-quote').getClientRects().length}; }""")
    check("at 390 px the evidence stream leads: filter chips and the first quote are in the first screen, the form is collapsed",
          first["chips"] < 420 and first["card"] < first["height"] - 200 and first["quote"] < first["height"] - 56 and first["form"] == 0, str(first))
    shot(page, "app-evidence-390.png")
    page.click("#capture-toggle")
    check("the compact Capture a signal entry expands to the form on tap",
          page.is_visible("#ev-quote") and page.get_attribute("#capture-toggle", "aria-expanded") == "true")
    small = page.evaluate(SMALL)
    check("all tap targets are at least 44 x 44 px: expanded capture form at 390", not small, str(small[:6]))
    page.click("#capture-toggle")
    quality(page, "evidence at 390", False)
    unlinked = sum(1 for e in state(page)["evidence"] if e["opportunityId"] is None)
    check("the Evidence tab shows the unlinked count as a badge", page.inner_text("#tab-badge") == str(unlinked), str(unlinked))
    page.click("#tab-more")
    page.wait_for_selector("#more-dialog[open]")
    small = page.evaluate(SMALL)
    check("all tap targets are at least 44 x 44 px: More sheet at 390", not small, str(small[:6]))
    with page.expect_download() as download:
        page.click("#more-export")
    today = page.evaluate(LOCAL_DATE)
    exported = json.loads(pathlib.Path(download.value.path()).read_text())
    check("Export downloads signal-export-YYYY-MM-DD.json (local date) with a version 1 workspace",
          download.value.suggested_filename == f"signal-export-{today}.json" and exported["version"] == 1
          and len(exported["opportunities"]) >= 9)
    long_title = "W" * 80
    page.click("#tab-board")
    page.click("#add-btn")
    page.fill("#add-title", long_title)
    small = page.evaluate(SMALL)
    check("all tap targets are at least 44 x 44 px: add dialog at 390", not small, str(small[:6]))
    page.click("#add-submit")
    page.wait_for_selector("#add-dialog", state="hidden")
    card = page.locator(f'.opp[data-title="{long_title}"]')
    card.wait_for()
    fit = card.evaluate("""(el) => { const c = el.getBoundingClientRect(), t = el.querySelector('.card-open').getBoundingClientRect();
        return {inside: t.right <= c.right + .5 && t.left >= c.left - .5, scroll: el.scrollWidth - el.clientWidth,
                page: document.documentElement.scrollWidth - window.innerWidth}; }""")
    check("an 80-character title does not overflow its card or the page",
          fit["inside"] and fit["scroll"] <= 0 and fit["page"] <= 0, str(fit))
    page.click("#tab-matrix")
    page.wait_for_selector("g.bubble")
    check("an 80-character title does not overflow the matrix table at 390",
          page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth") <= 0)
    context.close()

    # ---------- service worker and offline ----------
    sw_text = context_request = None
    context, page = open_page(hash="#evidence", init="caches.open('signal-old').then((c) => c.put('/old', new Response('old')))")
    sw_text = context.request.get(app + "sw.js?cb=" + os.environ.get("SIGNAL_CB", "1")).text()
    version = re.search(r'VERSION = "([^"]+)"', sw_text).group(1)
    page.evaluate("() => navigator.serviceWorker.ready.then(() => true)")
    cache = page.evaluate("""async (v) => {
        const keys = await caches.keys(), c = await caches.open(v);
        return {keys, urls: (await c.keys()).map((r) => r.url)}; }""", version)
    needed = [app + "index.html", app + "app.js", app + "style.css", base_url + "assets/tokens.css",
              base_url + "assets/fonts/inter.woff2", base_url + "assets/fonts/newsreader.woff2",
              base_url + "assets/fonts/newsreader-italic.woff2"]
    check("the versioned cache holds the app files, tokens.css and the fonts",
          all(u in cache["urls"] for u in needed), str([u for u in needed if u not in cache["urls"]]))
    check("old caches are removed when the worker activates", cache["keys"] == [version], str(cache["keys"]))
    errors_before = len(errors)
    cut = lambda route: route.abort("internetdisconnected")
    context.route("**/*", cut)
    context.set_offline(True)
    page.reload()
    page.wait_for_selector(".ev-card")
    offline = page.evaluate("""async () => {
        await document.fonts.ready;
        const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '') + ' ' + f.style);
        return {loaded, background: getComputedStyle(document.body).backgroundColor,
                title: getComputedStyle(document.querySelector('h1')).fontFamily, cards: document.querySelectorAll('.ev-card').length}; }""")
    check("offline reload shows the app with its saved data", offline["cards"] >= 14, str(offline))
    check("offline reload keeps the self-hosted fonts and the styles",
          {"Inter normal", "Newsreader normal", "Newsreader italic"} <= set(offline["loaded"])
          and offline["background"] == "rgb(247, 246, 242)" and "Newsreader" in offline["title"], str(offline))
    del errors[errors_before:]
    context.unroute("**/*", cut)
    context.set_offline(False)
    context.close()

    # ---------- whole run ----------
    check("screenshots of the app screens were saved to tests/.out",
          all((OUT / n).exists() and (OUT / n).stat().st_size > 2000 for n in SHOTS), str([n for n in SHOTS if not (OUT / n).exists()]))
    check("no console errors or page errors during the run", not errors, str(errors[:5]))
    check("no request leaves the site's own origin", not foreign, str(foreign[:5]))
