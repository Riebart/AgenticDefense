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
    # Center the first opening on each starting wall.
    page.evaluate('''() => {
        const random = Math.random;
        Math.random = () => 0.5;
        document.querySelector('#btn-start').addEventListener('click', () => {
            Math.random = random;
        }, { once: true });
    }''')
    page.locator('#btn-start').click()
    expect(page.locator('#modal-start')).to_be_hidden()
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_visible()
    canvas = page.locator('canvas').first
    width = canvas.evaluate('(canvas) => canvas.width')
    page.set_viewport_size({"width": 800, "height": 700})
    page.wait_for_function('(width) => document.querySelector("canvas").width !== width', arg=width)
    # Stop scheduling simulation frames before resuming so the defender
    # cannot finish patching before the recall click.
    page.evaluate('() => { window.requestAnimationFrame = () => 0; }')
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_hidden()

    recallable = page.locator('.roster-pill.recallable')
    expect(recallable).to_have_count(0)
    arena = canvas.bounding_box()
    assert arena is not None, 'Arena canvas is not visible'
    # Outer wall x = 0.33; the playable arena has 38px top and 14px bottom padding.
    page.mouse.click(arena['x'] + 0.33 * arena['width'],
                     arena['y'] + 38 + (arena['height'] - 38 - 14) / 2)
    expect(recallable).to_have_count(1)
    recallable.click()
    expect(recallable).to_have_count(0)
    assert not errors, errors
    browser.close()
