import { clamp, label, type Mark } from './measure';

export function paint(
  ctx: CanvasRenderingContext2D,
  marks: Mark[],
  active: number,
  dpr: number,
  scale: number,
  width: number,
  height: number,
  bleed = false,
) {
  const blue = '#315BFF',
    pink = '#E72B75';
  function line(x: number, y: number, x2: number, y2: number) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  function tag(
    value: string,
    x: number,
    y: number,
    background: string,
    swatch?: string,
  ) {
    ctx.font = '600 12px ui-monospace, Menlo, monospace';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(value).width + 16 + (swatch ? 18 : 0);
    x = clamp(x - w / 2, 1, width - w - 1);
    y = clamp(y, 1, height - (bleed ? -5 : 23));
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 22, 5);
    ctx.fill();
    if (swatch) {
      ctx.fillStyle = swatch;
      ctx.beginPath();
      ctx.roundRect(x + 6, y + 5, 12, 12, 3);
      ctx.fill();
    }
    ctx.fillStyle = 'white';
    ctx.fillText(value, x + (swatch ? 25 : 8), y + 11.5);
  }
  function handle(x: number, y: number) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 3.5, y - 3.5, 7, 7);
    ctx.strokeRect(x - 3.5, y - 3.5, 7, 7);
  }
  const order = marks
    .map((m, i) => ({ m, i }))
    .sort((a, b) => Number(a.i === active) - Number(b.i === active));
  for (const { m, i } of order) {
    const x = m.x * scale,
      y = m.y * scale,
      w = m.w * scale,
      h = m.h * scale;
    const value = label(m, dpr),
      selected = active === i;
    ctx.save();
    ctx.lineWidth = 1.6;
    if (m.kind === 'box') {
      ctx.strokeStyle = blue;
      ctx.strokeRect(x, y, w, h);
      if (selected) {
        for (const dx of [0, w])
          for (const dy of [0, h]) handle(x + dx, y + dy);
      }
      tag(
        value,
        x + w / 2,
        y + h + 6 < height + (bleed ? 6 : -22) ? y + h + 6 : y - 28,
        blue,
      );
    } else if (m.kind === 'gap') {
      ctx.strokeStyle = pink;
      line(x, y, x + w, y + h);
      for (const t of [0, 1]) {
        const px = x + w * t,
          py = y + h * t;
        if (w) line(px, py - 6, px, py + 6);
        else line(px - 6, py, px + 6, py);
      }
      if (selected) {
        handle(x, y);
        handle(x + w, y + h);
      }
      if (w) tag(value, x + w / 2, y - 32, pink);
      else tag(value, x + 39, y + h / 2 - 11, pink);
    } else {
      const dir = x >= 120 ? -1 : 1;
      const dy = y < 55 ? 1 : -1;
      ctx.strokeStyle = '#202637';
      ctx.lineWidth = 1.5;
      line(x, y, x + dir * 25, y + dy * 33);
      ctx.strokeStyle = selected ? blue : '#202637';
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = m.color;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.stroke();
      tag(value, x + dir * 69, y + dy * 33 - 11, '#202637', m.color);
    }
    ctx.restore();
  }
}
export function exported(
  source: HTMLCanvasElement,
  marks: Mark[],
  dpr: number,
) {
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  const density = Math.min(dpr, Math.max(1, out.width / 600));
  ctx.scale(density, density);
  paint(
    ctx,
    marks,
    -1,
    dpr,
    1 / density,
    out.width / density,
    out.height / density,
  );
  return out;
}
