<p align="center">
  <img src="src/assets/icon/icon.png" width="84" height="84" alt="Exception PDF" />
</p>

<h1 align="center">Exception PDF</h1>

<p align="center">
  A lightweight PDF reader and study notebook for Windows and Android.<br />
  Built for stylus note-taking, standard PDF annotations, and fast offline reading.
</p>

<p align="center">
  <a href="https://github.com/AhmedUsama29/Exception-PDF/releases/latest"><strong>Download Latest Release</strong></a>
  ·
  <a href="#features">Features</a>
  ·
  <a href="#shortcuts">Shortcuts</a>
  ·
  <a href="https://github.com/AhmedUsama29/Exception-PDF/issues/new">Report an Issue</a>
</p>

---

## Install

Download the latest files from [Releases](https://github.com/AhmedUsama29/Exception-PDF/releases).

### Windows
1. Download **`ExceptionPDF.zip`** and extract it to a folder.
2. Run **`ExceptionPDF.vbs`** to launch (portable, no installer needed).
3. *(Optional)* Run **`Set-As-Default-PDF.bat`** once to register Exception PDF as a `.pdf` handler with its icon and add Word (`.docx` / `.doc`) support to **Open With**.

Updates can be installed directly from the in-app update banner or via **`⋮` → Check for Updates**.

### Android
1. Download and install **`ExceptionPDF-Android.apk`**.
2. Open PDFs from inside the app or via **Open With / Share** from other apps.
3. Works offline with bundled `pdf.js` and `pdf-lib`.

---

## Features

### Windows
- **Tabs & Groups** — Horizontal or resizable vertical tabs, drag-to-reorder without ghost copies, colored tab groups, nested groups (subgroups inside parent groups), cross-window tab merging, and automatic session restore.
- **Split Screen** — View any two tabs side by side (including unsaved notebooks with snips and drawings) with independent zoom and a single shared toolbar.
- **Standard PDF Annotations** — Pen, highlighter, and text notes save as standard ISO PDF annotations (`/Ink`, `/Highlight`, `/FreeText`) with `/Multiply` highlight blending so underlying text stays readable across viewers.
- **Stylus & Text Tools** — Pressure-sensitive ink, line-snapping highlighter, eraser, laser pointer, live brush resize (`Ctrl + Drag`), full-screen mode (`F11`), and mixed Arabic/English (BiDi) text notes.
- **Study Tools** — Side-note pages, snips and clipboard paste (`Ctrl+V`), floating scientific calculator (with stacked fractions, `Ans` continuation, history, and base converter), Pomodoro timer, slide bookmarks, prayer times, periodic reminder, ambient focus sounds, Quran radio streams, and EN/AR translation.
- **Performance** — Lazy on-demand page rendering, on-demand stroke/highlighter canvas allocation, off-screen page eviction, and smooth pinch-to-zoom.

### Android
- **Multi-Tab Reading** — Opens external PDFs as new tabs in the same app window, remembers reading position and bookmarks, and supports side-by-side dual view.
- **Annotations & Sharing** — Pen, highlighter, eraser, text notes, undo, dark page mode, and native sharing of annotated PDFs via `pdf-lib`.
- **Full-Screen Mode** — Bars hide automatically when zooming in; tap once on the page to toggle them.
- **Offline & Lightweight** — Runs offline with incremental pen drawing and memory-capped canvases.

---

## Shortcuts

| Key | Action |
|---|---|
| `F11` | Toggle full screen |
| `Esc` / `H` | Scroll tool / exit full screen |
| `P` | Pen (`1`–`4` for colors) |
| `L` | Highlighter (`5`–`7` for colors) |
| `E` | Eraser |
| `T` | Text note |
| `S` | Snip area |
| `N` | Add side-note page |
| `Ctrl + Drag` | Resize active brush / eraser / laser |
| `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in / out / reset |
| `Ctrl + O` / `Ctrl + S` / `Ctrl + Shift + S` | Open / Save / Save As |
| `Ctrl + P` | Print |
| `Ctrl + Z` / `Ctrl + Y` / `Ctrl + Shift + Z` | Undo / Redo |
| `Ctrl + V` | Paste image onto note page |

All shortcuts can be customized inside the app under **`⋮` → Shortcuts**.

---

## Development

```bash
npm install
npm start
```

Pushing a `v*` tag triggers [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) to build and publish `ExceptionPDF.zip` and `ExceptionPDF-Android.apk`.

---

## Credits & License

- Built with [Electron](https://www.electronjs.org/), [PDF.js](https://mozilla.github.io/pdf.js/), [pdf-lib](https://pdf-lib.js.org/), and [Capacitor](https://capacitorjs.com/).
- Ambient audio recordings from [Moodist](https://github.com/remvze/moodist) (`MIT`).
- See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full notices.

Licensed under the [MIT License](LICENSE) © 2026 [Ahmed Osama](https://www.linkedin.com/in/ahmedosama29/).
