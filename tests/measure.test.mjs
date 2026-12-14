import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detect,
  gap,
  gutter,
  sample,
  snippet,
  manual,
  rect,
  units,
  label,
} from '../src/measure.ts';

function screenshot(width, height, at) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      data.set(at(x, y), (x + y * width) * 4);
    }
  return { data, width, height };
}
const white = [255, 255, 255, 255],
  black = [25, 27, 32, 255];
test('walks around text, skipping nearby detached shapes and row wraps', () => {
  const p = screenshot(100, 40, (x, y) =>
    (x < 70 && y >= 7 && y < 37 && !(x > 10 && x < 40 && y > 15 && y < 20)) ||
    x > 88
      ? black
      : white,
  );
  const m = detect(p, { x: 3, y: 17 });
  assert.deepEqual(m, {
    kind: 'box',
    x: 0,
    y: 7,
    w: 70,
    h: 30,
    color: '#191B20',
    radius: 0,
  });
  assert.equal(
    snippet(m, 2, false),
    'width: 35px;\nheight: 15px;\nborder-radius: 0px;\nbackground-color: #191B20;',
  );
});
test('radius estimate on 2x rounded button and CSS/Tailwind export', () => {
  const p = screenshot(1520, 848, (x, y) => {
    const u = Math.max(0, Math.abs(x + 0.5 - 1160) - 272),
      v = Math.max(0, Math.abs(y + 0.5 - 732) - 28);
    return Math.hypot(u, v) < 24 ? black : white;
  });
  const m = detect(p, { x: 900, y: 724 });
  assert.equal(label(m, 2), '296 × 52');
  assert.ok(Math.abs(m.radius - 24) <= 2, m.radius);
  assert.equal(
    snippet({ ...m, radius: 24 }, 2, true),
    'w-[296px] h-[52px] rounded-[12px] bg-[#191B20]',
  );
  assert.deepEqual(manual(p, rect({ x: 1456, y: 784 }, { x: 864, y: 680 })), m);
});
test('flat images, noise and open edges do not produce bogus detections', () => {
  const p = screenshot(32, 32, () => white);
  assert.equal(detect(p, { x: 0, y: 0 }), null);
  assert.equal(gutter(p, { x: 8, y: 8 }), null);
  p.data.set(black, 0);
  assert.equal(detect(p, { x: 0, y: 0 }), null);
});
test('seed tolerance prevents a chain across a gradient', () => {
  const p = screenshot(60, 60, (x) => [x * 4, 0, 0, 255]);
  assert.equal(detect(p, { x: 10, y: 22 }).w, 7);
});
test('click a gutter to measure the shortest fully bounded span', () => {
  const p = screenshot(100, 80, (x, y) =>
    x < 30 || x >= 50 || y < 20 || y >= 70 ? black : white,
  );
  assert.deepEqual(
    gutter(p, { x: 40, y: 30 }),
    gap({ x: 30, y: 30 }, { x: 50, y: 30 }),
  );
  assert.equal(snippet(gutter(p, { x: 40, y: 30 }), 2, false), 'gap: 10px;');
  const v = screenshot(30, 50, (_, y) => (y >= 13 && y < 23 ? white : black));
  assert.equal(gutter(v, { x: 0, y: 17 }).h, 10);
});
test('drag in either direction to snap to the dominant axis', () => {
  const m = gap({ x: 40, y: 40 }, { x: 38, y: 10 });
  assert.deepEqual([m.x, m.y, m.w, m.h], [40, 10, 0, 30]);
  assert.equal(snippet(m, 3, true), 'gap-[10px]');
  assert.equal(units(11, 3), 3.67);
});
test('preserves translucent RGB values and samples exact border pixels', () => {
  const p = screenshot(13, 14, (x, y) =>
    x === 12 && y === 13 ? [16, 150, 240, 128] : white,
  );
  const m = sample(p, { x: 12, y: 13 });
  assert.equal(m.color, '#1096F080');
  assert.equal(snippet(m, 1, true), 'bg-[#1096F080]');
});
