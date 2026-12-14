import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  Scan,
  SquareDashed,
  MoveHorizontal,
  Pipette,
  Hand,
  Undo2,
  Redo2,
  Minus,
  Plus,
  Maximize,
  Image as Picture,
  Keyboard,
  MousePointer2,
} from 'lucide-react';
import {
  clamp,
  gap,
  gutter,
  manual,
  rect,
  sample,
  type Point,
  type Mark,
} from './measure';
import { paint } from './drawing';
import type { Snapshot } from './image';

export const tools = ['detect', 'box', 'gap', 'color', 'pan'] as const;
export type Tool = (typeof tools)[number];
type Props = {
  image: Snapshot;
  marks: Mark[];
  active: number;
  dpr: number;
  tool: Tool;
  setTool: (t: Tool) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  resize: (m: Mark) => void;
  add: (m: Mark) => void;
  notice: (s: string) => void;
  help: () => void;
  t: (cn: string, en: string) => string;
};
const icons = [Scan, SquareDashed, MoveHorizontal, Pipette, Hand];
export function Stage({
  image,
  marks,
  active,
  dpr,
  tool,
  setTool,
  undo,
  redo,
  canUndo,
  canRedo,
  resize,
  add,
  notice,
  help,
  t,
}: Props) {
  const root = useRef<HTMLDivElement>(null),
    source = useRef<HTMLDivElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const worker = useRef<Worker | null>(null);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [draft, setDraft] = useState<Mark | null>(null);
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState<Point | null>(null);
  const lens = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{
    id: number;
    start: Point;
    origin: Point;
    pan: Point;
    resize?: boolean;
    tool: Tool;
  } | null>(null);
  const { pixels, canvas } = image;
  const [cursor, setCursor] = useState('');
  const names = [
    t('智能识别', 'Detect'),
    t('框选', 'Box'),
    t('测距', 'Gap'),
    t('取色', 'Color'),
    t('移动', 'Pan'),
  ];
  const hints = [
    t(
      '点击纯色区域识别尺寸，或拖动框选',
      'Click a solid fill or drag to measure',
    ),
    t('拖动框选任意区域', 'Drag to measure an area'),
    t(
      '点击留白自动测距，或沿一条轴拖动',
      'Click a gap or drag along either axis',
    ),
    t('点击任意像素取色', 'Click a pixel to sample its color'),
    t('拖动画布移动图片', 'Drag to pan the image'),
  ];
  const keys = ['V', 'R', 'D', 'I', 'H'];
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(root.current!);
    source.current!.replaceChildren(canvas);
    return () => observer.disconnect();
  }, [canvas]);
  useEffect(() => {
    const w = new Worker(new URL('./detect.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.current = w;
    w.postMessage({ pixels });
    return () => w.terminate();
  }, [pixels]);
  useEffect(() => {
    if (!worker.current) return;
    worker.current.onmessage = ({ data }) => {
      setBusy(false);
      if (data) add(data);
      else
        notice(
          t(
            '没有找到清晰边缘，请拖动框选',
            'No clear boundary. Drag a box instead.',
          ),
        );
    };
    worker.current.onerror = () => {
      setBusy(false);
      notice(t('识别失败，请使用框选', 'Detection failed. Try Box.'));
    };
  });
  const compact = size.w < 600;
  const base = Math.max(
    0.001,
    Math.min(
      (size.w - (compact ? 32 : 112)) / pixels.width,
      (size.h - (compact ? 158 : 224)) / pixels.height,
      image.demo ? 0.604 : 1,
    ),
  );
  const scale = base * zoom,
    w = pixels.width * scale,
    h = pixels.height * scale;
  const bound = (point: Point, s = scale) => {
    const ax = Math.max(0, (size.w + pixels.width * s) / 2 - 65),
      ay = Math.max(0, (size.h + pixels.height * s) / 2 - 115);
    return { x: clamp(point.x, -ax, ax), y: clamp(point.y, -ay, ay) };
  };
  const left = (size.w - w) / 2 + bound(pan).x,
    top = (size.h - h) / 2 + bound(pan).y + 10;
  function changeZoom(
    factor: number,
    center = { x: size.w / 2, y: size.h / 2 + 10 },
  ) {
    const next = clamp(zoom * factor, 0.25, Math.max(8, 4 / base));
    const delta = 1 - next / zoom;
    setPan(
      bound(
        {
          x: bound(pan).x + (center.x - left - w / 2) * delta,
          y: bound(pan).y + (center.y - top - h / 2) * delta,
        },
        base * next,
      ),
    );
    setZoom(next);
    setHover(null);
  }
  function fit() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }
  useEffect(() => {
    function wheel(e: WheelEvent) {
      e.preventDefault();
      const b = root.current!.getBoundingClientRect();
      changeZoom(Math.exp(-e.deltaY * 0.002), {
        x: e.clientX - b.x,
        y: e.clientY - b.y,
      });
    }
    const el = root.current!;
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  useLayoutEffect(() => {
    const el = overlay.current!,
      ratio = Math.min(window.devicePixelRatio || 1, 2);
    el.width = size.w * ratio;
    el.height = size.h * ratio;
    const ctx = el.getContext('2d')!;
    ctx.scale(ratio, ratio);
    ctx.translate(left, top);
    const density = compact ? 0.76 : 1;
    ctx.scale(density, density);
    const resizing = drag.current?.resize;
    const visible = draft
      ? resizing
        ? marks.map((m, i) => (i === active ? draft : m))
        : [...marks, draft]
      : marks;
    paint(
      ctx,
      visible,
      draft && !resizing ? marks.length : active,
      dpr,
      scale / density,
      w / density,
      h / density,
      true,
    );
  }, [size, marks, draft, active, dpr, scale, w, h, left, top]);
  useLayoutEffect(() => {
    if (!hover || !lens.current) return;
    const ctx = lens.current.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 99, 99);
    ctx.drawImage(canvas, hover.x - 5, hover.y - 5, 11, 11, 0, 0, 99, 99);
    ctx.strokeStyle = 'black';
    ctx.strokeRect(44.5, 44.5, 10, 10);
    ctx.strokeStyle = 'white';
    ctx.strokeRect(45.5, 45.5, 8, 8);
  }, [hover, canvas]);
  function relative(e: PointerEvent) {
    const b = root.current!.getBoundingClientRect();
    return {
      x: (e.clientX - b.x - left) / scale,
      y: (e.clientY - b.y - top) / scale,
    };
  }
  function edge(pt: Point) {
    return {
      x: clamp(Math.round(pt.x), 0, pixels.width),
      y: clamp(Math.round(pt.y), 0, pixels.height),
    };
  }
  function pixel(pt: Point) {
    return {
      x: clamp(Math.floor(pt.x), 0, pixels.width - 1),
      y: clamp(Math.floor(pt.y), 0, pixels.height - 1),
    };
  }
  const inside = (pt: Point) =>
    pt.x >= 0 && pt.y >= 0 && pt.x < pixels.width && pt.y < pixels.height;
  function handleAt(pt: Point) {
    const m = marks[active];
    if (!m || m.kind !== 'box' || (tool !== 'detect' && tool !== 'box')) return;
    const right = pt.x > m.x + m.w / 2,
      bottom = pt.y > m.y + m.h / 2;
    const x = m.x + (right ? m.w : 0),
      y = m.y + (bottom ? m.h : 0);
    if (Math.hypot(pt.x - x, pt.y - y) * scale <= 7)
      return {
        point: { x: m.x + (right ? 0 : m.w), y: m.y + (bottom ? 0 : m.h) },
        cursor: right === bottom ? 'nwse-resize' : 'nesw-resize',
      };
  }
  function down(e: PointerEvent) {
    if (e.button > 1 || drag.current || busy) return;
    const start = relative(e);
    const handle = e.button === 0 ? handleAt(start) : undefined;
    const action = handle
      ? 'box'
      : e.button === 1 || !inside(start)
        ? 'pan'
        : tool;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      start: handle?.point ?? start,
      resize: !!handle,
      origin: { x: e.clientX, y: e.clientY },
      pan: bound(pan),
      tool: action,
    };
    setHover(null);
  }
  function move(e: PointerEvent) {
    const d = drag.current,
      pt = relative(e);
    if (!d) {
      setCursor(handleAt(pt)?.cursor || '');
      if (tool === 'color') setHover(inside(pt) ? pixel(pt) : null);
      return;
    }
    if (d.id !== e.pointerId) return;
    if (d.tool === 'pan')
      setPan(
        bound({
          x: d.pan.x + e.clientX - d.origin.x,
          y: d.pan.y + e.clientY - d.origin.y,
        }),
      );
    else if (d.tool === 'color') setHover(pixel(pt));
    else if (d.tool === 'gap') setDraft(gap(edge(d.start), edge(pt)));
    else
      setDraft({
        ...rect(edge(d.start), edge(pt)),
        color: '',
        radius: 0,
        kind: 'box',
      });
  }
  function up(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    setDraft(null);
    setHover(null);
    const end = relative(e);
    if (d.tool === 'pan') return;
    if (d.tool === 'color') {
      add(sample(pixels, pixel(end)));
      return;
    }
    const r = rect(edge(d.start), edge(end));
    if (d.resize) {
      if (r.w && r.h) resize(manual(pixels, r));
      return;
    }
    if (
      d.tool === 'detect' &&
      Math.hypot(e.clientX - d.origin.x, e.clientY - d.origin.y) < 4
    ) {
      setBusy(true);
      worker.current!.postMessage({ point: pixel(d.start) });
    } else if (
      d.tool === 'gap' &&
      Math.hypot(e.clientX - d.origin.x, e.clientY - d.origin.y) < 3
    ) {
      const result = gutter(pixels, d.start);
      if (result) add(result);
      else
        notice(
          t(
            '未找到两侧边界，请拖动测距',
            'No opposing edges. Drag to measure.',
          ),
        );
    } else if (d.tool === 'gap' && (r.w || r.h))
      add(gap(edge(d.start), edge(end)));
    else if (r.w && r.h) add(manual(pixels, r));
    else notice(t('请按住并拖动测量', 'Click and drag to measure'));
  }
  const zoomText = Math.round(zoom * 100) + '%';
  return (
    <div className="stage" ref={root}>
      <div
        className="art"
        style={{
          left,
          top,
          width: w,
          height: h,
          borderRadius: image.demo ? 16 * scale * 2 : 0,
        }}
      >
        <div className="file">
          <Picture size={15} />
          <strong>{image.name}</strong>
          {image.demo && <small>{t('示例', 'Demo')}</small>}
          <span>
            {pixels.width} × {pixels.height} px
          </span>
        </div>
        <div
          className="source"
          ref={source}
          style={{ imageRendering: scale >= 2 ? 'pixelated' : 'auto' }}
        />
      </div>
      <canvas
        className="overlay"
        ref={overlay}
        style={{
          cursor: busy
            ? 'wait'
            : tool === 'pan'
              ? 'grab'
              : cursor || 'crosshair',
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerLeave={() => {
          setHover(null);
          setCursor('');
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDraft(null);
          setHover(null);
        }}
      />
      {hover && tool === 'color' && (
        <div
          className="lens"
          style={{
            left: clamp(left + hover.x * scale + 20, 0, size.w - 112),
            top: clamp(top + hover.y * scale - 148, 0, size.h - 138),
          }}
        >
          <canvas width="99" height="99" ref={lens} />
          {sample(pixels, hover).color}
        </div>
      )}
      <div className="toolbar float">
        {tools.map((v, i) => {
          const Icon = icons[i];
          return (
            <button
              key={v}
              aria-pressed={tool === v}
              title={names[i] + ' (' + keys[i] + ')'}
              aria-label={names[i]}
              onClick={() => {
                setTool(v);
                setHover(null);
              }}
            >
              <Icon />
              <span>{names[i]}</span>
            </button>
          );
        })}
        <i />
        <button
          disabled={!canUndo}
          onClick={undo}
          title={t('撤销', 'Undo') + ' (⌘/Ctrl Z)'}
        >
          <Undo2 />
        </button>
        <button
          disabled={!canRedo}
          onClick={redo}
          title={t('重做', 'Redo') + ' (⌘/Ctrl Shift Z)'}
        >
          <Redo2 />
        </button>
      </div>
      <div className="foot">
        <button className="hint" onClick={help}>
          <MousePointer2 />
          {busy ? t('识别中…', 'Detecting…') : hints[tools.indexOf(tool)]}
          <Keyboard />
        </button>
        <div className="zoom float">
          <button title={t('缩小', 'Zoom out')} onClick={() => changeZoom(0.8)}>
            <Minus />
          </button>
          <button onClick={fit} title={t('重置视图', 'Reset view')}>
            {zoomText}
          </button>
          <button title={t('放大', 'Zoom in')} onClick={() => changeZoom(1.25)}>
            <Plus />
          </button>
          <i />
          <button onClick={fit} title={t('适应画布', 'Fit canvas')}>
            <Maximize />
          </button>
        </div>
      </div>
    </div>
  );
}
