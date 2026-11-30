from playwright.sync_api import expect, sync_playwright

URL = 'http://127.0.0.1:8765/index.html'

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(URL, wait_until='load')
    expect(page.locator('#modal-start')).to_be_visible()
    page.locator('#tutorial-opt-in').uncheck()
    page.evaluate('''() => {
        const random = Math.random;
        Math.random = () => 0.5;
        document.querySelector('#btn-start').addEventListener('click', () => {
            Math.random = random;
        }, { once: true });
    }''')
    page.locator('#btn-start').click()
    expect(page.locator('#modal-start')).to_be_hidden()
    expect(page.locator('#btn-tutorial-tips')).to_have_attribute('aria-disabled', 'true')
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_visible()
    canvas = page.locator('canvas').first
    width = canvas.evaluate('(canvas) => canvas.width')
    page.set_viewport_size({'width': 800, 'height': 700})
    page.wait_for_function('(width) => document.querySelector("canvas").width !== width', arg=width)
    page.evaluate('() => { window.requestAnimationFrame = () => 0; }')
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_hidden()
    recallable = page.locator('.roster-pill.recallable')
    expect(recallable).to_have_count(0)
    arena = canvas.bounding_box()
    assert arena is not None, 'Arena canvas is not visible'
    page.mouse.click(arena['x'] + 0.33 * arena['width'],
                     arena['y'] + 38 + (arena['height'] - 38 - 14) / 2)
    expect(recallable).to_have_count(1)
    recallable.click()
    expect(recallable).to_have_count(0)
    assert not errors, errors
    page.close()

    tutorial = browser.new_page(viewport={'width': 1280, 'height': 900})
    tutorial_errors = []
    tutorial.on('pageerror', lambda error: tutorial_errors.append(str(error)))
    tutorial.goto(URL + '?res=native', wait_until='load')
    tutorial.locator('#tutorial-opt-in').check()
    tips = tutorial.locator('#btn-tutorial-tips')
    modal = tutorial.locator('#modal-tutorial')
    continue_button = tutorial.locator('#btn-tutorial-continue')
    off_button = tutorial.locator('#btn-tutorial-off')
    clock = tutorial.locator('#hud-time')
    expect(tips).to_have_attribute('aria-disabled', 'true')
    tutorial.locator('#btn-start').click()
    expect(modal).to_be_visible()
    expect(tutorial.locator('#tutorial-title')).to_have_text('Tutorial tips are over here!')
    expect(continue_button).to_be_focused()
    frozen = clock.inner_text()
    tutorial.keyboard.press('Escape')
    expect(modal).to_be_hidden()
    expect(tips).to_have_attribute('aria-disabled', 'false')
    expect(tips).to_have_css('color', 'rgb(255, 190, 11)')
    expect(clock).to_have_text(frozen)
    tutorial.keyboard.press('Space')
    expect(tutorial.locator('#modal-pause')).to_be_visible()
    tips.evaluate('(button) => button.click()')
    expect(modal).to_be_hidden()
    tutorial.keyboard.press('Space')
    tips.press('Enter')
    expect(modal).to_be_visible()
    expect(tutorial.locator('#tutorial-title')).to_have_text('Dispatch, travel, and queues')
    expect(continue_button).to_be_focused()
    tutorial.keyboard.press('Shift+Tab')
    expect(off_button).to_be_focused()
    tutorial.keyboard.press('Tab')
    expect(continue_button).to_be_focused()
    frozen = clock.inner_text()
    tutorial.keyboard.press('Escape')
    expect(tutorial.locator('#tutorial-title')).to_have_text('ARTEX scanning')
    expect(clock).to_have_text(frozen)
    off_button.click()
    expect(modal).to_be_hidden()
    expect(tips).to_have_attribute('aria-disabled', 'true')
    expect(clock).not_to_have_text(frozen)
    tips.evaluate('(button) => button.click()')
    expect(modal).to_be_hidden()
    assert not tutorial_errors, tutorial_errors
    tutorial.close()

    settings_page = browser.new_page(viewport={'width': 1280, 'height': 900}, device_scale_factor=1.5)
    settings_errors = []
    settings_page.on('pageerror', lambda error: settings_errors.append(str(error)))
    settings_page.goto(URL, wait_until='load')
    settings_page.locator('#btn-settings').click()
    settings_modal = settings_page.locator('#modal-settings')
    auto_box = settings_page.locator('#setting-res-auto')
    slider = settings_page.locator('#setting-res-slider')
    expect(settings_modal).to_be_visible()
    expect(auto_box).to_be_checked()
    expect(slider).to_be_disabled()
    auto_box.uncheck()
    expect(slider).to_be_enabled()
    slider.fill('0.6')
    slider.dispatch_event('input')
    assert settings_page.evaluate('() => window.__res.mode') == 'manual'
    assert abs(settings_page.evaluate('() => window.__res.level') - 0.6) < 0.01
    settings_page.locator('#btn-settings-close').click()
    expect(settings_modal).to_be_hidden()
    settings_page.reload(wait_until='load')
    assert settings_page.evaluate('() => window.__res.mode') == 'manual'
    assert abs(settings_page.evaluate('() => window.__res.level') - 0.6) < 0.01
    assert not settings_errors, settings_errors
    browser.close()
