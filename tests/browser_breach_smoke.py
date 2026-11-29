from playwright.sync_api import expect, sync_playwright

URL = 'http://127.0.0.1:8765/index.html'
MARKER = 'let lastTimestamp = 0;'
FIXTURE = '''
window.seedCoreBreachForSmoke = () => {
    if (gameMode !== 'playing') throw new Error('Expected an active run');
    state.balls.push({
        xNorm: CORE_X_NORM - 0.006, yNorm: 0.5,
        vxNorm: 0.5, vyNorm: 0, trail: [], passedPaddle: true,
        passedWallIds: new Set(state.walls.map(wall => wall.id))
    });
};
'''

def serve_fixture(route):
    response = route.fetch()
    html = response.text()
    assert html.count(MARKER) == 1, 'Expected one animation loop fixture marker'
    route.fulfill(response=response, body=html.replace(MARKER, MARKER + FIXTURE, 1))

with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    page = browser.new_page(viewport={'width': 1280, 'height': 900})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route(URL, serve_fixture)
    page.goto(URL)
    page.locator('#tutorial-opt-in').uncheck()
    page.locator('#btn-start').click()
    expect(page.locator('#modal-start')).to_be_hidden()
    game_over = page.locator('#modal-gameover')
    expect(game_over).to_be_hidden()

    # Place a game projectile past the walls and shield, just short of the core.
    # Let the real simulation detect the collision and complete the breach.
    page.evaluate('() => window.seedCoreBreachForSmoke()')
    expect(game_over).to_be_visible(timeout=10000)
    page.locator('#btn-replay').click()
    expect(game_over).to_be_hidden()
    expect(page.locator('#modal-start')).to_be_hidden()
    page.keyboard.press('Space')
    expect(page.locator('#modal-pause')).to_be_visible()
    assert not errors, errors
    browser.close()
