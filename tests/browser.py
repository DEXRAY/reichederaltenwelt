"""Browser checks for the self-contained export (Python Playwright + Chromium)."""
import json
import shutil
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
URL = "http://127.0.0.1:4123/standalone.html"
SAVE = "reiche-der-alten-welt-1"


def click(frame, action):
    frame.locator(f'[data-do="{action}"]:visible').first.click()


def command(frame, kind):
    frame.locator(f'[data-do="cmd"]:visible[data-key*="{kind}"]').first.click()


def state(page):
    return json.loads(page.evaluate("key => localStorage.getItem(key)", SAVE))


def load_state(page, g):
    page.evaluate("([key,data]) => localStorage.setItem(key,data)", [SAVE, json.dumps(g)])
    page.reload()
    click(page, "resume")


def place(frame, key=None):
    if key is not None:
        frame.locator(f'.map [data-do=pick][data-key="{key}"]').click()
    else:
        click(frame, "pick")
    click(frame, "pick")
    command(frame, "place")


def choose_map(page, name="Standardkarte"):
    # The map of the start page depends on the time, scenarios with fixed places need a known one.
    click(page, "map")
    page.locator(".map-examples button", has_text=name).click()
    click(page, "apply-map")
    expect(page.locator(".workshop")).to_have_count(0)


def begin(page, keys):
    choose_map(page)
    # Pin only the first seat so later action scenarios are reproducible.
    page.locator("#app").evaluate("el => { const w=el.ownerDocument.defaultView; const original=w.Math.random; w.Math.random=()=>{w.Math.random=original;return 0} }")
    click(page,"start")
    # The overview is open during the founding, when no hero stands on the map yet.
    click(page, "menu")
    page.locator("dialog [data-do=overview]").click()
    expect(page.locator("dialog .realms tbody tr")).not_to_have_count(0)
    click(page, "close")
    for key in keys:
        place(page,key)


def market(frame):
    race = frame.locator('[data-race="0"]')
    race.select_option(label="Schattenelfen")
    assert "+2" in frame.locator("#mana-0").inner_text()
    assert frame.locator('#mana-0 [title="Schattenmana"]').count() == 1
    assert "Schattenzauber" in frame.locator("#race-0").inner_text()
    race.select_option(label="Menschen")
    for label in ["Kampfkraft","Ruhm","Stadt","Metropole"]:
        assert frame.locator(f'#race-0 [title="{label}"]').count()
    for label in ["Lichtmana","Naturmana","Arkanmana"]:
        assert frame.locator(f'#mana-0 [title="{label}"]').count()
    click(frame,"heraldry")
    frame.locator('[data-choice=color][value="1"]').click()
    frame.locator('[data-choice=emblem][value="5"]').click()
    click(frame,"apply-shield")
    begin(frame, ["-5,-5","5,5","5,-5","-5,5"])
    amounts = frame.locator(".stock .amount")
    assert frame.locator(".stock-value small").all_text_contents() == ["/9"] * 5 + ["/5"] * 3
    before = list(map(int, amounts.all_text_contents()))
    assert all(1 <= n <= 4 for n in before[:5]) and 4 <= sum(before[5:]) <= 7
    assert 9 <= sum(before) <= 12
    assert [el.get_attribute("title") for el in amounts.all()[5:]] == ["Lichtmana","Naturmana","Arkanmana"]
    click(frame, "trade")
    goods = ["wood", "stone", "food", "ore", "gold"]
    stock = dict(zip(goods, before))
    give = max(stock, key=stock.get)
    take = min((key for key in goods if key != give), key=stock.get)
    assert frame.locator("[name=give]").input_value() == give
    assert frame.locator("[name=take]").input_value() == take
    assert frame.locator("#deal button").is_disabled() == (stock[give] < 4)
    click(frame, "close")


def exchange(frame):
    amounts = frame.locator(".stock .amount")
    before = list(map(int, amounts.all_text_contents()))
    click(frame, "trade")
    frame.locator('[name="give"]').select_option("wood")
    frame.locator('[name="take"]').select_option("wood")
    assert frame.locator("#deal button").is_disabled()
    frame.locator('[name="take"]').select_option("ore")
    frame.get_by_role("button", name="Tauschen").click()
    assert frame.locator("#modal-heading").inner_text() == "Handel abgeschlossen"
    before[0] -= 4
    before[3] += 1
    assert list(map(int, amounts.all_text_contents())) == before
    click(frame, "close")
    assert frame.locator('[data-do="trade"]').is_disabled()


def attack_target_order(page):
    original = state(page)
    g = state(page)
    hero, rival = g["players"]
    for cell in g["cells"]:
        cell.update(type="wood", roll=5, rank=None, theme=None)
    hero["pos"] = g["vertices"][rival["home"]]["cells"][0]
    hero["army"] = [4, 0, 0, 0]
    dragon, ruin, rival["pos"] = sorted(g["cells"][hero["pos"]]["near"])[:3]
    g["cells"][dragon].update(type="dragon", roll=None)
    g["cells"][ruin].update(type="ruin", rank=1, theme="goblins", roll=None)
    load_state(page, g)
    click(page, "move")
    rows = page.locator(".hero-panel .row")
    odds = rows.locator(".odds").all_inner_texts()
    chances = [float(text.split()[1].replace(",", ".")) for text in odds]
    assert len(chances) == 4 and len(set(chances)) >= 3, odds
    assert chances == sorted(chances, reverse=True), odds
    assert rows.last.locator("button").get_attribute("data-key") == str(dragon)
    rows.first.locator("button").click()
    assert page.locator(".forecast .odds").inner_text() == odds[0]

    rival["pos"] = g["vertices"][hero["home"]]["cells"][0]
    load_state(page, g)
    click(page, "move")
    assert rows.count() == 4
    assert page.locator(".hero-panel h3").all_inner_texts()[-1].lower() == "außer reichweite"
    # A distant rival shows both odds and the reach instead of a dead attack button.
    assert "Siegchance" in rows.last.inner_text() and "Gegenangriff" in rows.last.inner_text()
    assert rows.last.locator("button").get_attribute("data-do") == "range"
    # Scrolling the target list must not move the ornamental corners of the frame.
    corners = page.locator(".side > .corner")
    placed = [corners.nth(i).bounding_box() for i in range(4)]
    body = page.locator(".side-body")
    assert body.evaluate("el => { el.scrollTop = el.scrollHeight; return el.scrollTop }") > 0
    assert [corners.nth(i).bounding_box() for i in range(4)] == placed
    load_state(page, original)


def rule_hints(page):
    original, viewport = state(page), page.viewport_size
    opened = page.locator(".rule-text:popover-open")
    for width in (1280, 320):
        page.set_viewport_size({"width": width, "height": 680})
        load_state(page, original)
        click(page, "spell")
        mark = page.locator("dialog .rule-mark")
        assert mark.count() == 1 and opened.count() == 0
        # Resting on the symbol shows the rule, leaving hides it again.
        mark.hover()
        expect(opened).to_contain_text("Stufe II benötigt")
        page.wait_for_function("document.querySelector('.rule-text:popover-open').style.left")
        box = opened.bounding_box()
        assert box["x"] >= 0 and box["x"] + box["width"] <= width and box["y"] + box["height"] <= 680, box
        page.locator("dialog h2").hover()
        expect(opened).to_have_count(0)
        # A click keeps it open. Escape then closes the rule, not the dialog below.
        mark.click()
        page.locator("dialog h2").hover()
        expect(opened).to_have_count(1)
        page.keyboard.press("Escape")
        expect(opened).to_have_count(0)
        assert page.locator("dialog").is_visible()
        mark.focus()
        page.keyboard.press("Enter")
        expect(opened).to_have_count(1)
        page.keyboard.press("Enter")
        expect(opened).to_have_count(0)
        page.locator("dialog [data-do=close]").first.click()
        click(page, "move")
        page.locator(".hero-panel .rule-mark").first.click()
        expect(opened).to_have_count(1)
        page.keyboard.press("Escape")
        expect(opened).to_have_count(0)
        assert page.locator(".hero-panel").is_visible()
        page.keyboard.press("Escape")
        expect(page.locator(".hero-panel")).to_have_count(0)
        click(page, "spell")
        # A missing tower is named once per spell, not again below every button.
        rows = page.locator("dialog .spell-list .row")
        for i in range(rows.count()):
            assert rows.nth(i).inner_text().count("Magierturm") <= 1
        click(page, "close")
    page.set_viewport_size(viewport)
    load_state(page, original)


def rival_odds(page):
    original = state(page)
    g = state(page)
    hero, rival = g["players"]
    for cell in g["cells"]:
        cell.update(type="wood", roll=5, rank=None, theme=None)
    home = g["vertices"][hero["home"]]["cells"]
    hero.update(pos=home[0], army=[1, 0, 0, 0])
    rival.update(name="Boran <I>", pos=home[1], army=[0, 0, 6, 0])
    load_state(page, g)
    # The same rating appears on the map, in the table and in the report.
    assert page.locator('.map use[href="#rating-weak"]').count() == 1
    assert "5 / 95\xa0%" in page.locator("#comparison-body .col-duel .duel-cell").inner_text()
    lines = [text.replace("\xa0", " ") for text in page.locator(".dispatch .bad").all_inner_texts()]
    assert any("Boran <I> erreicht deinen Helden · Siegchance 95 %" in text for text in lines), lines
    assert any("kann deine Hauptstadt belagern" in text for text in lines), lines
    assert "Gefahr" in page.locator(".dispatch > button").inner_text()
    # Far away the tile leads with the hero, and the reach can be drawn on the map.
    far = max(g["cells"], key=lambda c: abs(c["x"] - g["cells"][home[0]]["x"]) + abs(c["y"] - g["cells"][home[0]]["y"]))
    rival["pos"] = far["id"]
    load_state(page, g)
    assert "Gefahr" not in page.locator(".dispatch > button").inner_text()
    page.locator(f'.map [data-do=cell][data-key="{far["id"]}"]').click()
    dialog = page.locator("dialog")
    assert dialog.locator("h2").inner_text().lower() == "held von boran <i>"
    assert "Gefährlicher Gegner" in dialog.locator(".duel").inner_text()
    dialog.locator("[data-do=range]").click()
    expect(dialog).not_to_be_visible()
    reach = page.evaluate("g => World.reach(g, {...g.players[1], used: []}).length", g)
    assert page.locator(".map .danger-zone").count() == reach > 3
    page.keyboard.press("Escape")
    assert not page.locator(".map .danger-zone").count()
    # Buttons tell what is missing but still open their dialogs.
    hero["bag"].update(wood=0, stone=1, food=0, gold=0, ore=0)
    load_state(page, g)
    road = page.locator(".main-actions [data-do=road]")
    assert road.locator('.lack .amount').get_attribute("aria-label") == "1 Holz"
    assert road.is_enabled() and not page.locator(".main-actions [data-do=move] .lack").count()
    hero["bag"].update(wood=1)
    load_state(page, g)
    assert not road.locator(".lack").count()
    load_state(page, original)


