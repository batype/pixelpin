export type Point = { x: number; y: number };
export type Rect = Point & { w: number; h: number };
export type Mark = Rect & {
  kind: 'box' | 'gap' | 'color';
  color: string;
  radius: number;
};
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
export const clamp = (v: number, a: number, b: number) =>
  Math.max(a, Math.min(b, v));
export function rect(a: Point, b: Point): Rect {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}
export function gap(a: Point, b: Point): Mark {
  const horizontal = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const end = horizontal ? { ...b, y: a.y } : { ...b, x: a.x };
  return { ...rect(a, end), kind: 'gap', color: '', radius: 0 };
}
function index(p: Pixels, x: number, y: number) {
  return (
    clamp(Math.floor(y), 0, p.height - 1) * p.width +
    clamp(Math.floor(x), 0, p.width - 1)
  );
}
function hex({ data }: Pixels, i: number) {
  return (
    '#' +
    Array.from(
      data.subarray(i * 4, i * 4 + (data[i * 4 + 3] === 255 ? 3 : 4)),
      (c) => c.toString(16).padStart(2, '0'),
    )
      .join('')
      .toUpperCase()
  );
}
export function sample(p: Pixels, pt: Point): Mark {
  return {
    ...pt,
    w: 0,
    h: 0,
    radius: 0,
    kind: 'color',
    color: hex(p, index(p, pt.x, pt.y)),
  };
}
function matches({ data }: Pixels, source: number, tolerance: number) {
  const s = source * 4;
  return (i: number) => {
    for (let c = 0; c < 4; c++)
      if (Math.abs(data[i * 4 + c] - data[s + c]) > tolerance) return false;
    return true;
  };
}
// Estimate a uniform radius from pixel centres along each quarter-circle.
// Ignore outliers (for example a small icon in one of the corners).
function cornerRadius(p: Pixels, r: Rect, same: (i: number) => boolean) {
  const limit = Math.floor(Math.min(r.w, r.h) / 2);
  if (limit < 2) return 0;
  const values: number[] = [];
  for (const sx of [1, -1])
    for (const sy of [1, -1]) {
      const x = sx === 1 ? r.x : r.x + r.w - 1,
        y = sy === 1 ? r.y : r.y + r.h - 1;
      if (same(index(p, x, y))) {
        values.push(...Array(8).fill(0));
        continue;
      }
      for (const offset of [0, 1, 2, 3, 4, 5, 6, 7]) {
        if (offset >= limit) break;
        let step = offset;
        while (
          step < limit &&
          !same(index(p, x + sx * step, y + sy * (step - offset)))
        )
          step++;
        if (step === limit || (offset > 0 && step === offset)) continue;
        const u = step,
          v = step - offset;
        values.push(u + v + Math.sqrt(2 * u * v));
      }
    }
  values.sort((a, b) => a - b);
  // A hard color cutoff excludes partially covered edge pixels.
  return clamp(
    Math.round((values[Math.floor(values.length / 2)] || 0) - 0.7),
    0,
    limit,
  );
}
export function manual(p: Pixels, r: Rect): Mark {
  const counts = new Map<string, number>();
  let best = 0,
    target = index(p, r.x, r.y);
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 11; j++) {
      const pixel = index(
        p,
        r.x + ((i + 0.5) * r.w) / 11,
        r.y + ((j + 0.5) * r.h) / 11,
      );
      const key = hex(p, pixel);
      const n = (counts.get(key) || 0) + 1;
      counts.set(key, n);
      if (n > best) {
        best = n;
        target = pixel;
      }
    }
  return {
    ...r,
    kind: 'box',
    color: hex(p, target),
    radius: best > 60 ? cornerRadius(p, r, matches(p, target, 16)) : 0,
  };
}
// A scanline flood fill follows the background around glyphs. Compare to
// the seed, never the previous pixel, to avoid walking across gradients.
export function detect(p: Pixels, pt: Point, tolerance = 15): Mark | null {
  const { width: w, height: h } = p;
  const seed = index(p, pt.x, pt.y);
  const same = matches(p, seed, tolerance);
  const visited = new Uint8Array(w * h);
  const runs = [seed];
  let left = w,
    top = h,
    right = 0,
    bottom = 0,
    count = 0;
  while (runs.length) {
    const i = runs.pop()!;
    if (visited[i]) continue;
    const y = Math.floor(i / w),
      start = y * w,
      end = start + w;
    let a = i;
    while (a > start && !visited[a - 1] && same(a - 1)) a--;
    left = Math.min(left, a - start);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
    let above = false,
      below = false;
    while (a < end && !visited[a] && same(a)) {
      visited[a] = 1;
      count++;
      const up = y > 0 && !visited[a - w] && same(a - w);
      const down = y < h - 1 && !visited[a + w] && same(a + w);
      if (up && !above) runs.push(a - w);
      if (down && !below) runs.push(a + w);
      above = up;
      below = down;
      a++;
    }
    right = Math.max(right, a - start);
  }
  const r = { x: left, y: top, w: right - left, h: bottom - top + 1 };
  if (count < 12 || count < r.w * r.h * 0.48 || (r.w === w && r.h === h))
    return null;
  return {
    ...r,
    kind: 'box',
    color: hex(p, seed),
    radius: cornerRadius(p, r, same),
  };
}
export function units(px: number, dpr: number) {
  return Number((px / dpr).toFixed(2));
}
export function label(m: Mark, dpr: number) {
  if (m.kind === 'color') return m.color;
  if (m.kind === 'gap') return units(m.w + m.h, dpr) + ' px';
  return units(m.w, dpr) + ' × ' + units(m.h, dpr);
}
export function snippet(m: Mark, dpr: number, tailwind: boolean) {
  const val = (n: number) => units(n, dpr) + 'px';
  if (m.kind === 'gap')
    return tailwind
      ? 'gap-[' + val(m.w + m.h) + ']'
      : 'gap: ' + val(m.w + m.h) + ';';
  if (m.kind === 'color')
    return tailwind
      ? 'bg-[' + m.color + ']'
      : 'background-color: ' + m.color + ';';
  if (tailwind)
    return [
      'w-[' + val(m.w) + ']',
      'h-[' + val(m.h) + ']',
      'rounded-[' + val(m.radius) + ']',
      'bg-[' + m.color + ']',
    ].join(' ');
  return [
    'width: ' + val(m.w) + ';',
    'height: ' + val(m.h) + ';',
    'border-radius: ' + val(m.radius) + ';',
    'background-color: ' + m.color + ';',
  ].join('\n');
}

// For a click in a gutter, prefer the shortest run with two visible boundaries.
// Neither a screenshot edge nor an unbounded background is a UI component.
export function gutter(p: Pixels, point: Point): Mark | null {
  const x = clamp(Math.floor(point.x), 0, p.width - 1);
  const y = clamp(Math.floor(point.y), 0, p.height - 1);
  const same = matches(p, index(p, x, y), 10);
  let a = x,
    b = x + 1,
    c = y,
    d = y + 1;
  while (a > 0 && same(index(p, a - 1, y))) a--;
  while (b < p.width && same(index(p, b, y))) b++;
  while (c > 0 && same(index(p, x, c - 1))) c--;
  while (d < p.height && same(index(p, x, d))) d++;
  const horizontal = a > 0 && b < p.width;
  const vertical = c > 0 && d < p.height;
  if (horizontal && (!vertical || b - a <= d - c))
    return gap({ x: a, y }, { x: b, y });
  if (vertical) return gap({ x, y: c }, { x, y: d });
  return null;
}
