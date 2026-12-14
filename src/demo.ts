import { detect, gap, sample } from './measure';
export async function example() {
  const image = new Image();
  image.src = './shoe.png';
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = 1520;
  canvas.height = 848;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.scale(2, 2);
  function fill(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    color: string,
    stroke?: string,
  ) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  function text(
    value: string,
    x: number,
    y: number,
    size: number,
    bold = false,
    color = '#16181C',
    align: CanvasTextAlign = 'left',
  ) {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
  }
  fill(0, 0, 760, 424, 0, 'white');
  ctx.save();
  fill(32, 32, 360, 360, 16, '#F4B18F');
  ctx.clip();
  ctx.drawImage(image, 32, 32, 360, 360);
  ctx.restore();
  fill(338, 48, 38, 38, 19, 'white');
  ctx.lineWidth = 1.65;
  ctx.strokeStyle = '#17181B';
  ctx.stroke(
    new Path2D(
      'M357 75 L350 68 Q345 62 351 59 Q354 58 357 61 Q361 57 365 60 Q368 64 365 68 Z',
    ),
  );
  for (let i = 0; i < 4; i++)
    fill(189 + 13 * i, 366, 6, 6, 3, i ? '#ffffffaa' : '#212125');
  text('Men’s Running Shoes', 432, 52, 15, false, '#656871');
  text('Aero Runner', 431, 97, 38, true);
  text('$148.00', 432, 134, 22, true);
  text('Color', 432, 179, 15, true);
  text('Sunset Orange', 482, 179, 14, false, '#71747B');
  fill(432, 192, 34, 34, 17, 'white', '#17181B');
  ['#FF6B2D', '#222429', '#D1D5DD', '#87A199'].forEach((color, i) =>
    fill(436 + i * 43, 196, 26, 26, 13, color),
  );
  text('Size (US)', 432, 263, 15, true);
  text('Size guide', 728, 263, 13, false, '#62656B', 'right');
  fill(666, 266, 62, 1, 0, '#848586');
  ['7', '8', '9', '10', '11'].forEach((v, i) => {
    const x = 432 + i * 61;
    fill(
      x,
      276,
      52,
      40,
      8,
      i === 2 ? '#191B20' : 'white',
      i === 2 ? undefined : '#DADCE1',
    );
    text(v, x + 26, 301, 15, true, i === 2 ? 'white' : '#16181C', 'center');
  });
  fill(432, 340, 296, 52, 12, '#191B20');
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.6;
  ctx.stroke(
    new Path2D(
      'M522 362 H536 L537 374 H521 Z M526 364 V360 A3 3 0 0 1 532 360 V364',
    ),
  );
  text('Add to bag', 548, 372, 17, true, '#fff');
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const marks = [
    sample(pixels, { x: 412, y: 282 }),
    gap({ x: 784, y: 420 }, { x: 864, y: 420 }),
    detect(pixels, { x: 940, y: 730 })!,
  ];
  return { canvas, pixels, marks, name: 'Aero Runner.png', demo: true };
}
