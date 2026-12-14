import { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Download,
  HelpCircle,
  Sun,
  Moon,
  Monitor,
  Languages,
  Github,
  Scan,
  SquareDashed,
  Pipette,
  MoveHorizontal,
  Trash2,
  X,
  Copy,
  SlidersHorizontal,
  Layers,
  RotateCcw,
  Code2,
  Radius,
  ImagePlus,
  Check,
  LockKeyhole,
} from 'lucide-react';
import { Stage, tools, type Tool } from './Stage';
import { label, snippet, units, clamp, manual, type Mark } from './measure';
import { readImage, type Snapshot } from './image';
import { example } from './demo';
import { exported } from './drawing';

type State = { marks: Mark[]; active: number };
const empty: State = { marks: [], active: -1 };
const initial = () => ({
  past: [] as State[],
  present: empty,
  future: [] as State[],
});
const themes = ['light', 'dark', 'system'];
const read = (key: string) => {
  try {
    return localStorage.getItem('pixelpin-' + key);
  } catch {
    return null;
  }
};
const remember = (key: string, value: string) => {
  try {
    localStorage.setItem('pixelpin-' + key, value);
  } catch {
    /* private browsing */
  }
};

function Numeric({
  name,
  value,
  onChange,
}: {
  name: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="numeric">
      {name}
      <input
        type="number"
        aria-label={name}
        key={value}
        defaultValue={value}
        step="any"
        onKeyDown={(e) => {
          if (e.key === 'Escape') e.currentTarget.value = String(value);
          if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const v = e.target.valueAsNumber;
          if (Number.isFinite(v) && value !== v) onChange(v);
          e.target.value = String(value);
        }}
      />
    </label>
  );
}

