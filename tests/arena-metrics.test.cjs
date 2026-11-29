const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

const source = readFileSync(join(__dirname, '../src/js/05-arena-pixel-metrics-conversion.js'), 'utf8');

test('arena Y conversions match the baseline through resizes and minimum height', () => {
    const measure = runInNewContext(source + `
        (width, height) => {
            canvasW = width;
            canvasH = height;
            return {
                rect: getArenaRect(),
                normalized: [-10, 38, 100, 218, 540, 1000].map(pxToNormY),
                pixels: [0, 0.25, 0.5, 1].map(normToPxY)
            };
        };
    `);
    for (const [width, canvasHeight] of [[960, 540], [800, 540], [800, 220], [320, 232], [320, 233], [960, 540]]) {
        const top = 38;
        const bottom = Math.max(top + 180, canvasHeight - 14);
        const height = bottom - top;
        const actual = measure(width, canvasHeight);
        assert.deepEqual({ ...actual.rect }, { left: 0, right: width, top, bottom, width, height });
        assert.deepEqual(Array.from(actual.normalized), [-10, 38, 100, 218, 540, 1000].map(
            y => Math.max(0, Math.min(1, (y - top) / height))
        ));
        assert.deepEqual(Array.from(actual.pixels), [0, 0.25, 0.5, 1].map(y => top + y * height));
    }
});