def map_camera(page):
    page.set_viewport_size({"width": 1280, "height": 720})
    atlas, board = page.locator(".atlas"), page.locator(".map")
    frame = atlas.bounding_box()
    x, y = frame["x"] + frame["width"] / 2, frame["y"] + frame["height"] / 2
    settled = "() => !document.querySelector('.map').style.willChange"
    whole = board.bounding_box()
    # A plain drag over the whole map moves nothing, the wheel zooms to the pointer.
    under = "([x, y]) => document.elementFromPoint(x, y).closest('[data-do]')?.dataset.key"
    # The middle of a tile, two of eleven columns to the right of the center.
    aim = x + whole["width"] * 2 / 11
    tile = page.evaluate(under, [aim, y])
    page.mouse.move(aim, y)
    for _ in range(3):
        page.mouse.wheel(0, -300)
    page.wait_for_timeout(50)
    page.wait_for_function(settled)
    enlarged = board.bounding_box()
    assert enlarged["width"] > whole["width"] * 2.5
    assert page.evaluate(under, [aim, y]) == tile
    # Dragging moves the map without opening the tile below, a click still does.
    page.mouse.down()
    page.mouse.move(aim - 50, y - 30, steps=4)
    page.wait_for_timeout(80)
    page.mouse.up()
    page.wait_for_function(settled)
    moved = board.bounding_box()
    assert abs(moved["x"] - enlarged["x"] + 50) < 2, (moved, enlarged)
    assert not page.locator("dialog").is_visible()
    page.wait_for_timeout(60)
    page.mouse.click(x, y)
    expect(page.locator("dialog")).to_be_visible()
    click(page, "close")
    # Another view of the same turn keeps the section, far drags never lose the map.
    click(page, "move")
    assert abs(board.bounding_box()["x"] - moved["x"]) < 1
    page.keyboard.press("Escape")
    for _ in range(8):
        page.keyboard.press("ArrowLeft")
    page.wait_for_function(settled)
    assert 0 <= board.bounding_box()["x"] - frame["x"] <= 21
    page.keyboard.press("0")
    page.wait_for_function(settled)
    assert board.bounding_box() == whole
    page.keyboard.press("+")
    expect(atlas).to_have_class("atlas zoomed")
    page.keyboard.press("0")
    # The small map of a settlement leads to its place.
    click(page, "build")
    town = page.locator("dialog [data-do=locate]").first
    key = town.get_attribute("data-key")
    town.click()
    expect(page.locator(".map .pulse")).to_have_count(1)
    page.wait_for_function(settled)
    expect(page.locator(f'.map [data-do=town][data-key="{key}"]')).to_be_in_viewport()
    click(page, "zoom-all")
    page.wait_for_function(settled)


def touch_map(browser, html, game):
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.route(URL, lambda route: route.fulfill(body=html, content_type="text/html"))
    page.goto(URL)
    load_state(page, game)
    atlas, board, field = page.locator(".atlas"), page.locator(".map"), page.locator(".field")
    # The map comes first, the panels below wait folded, and every button is big enough for a finger.
    assert page.locator("#comparison-body").is_hidden()
    above = page.locator(".dispatch > button").bounding_box()
    assert above["y"] < page.locator(".main-actions").bounding_box()["y"] < page.locator(".dispatch .supply").bounding_box()["y"]
    whole, side = board.bounding_box(), page.locator(".side").bounding_box()
    assert whole["y"] + whole["height"] <= side["y"] + 1
    expect(page.locator(".main-actions [data-do=research]")).to_be_in_viewport(ratio=1)
    for button in page.locator(".actions button, .dispatch > button, .dock-head button:visible, .map-controls button:visible, nav button:visible").all():
        box = button.bounding_box()
        assert min(box["width"], box["height"]) >= 41.9, (button.get_attribute("data-do"), box)
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    touch = page.context.new_cdp_session(page)

    def fingers(kind, *points):
        touch.send("Input.dispatchTouchEvent", dict(type=kind, touchPoints=[dict(x=x, y=y, id=i) for i, (x, y) in enumerate(points)]))
        page.wait_for_timeout(20)

    settled = "() => !document.querySelector('.map').style.willChange"
    fingers("touchStart", (170, 280), (210, 280))
    for spread in (30, 40, 50, 60):
        fingers("touchMove", (190 - spread, 280), (190 + spread, 280))
    fingers("touchEnd")
    page.wait_for_function(settled)
    pinched = board.bounding_box()
    assert 2.8 < pinched["width"] / whole["width"] < 3.2, pinched
    assert field.evaluate("el => el.scrollTop") == 0 and page.evaluate("visualViewport.scale") == 1
    # Then one finger moves the enlarged map instead of scrolling the page, and a tap opens a tile.
    fingers("touchStart", (190, 280))
    for y in (260, 240, 220):
        fingers("touchMove", (190, y))
    page.wait_for_timeout(80)
    fingers("touchEnd")
    page.wait_for_function(settled)
    assert abs(pinched["y"] - board.bounding_box()["y"] - 60) < 3
    assert field.evaluate("el => el.scrollTop") == 0
    assert not page.locator("dialog").is_visible()
    page.wait_for_timeout(60)
    page.touchscreen.tap(190, 300)
    expect(page.locator("dialog")).to_be_visible()
    click(page, "close")
    click(page, "zoom-all")
    page.wait_for_function(settled)
    # With the whole map in view a finger scrolls down to the rest of the actions.
    fingers("touchStart", (190, 320))
    for y in (290, 250, 200, 150):
        fingers("touchMove", (190, y))
    fingers("touchEnd")
    page.wait_for_timeout(300)
    assert field.evaluate("el => el.scrollTop") > 20
    assert not errors, errors
    page.close()


def field_blockade(page):
    original = state(page)
    g = state(page)
    farmer, rival = g["players"]
    home = g["vertices"][farmer["home"]]
    home["town"]["build"] = ["farm"]
    rival["pos"], farmer["pos"] = home["cells"][:2]
    for cell in g["cells"]:
        if cell.get("roll"):
            cell["roll"] = 12
    field = g["cells"][rival["pos"]]
    field.update(type="food", roll=2, rank=None, theme=None)
    load_state(page, g)
    tile = page.locator(f'.map [data-do=cell][data-key="{field["id"]}"]')
    assert "Ertrag blockiert" in tile.get_attribute("aria-label")
    assert page.locator('.map use[href="#no-yield"]').count() == tile.locator('use[href="#no-yield"]').count() == 1
    # Heroes show the coat of arms of their player and keep their size above a settlement.
    heroes = page.locator(".map .hero")
    assert heroes.count() == 2
    assert len({hero.locator("path").last.get_attribute("d") for hero in heroes.all()}) == 2
    assert len({hero.get_attribute("transform").split("scale")[1] for hero in heroes.all()}) == 1
    tile.click()
    assert "Dein Ertrag · 0 je Treffer" in page.locator("dialog").inner_text()
    click(page, "close")
    page.evaluate("Math.random = () => 0")
    for _ in range(2):
        click(page, "pass")
        command(page, "pass")
        click(page, "ready")
    assert "3 Nahrung entgangen" in page.locator(".dispatch .receipts").inner_text()
    click(page, "dispatch")
    log = page.locator("dialog .sources").inner_text()
    assert "Bauernhof" in log and "3 Nahrung entgangen" in log
    assert "blockiert durch " + rival["name"] in log
    click(page, "close")
    assert state(page)["players"][0]["income"]["food"] == 1
    load_state(page, original)


def turns(page):
    assert [(p["color"],p["emblem"]) for p in state(page)["players"]] == [(1,5),(0,1)]
    # Give both players known production fields for the subsequent economic tests.
    g = state(page)
    for player in g["players"]:
        player["bag"].update(wood=4,stone=3,food=5,ore=2,gold=3,red=0,blue=0,dark=0)
        for key, v in g["vertices"].items():
            if v.get("town",{}).get("owner") == player["id"]:
                for i, cell in enumerate(v["cells"]):
                    g["cells"][cell].update(type=["wood","food","stone"][i] if key==player["home"] else "ore",
                                             roll=5+i,rank=None,theme=None)
    g["players"][0]["bag"]["wood"] = 5
    load_state(page, g)
    exchange(page)
    assert not page.locator('[data-do="harvest"]').count()
    assert state(page)["players"][0]["bag"]["wood"] == 1
    assert state(page)["players"][0]["ap"] == 2
    click(page, "road")
    click(page, "pick")
    command(page, "road")
    page.reload()
    click(page, "resume")
    assert state(page)["active"] == 0
    assert state(page)["players"][0]["ap"] == 1
    assert page.locator('.main-actions [data-do=road]').is_disabled()
    click(page, "build")
    assert not page.locator('dialog [data-do=road]').count()
    click(page, "close")
    click(page, "recruit")
    assert "schwächt 1 Miliz um 10" in page.locator("dialog").inner_text()
    assert " %" not in page.locator("dialog").inner_text()
    assert "Speerträger" not in page.locator("dialog").inner_text()
    assert "+5 bei Verteidigung" in page.locator("dialog").inner_text()
    assert "schwächt 1 Bogenschützen um 20 oder 1 Miliz um 10" in page.locator("dialog").inner_text()
    assert page.locator(".recruitment select:disabled").count() == 3
    assert "grayscale" in page.locator(".recruitment select:disabled").first.evaluate("s=>getComputedStyle(s.closest('.row')).filter")
    assert page.locator(".recruitment [data-do=cmd]").is_disabled()
    assert "Magierturm" in page.locator(".recruitment").inner_text()
    page.locator('[data-unit="0"]').select_option("1")
    command(page, "recruit")
    # Recruiting is free, so the turn goes on.
    assert state(page)["active"] == 0 and state(page)["players"][0]["ap"] == 1
    click(page, "pass")
    command(page, "pass")
    assert page.locator(".curtain h2").inner_text() == "Spieler 2"
    assert "Straßennetz" not in page.locator(".ranking").inner_text()
    click(page, "ready")
    before = state(page)
    click(page, "trade")
    page.locator('[name="partner"]').select_option("0")
    page.locator('[name="give"]').select_option("wood")
    page.locator('[name="take"]').select_option("gold")
    page.locator("#deal button").click()
    page.get_by_role("button", name="Ablehnen").click()
    assert state(page) == before
    click(page, "trade")
    page.locator('[name="partner"]').select_option("0")
    assert page.locator("[name=give]").input_value() == "food"
    assert page.locator("[name=take]").input_value() == "ore"
    page.select_option("[name=give]", "wood")
    page.select_option("[name=take]", "gold")
    page.locator("#deal button").click()
    command(page, "trade")
    after = state(page)
    for i, delta in enumerate([1, -1]):
        prev = before["players"][i]["bag"]
        bag = after["players"][i]["bag"]
        assert bag["wood"] == prev["wood"] + delta and bag["gold"] == prev["gold"] - delta
    click(page, "close")
    # A seventh unit is the first one to need food.
    after["players"][1]["army"][0] = 6
    after["players"][1]["bag"]["food"] = 0
    load_state(page, after)
    click(page, "recruit")
    page.locator('[data-unit="0"]').select_option("1")
    command(page, "recruit")
    assert page.locator("#modal-heading").inner_text() == "Nahrung knapp"
    assert state(page) == after
    click(page, "confirm")
    warning = page.locator(".side .hunger")
    assert "verhungert 1\xa0×\xa0Miliz" in warning.inner_text()
    assert warning.locator(".ration").get_attribute("aria-label") == "0 von 1 Nahrung"
    assert "7 × Miliz" in page.locator(".profile").inner_text()
    click(page, "pass")
    command(page, "pass")
    click(page, "confirm")
    assert sum(state(page)["players"][1]["army"]) == 6
    assert state(page)["round"] == 2
    click(page, "ready")


