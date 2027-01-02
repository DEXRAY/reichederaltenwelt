"""Integration test with a local PeerServer and isolated Chromium browser profiles."""
import html
import json
import mimetypes
import os
import re
import shutil
import socket
import subprocess
import threading
import time
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from playwright.sync_api import expect, sync_playwright

from browser import ROOT, choose_map, click, command, place


@contextmanager
def local_site():
    peerjs = os.getenv("PEERJS_BIN") or shutil.which("peerjs")
    if not peerjs:
        raise RuntimeError("Install peer@1.0.2 and put peerjs on PATH, or set PEERJS_BIN.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    index = (ROOT / "index.html").read_bytes()
    public = {
        "/" + path.relative_to(ROOT).as_posix(): path
        for pattern in ("src/**/*.js", "styles/*.css", "assets/**/*", "vendor/*.js")
        for path in ROOT.glob(pattern) if path.is_file()
    }
    fixture = subprocess.check_output(["node", "scripts/export.js"], cwd=ROOT)
    ice = html.escape(json.dumps(json.loads(os.getenv("PEER_ICE", "[]"))))

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            path = self.path.split("?")[0]
            if path in public:
                self.send_response(200)
                self.send_header("Content-Type", mimetypes.guess_type(path)[0])
                self.end_headers()
                self.wfile.write(public[path].read_bytes())
                return
            # The HTTP port deliberately offers no signalling service for the tab test.
            signalling = self.server.server_port if self.path == "/offline" else port
            config = (f'<meta name="peer-server" content="http://127.0.0.1:{signalling}/">'
                      f'<meta name="peer-ice" content="{ice}">')
            body = (index if path == '/' else fixture).replace(b'<head>', b'<head>' + config.encode())
            if self.path == "/old":
                body = re.sub(rb"const version = '[^']+'", b"const version = 'old'", body, count=1)
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        peer = subprocess.Popen([peerjs, "--host", "127.0.0.1", "--port", str(port)])
        try:
            for _ in range(100):
                with socket.socket() as sock:
                    if sock.connect_ex(("127.0.0.1", port)) == 0:
                        break
                time.sleep(0.05)
            else:
                raise RuntimeError("PeerServer did not start.")
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            peer.terminate()
            peer.wait(timeout=5)
            server.shutdown()


def join(page, code):
    click(page, "online")
    page.fill("#join-code", code)
    click(page, "online-join")


def ready(page, name, race):
    page.fill("#online-name", name)
    page.select_option("#online-race", str(race))
    click(page, "online-ready")
    expect(page.locator("#online-race")).to_be_disabled()


def host_game(page):
    return page.evaluate("JSON.parse(localStorage['reiche-online']).room.game")


def found(host, guest, resume=False, founding=None):
    click(host, "online-start")
    expect(host.locator(".found-order")).to_be_visible()
    if founding:
        founding(host)
    while True:
        game = host_game(host)
        if not game["setup"]:
            break
        step = game["setup"]["step"]
        if resume and step == 1:
            guest.reload()
            click(guest, "online-resume")
            expect(guest.locator(".found-order")).to_be_visible(timeout=25000)
            assert host_game(host)["setup"] == game["setup"]
        player = game["players"][game["active"]]
        if not player.get("computer"):
            page = [host,guest][player["id"]]
            expect(page.locator(".toolbar strong")).to_have_text(f"Gründung · {step+1}/{len(game['players'])*2}")
            expect(page.locator(".start-dot").first).to_be_visible()
            key=host.evaluate("""() => {
                const g=JSON.parse(localStorage['reiche-online']).room.game;
                const p=g.players[g.active], available=World.startSites(g);
                const needs=p.home?'food':'wood';
                return available.find(k=>g.vertices[k].cells.some(i=>g.cells[i].type===needs))
            }""")
            place(page, key)
        host.wait_for_function("step => JSON.parse(localStorage['reiche-online']).room.game.setup?.step !== step",
                               arg=step)
    expect(guest.locator(".season")).to_be_visible()
    assert all(p["home"] for p in game["players"])


def online(new_page):
    host, guest = new_page(), new_page()
    click(host, "online")
    host.fill("#target", "29")
    click(host, "online-create")
    code = host.locator(".room-code strong").inner_text()
    assert re.fullmatch(r"[0-9]{4}", code)
    old = new_page("old")
    join(old, code)
    expect(old.locator(".connecting")).to_contain_text("Andere Spielversion", timeout=15000)
    old.close()
    join(guest, code)
    click(guest,"heraldry")
    guest.locator('[data-choice=color][value="0"]').click()
    guest.locator('[data-choice=emblem][value="4"]').click()
    click(guest,"apply-shield")
    ready(guest, "Johana", 3)
    expect(host.locator(".room-seats")).to_contain_text("1 von 2 bereit")
    assert host.locator("[data-do=online-start]").is_disabled()
    assert guest.locator("[data-do=online-start]").count() == 0
    # Everybody sees the map of the host. Another one has to be confirmed again.
    shown = host.locator(".map-code").inner_text()
    expect(guest.locator(".map-code")).to_have_text(shown)
    assert guest.locator("[data-do=map]").count() == 0
    ready(host, "Alrik", 0)
    expect(host.locator("[data-do=online-start]")).to_be_enabled()
    click(host, "map")
    host.locator("#map-next").click()
    click(host, "apply-map")
    expect(guest.locator(".map-code")).not_to_have_text(shown)
    choose_map(host, "Landenge")
    expect(guest.locator(".room-map figcaption")).to_contain_text("Landenge")
    assert guest.locator(".map-code").inner_text() == host.locator(".map-code").inner_text()
    expect(guest.locator(".room-seats")).to_contain_text("0 von 2 bereit")
    expect(guest.locator("#online-name")).to_be_enabled()
    assert guest.locator("#online-name").input_value() == "Johana"
    assert host.locator("[data-do=online-start]").is_disabled()
    click(guest, "online-ready")
    ready(host, "Alrik", 0)
    expect(host.locator("[data-do=online-start]")).to_be_enabled()
    found(host, guest)
    assert len(host_game(host)["cells"]) == guest.locator(".map [data-do=cell]").count()
    expect(guest.locator(".identity")).to_contain_text("Orks")
    expect(host.locator(".identity")).to_contain_text("Menschen")
    assert host_game(host)["target"] == 29
    assert [(p["color"],p["emblem"]) for p in host_game(host)["players"]] == [(1,0),(0,4)]

    # Fund a later trade and research regardless of the random start fields.
    host.reload()
    host.evaluate("""() => {
        const data = JSON.parse(localStorage['reiche-online'])
        for (const p of data.room.game.players) Object.assign(p.bag,{wood:4,food:5,gold:3})
        localStorage.setItem('reiche-online', JSON.stringify(data))
    }""")
    click(host, "online-resume")
    expect(host.locator(".open-turns")).to_have_text("Noch am Zug · Alrik, Johana", timeout=25000)
    # Both act in the same round. Opening a dialog cannot pause the other player.
    click(host, "research")
    click(guest, "trade")
    guest.select_option("[name=partner]", "0")
    assert guest.locator("[name=give]").input_value() == "food"
    guest.select_option("[name=give]", "wood")
    guest.select_option("[name=take]", "gold")
    guest.locator("#deal button").click()
    expect(host.locator("dialog")).to_be_visible()
    click(host, "close")
    click(host, "online-offers")
    click(host, "online-accept")
    expect(guest.locator("[data-do=trade]")).to_be_disabled()
    assert host_game(host)["players"][0]["bag"]["wood"] == 5
    click(guest, "research")
    command(guest, "war")
    expect(guest.locator(".ap")).to_contain_text("1 / 2")
    click(guest, "recruit")
    guest.select_option('[data-unit="0"]', "1")
    command(guest, "recruit")
    click(guest, "pass")
    command(guest, "pass")
    expect(guest.locator(".end-panel")).to_contain_text("Runde beendet")
    expect(host.locator(".online-bar")).to_contain_text("1/2 fertig")
    expect(guest.locator(".end-panel")).to_contain_text("Noch am Zug · Alrik")
    guest.locator(".map [data-do=cell]").first.click()
    expect(guest.locator("dialog")).to_be_visible()
    assert guest.locator('dialog [data-do=cmd]:enabled').count() == 0
    click(guest, "close")
    click(guest, "history")
    click(host, "research")
    command(host, "war")
    expect(guest.locator("dialog")).to_contain_text("Alrik – Berufssoldaten erforscht")
    click(host, "pass")
    command(host, "pass")
    expect(guest.locator(".season")).to_contain_text("Runde 2")
    assert guest.locator(".season").inner_text() == host.locator(".season").inner_text()
    assert not guest.locator("dialog").is_visible()
    assert host_game(host)["players"][1]["tech"]["war"] == 1

    # Cast a variant on the guest, then verify the actual paid cost and known bonus on the host.
    mana = host_game(host)["players"][1]["bag"]["red"]
    click(guest, "spell")
    guest.get_by_role("button", name="Sicher +20").click()
    expect(guest.locator(".ap")).to_contain_text("1 / 2")
    caster = host_game(host)["players"][1]
    assert caster["effects"]["ready"]["bonus"] == 20
    assert caster["bag"]["red"] == mana - 2

    # Restore a host and then a guest. Rejoining must reuse that seat and its AP.
    host.reload()
    click(host, "online-resume")
    expect(host.locator(".open-turns")).to_have_text("Noch am Zug · Alrik, Johana", timeout=25000)
    # Simulate the last acknowledgement getting lost just before a guest reload.
    guest.evaluate('''() => {
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) {
            if (key === 'reiche-online' && !JSON.parse(value).pending) return
            original.call(this, key, value)
        }
    }''')
    click(guest, "pass")
    command(guest, "pass")
    expect(host.locator(".online-bar")).to_contain_text("1/2 fertig")
    assert guest.evaluate("JSON.parse(localStorage['reiche-online']).pending.cmd.type") == "pass"
    before = host_game(host)
    guest.reload()
    click(guest, "online-resume")
    expect(guest.locator(".end-panel")).to_contain_text("Runde beendet", timeout=15000)
    assert host_game(host) == before
    assert not guest.evaluate("JSON.parse(localStorage['reiche-online']).pending")
    assert "room" not in guest.evaluate("JSON.parse(localStorage['reiche-online'])")
    contested_road(host, guest)
    host.close()
    guest.close()


def contested_road(host, guest):
    # Different free edges to the same junction. Only the first may be built.
    click(host, "pass")
    command(host, "pass")
    expect(guest.locator(".season")).to_contain_text("Runde 3")
    assert host_game(host)["players"][1]["effects"]["ready"]["bonus"] == 20
    assert "Ernte" not in guest.locator(".dispatch").inner_text()
    host.reload()
    edges = host.evaluate("""() => {
        const data = JSON.parse(localStorage['reiche-online'])
        const g = data.room.game
        const [a,b,mid,c,d] = g.cells.find(t=>t.points.every(k=>!g.vertices[k].town &&
            g.vertices[k].roads.every(e=>g.roads[e].owner===undefined))).points
        const edge = (x,y)=>[x,y].sort().join('/')
        g.roads[edge(a,b)].owner = 0
        g.roads[edge(c,d)].owner = 1
        localStorage.setItem('reiche-online', JSON.stringify(data))
        return [edge(b,mid),edge(mid,c)]
    }""")
    click(host, "online-resume")
    expect(host.locator(".open-turns")).to_have_text("Noch am Zug · Alrik, Johana", timeout=25000)
    for page, edge in zip([host, guest], edges):
        click(page, "road")
        page.locator(f'[data-do=pick][data-key="{edge}"]').click()
    before = host_game(host)["players"][0]
    command(guest, "road")
    expect(guest.locator(".ap")).to_contain_text("1 / 2")
    command(host, "road")
    expect(host.locator("dialog")).to_contain_text("Fremde Straße")
    game = host_game(host)
    assert game["roads"][edges[1]]["owner"] == 1 and "owner" not in game["roads"][edges[0]]
    assert game["players"][0] == before
    click(guest, "profile")
    guest.get_by_role("button", name="Ablegen · 0 AP").click()
    expect(guest.locator("dialog")).not_to_be_visible()
    assert "ready" not in host_game(host)["players"][1]["effects"]
    expect(guest.locator(".ap")).to_contain_text("1 / 2")


def computer_game(new_page):
    host, guest = new_page(), new_page()
    click(host, "online")
    click(host, "online-create")
    code = host.locator(".room-code strong").inner_text()
    join(guest, code)
    ready(guest, "Lena", 2)
    assert guest.locator("[data-do=online-computer]").count() == 0
    host.locator(".add-computer").click()
    host.select_option("#computer-level", "easy")
    host.select_option("#computer-race", "4")
    click(host, "online-computer-save")
    expect(guest.locator(".room-seats")).to_contain_text("Schattenelfen · KI Leicht")
    host.locator(".room-seat [data-do=online-computer]").click()
    host.select_option("#computer-level", "extreme")
    click(host, "online-computer-save")
    expect(guest.locator(".room-seats")).to_contain_text("Schattenelfen · KI Extrem")
    host.locator(".add-computer").click()
    click(host, "online-computer-save")
    host.locator(".room-seat [data-do=online-computer]").last.click()
    click(host, "online-remove")
    expect(guest.locator(".room-seat")).to_have_count(3)
    ready(host, "Nils", 0)
    found(host, guest)
    expect(guest.locator(".online-bar")).to_contain_text("0/3 fertig")
    # Restart the host after the first computer action and continue the same seat.
    host.wait_for_function("JSON.parse(localStorage['reiche-online']).room.game.players[2].used.length > 0")
    host.reload()
    click(host, "online-resume")
    expect(host.locator(".open-turns")).to_contain_text("Nils, Lena", timeout=25000)
    expect(guest.locator(".online-bar")).to_contain_text("1/3 fertig", timeout=25000)
    game = host_game(host)
    assert game["round"] == 1
    assert game["players"][2]["computer"] == "extreme"
    assert game["players"][2]["done"] and game["players"][2]["ap"] == 0
    assert all(p["ap"] == 2 for p in game["players"][:2])
    click(guest, "online-roster")
    expect(guest.locator("dialog")).to_contain_text("KI Extrem")
    click(guest, "close")
    click(guest, "pass")
    command(guest, "pass")
    expect(host.locator(".online-bar")).to_contain_text("2/3 fertig")
    click(host, "pass")
    command(host, "pass")
    expect(guest.locator(".season")).to_contain_text("Runde 2")
    click(guest, "history")
    expect(guest.locator("dialog")).to_contain_text(game["players"][2]["name"] + " –")
    host.close()
    guest.close()


def founding_bar(page):
    # The next connection attempt redraws the bar, which must not claim that everyone is to move.
    text = page.evaluate("""() => new Promise(resolve => {
        const bar = document.querySelector('.online-bar');
        new MutationObserver((_, watch) => { watch.disconnect(); resolve(bar.innerText); })
            .observe(bar, {childList: true});
    })""")
    assert "Rolf" in text and "Noch am Zug" not in text, text


def offline_tabs(new_page):
    host = new_page("offline")
    click(host, "online")
    click(host, "online-create")
    code = host.locator(".room-code strong").inner_text()
    guest = new_page("offline", host.context)
    guest.set_viewport_size({"width": 390, "height": 844})
    join(guest, code)
    ready(guest, "Gerda", 4)
    ready(host, "Rolf", 1)
    found(host, guest, resume=True, founding=founding_bar)
    expect(guest.locator(".online-bar")).to_contain_text("0/2 fertig")
    assert guest.evaluate("document.body.scrollWidth <= innerWidth")
    click(host, "spell")
    host.locator("dialog .spell-list .row").filter(has_text="Keimsegen").get_by_role("button", name="Holz").click()
    expect(host.locator(".ap")).to_contain_text("1 / 2")
    click(guest, "pass")
    command(guest, "pass")
    expect(host.locator(".online-bar")).to_contain_text("1/2 fertig")
    guest.reload()
    click(guest, "online-resume")
    expect(guest.locator(".identity")).to_contain_text("Gerda")
    assert host_game(host)["players"][1]["done"]
    click(host, "pass")
    command(host, "pass")
    expect(guest.locator(".season")).to_contain_text("Runde 2")
    second = host_game(host)
    assert "seed" not in second["players"][0]["effects"]
    assert [d["result"] for d in second["dispatches"] if d.get("follow")] == ["+1 Holz"]
    host.close()
    guest.close()


def main():
    with local_site() as url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        errors = []

        def new_page(path="", context=None):
            page = (context or browser.new_context()).new_page()
            page.set_default_timeout(20000)
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.goto(url + path)
            return page

        online(new_page)
        computer_game(new_page)
        offline_tabs(new_page)
        assert not errors, errors
        print("WebRTC, lobby, maps, versions, trade, automatic turn ending, waiting, rejoining, computer players and offline tabs passed.")


if __name__ == "__main__":
    main()
