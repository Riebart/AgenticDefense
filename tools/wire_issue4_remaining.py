#!/usr/bin/env python3
"""Insert the four remaining tutorial notes into existing transitions."""
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]

def once(path, old, new, label):
    file = ROOT / path
    text = file.read_text(encoding='utf-8')
    if new in text:
        print(f'already present: {label}')
        return
    if old not in text:
        print(f'missing {label} in {path}', file=sys.stderr)
        sys.exit(1)
    file.write_text(text.replace(old, new, 1), encoding='utf-8', newline='\n')
    print(label)

def main():
    att = 'src/js/09-2026-artex-rea-attacker.js'
    upd = 'src/js/11-main-simulation-update.js'
    once(att, 'if (nextWall) {\n                    const bestHole = chooseBestHoleOnWall(nextWall, bx, by);\n', "if (nextWall) {\n                    tutorialNote('projectile-routing');\n                    const bestHole = chooseBestHoleOnWall(nextWall, bx, by);\n", 'wall retarget')
    once(att, '} else {\n                    const corePxX = normToPxX(CORE_X_NORM);\n', "} else {\n                    tutorialNote('core-homing');\n                    const corePxX = normToPxX(CORE_X_NORM);\n", 'core homing')
    once(att, "'#e5c2ff'\n                        );\n                        triggerAlert(\n                            res.wasWidened\n", "'#e5c2ff'\n                        );\n                        tutorialNote('rea-porting');\n                        triggerAlert(\n                            res.wasWidened\n", 'rea port')
    once(att, "addFloatingTextNorm(st, st.walls[0].xNorm, res.hole.yNorm - 0.035, 'REA BREACH!', '#e5c2ff');\n                        triggerAlert('REA: NEW ZERO-CLICK VECTOR FOUND ON WALL 1!', 'violet');\n", "addFloatingTextNorm(st, st.walls[0].xNorm, res.hole.yNorm - 0.035, 'REA BREACH!', '#e5c2ff');\n                        tutorialNote('rea-porting');\n                        triggerAlert('REA: NEW ZERO-CLICK VECTOR FOUND ON WALL 1!', 'violet');\n", 'rea fallback')
    once(upd, 'const res = spawnOrWidenHoleOnWall(state, targetWall);\n                        if (res) {\n                            targetWall.flash = 0.85;\n', "const res = spawnOrWidenHoleOnWall(state, targetWall);\n                        if (res) {\n                            if (!res.wasWidened) tutorialNote('breach-emergence');\n                            targetWall.flash = 0.85;\n", 'spontaneous hole')
    once(upd, 'b.vyNorm = Math.abs(b.vyNorm);\n                        spawnParticlesNorm(state, b.xNorm, minY, \'#00bbf9\', 3, 28, 95);\n', "b.vyNorm = Math.abs(b.vyNorm);\n                        tutorialNote('projectile-routing');\n                        spawnParticlesNorm(state, b.xNorm, minY, '#00bbf9', 3, 28, 95);\n", 'ceiling ricochet')
    once(upd, 'b.vyNorm = -Math.abs(b.vyNorm);\n                        spawnParticlesNorm(state, b.xNorm, maxY, \'#00bbf9\', 3, 28, 95);\n', "b.vyNorm = -Math.abs(b.vyNorm);\n                        tutorialNote('projectile-routing');\n                        spawnParticlesNorm(state, b.xNorm, maxY, '#00bbf9', 3, 28, 95);\n", 'floor ricochet')
    return 0

if __name__ == '__main__':
    sys.exit(main())