export default function App() {
  const [en, lang] = useState(
    () => (read('lang') || navigator.language).slice(0, 2) !== 'zh',
  );
  const t = (cn: string, english: string) => (en ? english : cn);
  const [theme, setTheme] = useState(() => read('theme') || 'light');
  const [image, setImage] = useState<Snapshot | null>(null);
  const [history, setHistory] = useState(initial);
  const [dpr, setDpr] = useState(2);
  const [tool, setTool] = useState<Tool>('detect');
  const [tw, setTw] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [toast, setToast] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const { marks, active } = history.present,
    mark = marks[active];
  const file = useRef<HTMLInputElement>(null),
    dialog = useRef<HTMLDialogElement>(null);
  const clock = useRef<number>(0),
    loadId = useRef(0);
  useEffect(() => setCopied(false), [active, tw, dpr, marks]);
  const Theme = [Sun, Moon, Monitor][themes.indexOf(theme)] || Sun;
  function notice(message: string) {
    window.clearTimeout(clock.current);
    setToast(message);
    clock.current = window.setTimeout(() => {
      setToast('');
      setCopied(false);
    }, 2600);
  }
  async function load(input?: File) {
    const id = ++loadId.current;
    setLoading(true);
    try {
      const data = input ? await readImage(input) : await example();
      if (id !== loadId.current) return;
      setRevision(id);
      setImage(data);
      setHistory({
        ...initial(),
        present: { marks: data.marks, active: data.marks.length - 1 },
      });
      setTool('detect');
      setDpr(input ? Number(input.name.match(/@([123])x\./i)?.[1] || 1) : 2);
      setCopied(false);
      setToast('');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      notice(
        message === 'type'
          ? t(
              '请选择 PNG、JPEG 或 WebP 图片',
              'Choose a PNG, JPEG or WebP image',
            )
          : message === 'size'
            ? t(
                '图片过大，限制 25 MiB、1600 万像素、单边 16384 px',
                'Limit: 25 MiB, 16 MP, 16384 px per side',
              )
            : t(
                '无法读取图片，请换一张试试',
                'Cannot read this image. Try another file.',
              ),
      );
    } finally {
      if (id === loadId.current) setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  useEffect(() => {
    document.documentElement.lang = en ? 'en' : 'zh-CN';
    document.documentElement.dataset.theme = theme;
    document.title = t(
      'PixelPin · 截图测量工作台',
      'PixelPin · Screenshot inspector',
    );
    remember('theme', theme);
    remember('lang', en ? 'en' : 'zh');
  }, [en, theme]);
  function commit(next: Mark[], index = next.length - 1) {
    setHistory((h) => ({
      past: [...h.past, h.present].slice(-80),
      present: { marks: next, active: index },
      future: [],
    }));
    setCopied(false);
  }
  function undo() {
    setHistory((h) =>
      h.past.length
        ? {
            past: h.past.slice(0, -1),
            present: h.past.at(-1)!,
            future: [h.present, ...h.future],
          }
        : h,
    );
  }
  function redo() {
    setHistory((h) =>
      h.future.length
        ? {
            past: [...h.past, h.present],
            present: h.future[0],
            future: h.future.slice(1),
          }
        : h,
    );
  }
  function remove(i: number) {
    commit(
      marks.filter((_, index) => index !== i),
      i === active
        ? Math.min(i, marks.length - 2)
        : active - Number(i < active),
    );
  }
  function adjust(key: 'x' | 'y' | 'w' | 'h' | 'radius', n: number) {
    if (!image || !mark) return;
    const { width, height } = image.pixels;
    const v = Math.round(n * dpr);
    const next = { ...mark };
    if (key === 'radius')
      next.radius = clamp(v, 0, Math.floor(Math.min(mark.w, mark.h) / 2));
    else {
      if (key === 'x') next.x = clamp(v, 0, width - mark.w);
      if (key === 'y') next.y = clamp(v, 0, height - mark.h);
      if (key === 'w') next.w = clamp(v, 1, width - mark.x);
      if (key === 'h') next.h = clamp(v, 1, height - mark.y);
      const { radius, color } = manual(image.pixels, next);
      next.color = color;
      next.radius = radius;
    }
    commit(
      marks.map((m, i) => (i === active ? next : m)),
      active,
    );
  }
  useEffect(() => {
    function paste(e: ClipboardEvent) {
      const f = e.clipboardData?.files[0];
      if (f) {
        e.preventDefault();
        void load(f);
      }
    }
    function handle(e: KeyboardEvent) {
      if (dialog.current?.open || e.target instanceof HTMLInputElement) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') {
          e.preventDefault();
          e.shiftKey ? redo() : undo();
        }
        return;
      }
      if (e.altKey) return;
      if ((key === 'backspace' || key === 'delete') && mark) {
        e.preventDefault();
        remove(active);
      }
      const i = ['v', 'r', 'd', 'i', 'h'].indexOf(key);
      if (i >= 0) setTool(tools[i]);
      if (key === '?') dialog.current?.showModal();
    }
    window.addEventListener('paste', paste);
    window.addEventListener('keydown', handle);
    return () => {
      window.removeEventListener('paste', paste);
      window.removeEventListener('keydown', handle);
    };
  });
  async function copy(value: string, code = false) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(code);
      notice(t('已复制到剪贴板', 'Copied to clipboard'));
    } catch {
      notice(
        t(
          '无法访问剪贴板，请手动复制',
          'Clipboard unavailable. Select and copy manually.',
        ),
      );
    }
  }
  function save() {
    if (!image) return;
    try {
      exported(image.canvas, marks, dpr).toBlob((blob) => {
        if (!blob) {
          notice(t('导出失败', 'Export failed'));
          return;
        }
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = image.name.replace(/\.[^.]+$/, '') + '-pixelpin.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      });
    } catch {
      notice(
        t('无法导出，请使用较小图片', 'Export failed. Try a smaller image.'),
      );
    }
  }
  const help = () => dialog.current?.showModal();
  const code = mark ? snippet(mark, dpr, tw) : '';
  const title = (m: Mark) =>
    m.kind === 'box'
      ? t('矩形', 'Box')
      : m.kind === 'gap'
        ? t('间距', 'Gap')
        : t('取色', 'Color');
  const intro = t('截图测量', 'Screenshot inspector');
  const open = () => file.current?.click();
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const f = e.dataTransfer.files[0];
        if (f) void load(f);
      }}
    >
      <header>
        <div className="logo">
          <img src="./pin.svg" alt="" />
          PixelPin
        </div>
        <i />
        <span className="subtitle">{intro}</span>
        <div className="actions">
          <a
            href="https://github.com/batype/pixelpin"
            title="GitHub"
            target="_blank"
            rel="noreferrer"
          >
            <Github />
            GitHub
          </a>
          <button title={t('使用帮助', 'Help')} onClick={help}>
            <HelpCircle />
          </button>
          <button
            title={t('Switch to English', '切换中文')}
            onClick={() => lang(!en)}
          >
            <Languages />
          </button>
          <button
            title={t('界面主题', 'Theme') + ' · ' + theme}
            onClick={() => setTheme(themes[(themes.indexOf(theme) + 1) % 3])}
          >
            <Theme />
          </button>
          <i />
          <button
            className="outline"
            onClick={open}
            title={t('导入图片', 'Import image')}
          >
            <Upload />
            <span>{t('导入图片', 'Import')}</span>
          </button>
          <button
            className="primary"
            onClick={save}
            disabled={!marks.length || loading}
            title={t('导出标注 PNG', 'Export annotated PNG')}
          >
            <Download />
            <span>{t('导出 PNG', 'Export PNG')}</span>
          </button>
        </div>
      </header>
      <input
        type="file"
        hidden
        ref={file}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void load(f);
          e.target.value = '';
        }}
      />
      <main>
        {image ? (
          <Stage
            key={revision}
            {...{
              image,
              marks,
              active,
              dpr,
              tool,
              setTool,
              undo,
              redo,
              notice,
              help,
              t,
            }}
            canUndo={!!history.past.length}
            canRedo={!!history.future.length}
            resize={(m) =>
              commit(
                marks.map((old, i) => (i === active ? m : old)),
                active,
              )
            }
            add={(m) => commit([...marks, m])}
          />
        ) : (
          <div className="stage blank">
            {loading ? (
              t('正在载入…', 'Loading…')
            ) : (
              <button onClick={open}>{t('打开图片', 'Open an image')}</button>
            )}
          </div>
        )}
        <aside>
          <div className="asidehead">
            <h2>
              <SlidersHorizontal />
              {t('属性检查', 'Inspector')}
            </h2>
            <button
              title={t('恢复示例', 'Restore demo')}
              onClick={() => void load()}
            >
              <RotateCcw />
            </button>
          </div>
          <section className="props">
            <div className="factor">
              <span>
                {t('截图倍率', 'Pixel ratio')}
                <button
                  title={t('倍率说明', 'Pixel ratio help')}
                  onClick={help}
                >
                  <HelpCircle size={14} />
                </button>
              </span>
              <div className="tabs">
                {[1, 2, 3].map((d) => (
                  <button
                    key={d}
                    aria-pressed={dpr === d}
                    onClick={() => setDpr(d)}
                  >
                    {d}×
                  </button>
                ))}
              </div>
            </div>
            {mark ? (
              <>
                <div className="grid">
                  {(['x', 'y', 'w', 'h'] as const)
                    .filter(
                      (k) =>
                        mark.kind === 'box' ||
                        k === 'x' ||
                        k === 'y' ||
                        mark[k],
                    )
                    .map((k) =>
                      mark.kind === 'box' ? (
                        <Numeric
                          key={k}
                          name={k.toUpperCase()}
                          value={units(mark[k], dpr)}
                          onChange={(v) => adjust(k, v)}
                        />
                      ) : (
                        <div className="numeric" key={k}>
                          {k.toUpperCase()} <b>{units(mark[k], dpr)}</b>
                        </div>
                      ),
                    )}
                </div>
                {mark.kind === 'box' && (
                  <div className="prop">
                    <span>
                      <Radius />
                      {t('圆角估算', 'Est. radius')}
                    </span>
                    <label>
                      <input
                        aria-label="Radius"
                        key={mark.radius + '-' + dpr}
                        type="number"
                        step="any"
                        defaultValue={units(mark.radius, dpr)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        onBlur={(e) => {
                          const v = e.target.valueAsNumber;
                          if (
                            Number.isFinite(v) &&
                            v !== units(mark.radius, dpr)
                          )
                            adjust('radius', v);
                          e.target.value = String(units(mark.radius, dpr));
                        }}
                      />
                      px
                    </label>
                  </div>
                )}
                {mark.color && (
                  <div className="prop">
                    <span>
                      <div
                        className="chip"
                        style={{ background: mark.color }}
                      />
                      {t('填充色', 'Fill')}
                    </span>
                    <button onClick={() => copy(mark.color)}>
                      {mark.color}
                      <Copy />
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="empty">
                <Scan />
                {t(
                  '点选纯色区域，或拖动框选',
                  'Click a solid region or drag a box',
                )}
              </div>
            )}
          </section>
          {mark && (
            <section className="code">
              <div className="row">
                <h3>
                  <Code2 />
                  {t('代码', 'Code')}
                </h3>
                <div className="tabs">
                  {['CSS', 'Tailwind'].map((v, i) => (
                    <button
                      key={v}
                      aria-pressed={tw === !!i}
                      onClick={() => {
                        setTw(!!i);
                        setCopied(false);
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <pre>
                {tw
                  ? code
                  : code.split('\n').map((s) => (
                      <div key={s}>
                        {s.split(':')[0]}:
                        <em>{s.split(':')[1].slice(0, -1)}</em>;
                      </div>
                    ))}
              </pre>
              <button className="copy" onClick={() => copy(code, true)}>
                {copied ? <Check /> : <Copy />}
                {copied ? t('已复制', 'Copied') : t('复制代码', 'Copy code')}
              </button>
            </section>
          )}
          <section className="records">
            <div className="row">
              <h3>
                <Layers />
                {t('标注记录', 'Annotations')}
                <small>{marks.length}</small>
              </h3>
              {!!marks.length && (
                <button
                  onClick={() => commit([])}
                  title={t('清空标注', 'Clear marks')}
                >
                  {t('清空', 'Clear')}
                </button>
              )}
            </div>
            <div className="list">
              {marks
                .map((m, i) => {
                  const Icon =
                    m.kind === 'box'
                      ? SquareDashed
                      : m.kind === 'color'
                        ? Pipette
                        : MoveHorizontal;
                  return (
                    <div
                      className={'record ' + m.kind}
                      key={i}
                      data-active={i === active}
                    >
                      <button
                        aria-pressed={i === active}
                        onClick={() => {
                          setHistory({
                            ...history,
                            present: { marks, active: i },
                          });
                          setCopied(false);
                        }}
                      >
                        <Icon />
                        {title(m)}
                        <span>{label(m, dpr)}</span>
                      </button>
                      <button
                        title={t('删除', 'Remove')}
                        onClick={() => remove(i)}
                      >
                        <X />
                      </button>
                    </div>
                  );
                })
                .reverse()}
              {!marks.length && (
                <p>
                  {t('测量结果将显示在这里', 'Measurements will appear here')}
                </p>
              )}
            </div>
          </section>
          <button className="drop" onClick={open}>
            <ImagePlus />
            <span>
              {t('拖入截图或粘贴', 'Drop an image or paste')}{' '}
              <kbd>{navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'} V</kbd>
            </span>
          </button>
        </aside>
      </main>
      {dragging && (
        <div className="drag">
          <ImagePlus />
          {t('松开以打开新图片', 'Drop to open a new image')}
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      <dialog ref={dialog}>
        <div className="row">
          <h2>
            <Scan />
            {t('使用 PixelPin', 'Using PixelPin')}
          </h2>
          <button onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <p>
          {t(
            '拖放、导入或粘贴 PNG、JPEG、WebP。打开新图会替换当前标注。上限 25 MiB、1600 万像素、单边 16384 像素。',
            'Drop, import or paste PNG, JPEG or WebP. A new image replaces existing marks. Max 25 MiB, 16 MP, 16384 px per side.',
          )}
        </p>
        <p>
          {t(
            '截图倍率决定 CSS 尺寸。例：600 像素宽的按钮在 2× 下对应 300 CSS px。底部缩放只改变画布视图。',
            'Choose a pixel ratio. A 600 px button at 2× becomes 300 CSS px. Canvas zoom only changes the view.',
          )}
        </p>
        <p>
          {t(
            '在纯色背景上点击，避开文字。圆角和填充为估算值。遇到渐变或图片，请拖动框选，拖动矩形四角微调，或在属性中修改位置、尺寸或圆角。',
            'Click a flat fill away from text. Corner radius and fill are estimates. Drag a box over photos or gradients, then drag its handles or edit dimensions or radius.',
          )}
        </p>
        <div className="keys">
          {['V', 'R', 'D', 'I', 'H', '⌘/Ctrl Z', 'Delete'].map((v, i) => (
            <div key={v}>
              <kbd>{v}</kbd>
              {
                [
                  t('自动识别', 'Detect'),
                  t('拖动框选', 'Box'),
                  t('点选或拖动测距', 'Gap'),
                  t('取色', 'Color'),
                  t('平移', 'Pan'),
                  t('撤销', 'Undo'),
                  t('删除标注', 'Delete mark'),
                ][i]
              }
            </div>
          ))}
        </div>
        <p>
          <LockKeyhole size={14} />{' '}
          {t(
            '图片仅在本地处理，刷新后清除。',
            'Images stay in your browser and clear on refresh.',
          )}
        </p>
        <button className="primary" onClick={() => dialog.current?.close()}>
          {t('知道了', 'Got it')}
        </button>
      </dialog>
    </div>
  );
}
