from playwright.sync_api import expect, sync_playwright

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto('http://127.0.0.1:8765/index.html', wait_until='domcontentloaded')
    page.wait_for_load_state('load')
    expect(page.locator('#modal-start')).to_be_visible()
    page.locator('#tutorial-opt-in').uncheck()
    page.locator('#btn-start').click()
    expect(page.locator('#modal-start')).to_be_hidden()
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_visible()
    canvas = page.locator('canvas').first
    width = canvas.evaluate('(canvas) => canvas.width')
    page.set_viewport_size({"width": 800, "height": 700})
    page.wait_for_function('(width) => document.querySelector("canvas").width !== width', arg=width)
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_hidden()
    assert not errors, errors
    browser.close()
