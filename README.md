# PixelPin

**Turn a screenshot into CSS or Tailwind, one click at a time.** Measure a button, check the gap next to it, and send an annotated PNG back to your team.

[**Try the live demo**](https://batype.github.io/pixelpin/) · [简体中文](README.zh-CN.md) · [Still preview](docs/preview.png) · [MIT](LICENSE)

[![PixelPin measures a shopping button, switches to Tailwind, measures the gutter and samples an orange swatch](docs/demo.gif)](https://batype.github.io/pixelpin/)

## Try it in 10 seconds

1. Open the demo and clear its three example pins.
2. Click the dark fill beside “Add to bag”. At 2× the 592 × 104 image pixels become **296 × 52 CSS px**.
3. Copy the declarations, or switch to Tailwind. Press **D** and click the white gap between the photo and the button to measure **40 px**.

```css
width: 296px;
height: 52px;
border-radius: 12px;
background-color: #191B20;
```

```html
<button class="w-[296px] h-[52px] rounded-[12px] bg-[#191B20]">...</button>
```

## Your own screenshots

Paste with ⌘/Ctrl V, drag a file onto the page, or use **Import**. No browser extension or account required. Pixels are read locally. Only language and theme preferences are saved. Opening another file replaces your annotations.

| Shortcut | Action |
| --- | --- |
| V | Click a solid background to detect its connected bounds. Avoid the text itself. |
| R | Drag a box. Drag its corners or edit X, Y, W and H in the inspector. |
| D | Click an empty gutter to find the shortest bounded span, or drag to measure along the dominant axis. |
| I | Inspect an individual pixel with the magnifier. Click to pin its hex value, including alpha. |
| H | Pan. Use the wheel or +/− to zoom and the percentage to reset. |
| ⌘/Ctrl Z, ⇧⌘/Ctrl Z | Undo or redo annotations. |
| Delete, ? | Remove the selected mark or open help. |

Select a saved annotation to revisit its values. Export writes **all** annotations onto a PNG at the original resolution. Review the whole screenshot for sensitive content before sharing.

## Precision and limits

- Pixel ratio changes code and annotation units. Pick 1×, 2× or 3× to match the capture. File names ending in `@2x` or `@3x` preselect that ratio. Canvas zoom is relative to the fitted view.
- Detection uses a scanline flood fill in a Web Worker. Corner radius is estimated from the four corners. Textures, shadows, gradients, compressed edges or touching objects can mislead it. Use Box and correct the radius as needed.
- The snippets describe measured geometry and color. There is no access to DOM, computed styles or original layout constraints. A measured gap could be padding or margin in the actual source.
- PNG, JPEG or WebP, up to 25 MiB, 16 million pixels and 16,384 pixels on either side. Browser canvas limits may be lower. Use HTTPS or localhost for clipboard access.

## Develop

Use Node.js 22.13+ on the 22.x line or Node.js 24+.

```sh
git clone https://github.com/batype/pixelpin.git
cd pixelpin
npm ci
npm test
npm run dev
```

React + TypeScript + Vite. The measurement engine is in [src/measure.ts](src/measure.ts). Run `npm run build` to produce a static `dist/` directory with relative asset paths. In a fork, choose GitHub Actions as your Pages source. Pull requests run tests and build, pushes to main also deploy Pages.

## Contribute

[Open an issue](https://github.com/batype/pixelpin/issues) with your expected dimensions, pixel ratio and a small synthetic example. Please keep private screenshots out of public issues. Changes to detection should include a reproducible pixel fixture in [tests](tests/).

MIT © batype. The shoe photo is an AI-generated demo asset. The example interface and its annotations are drawn in the browser.