def economy(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p["race"] = 4
    p["bag"].update(wood=7, gold=6, food=6, red=2, blue=2, dark=4)
    town = g["vertices"][p["home"]]["town"]
    town.update(level=3, tower=2, build=["barracks", "tower", "market"])
    second = next(v for v in g["vertices"].values() if not v.get("town"))
    second["town"] = dict(level=2, tower=2, owner=p["id"], build=["tower"])
    load_state(page, g)
    click(page, "spell")
    assert page.locator("dialog h3").inner_text() == "Schatten · Magierturm II"
    click(page, "close")
    click(page, "build")
    home = page.locator('.build-entry').filter(has=page.locator(f'[data-do=building][data-key="{p["home"]}"]'))
    assert "Magierturm II" in home.inner_text()
    assert home.locator(".slots").inner_text() == "1 von 4 Bauplätzen frei"
    assert not home.locator('[data-key*=upgrade]').count()
    home.locator('[data-do=building]').click()
    assert page.locator("#modal-heading").inner_text() == "Gebäude"
    page.locator('dialog [data-do=build]').click()
    assert home.locator('[data-do=building]').evaluate("e => document.activeElement === e")
    home.locator('[data-do=building]').click()
    assert "Bereits in dieser Siedlung" in page.locator(".locked-buildings").inner_text()
    assert "Schmiede" not in page.locator("dialog .stack").inner_text()
    assert "Stall" in page.locator(".locked-buildings").inner_text()
    assert "Schießplatz" in page.locator("dialog .stack").inner_text()
    command(page, "market")
    assert state(page)["vertices"][p["home"]]["town"]["build"].count("market") == 2
    click(page, "trade")
    page.select_option("[name=give]", "wood")
    page.select_option("[name=take]", "gold")
    page.locator('[name="receive"]').select_option("3")
    assert page.locator("#deal button").is_disabled()
    page.locator('[name="give2"]').select_option("food")
    page.locator('[name="take2"]').select_option("ore")
    assert "Holz 6 → 0" in page.locator(".quote").inner_text()
    page.get_by_role("button", name="Tauschen").click()
    after = state(page)["players"][0]
    assert after["ap"] == 1
    assert [after["bag"][k] for k in ["wood", "gold", "food", "ore"]] == [0, 7, 3, p["bag"]["ore"] + 1]
    click(page, "close")
    click(page, "recruit")
    assert page.locator('dialog .balance [title="Schattenmana"]').count() == 1
    assert page.locator('dialog .balance .amount').count() == 4
    mage = page.locator(".recruitment .row").filter(has=page.locator('[data-unit="3"]'))
    assert "Nachtweber (Kampfmagier)" in mage.inner_text()
    assert "+10 Stärke gegen Monster" in mage.inner_text()
    assert "gegen Miliz" not in mage.inner_text()
    militia = page.locator(".recruitment .row").filter(has=page.locator('[data-unit="0"]'))
    assert "gegen Kampfmagier" not in militia.inner_text()
    assert "undefined" not in page.locator("dialog").inner_text()
    page.locator('[data-unit="3"]').select_option("2")
    assert page.locator('.recruitment footer [title="Schattenmana"]').inner_text() == "2"
    command(page, "recruit")
    recruited = state(page)["players"][0]
    assert recruited["army"][3] == 2
    assert [recruited["bag"][k] for k in ["gold", "red", "blue", "dark"]] == [3, 2, 2, 2]
    assert any("2 × Nachtweber" in row["text"] for row in state(page)["history"][-2:])
    load_state(page, original)


def trade_defaults(page):
    original = state(page)
    g = state(page)
    bag = g["players"][0]["bag"]
    for amounts, give, take in [
        ([2, 0, 3, 5, 9], "gold", "stone"),
        ([1, 7, 7, 1, 2], "stone", "wood"),
        ([4, 4, 4, 4, 4], "wood", "stone"),
    ]:
        bag.update(zip(["wood", "stone", "food", "ore", "gold"], amounts))
        bag.update(white=20, blue=0)
        load_state(page, g)
        click(page, "trade")
        for partner in ("market", "1"):
            page.select_option("[name=partner]", partner)
            assert page.locator("[name=give]").input_value() == give
            assert page.locator("[name=take]").input_value() == take
        click(page, "close")
        assert state(page) == g
    load_state(page, original)


def market_three(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p["bag"].update(wood=3, stone=2, food=4, ore=0, gold=0)
    g["vertices"][p["home"]]["town"].update(level=3, build=["market"]*3)
    load_state(page, g)
    page.set_viewport_size({"width":360,"height":740})
    click(page, "trade")
    assert page.locator("[name=give]").input_value() == "food"
    assert page.locator("[name=take]").input_value() == "ore"
    page.select_option("[name=give]", "wood")
    page.select_option("[name=take]", "gold")
    page.select_option('[name=receive]', "3")
    for suffix, key in zip(["","1","2"], ["stone","food","stone"]):
        page.select_option(f'[name=second{suffix}]',key)
    page.select_option('[name=take1]',"ore")
    assert page.locator(".pairs").evaluate("el=>el.scrollWidth <= el.clientWidth+1")
    page.locator("#deal button").click()
    bag=state(page)["players"][0]["bag"]
    assert [bag[k] for k in ("wood","stone","food","ore","gold")] == [0,0,3,1,2]
    page.set_viewport_size({"width":1280,"height":720})
    load_state(page,original)


def mixed_recruitment_and_movement(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p["bag"].update(food=8, wood=3, ore=2, gold=3)
    p["army"] = [6, 0, 0, 0]
    g["vertices"][p["home"]]["town"].update(level=3, build=["barracks", "range", "forge", "stable"])
    load_state(page, g)
    page.set_viewport_size({"width": 360, "height": 740})
    assert page.locator(".stock").evaluate("el => el.scrollWidth <= el.clientWidth")
    click(page, "recruit")
    hire = page.locator(".recruitment footer button.primary")
    for index in (0, 1, 2):
        page.locator(f'[data-unit="{index}"]').select_option("1")
    assert hire.is_disabled()
    assert "2 Gold" in page.locator(".recruitment footer small.short").inner_text()
    assert state(page) == g
    page.locator('[data-unit="2"]').select_option("0")
    upkeep = page.locator(".recruitment footer small")
    assert upkeep.locator('.amount[title="Gold"]').all_inner_texts() == ["1", "1"]
    assert upkeep.locator('.amount[title="Nahrung"]').all_inner_texts() == ["0", "1"]
    assert hire.evaluate("el => el.getBoundingClientRect().bottom <= innerHeight")
    mark = page.locator(".recruitment footer .rule-mark").bounding_box()
    assert abs(mark["width"] - mark["height"]) < 1
    hire.click()
    after = state(page)["players"][0]
    assert after["ap"] == 2 and after["army"] == [7, 1, 0, 0]
    assert [after["bag"][k] for k in ("food", "wood", "ore", "gold")] == [8, 2, 2, 1]
    assert page.locator(".main-actions [data-do=recruit]").is_disabled()
    page.set_viewport_size({"width": 1280, "height": 720})
    g = state(page)
    p = g["players"][0]
    p.update(ap=2, used=[])
    dest = g["cells"][g["cells"][p["pos"]]["near"][0]]
    dest.update(type="wood", roll=8,rank=None,theme=None)
    load_state(page, g)
    click(page, "move")
    page.locator(f'.map [data-do=cell][data-key="{dest["id"]}"]').click()
    assert "Beim Betreten erhältst du 2 Holz" in page.locator("dialog").inner_text()
    command(page, "move")
    assert page.locator('.main-actions [data-do=move]').is_disabled()
    assert state(page)["players"][0]["bag"]["wood"] == p["bag"]["wood"] + 2
    click(page, "dispatch")
    assert page.locator("dialog .sources li").filter(has_text="Bewegung · Wald").locator(".amount").inner_text() == "+2"
    click(page, "close")
    load_state(page, original)


def magic(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p["bag"].update(gold=6, stone=6, ore=6, white=12)
    town = g["vertices"][p["home"]]["town"]
    town.update(level=3, tower=2, build=["tower", "market", "wall", "stable"])
    vertices = [v for v in g["vertices"].values() if not v.get("town")]
    load_state(page, g)
    click(page, "stock")
    assert page.locator(".stock-value small").all_text_contents() == ["/9"] * 5 + ["/9"] * 3
    assert "je Manafarbe 9" in page.locator("dialog").inner_text()
    assert "verfällt" in page.locator("dialog").inner_text()
    click(page, "close")
    click(page, "spell")
    assert [x.inner_text().strip() for x in page.locator("dialog .mana-share").all()] == ["50 %","25 %","25 %"]
    assert page.locator('dialog [data-do=spell][data-key=dark]').is_disabled()
    assert page.locator('dialog [data-do=spell][data-key=red]').is_disabled()
    page.locator('dialog [data-do=spell][data-key=green]').click()
    assert "Magierturm III" in page.locator("dialog .row").filter(has_text="Erntemond").inner_text()
    assert not page.locator("dialog .row").filter(has_text="Wilde Jagd").locator("button").count()
    page.locator('dialog [data-do=spell][data-key=white]').click()
    spell = page.locator("dialog .row").filter(has_text="Königsfrieden")
    assert "Magierturm III" in spell.inner_text() and spell.locator("button").is_disabled()
    click(page, "close")
    home = page.locator(f'.map [data-do=town][data-key="{p["home"]}"]')
    home.click()
    tower = page.get_by_role("button", name="Turm ausbauen")
    assert tower.is_disabled() and "3 eigene Siedlungen" in page.locator("dialog").inner_text()
    vertices[1]["town"] = dict(level=1, owner=p["id"], build=[])
    load_state(page, g)
    click(page, "build")
    entry = page.locator(".build-entry").filter(has=page.locator(f'[data-do=building][data-key="{p["home"]}"]'))
    assert entry.locator(".slots").inner_text() == "0 von 4 Bauplätzen frei"
    entry.locator('[data-do=building]').click()
    tower.click()
    assert state(page)["vertices"][p["home"]]["town"]["tower"] == 3
    assert page.locator(".stock-value small").all_text_contents() == ["/10"] * 5 + ["/11"] * 3
    click(page, "spell")
    spell.locator("button").click()
    assert state(page)["players"][0]["honors"]["Königsfrieden"] == 1
    load_state(page, original)


def road_after_build(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p.update(ap=2, used=[])
    p["bag"].update(food=7, gold=4, stone=6, ore=4)
    key = p["home"]
    p["bag"].update(wood=1, stone=0)
    load_state(page, g)
    click(page, "road")
    assert "Dir fehlt 1 Stein" in page.locator("dialog").inner_text()
    page.locator("dialog [data-do=trade]").click()
    assert page.locator("[name=take]").input_value() == "stone"
    p["bag"]["stone"] = 6
    for action, wood in [("market", 2), ("upgrade", 2)]:
        p["bag"]["wood"] = wood
        load_state(page, g)
        click(page, "build")
        home = page.locator(".build-entry").filter(has=page.locator(f'[data-do=building][data-key="{key}"]'))
        if action == "market":
            home.locator('[data-do=building]').click()
            command(page, "market")
        else:
            home.locator('[data-key*=upgrade]').click()
        assert page.locator('.main-actions [data-do=build]').is_disabled()
        road = page.locator('.main-actions [data-do=road]')
        assert road.is_enabled() and state(page)["players"][0]["ap"] == 1
        road.click()
        if action == "upgrade":
            assert "Dir fehlt 1 Holz" in page.locator("dialog").inner_text()
            page.locator("dialog [data-do=trade]").click()
            assert page.locator("[name=take]").input_value() == "wood"
            page.select_option('[name="give"]', "ore")
            page.get_by_role("button", name="Tauschen").click()
            click(page, "close")
            assert state(page)["players"][0]["ap"] == 1
            road.click()
        edge = page.locator(".map [data-do=pick]").first
        edge_key = edge.get_attribute("data-key")
        edge.click()
        command(page, "road")
        assert state(page)["roads"][edge_key]["owner"] == p["id"]
    load_state(page, original)


def building_biomes(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    key = p["home"]
    v = g["vertices"][key]
    p.update(ap=2, used=[])
    p["bag"].update(wood=5, stone=5, food=5, ore=5, gold=5)
    v["town"].update(level=2, build=[])
    viewport = page.viewport_size
    for width, fields, built, expected in [
        (1280, ["wood", "stone", "food"], [], ["Wald", "Hügelland", "Kornfeld"]),
        (320, ["ore", "gold", "mana"], ["mint"], ["Gebirge"]),
    ]:
        page.set_viewport_size({"width": width, "height": 720})
        v["town"]["build"] = built
        for i, terrain in zip(v["cells"], fields):
            g["cells"][i]["type"] = terrain
        load_state(page, g)
        click(page, "build")
        home = page.locator(".build-entry").filter(has=page.locator(f'[data-do=building][data-key="{key}"]'))
        if built:
            # A finished building no longer needs its building condition.
            assert "Münzprägerei" in home.inner_text() and home.locator(".terrain-badge").count() == 0
        home.locator('[data-do=building]').click()
        rows = page.locator("dialog .stack")
        assert rows.locator(".terrain-badge").all_inner_texts() == ["Nur mit " + b for b in expected]
        assert rows.locator(".row").first.locator(".terrain-badge").count() == 1
        for terrain in fields:
            if terrain != "mana":
                assert page.locator(f'dialog .terrain-badge use[href="#tile-{terrain}"]').count() == 1
        if built:
            assert page.locator(".locked-buildings .terrain-badge").inner_text() == "Nur mit Goldmine"
            assert "Sägewerk" not in page.locator("dialog").inner_text()
            assert "Nur mit Gebirge" in rows.locator(".row").filter(has_text="Schmiede").inner_text()
        assert page.locator("dialog .contents").evaluate("e => e.scrollWidth <= e.clientWidth")
    page.set_viewport_size(viewport)
    load_state(page, original)


def build_menu(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    key = p["home"]
    p.update(ap=2, used=[])
    p["bag"].update(wood=4, stone=4, gold=2)
    g["vertices"][key]["town"].update(level=2, build=["barracks", "market"])
    second = next(v["town"] for k, v in g["vertices"].items()
                  if k != key and v.get("town") and v["town"]["owner"] == p["id"])
    second["level"] = 1
    viewport = page.viewport_size
    page.set_viewport_size({"width": 320, "height": 680})
    load_state(page, g)
    click(page, "build")
    entry = page.locator(".build-entry").filter(has=page.locator(f'[data-do=building][data-key="{key}"]'))
    assert entry.locator(".slots").inner_text() == "0 von 2 Bauplätzen frei"
    assert page.locator("dialog .contents").evaluate("e => e.scrollWidth <= e.clientWidth")
    assert "+2 Bauplätze" in page.locator(".upgrade-gain").last.inner_text()
    assert entry.locator(".upgrade-info .short").inner_text() == "3"
    upgrade = entry.locator('[data-key*=upgrade]')
    assert upgrade.is_disabled()
    p["bag"]["gold"] = 3
    load_state(page, g)
    click(page, "build")
    # A first metropolis needs another city and a village, which can be anywhere in the realm.
    assert upgrade.is_disabled()
    assert "1. Metropole braucht außer diesem Ort mindestens 1 Stadt und 1 Dorf" in entry.inner_text()
    free = [v for v in g["vertices"].values() if not v.get("town")]
    free[0]["town"] = dict(owner=p["id"], level=2, build=[])
    load_state(page, g)
    click(page, "build")
    assert [s.strip() for s in page.locator(".tier-balance .stat").all_text_contents()] == ["1", "2", "0"]
    assert page.locator("dialog .contents").evaluate("e => e.scrollWidth <= e.clientWidth")
    upgrade.click()
    after = state(page)
    assert after["vertices"][key]["town"]["level"] == 3
    assert after["players"][0]["ap"] == 1
    assert all(after["players"][0]["bag"][k] == 0 for k in ("wood", "stone", "gold"))
    assert page.locator('.main-actions [data-do=build]').is_disabled()
    page.locator(f'.map [data-do=town][data-key="{key}"]').click()
    assert page.locator("dialog .slots").inner_text() == "2 von 4 Bauplätzen frei"
    assert page.locator("dialog [data-do=building]").is_disabled()
    assert page.locator("dialog [data-do=build]").is_disabled()
    page.set_viewport_size(viewport)
    load_state(page, original)


def settlements(page):
    original = state(page)
    # All settlements share the same size symbols, even when a capital is occupied.
    sample = state(page)
    sizes = []
    for level, (tier, sprite) in enumerate([("Dorf", "house"), ("Stadt", "city"), ("Metropole", "keep")], 1):
        for v in sample["vertices"].values():
            if v.get("town"):
                v["town"]["level"] = level
        sample["vertices"][sample["homes"][0]]["town"]["control"] = 1
        load_state(page, sample)
        assert page.locator('.map use[href="#capital-flag"]').count() == len(sample["homes"])
        for town in page.locator(".map [data-do=town]").all():
            capital = town.get_attribute("data-key") in sample["homes"]
            assert town.get_attribute("aria-label").startswith(tier + (" · Hauptstadt · " if capital else " · "))
            assert town.locator('use[href="#capital-flag"]').count() == int(capital)
            assert town.locator(f'use[href="#{sprite}"]').count() == 1
            assert town.locator("text").text_content() == str(level)
            # A capital has a dark and a gold outline, any other settlement a single light one.
            assert town.locator(f'use[href="#{sprite}-edge"]').count() == (2 if capital else 1)
        box = page.locator(f'.map use[href="#{sprite}"]').first.bounding_box()
        sizes.append((box["width"], box["height"]))
    # Every upgrade is visibly larger than the tier before.
    assert all(a < b for small, large in zip(sizes, sizes[1:]) for a, b in zip(small, large)), sizes
    load_state(page, original)

    # Put a hero, a two-digit roll and the new building below it on the same tile.
    g = state(page)
    player = g["players"][0]
    cell = next(c for c in g["cells"] if c["points"][0] == player["home"])
    player["pos"] = cell["id"]
    player["bag"].update(wood=6, stone=6)
    for participant in g["players"]:
        participant["bag"]["food"] = 10  # Cover upkeep for both seats between founding and upgrade.
    cell["roll"] = 12
    corners = cell["points"][:4]
    for a, b in zip(corners, corners[1:]):
        g["roads"]["/".join(sorted([a, b]))]["owner"] = player["id"]
    load_state(page, g)
    key = corners[-1]
    click(page, "build")
    assert "Mindestens zwei Straßen Abstand" in page.locator("dialog").inner_text()
    click(page, "village")
    assert not page.locator(f'.map [data-do=pick][data-key="{corners[1]}"]').count()
    assert "zwei Straßen" in page.locator(".map .blocked-site").first.get_attribute("aria-label")
    assert page.locator(f'.map [data-do=pick][data-key="{corners[2]}"]').count() == 1
    page.locator(f'.map [data-do=pick][data-key="{key}"]').click()
    assert "Bereits erschlossen · +1" in page.locator("dialog").inner_text()
    command(page, "village")
    town = page.locator(f'.map [data-do=town][data-key="{key}"]')
    tile = page.locator(f'.map [data-do=cell][data-key="{cell["id"]}"]')
    for tier in ("Dorf", "Stadt"):
        assert town.get_attribute("aria-label").startswith(tier + " · ")
        assert tile.locator("text").text_content() == "12"
        roll = tile.locator("circle").bounding_box()
        assert roll["y"] + roll["height"] < town.bounding_box()["y"]
        if tier == "Dorf":
            house = town.locator('use[href="#house"]').bounding_box()
            badge = town.locator("circle").first.bounding_box()
            assert house["x"] + house["width"] / 2 < badge["x"]
            assert house["y"] + house["height"] / 3 < badge["y"]
            assert page.locator('.main-actions [data-do=build]').is_disabled()
            town.click()
            assert page.locator('dialog [data-key*=upgrade]').is_disabled()
            click(page, "close")
            for _ in range(2):
                click(page, "pass")
                command(page, "pass")
                click(page, "ready")
            click(page, "build")
            entry = page.locator(".build-entry").filter(has=page.locator(f'[data-do=building][data-key="{key}"]'))
            assert entry.locator(".slots").inner_text() == "1 von 1 Bauplatz frei"
            assert "+1 Bauplatz" in page.locator(".upgrade-gain").inner_text()
            entry.locator('[data-key*=upgrade]').click()
            assert state(page)["vertices"][key]["town"]["level"] == 2
            assert page.locator('.main-actions [data-do=build]').is_disabled()
    page.mouse.click(roll["x"] + roll["width"] / 2, roll["y"] + roll["height"] / 2)
    assert "Produktion bei 12" in page.locator("dialog").inner_text()
    assert page.locator("dialog .stat").filter(has_text="Dein Ertrag").locator(".amount").inner_text() == "+3"
    load_state(page, original)


def ruins(page):
    g = state(page)
    for participant in g["players"]:
        participant["bag"]["food"] = 10
    p = g["players"][0]
    # Earlier economic scenarios replaced tiles around all starting villages.
    g["cells"] = page.evaluate("World.map(2, () => 0.6).cells")
    g["players"][1]["pos"] = next(c["id"] for c in g["cells"] if c.get("roll"))
    dragon = next(c for c in g["cells"] if c["type"] == "dragon")
    p["pos"] = next(i for i in dragon["near"] if i != g["players"][1]["pos"])
    p["army"] = [0, 0, 15, 0]
    load_state(page, g)
    assert page.locator('.map use[href^="#monster-"]').count() == 14
    assert page.locator('.map text').all_text_contents().count("IV") == 2
    assert page.locator('.map use[href="#dragon"]').count() == 1
    click(page, "move")
    page.locator(f'.hero-panel [data-do=cell][data-key="{dragon["id"]}"]').click()
    assert "1 × Drache" in page.locator("dialog").inner_text()
    assert page.locator(".forecast tbody tr td:last-child").all_text_contents() == ["1","0"]
    page.evaluate("Math.random = () => 0.6")
    command(page, "move")
    assert state(page)["cells"][dragon["id"]]["cleared"]
    assert "1 × Drache" in page.locator("dialog").inner_text()
    assert page.locator('.map use[href="#tile-dragon"]').count() == 1
    assert not page.locator('.map use[href="#dragon"]').count()
    stronghold = next(c for c in g["cells"] if c.get("rank") == 4)
    stronghold["theme"] = "undead"
    p["army"] = [0, 0, 0, 0]
    p["pos"] = next(i for i in stronghold["near"] if i != g["players"][1]["pos"])
    load_state(page, g)
    click(page, "move")
    page.locator(f'.hero-panel [data-do=cell][data-key="{stronghold["id"]}"]').click()
    assert "Siegchance 5 %" in page.locator(".forecast").inner_text()
    assert "Ruine IV · Untote" in page.locator("#modal-heading").inner_text()
    def power(label):
        return page.locator(".power-table tr").filter(
            has=page.get_by_role("rowheader", name=label, exact=True)).locator("td").all_text_contents()
    assert power("Bogenschützen in Verteidigung") == ["–", "+10"]
    assert power("Held")[1] == "–"
    assert "Nekromant (Kampfmagier)" in page.locator("dialog").inner_text()
    assert "Todesritter (Ritter)" in page.locator("dialog").inner_text()
    assert page.locator('dialog [data-do=cmd]').is_enabled()
    target = next(c for c in g["cells"] if c.get("rank") == 1)
    target["theme"] = "goblins"
    p["pos"] = next(i for i in target["near"] if i != g["players"][1]["pos"])
    p["army"][2] = 3
    p["army"][3] = 2
    p["tech"]["war"] = 1
    load_state(page, g)
    click(page, "profile")
    assert "5 × 5 = +25 für die Truppen" in page.locator("dialog").inner_text()
    click(page, "close")
    click(page, "move")
    listing = page.locator(".hero-panel").inner_text()
    assert "Ruine I · Goblins" in listing
    assert "Erkunden" not in listing and "Ø eigene Verluste" in listing
    button = page.locator(f'.hero-panel [data-do=cell][data-key="{target["id"]}"]')
    button.hover()
    assert page.locator(f'.map [data-target="cell-{target["id"]}"].highlight').count() == 1
    page.mouse.move(0, 0)
    assert not page.locator('.map .highlight').count()
    assert "Siegchance 95 %" in button.locator("..").inner_text()
    button.click()
    assert "Nicht möglich" not in page.locator(".forecast").inner_text()
    click(page, "close")
    page.locator(f'.map [data-do=cell][data-key="{target["id"]}"]').click()
    assert "Siegchance 95 %" in page.locator(".forecast").inner_text()
    assert power("Berufssoldaten") == ["+25", "–"]
    assert power("Gekontert") == ["–", "−30"]
    assert "Gekontert · 3 × Goblinplünderer · −30 Kampfkraft" in page.locator("dialog").inner_text()
    assert power("Kampfmagier gegen Monster") == ["+20", "–"]
    assert " %" not in page.locator(".power-table").inner_text()
    assert page.locator(".forecast tbody tr").first.locator("td").last.inner_text() == "3"
    assert "Trefferzahl 3 oder 11" in page.locator("dialog").inner_text()
    assert "Goblinplünderer (Miliz)" in page.locator("dialog").inner_text()
    assert "gegen Monster +10" in page.locator("dialog").inner_text()
    # Ten places at the front, the weakest units wait behind them.
    small = state(page)
    large = state(page)
    large["players"][0].update(army=[5, 4, 6, 0], xp=40)
    load_state(page, large)
    page.locator(f'.map [data-do=cell][data-key="{target["id"]}"]').click()
    assert power("Front") == ["+444", "+42"]
    assert power("Reserve") == ["+25", "–"]
    assert power("Berufssoldaten") == ["+50", "–"]
    assert "Front 10/10 · Reserve 5, je +5" in page.locator("dialog").inner_text()
    hints = page.locator("dialog .rule-text")
    assert hints.filter(has_text="zermürbt Wächter für mindestens 3 Punkte je Angriff").count() == 1
    assert hints.filter(has_text="Front und Reserve").count() == 1
    click(page, "close")
    load_state(page, small)
    page.locator(f'.map [data-do=cell][data-key="{target["id"]}"]').click()
    page.evaluate("Math.random = () => 0.6")
    command(page, "move")
    assert "Gegenseite" in page.locator("dialog").inner_text()
    assert "3 × Goblinplünderer" in page.locator("dialog").inner_text()
    converted = state(page)["cells"][target["id"]]
    assert converted["type"] == "ore" and converted["roll"] == 11
    tile = page.locator(f'.map [data-do=cell][data-key="{target["id"]}"]')
    assert tile.locator('use[href="#tile-ore"]').count() == 1
    assert tile.locator("text").text_content() == "11"
    assert not tile.locator('use[href^="#monster-"]').count()
    click(page, "close")
    click(page, "scores")
    assert "Ruine I" in page.locator("dialog").inner_text()
    click(page, "close")
    assert not page.locator('.main-actions [data-do=attack]').count()
    assert page.locator('.main-actions [data-do=move]').is_disabled()


def siege(page):
    g = state(page)
    a, d = g["players"]
    g.update(round=1, active=0, handoff=None, target=10)
    a.update(ap=2, used=[])
    next(v for v in g["vertices"].values() if not v.get("town"))["town"] = dict(
        owner=0, level=1, build=[])
    a["army"] = [0, 2, 3, 1]
    a["bag"]["food"] = 20
    d["bag"]["food"] = 10
    a["pos"] = next(i for i in g["vertices"][d["home"]]["cells"] if i != d["pos"])
    load_state(page, g)
    click(page, "move")
    assert "Siegchance" in page.locator('.hero-panel [data-do=siege]').locator("..").inner_text()
    # A chosen capital is framed, never covered.
    page.locator(".hero-panel [data-do=siege]").hover()
    assert page.locator(".map .siege-frame.highlight").evaluate("e => getComputedStyle(e).fill") == "none"
    # The list and the capital on the map both lead straight to the preview, without choosing twice.
    for area in (".hero-panel", ".map"):
        page.locator(f"{area} [data-do=siege]").click()
        assert page.locator("dialog h2").inner_text().lower().startswith("belagerung · ")
        if area == ".hero-panel":
            click(page, "close")
    assert "Bei Niederlage" in page.locator(".forecast").inner_text()
    page.evaluate("Math.random = () => 0.6")
    assert "Kampfmagier bei Belagerung" in page.locator(".power-table").inner_text()
    assert "als Hauptstadt" in page.locator(".power-table").inner_text()
    command(page, "siege")
    assert "Gegenseite" in page.locator("dialog").inner_text()
    click(page, "close")
    click(page, "scores")
    assert "Hauptstädte +3" not in page.locator("dialog").inner_text()
    click(page, "close")
    for _ in range(10):
        click(page, "pass")
        command(page, "pass")
        if state(page)["win"]:
            break
        click(page, "ready")
    assert state(page)["win"]["reason"] == "Militärsieg"
    assert "gewinnt" in page.locator(".curtain h2").inner_text()
    assert "Herrschaftspunkte" in page.locator(".curtain").inner_text()


def solo(page):
    page.reload()
    goal = page.get_by_label("Ruhmpunkte zum Sieg")
    assert goal.input_value() == "24"
    assert "ersten Rundenende" in page.locator(".goal-info").inner_text()
    choose_map(page)
    assert page.locator(".world .map").get_attribute("aria-label") == "Weltkarte mit 91 Feldern"
    goal.fill("2")
    page.locator('[data-do=count][data-key="1"]').click()
    assert goal.input_value() == "2"
    assert page.locator(".seat").count() == 1
    assert not page.get_by_role("checkbox", name="Rangboni aktivieren").is_checked()
    goal.fill("0")
    click(page, "start")
    assert not page.locator("dialog").is_visible()
    assert goal.evaluate("el => !el.validity.valid")
    goal.fill("3")
    click(page,"start")
    place(page, "-5,-5")
    page.reload()
    click(page, "resume")
    assert "Zweites Dorf" in page.locator(".side").inner_text()
    click(page, "zoom-in")
    expect(page.locator(".atlas")).to_have_class("atlas zoomed")
    click(page, "zoom-all")
    expect(page.locator(".atlas")).to_have_class("atlas")
    click(page, "pick")
    click(page, "reselect")
    assert state(page)["setup"]["step"] == 1
    place(page, "5,5")
    assert page.locator(".score").inner_text() == "2/3"
    click(page, "spell")
    page.locator('dialog [data-do=spell][data-key=green]').click()
    forest = page.locator(".spell-list .row").filter(has_text="Wandelwald")
    assert "Gestrüpp" not in forest.inner_text()
    assert forest.locator("button").count() == 1
    assert forest.locator("button").inner_text() == "Marsch +4"
    assert not page.locator("dialog [data-do=aim]").count()
    click(page, "close")
    g = state(page)
    g["players"][0]["army"] = [10, 0, 0, 0]
    g["players"][0]["bag"].update(wood=3, stone=3, food=5, gold=1)
    load_state(page,g)
    # The side panel warns about unpaid troops, the report does not repeat it.
    assert "Nächste Runde Moral −25 %" in page.locator(".side").inner_text()
    assert "Moral" not in page.locator(".dispatch").inner_text()
    click(page, "pass")
    command(page, "pass")
    page.reload()
    click(page, "resume")
    assert "2 / 3" in page.locator(".ranking").inner_text()
    click(page, "ready")
    assert "Ernte" not in page.locator(".dispatch").inner_text()
    assert "Moral −25 % für alle Truppen" in page.locator(".dispatch").inner_text()
    assert state(page)["players"][0]["moralePenalty"] == 0.25
    click(page, "scores")
    assert "Sieg ab 3 Ruhm" in page.locator("dialog").inner_text()
    page.locator("dialog .rule-mark").click()
    assert "mindestens 3 Ruhm" in page.locator(".rule-text:popover-open").inner_text()
    click(page, "close")
    page.locator('.map [data-do=town]').first.click()
    command(page, "upgrade")
    click(page, "pass")
    command(page, "pass")
    assert state(page)["round"] == 2
    assert state(page)["win"]["reason"] == "Ruhmessieg"
    assert "gewinnt" in page.locator(".curtain h2").inner_text()


def glory_sources(page):
    return [[" ".join(source.inner_text().split()) for source in realm.locator("li").all()]
            for realm in page.locator(".standing").all()]


def goal_presets(page):
    page.reload()
    goal = page.get_by_label("Ruhmpunkte zum Sieg")
    chosen = page.locator('.goals [aria-pressed="true"]')
    info = page.locator(".goal-info")
    assert chosen.count() == 1 and "Aufstieg" in chosen.inner_text()
    for title, target in [("Legende", "48"), ("Blütezeit", "36")]:
        page.locator(".goals button", has_text=title).click()
        assert goal.input_value() == target
        assert chosen.count() == 1 and title in chosen.inner_text()
    # Typing keeps the focus. Any other goal leaves the presets unselected.
    goal.fill("")
    goal.press_sequentially("30")
    assert goal.evaluate("el => el === document.activeElement")
    assert chosen.count() == 0 and "Eigenes Ruhmziel" in info.inner_text()
    goal.fill("48")
    click(page, "online")
    assert goal.input_value() == "48" and "Legende" in chosen.inner_text()
    page.locator(".goals button", has_text="Blütezeit").click()
    click(page, "local")
    assert goal.input_value() == "36" and "Blütezeit" in chosen.inner_text()
    begin(page, ["-5,-5", "5,5", "5,-5", "-5,5"])
    assert state(page)["target"] == 36
    # Leave no unfinished game behind, starting the next one would ask to replace it.
    page.evaluate("key => localStorage.removeItem(key)", SAVE)


def maps(page):
    page.reload()
    shown = page.locator(".world .map-code")
    # Everyone starts with the map of this quarter of an hour.
    page.wait_for_function("document.querySelector('.world .map-code').textContent === Atlas.daily() || (location.reload(), false)")
    daily = shown.inner_text()
    click(page, "shuffle")
    assert shown.inner_text() != daily and shown.inner_text()[:7] == daily[:7]
    choose_map(page, "Inselreich")
    island = shown.inner_text()
    assert "Inselreich" in page.locator(".world figcaption").inner_text()
    # The number of players leaves the chosen map alone.
    page.locator('[data-do=count][data-key="4"]').click()
    assert shown.inner_text() == island
    page.locator('[data-do=count][data-key="2"]').click()

    click(page, "map")
    code = page.locator("#map-code")
    apply = page.locator("[data-do=apply-map]")
    assert code.input_value() == island
    assert page.locator('[data-example][aria-pressed="true"]').inner_text() == "Inselreich"
    board = page.locator("#map-board")
    for dial in page.locator("[data-dial]").all():
        before, old = board.inner_html(), code.input_value()
        dial.press("ArrowLeft" if dial.get_attribute("data-dial") == "regions" else "End")
        expect(code).not_to_have_value(old)
        page.wait_for_function("old => document.querySelector('#map-board').innerHTML !== old", arg=before)
    assert not page.locator('[data-example][aria-pressed="true"]').count()
    page.locator("#map-marks").check()
    assert page.locator(".map-mark").count() > 3
    code.fill("K3F")
    assert apply.is_disabled() and "gibt es nicht" in page.locator("#map-code-info").inner_text()
    # A code alone sets the dials, with a number it names one particular map.
    code.fill(island[:6].lower())
    assert apply.is_enabled()
    code.blur()
    assert code.input_value() == island
    page.locator("#map-next").click()
    assert code.input_value()[:7] == island[:7]
    code.fill(island[:7] + "77")
    page.locator("#map-copy").scroll_into_view_if_needed()
    for size in [(390, 800), (1280, 720)]:
        page.set_viewport_size({"width": size[0], "height": size[1]})
        assert page.evaluate("document.querySelector('dialog .contents').scrollWidth <= document.querySelector('dialog .contents').clientWidth")
        expect(apply).to_be_in_viewport()
    page.set_viewport_size({"width": 844, "height": 390})
    assert board.bounding_box()["height"] > 150
    page.set_viewport_size({"width": 1280, "height": 720})
    apply.click()
    assert shown.inner_text() == island[:7] + "77"
    click(page, "start")
    cells = page.evaluate("id => Atlas.create(id, 2).board.cells", island[:7] + "77")
    page.locator(".map [data-do=pick]").first.wait_for()
    place(page)
    assert [(c["x"], c["y"], c["type"]) for c in state(page)["cells"]] == [(c["x"], c["y"], c["type"]) for c in cells]
    page.evaluate("key => localStorage.removeItem(key)", SAVE)


def solo_bonuses(page):
    page.reload()
    checkbox = page.get_by_role("checkbox", name="Rangboni aktivieren")
    assert checkbox.count() == 0
    page.locator('[data-do=count][data-key="1"]').click()
    checkbox.check()
    page.locator('[data-do=count][data-key="2"]').click()
    assert checkbox.count() == 0
    page.locator('[data-do=count][data-key="1"]').click()
    assert checkbox.is_checked()
    page.get_by_label("Ruhmpunkte zum Sieg").fill("3")
    begin(page, ["-5,-5","5,5"])
    assert page.locator(".score").inner_text() == "2/3"
    g = state(page)
    cell=next(c for c in g["cells"] if c["points"][0]==g["players"][0]["home"])
    edges=["/".join(sorted([a,b])) for a,b in zip(cell["points"],cell["points"][1:])]
    # Together with the starting road, two more edges stay one short of the bonus.
    for edge in edges[:2]:
        g["roads"][edge]["owner"]=0
    load_state(page, g)
    click(page, "scores")
    assert glory_sources(page) == [["2 × Dorf +2"]]
    assert "Straße" not in page.locator(".standing").inner_text()
    click(page, "close")
    click(page, "road")
    page.locator(f'.map [data-do=pick][data-key="{edges[2]}"]').click()
    command(page, "road")
    page.reload()
    click(page, "resume")
    assert page.locator(".score").inner_text() == "4/3"
    click(page, "scores")
    assert glory_sources(page) == [["2 × Dorf +2", "1 × Längste Straße +2"]]
    page.locator("dialog .rule-mark").click()
    assert "Rangboni aktiv" in page.locator(".rule-text:popover-open").inner_text()
    click(page, "close")
    click(page, "pass")
    command(page, "pass")
    assert state(page)["win"]["reason"] == "Ruhmessieg"
    click(page, "overview")
    assert page.locator(".realms tbody tr").count() == 1
    click(page, "close")


def spell_choices(page):
    original = state(page)
    g = state(page)
    p = g["players"][0]
    p.update(race=4, army=[0, 0, 1, 0])
    p["bag"].update(dark=11, food=8, gold=7)
    g["vertices"][p["home"]]["town"].update(level=3, tower=3, build=["tower"])
    for rival in g["players"][1:]:
        rival["bag"]["gold"] = 1
        rival["army"] = [4, 0, 0, 0]
    g["players"][1].update(name="Boran <II>")
    g["players"][1]["bag"]["gold"] = 3
    load_state(page, g)
    page.set_viewport_size({"width": 360, "height": 640})
    click(page, "spell")
    row = lambda text: page.locator("dialog .spell-list .row").filter(has_text=text)
    assert row("Verbotenes Wissen").locator("button").inner_text() == "1 Ritter opfern · +3 EP"
    assert row("Pakt der Nacht").locator("button").count() == 2
    assert row("Pakt der Nacht").locator("button").last.is_disabled()
    assert page.locator("dialog .contents").evaluate("el => el.scrollWidth <= el.clientWidth")
    take = row("Grabzehnt").locator("button").last
    assert take.inner_text() == "Boran <II> · 2 Gold stehlen"
    take.press("Enter")
    after = state(page)["players"]
    assert after[1]["bag"]["gold"] == 1
    assert after[0]["bag"]["dark"] == 7 and after[0]["ap"] == 1
    assert after[0]["bag"]["gold"] == 9
    page.set_viewport_size({"width": 1280, "height": 720})
    g["players"][2]["bag"]["gold"] = 2
    load_state(page, g)
    click(page, "spell")
    click(page, "aim")
    assert page.locator("dialog [data-do=cmd]:enabled").count() == 2
    page.locator('dialog [data-do=spell]').click()
    assert state(page) == g
    click(page, "aim")
    page.locator("dialog [data-do=cmd]:enabled").last.click()
    assert state(page)["players"][2]["bag"]["gold"] == 1
    p.update(race=2, ap=2, maxAp=3, used=["research"])
    p["bag"]["blue"] = 6
    load_state(page, g)
    assert page.locator(".ap i").count() == 3
    assert page.locator(".main-actions [data-do=research]").is_disabled()
    click(page, "spell")
    rune = row("Doppelrune")
    assert "0 AP" in rune.inner_text()
    rune.locator("button").click()
    assert state(page)["players"][0]["ap"] == 2
    page.reload()
    click(page, "resume")
    assert page.locator(".main-actions [data-do=research]").is_enabled()
    click(page, "research")
    click(page, "close")
    assert "rune" in state(page)["players"][0]["effects"]
    click(page, "research")
    command(page, "research")
    assert page.locator(".main-actions [data-do=research]").is_disabled()
    assert state(page)["players"][0]["used"] == ["research", "spell", "research"]
    load_state(page, original)


def overview(page):
    page.reload()
    page.locator('[data-do=count][data-key="6"]').click()
    begin(page, ["-5,-5","0,-10","5,-5","5,5","0,10","-5,5"]+[None]*6)
    spell_choices(page)
    g = state(page)
    for k, v in g["vertices"].items():
        if k not in g["homes"]:
            v.pop("town",None)
    for road in g["roads"].values():
        road.pop("owner",None)
    for home in g["homes"]:
        for i, k in enumerate(g["vertices"][home]["cells"]):
            g["cells"][k].update(type=["wood","food","stone"][i],roll=5+i,rank=None)
    first, second = g["players"][:2]
    first["name"] = "Alva <I>"
    first["xp"] = 10
    first["effects"].update(ready=dict(key="red", index=0, id="spark", caster=0, bonus=20),
                            shield=dict(key="white", index=1, id="grace", caster=0, points=2),
                            thicket=dict(key="green", index=2, id="forest", caster=1, phase="active"))
    g["vertices"][first["home"]]["town"].update(level=2, build=["tower", "tower"])
    g["vertices"][second["home"]]["town"]["level"] = 3
    next(iter(g["roads"].values()))["owner"] = 0
    for i, player in enumerate(g["players"]):
        player["bag"].update(wood=10+i, dark=i, food=5)
    load_state(page, g)
    click(page, "overview")
    table = page.get_by_role("table", name="Spielerübersicht")

    def values(label):
        heading = table.get_by_role("columnheader", name=label, exact=True)
        index = heading.evaluate("el => el.cellIndex + 1")
        return table.locator(f"tbody td:nth-child({index})").all_inner_texts()

    assert table.locator("tbody tr").count() == 6
    assert "Alva <I>" in table.locator("tbody .current th").inner_text()
    assert values("Ruhmpunkte")[:2] == ["5", "4"]
    assert values("Herrschaftspunkte") == ["0"] * 6
    assert values("Heldenstufe")[:2] == ["5", "1"]
    assert values("Armeestärke")[:2] == ["88", "38"]
    assert values("Gebäude")[:2] == ["2", "0"]
    assert values("Höchste Turmstufe")[:2] == ["1", "–"]
    assert values("Straßen")[:2] == ["1", "0"]
    assert values("Dörfer")[:3] == ["0", "0", "1"]
    assert values("Städte")[:2] == ["1", "0"]
    assert values("Metropolen")[:2] == ["0", "1"]
    for row, key in zip(("Holz", "Stein", "Nahrung", "Erz", "Gold", "Feuermana", "Naturmana",
                         "Arkanmana", "Lichtmana", "Schattenmana"),
                        ("wood", "stone", "food", "ore", "gold", "red", "green", "blue", "white", "dark")):
        assert values(row) == [str(player["bag"][key]) for player in g["players"]]
    assert values("Buffs")[0].splitlines() == ["Zündfunke +20", "Gnadenlicht · 2"]
    assert values("Debuffs")[0].splitlines() == ["Dieser Zug nur 1 Bewegungspunkt"]
    assert values("Debuffs")[1] == "–"
    assert state(page) == g
    click(page, "close")
    click(page, "scores")
    assert glory_sources(page)[:2] == [["1 × Stadt +2", "1 × Erfahrenster Held +2", "1 × Volksbonus Menschen +1"], ["1 × Metropole +4"]]
    assert "Alva <I>" in page.locator(".standing.current h3").inner_text()
    click(page, "close")
    click(page, "pass")
    command(page, "pass")
    page.set_viewport_size({"width": 360, "height": 640})
    click(page, "scores")
    assert page.locator("dialog .contents").evaluate("el => el.scrollWidth <= el.clientWidth")
    click(page, "close")
    click(page, "overview")
    assert values("Holz")[0] == "10"
    assert "Spieler 2" in table.locator("tbody .current th").inner_text()
    panel = page.locator("dialog .contents")
    assert panel.evaluate("el => el.scrollWidth > el.clientWidth")
    panel.evaluate("el => { el.scrollLeft = el.scrollWidth; el.scrollTop = el.scrollHeight }")
    assert table.locator("thead th").last.bounding_box()["x"] < 360
    assert table.locator("tbody th").first.bounding_box()["x"] >= 0
    click(page, "close")
    page.set_viewport_size({"width": 1280, "height": 720})
    for _ in range(5):
        click(page, "ready")
        click(page, "pass")
        command(page, "pass")
    click(page, "overview")
    assert values("Buffs")[0].splitlines() == ["Zündfunke +20", "Gnadenlicht · 2", "Immun gegen Gestrüpp"]
    assert values("Debuffs")[0] == "–"


def dispatches(page):
    # Every kind of event and condition from the point of view of the first realm.
    original = state(page)
    g = state(page)
    me, foe, third = g["players"][:3]
    me.update(name="Alva", dispatchSeen=2, moralePenalty=0.25)
    foe["name"], third["name"] = "Boran", "Cira <I>"
    me["effects"].update(shield=dict(key="white", index=1, id="grace", caster=0, points=2),
                         thicket=dict(key="green", index=2, id="forest", caster=2, phase="active"))
    g["vertices"][me["home"]]["town"]["control"] = 1
    g["vertices"][third["home"]]["town"]["control"] = 0
    g["round"] = 7
    battle = dict(type="battle", magic=[], target=None, town=None, power=[120, 90], losses=[2, 1], xp=[4, 1], fallen=["2 × Miliz", "1 × Ritter"])
    g["dispatches"] = [
        dict(battle, id=1, round=6, to=0, won=False, **{"from": 2}),
        dict(type="spell", id=2, round=6, to=0, key="green", index=2, result="Gestrüpp", **{"from": 2}),
        dict(battle, id=3, round=7, to=2, town=third["home"], won=True, **{"from": 0}),
        dict(battle, id=4, round=7, to=0, town=me["home"], won=True, **{"from": 1}),
        dict(type="spell", id=5, round=7, to=2, key="dark", index=2, result="1 Gold stehlen", **{"from": 1}),
        dict(type="spell", id=6, round=7, to=0, key="white", index=1, result="2 Schutzpunkte", **{"from": 0}),
        dict(type="hunger", id=7, round=6, to=0, lost="1 × Miliz"),
    ]
    g["dispatchCount"] = 7
    load_state(page, g)
    # The side panel shows the four most urgent lines and leaves the rest to the report.
    card = page.locator(".dispatch")
    assert card.locator("li").count() == 4 and card.locator("li.good").count() == 0
    assert "Deine Hauptstadt ist besetzt von Boran" in card.locator("li").first.inner_text()
    assert "Meldungen im Bericht" in card.inner_text()
    assert "2 neu" in card.locator("button").inner_text()
    assert page.locator(".side-body").evaluate("e => e.scrollWidth <= e.clientWidth")
    click(page, "dispatch")
    body = page.locator("dialog .report")
    conditions = body.locator(".report-list").first.inner_text()
    assert "10/14 EP" in page.locator(".profile").inner_text()
    assert "Deine Hauptstadt ist besetzt von Boran" in conditions
    assert "Du hältst die Hauptstadt von Cira <I>" in conditions
    assert "Wandelwald · von Cira <I>" in body.locator(".bad", has_text="Wandelwald").first.inner_text()
    assert body.locator(".report-list").first.locator(".good", has_text="Gnadenlicht").count() == 1
    assert "Moral −25 %" in conditions
    now, before = body.locator(".now").inner_text(), body.locator(".before").inner_text()
    assert "Boran erobert deine Hauptstadt" in now
    assert "Du eroberst die Hauptstadt von Cira <I>" in now
    assert "Du wirkst Gnadenlicht" in now and "Grabzehnt" not in now
    assert "Cira <I> greift dich an · abgewehrt" in before
    assert "Wandelwald von Cira <I> · Gestrüpp" in before
    assert "Hunger · 1 × Miliz verloren" in before
    assert body.locator(".new").count() == 2
    report = page.locator("dialog .report").inner_text()
    assert "90 gegen 120 · Deine Verluste 1 × Ritter · Verluste Gegenseite 2 × Miliz · +1 EP" in report
    assert "120 gegen 90 · Deine Verluste 2 × Miliz · Verluste Gegenseite 1 × Ritter · +4 EP" in report
    click(page, "close")
    load_state(page, original)


def chronicle(page):
    original = state(page)
    g = state(page)
    g["players"][0]["name"] = "Alva & Co"
    g["round"] = 40
    g["history"] = [dict(round=r, text=f"Alva & Co – Zug {r}.{i}") for r in range(1, 41) for i in (1, 2, 3)]
    load_state(page, g)
    click(page, "history")
    entries = page.locator(".chronicle li")
    texts = [entry["text"] for entry in g["history"]]
    assert entries.all_inner_texts() == texts
    assert page.locator(".chronicle h3").count() == 40
    # Opens at the latest entry, with the copy button always in reach.
    contents = page.locator("dialog .contents")
    assert contents.evaluate("el => el.scrollTop > 0 && el.scrollHeight - el.clientHeight - el.scrollTop < 2")
    contents.evaluate("el => { el.scrollTop = 0; }")
    box, button = contents.bounding_box(), page.locator("[data-do=copy-history]").bounding_box()
    assert box["y"] < button["y"] and button["y"] + button["height"] <= box["y"] + box["height"] + 1
    # Once through the clipboard API, once through the fallback for embedded views.
    page.evaluate("""() => Object.defineProperty(navigator, 'clipboard',
        { configurable: true, value: { writeText: async text => { window.copied = text; } } })""")
    click(page, "copy-history")
    page.wait_for_function("document.querySelector('.chronicle-copy').innerText.includes('Kopiert')")
    copied = page.evaluate("window.copied")
    assert copied.startswith("Reiche der Alten Welt · Version ") and "Chronik bis Runde 40" in copied
    assert "- Alva & Co · " in copied
    assert [line[2:] for line in copied.splitlines() if "– Zug" in line] == texts
    click(page, "close")
    click(page, "history")
    page.evaluate("""() => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
        window.copied = '';
        document.addEventListener('copy', () => { window.copied = document.activeElement.value; }, { once: true });
    }""")
    click(page, "copy-history")
    page.wait_for_function("document.querySelector('.chronicle-copy').innerText.includes('Kopiert')")
    assert page.evaluate("window.copied") == copied
    assert page.locator(".chronicle-copy textarea").count() == 0
    click(page, "close")
    load_state(page, original)


def dashboard(page):
    click(page, "close")
    click(page, "ready")
    g = state(page)
    first, second = g["players"][:2]
    first.update(name="Alva <I>", gains=[dict(source="Wald · Wurf 5", items=dict(wood=3))])
    second["effects"]["thicket"] = dict(key="green", index=2, id="forest", caster=0, phase="active")
    load_state(page, g)
    dispatches(page)
    chronicle(page)
    table = page.locator("#comparison-body")
    log = page.locator(".dispatch")
    comparison = page.locator("[data-do=fold]")
    assert table.locator("tbody tr").count() == 6
    # The comparison spans the window and shows its details without scrolling.
    assert page.locator(".dock").bounding_box()["width"] == page.evaluate("innerWidth")
    assert table.evaluate("e => e.scrollWidth <= e.clientWidth")
    assert table.locator("tr.current .col-unit0").inner_text() == "2"
    assert "2 × Miliz" in page.locator(".profile").inner_text()
    assert page.locator('.supply .amount[title="Gold"]').inner_text() == "0"
    assert page.locator('.supply .amount[title="Nahrung"]').inner_text() == "0"
    click(page, "columns")
    page.locator('.column-options input[value=green]').check()
    click(page, "apply-columns")
    assert table.locator("tr.current .col-green").inner_text() == str(first["bag"]["green"])
    assert "Ernte" not in log.inner_text()
    assert "Wald · Wurf 5" not in log.inner_text()
    click(page, "dispatch")
    assert "Wald · Wurf 5" in page.locator("dialog .sources").inner_text()
    click(page, "close")
    gained = sum(r["items"].get("wood", 0) for r in state(page)["players"][0]["gains"])
    assert log.locator('.receipts > .amount[title="Holz"]').inner_text() == f"+{gained}"
    comparison.click()
    assert table.is_hidden() and log.is_visible() and state(page)["players"][0]["ap"] == 2
    expect(comparison).to_be_focused()
    page.reload()
    click(page, "resume")
    assert table.is_hidden()
    click(page, "pass")
    command(page, "pass")
    click(page, "ready")
    assert log.is_visible() and table.is_visible() and not table.locator(".col-green").count()
    assert "Wandelwald · von Alva <I>" in log.inner_text()
    page.set_viewport_size({"width": 360, "height": 640})
    for _ in range(4):
        click(page, "pass")
        command(page, "pass")
        click(page, "ready")
    current = table.locator(".current")
    assert "Spieler 6" in current.inner_text()
    assert current.evaluate("el => el.getBoundingClientRect().bottom <= el.closest('.dock-body').getBoundingClientRect().bottom + 1")
    page.locator(".field").evaluate("el => el.scrollTop = el.scrollHeight")
    assert page.locator(".dock").evaluate("el => el.getBoundingClientRect().bottom <= innerHeight")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    click(page, "pass")
    command(page, "pass")
    click(page, "ready")
    assert table.is_hidden() and log.locator("button").is_visible()
    comparison.click()
    assert table.locator("tr.current .col-wood").count() == 1
    assert "Ernte" not in log.inner_text()


def release_stamp(page, html):
    url = "https://example.github.io/spiel/"

    def serve(route):
        if route.request.method == "HEAD":
            route.fulfill(headers={"Last-Modified": "Mon, 01 Jun 2026 22:15:30 GMT"})
        else:
            route.fulfill(body=html, content_type="text/html")

    page.route(url, serve)
    page.goto(url)
    release = page.locator('.lobby time[datetime="2026-06-01T22:15:30.000Z"]')
    release.wait_for()
    assert "02.06.2026" in release.inner_text() and "00:15:30" in release.inner_text()
    page.locator('[data-do=count][data-key="1"]').click()
    assert release.is_visible()


def computer_players(page):
    page.evaluate("localStorage.clear()")
    page.reload()
    page.locator('[data-do=count][data-key="4"]').click()
    assert page.locator('[data-computer]').count() == 3
    for i, level in enumerate(["easy", "medium", "hard"], 1):
        page.select_option(f'[data-computer="{i}"]', level)
    # Suggested names follow the difficulty and the realm.
    assert page.input_value('[data-seat="3"]') == "Berserker Zarg"
    page.select_option('[data-race="3"]', "4")
    assert page.input_value('[data-seat="3"]') == "Hexe Syra"
    # A computer takes two lines. Its realm bonus waits behind the book symbol, people read theirs.
    bonus = page.locator("#race-3")
    assert bonus.is_hidden() and page.locator("#race-0").is_visible()
    # Scrolling closes an open rule, so let it finish before the click.
    page.locator("#mana-3 .rule-mark").scroll_into_view_if_needed()
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    page.locator("#mana-3 .rule-mark").click()
    realm = page.locator("#mana-3 .rule-text")
    assert "Schattenzauber" in realm.inner_text() and "+2" in realm.inner_text()
    assert realm.evaluate("e => getComputedStyle(e).display") == "block"
    page.keyboard.press("Escape")
    page.select_option('[data-computer="3"]', "")
    assert bonus.is_visible() and not page.locator("#mana-3 .rule-mark").count()
    assert "+2" in page.locator("#mana-3").inner_text()
    page.select_option('[data-computer="3"]', "hard")
    for size in ({"width": 360, "height": 640}, {"width": 1280, "height": 720}):
        page.set_viewport_size(size)
        assert page.locator(".seat").last.bounding_box()["height"] < 100
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        ends = [page.locator(s).bounding_box() for s in ("#mana-3 .rule-mark", '[data-race="3"]')]
        assert ends[0]["x"] + ends[0]["width"] <= ends[1]["x"] + ends[1]["width"] + 1
    page.fill('[data-seat="2"]', "Erika")
    page.select_option('[data-computer="2"]', "")
    page.select_option('[data-race="2"]', "0")
    assert page.input_value('[data-seat="2"]') == "Erika"
    page.select_option('[data-computer="2"]', "medium")
    page.locator('[data-do=count][data-key="1"]').click()
    assert not page.locator('[data-computer]').count()
    page.locator('[data-do=count][data-key="4"]').click()
    begin(page, [None,None])
    g = state(page)
    assert [p["computer"] for p in g["players"]] == [None, "easy", "medium", "hard"]
    assert g["players"][3]["race"] == 4
    g["players"][1]["bag"].update(food=6,wood=2,stone=2,ore=2,gold=1)
    g["players"][0]["bag"].update(gold=3,food=4)
    g["players"][0]["army"] = [0] * len(g["players"][0]["army"])
    load_state(page,g)
    click(page, "trade")
    page.select_option('[name=partner]', "1")
    page.select_option('[name=give]', "gold")
    page.select_option('[name=take]', "food")
    page.fill('[name=amount]', "2")
    assert "Computer stimmt zu" in page.locator("#deal button").inner_text()
    page.locator("#deal button").click()
    assert "Handel abgeschlossen" in page.locator("#modal-heading").inner_text()
    click(page, "close")
    click(page, "pass")
    command(page, "pass")
    assert page.locator(".curtain h2").inner_text() == "Spieler 1"
    assert state(page)["round"] == 2
    page.locator(".computer-reports summary").click()
    assert "Erika" in page.locator(".computer-reports").inner_text()
    after = state(page)
    page.reload()
    click(page, "resume")
    assert state(page) == after
    click(page, "ready")
    click(page, "overview")
    for level in ["Leicht", "Mittel", "Schwer"]:
        assert "KI " + level in page.locator("dialog").inner_text()
    click(page, "close")
    click(page, "history")
    assert "Hexe Syra" in page.locator("dialog").inner_text()
    click(page, "close")


def thinking_computer(page):
    # An extreme computer looks ahead. The page stays alive, blocks input and keeps the human's action.
    page.evaluate("localStorage.clear()")
    page.reload()
    page.select_option('[data-computer="1"]', "extreme")
    begin(page, [None,None])
    click(page, "pass")
    command(page, "pass")
    expect(page.locator("#thinking")).to_have_text("Königin Faye überlegt …")
    assert page.evaluate("document.querySelector('#app').inert")
    assert page.workers
    saved = state(page)
    assert saved["active"] == 1 and saved["players"][0]["done"]
    page.reload()
    click(page, "resume")
    expect(page.locator(".curtain h2")).to_have_text("Spieler 1", timeout=30000)
    expect(page.locator("#thinking")).to_be_hidden()
    assert not page.evaluate("document.querySelector('#app').inert")
    assert state(page)["round"] == 2
    page.locator(".computer-reports summary").click()
    assert "Königin Faye" in page.locator(".computer-reports").inner_text()


def incompatible_saves(page):
    # A previous release never reaches the game. Keep both records intact until replacement.
    for count in (1, 2):
        save = {"version": 2, "players": [{}] * count, "round": 12}
        page.evaluate("([key,data]) => localStorage.setItem(key,data)", [SAVE, json.dumps(save)])
        page.reload()
        assert "anderen Version" in page.locator(".old-save").inner_text()
        assert page.locator("[data-do=resume]").count() == 0
        assert state(page) == save
    page.evaluate("localStorage.setItem('reiche-online', JSON.stringify({version:'old',code:'1234'}))")
    page.reload()
    click(page, "online")
    assert "anderen Version" in page.locator(".old-save").inner_text()
    assert page.locator("[data-do=online-resume]").count() == 0


def main():
    html = subprocess.check_output(["node", "scripts/export.js"], cwd=ROOT)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(4000)
        # Repeated reloads of the embedded map and fonts can take longer on a busy test machine.
        page.set_default_navigation_timeout(15000)
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.route(URL, lambda route: route.fulfill(body=html, content_type="text/html"))
        # Reproduce an embedded viewer without form submission or local storage.
        page.set_content(f'<iframe sandbox="allow-scripts" src="{URL}" width="1200" height="700"></iframe>')
        market(page.frame_locator("iframe"))
        release_stamp(page, html)
        page.goto(URL)
        stamp = page.locator(".lobby time")
        version = subprocess.check_output(
            ["node", "-p", "require('./src/game/game.js').version"], cwd=ROOT, text=True
        ).strip()
        assert stamp.is_visible() and stamp.inner_text().startswith(f"Version {version} · ")
        assert stamp.evaluate("el => Date.parse(el.dateTime) === Date.parse(document.querySelector('meta[name=release]').content)")
        market(page)
        assert not stamp.is_visible()
        attack_target_order(page)
        rival_odds(page)
        rule_hints(page)
        map_camera(page)
        touch_map(browser, html, state(page))
        field_blockade(page)
        turns(page)
        economy(page)
        trade_defaults(page)
        market_three(page)
        mixed_recruitment_and_movement(page)
        magic(page)
        road_after_build(page)
        building_biomes(page)
        build_menu(page)
        settlements(page)
        ruins(page)
        siege(page)
        solo(page)
        goal_presets(page)
        maps(page)
        solo_bonuses(page)
        overview(page)
        dashboard(page)
        computer_players(page)
        thinking_computer(page)
        incompatible_saves(page)
        assert not errors, errors
        print("Markets, maps, turns, settlements, magic, supply, combat, victory, solo play, computer turns, player overview and turn log passed.")


if __name__ == "__main__":
    main()
