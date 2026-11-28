#!/usr/bin/env python3
"""Wire the issue 2 tutorial UI and purchase checks. One-shot."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]

def replace_once(path, old, new, label):
    file = ROOT / path
    text = file.read_text(encoding='utf-8')
    if new in text:
        print(f'{path}: {label} already present')
        return False
    if old not in text:
        print(f'wire issue2: missing {label} in {path}', file=sys.stderr)
        sys.exit(1)
    file.write_text(text.replace(old, new, 1), encoding='utf-8', newline='\n')
    print(f'{path}: {label}')
    return True

def main():
    changed = False
    changed |= replace_once('src/index.shell.html', '<!-- GAME_CSS:END -->\n</head>', '''<!-- GAME_CSS:END -->\n<style>\n.tutorial-opt-in{display:flex;align-items:flex-start;gap:8px;max-width:560px;margin:0 auto 12px;text-align:left;color:#d5e4f8;font-size:13px;}\n.tutorial-opt-in input{margin-top:3px;}\n#modal-tutorial .modal-card{text-align:left;}\n#modal-tutorial .tutorial-body{max-height:46vh;overflow:auto;margin:8px 0 14px;}\n#modal-tutorial .tutorial-body p{margin:0 0 10px;line-height:1.45;}\n</style>\n</head>''', 'tutorial css')
    changed |= replace_once('src/index.shell.html', '<div class="modal-actions">\n                        <button id="btn-start"', '''<label class="tutorial-opt-in"><input id="tutorial-opt-in" type="checkbox"> Show tutorials about game mechanics while you play</label>\n                    <div class="modal-actions">\n                        <button id="btn-start"''', 'start checkbox')
    changed |= replace_once('src/index.shell.html', '    <!-- GAME_JS:BEGIN -->', '''    <section id="modal-tutorial" class="overlay hidden" role="dialog" aria-modal="true" aria-labelledby="tutorial-title">\n        <div class="modal-card">\n            <div class="edition-pill">HOW THIS WORKS</div>\n            <h2 id="tutorial-title" class="modal-title"></h2>\n            <div class="tutorial-body">\n                <p><strong>In the game.</strong> <span id="tutorial-game"></span></p>\n                <p><strong>In real life.</strong> <span id="tutorial-life"></span></p>\n                <p><strong>Why it works this way.</strong> <span id="tutorial-why"></span></p>\n            </div>\n            <div class="modal-actions">\n                <button id="btn-tutorial-continue" class="arcade-btn primary-cta">Continue</button>\n                <button id="btn-tutorial-off" class="arcade-btn ghost-btn">Turn off tutorials for this run</button>\n            </div>\n        </div>\n    </section>\n\n    <!-- GAME_JS:BEGIN -->''', 'tutorial modal')
    changed |= replace_once('src/js/14-controls-tooltip-toggle-recall.js', 'function resetToStartMenu() {\n                gameMode = \'menu\';', 'function resetToStartMenu() {\n                tutorialResetRun();\n                gameMode = \'menu\';', 'menu reset')
    changed |= replace_once('src/js/14-controls-tooltip-toggle-recall.js', "lblPause.textContent = 'PAUSE';\n\n                triggerAlert", "lblPause.textContent = 'PAUSE';\n                tutorialBeginRun();\n\n                triggerAlert", 'run start')
    changed |= replace_once('src/js/14-controls-tooltip-toggle-recall.js', "window.addEventListener('keydown', (e) => {\n                if (e.repeat) return;", "window.addEventListener('keydown', (e) => {\n                if (gameMode === 'tutorial') {\n                    tutorialHandleKey(e);\n                    const modal = document.getElementById('modal-tutorial');\n                    const inDialog = modal && modal.contains(document.activeElement);\n                    if (!(inDialog && (e.key === 'Enter' || e.code === 'Space' || e.key === ' '))) e.preventDefault();\n                    return;\n                }\n                if (e.repeat) return;", 'keyboard trap')
    changed |= replace_once('src/js/08-multi-actor-dispatching-manual.js', "const price = type === 'ai' ? getNextAiPrice(state) : getNextHumanPrice(state);\n                if (state.money < price) {\n                    audio.playError();\n                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${price}`, '#ff1e56');\n                    return;\n                }\n\n                state.money -= price;", "const offer = purchaseOffer(state, type);\n                if (!offer.affordable) {\n                    audio.playError();\n                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${offer.price}`, '#ff1e56');\n                    return;\n                }\n\n                state.money -= offer.price;", 'human and bot purchase check')
    changed |= replace_once('src/js/08-multi-actor-dispatching-manual.js', "if (state.walls.length >= MAX_WALLS) {\n                    audio.playError();\n                    triggerAlert('MAXIMUM FIREWALL LAYERS REACHED', 'amber');\n                    return;\n                }\n                const price = getNextWallPrice(state);\n                if (state.money < price) {\n                    audio.playError();\n                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${price}`, '#ff1e56');\n                    return;\n                }\n\n                state.money -= price;", "const offer = purchaseOffer(state, 'wall');\n                if (offer.capped) {\n                    audio.playError();\n                    triggerAlert('MAXIMUM FIREWALL LAYERS REACHED', 'amber');\n                    return;\n                }\n                if (!offer.affordable) {\n                    audio.playError();\n                    addFloatingTextNorm(state, 0.5, 0.9, `NEED $${offer.price}`, '#ff1e56');\n                    return;\n                }\n\n                state.money -= offer.price;", 'wall purchase check')
    changed |= replace_once('src/js/13-hud-economic-breakdown-tooltip.js', "const hPrice = getNextHumanPrice(state);\n                costHumanEl.textContent = `$${hPrice.toLocaleString()}`;\n                btnBuyHuman.disabled = !playing || state.money < hPrice;\n\n                const aPrice = getNextAiPrice(state);\n                costAiEl.textContent = `$${aPrice.toLocaleString()}`;\n                btnBuyAi.disabled = !playing || state.money < aPrice;\n\n                if (state.walls.length >= MAX_WALLS) {", "const hOffer = purchaseOffer(state, 'human');\n                costHumanEl.textContent = `$${hOffer.price.toLocaleString()}`;\n                btnBuyHuman.disabled = !playing || !hOffer.affordable;\n\n                const aOffer = purchaseOffer(state, 'ai');\n                costAiEl.textContent = `$${aOffer.price.toLocaleString()}`;\n                btnBuyAi.disabled = !playing || !aOffer.affordable;\n\n                const wOffer = purchaseOffer(state, 'wall');\n                if (wOffer.capped) {", 'hud purchase offers')
    if not changed:
        print('issue 2 wiring already applied')
    return 0

if __name__ == '__main__':
    sys.exit(main())
