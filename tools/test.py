"""Headless smoke test: python3 tools/test.py <screenshot-dir>"""
import sys, os, pathlib
from playwright.sync_api import sync_playwright
out = sys.argv[1]; os.makedirs(out, exist_ok=True)
url = (pathlib.Path(__file__).resolve().parent.parent / 'www' / 'index.html').as_uri()
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 915, 'height': 412}, has_touch=True, is_mobile=True)
    pg = ctx.new_page()
    pg.on('console', lambda m: errors.append(m.text) if m.type in ('error', 'warning') else None)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    pg.goto(url)
    pg.wait_for_selector('#scr-menu.active', timeout=60000)
    pg.wait_for_timeout(1200); pg.screenshot(path=f'{out}/menu.png')
    for s in ['character', 'weapons', 'shop', 'records', 'daily', 'missions']:
        pg.click(f'#scr-menu [data-arg="{s}"]'); pg.wait_for_timeout(700); pg.screenshot(path=f'{out}/{s}.png')
        pg.click(f'#scr-{s} [data-arg="menu"]'); pg.wait_for_timeout(400)
    pg.click('[data-arg="missions"]'); pg.wait_for_timeout(400)
    pg.click('[data-arg="m1"]'); pg.wait_for_timeout(800)
    # drive the simulation directly: software rendering is far too slow for real-time play
    sim = '''(n) => { const A = window.__arena, g = A.game; for (let i = 0; i < n && !g.over; i++) {
        const live = g.enemies.filter(e => !e.dead);
        const t = live.sort((x, y) => x.pos.distanceTo(g.p.pos) - y.pos.distanceTo(g.p.pos))[0];
        if (t) { const dx = t.pos.x - g.p.pos.x, dz = t.pos.z - g.p.pos.z; g.p.yaw = Math.atan2(dx, dz); g.p.pitch = -.06;
          if (i % 8 === 0) g.damageEnemy(t, 60, false, t.pos.clone().setY(1)); }
        g.p.hp = g.p.maxHp; A.tick(1/30); }
        return { wave: g.wave, kills: g.stats.kills, alive: g.enemies.length, over: g.over }; }'''
    print('early', pg.evaluate(sim, 200)); pg.wait_for_timeout(1500); pg.screenshot(path=f'{out}/play.png')
    pg.click('#btn-pause'); pg.wait_for_timeout(1200); pg.screenshot(path=f'{out}/pause.png')
    pg.click('[data-act="resume"]'); pg.wait_for_timeout(300)
    # real shooting through the on-screen button
    before = pg.evaluate('window.__arena.game.gun.ammo')
    pg.dispatch_event('#btn-fire', 'pointerdown', {'pointerId': 5, 'pointerType': 'touch'})
    pg.evaluate('new Promise(r => setTimeout(r, 50))'); pg.evaluate('window.__arena.tick(1/30)')
    pg.dispatch_event('#btn-fire', 'pointerup', {'pointerId': 5, 'pointerType': 'touch'})
    print('ammo', before, '->', pg.evaluate('window.__arena.game.gun.ammo'))
    print('mid', pg.evaluate(sim, 6000))
    pg.wait_for_selector('#scr-victory.active', timeout=20000); pg.wait_for_timeout(900); pg.screenshot(path=f'{out}/victory.png')
    pg.click('#scr-victory [data-act="quit"]'); pg.wait_for_timeout(500)
    # every map, every enemy type, then death
    for mid in ['m3', 'm5']:
        pg.evaluate('''(id) => { const A = window.__arena; A.ui.action('start', id); const g = A.game; g.waveTimer = 999;
          const P = g.p.pos; ['soldier','runner','heavy','armored','boss'].forEach((t, i) => g.spawnEnemy(t, P.clone().set(-7 + i*3.5, 0, i === 4 ? -2 : 3)));
          for (let i = 0; i < 25; i++) { g.p.hp = g.p.maxHp; A.tick(1/30); } }''', mid)
        pg.wait_for_timeout(2500); pg.screenshot(path=f'{out}/{mid}.png')
        pg.evaluate('() => { const A = window.__arena; for (let i = 0; i < 1500 && !A.game.over; i++) A.tick(1/30); }')
        print(mid, 'died:', pg.evaluate('window.__arena.game.over'))
        pg.wait_for_selector('#scr-gameover.active', timeout=20000); pg.wait_for_timeout(600); pg.screenshot(path=f'{out}/gameover.png')
        pg.click('#scr-gameover [data-act="quit"]'); pg.wait_for_timeout(300)
    print('draw calls ok; errors:', errors[:10])
    b.close()
