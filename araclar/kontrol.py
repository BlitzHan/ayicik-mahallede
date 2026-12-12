"""Hazır HTML'yi internetsiz bir tarayıcı oturumunda sına."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

def run(browser, url):
    page = browser.new_page(viewport={"width": 1024, "height": 680})
    page.context.set_offline(True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(60000)
    page.goto(url)
    page.locator('#ilk-kaydet').click()
    page.wait_for_function("!!__oyun.body && document.querySelector('#hazirlik').hidden")
    assert page.evaluate("__oyun.npcs.length > 0")
    page.keyboard.down('ArrowUp')
    page.evaluate('__oyun.step(.3)')
    page.keyboard.up('ArrowUp')
    assert page.evaluate('__oyun.body.pos.z < 6')
    page.keyboard.press('Space')
    page.evaluate('__oyun.step(.2)')
    assert page.evaluate('__oyun.body.pos.y > 1.15')
    page.evaluate('__oyun.step(1)')
    page.keyboard.press('KeyP')
    assert page.evaluate('__oyun.paused')
    page.locator('#devam').click()
    page.keyboard.press('KeyG')
    page.evaluate('__oyun.step(5)')
    assert page.locator('#eylem').is_visible()
    page.keyboard.press('KeyE')
    page.evaluate('__oyun.step(.25)')
    assert page.locator('#gorev-sayac').is_visible()
    print('Giriş, hareket, zıplama, mola, rehber ve ilk görev tamam.')
    for i in range(3):
        page.locator('#pist-dugme').click()
        page.locator('.ps-kart').nth(i).click()
        page.wait_for_function('!!__oyun.activeTrack')
        page.keyboard.down('ArrowUp')
        page.evaluate('__oyun.step(170)')
        page.keyboard.up('ArrowUp')
        assert page.evaluate('__oyun.paused && __oyun.lap.lap===3')
        assert page.evaluate('__oyun.store.progress().dereceler[__oyun.activeTrack.id]>0')
        print(page.evaluate('__oyun.activeTrack.def.ad'), 'üç tur tamam.')
        page.locator('#donus').click()
        page.wait_for_function('!__oyun.activeTrack')
    assert not errors, errors
    print('Hata yok.')

if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        try:
            run(browser, Path(sys.argv[1]).resolve().as_uri())
        finally:
            browser.close()
