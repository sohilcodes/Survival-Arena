"""Checks that enemies can reach the player on every map, plus joystick/keyboard movement."""
import pathlib, sys
from playwright.sync_api import sync_playwright
url = (pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html').as_uri()
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    pg = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True).new_page()
    errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url); pg.wait_for_selector('#scr-menu.active', timeout=60000)
    for mid in ['m1', 'm3', 'm5']:
        print(mid, pg.evaluate('''(id) => { const A = window.__arena; A.ui.action('start', id); const out = {};
          for (const spot of [[0,13],[-28,-24],[25,5]]) { const g = A.game; g.waveTimer = 1e9;
            g.p.pos.set(spot[0], 0, spot[1]); g.world.resolve(g.p.pos, .5);
            g.enemies.forEach(e => e.dead = true); for (let i = 0; i < 60; i++) A.tick(1/30);
            g.world.spawns.forEach((s, i) => g.spawnEnemy(['soldier','runner','heavy','armored'][i%4], s));
            for (let i = 0; i < 1200; i++) { g.p.hp = g.p.maxHp; A.tick(1/30); }
            out[spot] = g.enemies.filter(e => !e.dead && e.pos.distanceTo(g.p.pos) > e.def.range + 1).map(e => e.type + '@' + e.pos.x.toFixed(0) + ',' + e.pos.z.toFixed(0)); }
          return out; }''', mid))
    pg.evaluate("window.__arena.ui.action('start','m1')")
    pos = lambda: pg.evaluate('window.__arena.game.p.pos.toArray()')
    a = pos()
    pg.dispatch_event('#stick-zone', 'pointerdown', {'pointerId': 7, 'pointerType': 'touch', 'clientX': 120, 'clientY': 320})
    pg.dispatch_event('#stick-zone', 'pointermove', {'pointerId': 7, 'pointerType': 'touch', 'clientX': 120, 'clientY': 250})
    pg.evaluate('for (let i=0;i<30;i++) window.__arena.tick(1/30)')
    pg.dispatch_event('#stick-zone', 'pointerup', {'pointerId': 7, 'pointerType': 'touch'}); print('joystick', a, '->', pos())
    a = pos(); pg.keyboard.down('KeyD'); pg.evaluate('for (let i=0;i<15;i++) window.__arena.tick(1/30)'); pg.keyboard.up('KeyD'); print('keyboard', a, '->', pos())
    pg.keyboard.press('Space'); pg.evaluate('for (let i=0;i<8;i++) window.__arena.tick(1/30)'); print('jump height', pos()[1])
    pg.keyboard.press('KeyP'); pg.evaluate('window.__arena.tick(1/30)'); print('screen', pg.evaluate('window.__arena.ui.current'))
    pg.click('#scr-pause [data-act="settings"]'); pg.click('[data-arg="high"]'); pg.wait_for_timeout(500)
    pg.screenshot(path=sys.argv[1] + '/settings.png')
    pg.click('#scr-settings [data-act="go"]'); pg.click('[data-act="resume"]'); pg.wait_for_timeout(2500)
    pg.screenshot(path=sys.argv[1] + '/high.png'); print('errors', errors)
    b.close()
