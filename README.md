# Exception PDF

A lightweight, Microsoft Edge-inspired **PDF Reader & Study Notebook** for Windows — built specifically to solve Wacom / stylus pen-and-eraser scrolling conflicts while adding powerful studying features.

## Download & Run (No Install Required!)

1. Go to **[Releases](https://github.com/AhmedUsama29/Exception-PDF/releases)** and download **`ExceptionPDF.zip`**.
2. Extract (unzip) the folder anywhere on your PC.
3. Double-click **`ExceptionPDF.vbs`** to launch — no Node.js or installation needed!

### Optional: Set as Default Windows PDF Viewer
1. Run **`Set-As-Default-PDF.bat`** once (user-level only, no admin required).
2. Open **Windows Settings → Apps → Default apps → `.pdf`** and select **`Exception PDF`**.
3. Any PDF opened from your Desktop or Explorer will automatically open as a **New Tab** inside the running window.

---

## Features

- **Edge-like Minimal UI**: Tabs, colored collapsible **Tab Groups**, clickable file-path **Address Bar**, **Dark Mode**, and **Invert PDF** night reading mode.
- **Pen-First Scrolling & Locked Editing**:
  - Smooth mobile-like **momentum/inertia scroll** in Scroll mode — and even while a tool is active, dragging in the **margins outside the PDF page** scrolls smoothly.
  - Activating **Pen, Highlighter, Eraser, Text, or Snip** locks scrolling inside the PDF page so writing and erasing never hijack the page.
  - Press the same tool shortcut again (or `Esc`) to instantly return to Scroll mode.
  - Supports **Wacom physical tail erasers** and **pen pressure**.
- **Full Tool Customization**: Color presets, custom color pickers, and thickness sliders for **Pen** (smooth Bezier ink curves), **Highlighter**, **Eraser** (with live ring cursor preview), and **Text**.
- **Collapsible Side Note Pages**: Add **Blank / Lined / Grid** note pages attached **side-by-side** next to any slide — smartly auto-fitted to your screen with one-click collapse/expand (`‹ Hide` / `Note ▸`).
- **Standalone Blank Notebooks**: Click **`+` New Tab** to either **Import a PDF** or start a fresh **Blank / Lined / Grid Notebook** with endless **`+ Add Page`** support.
- **Snip & Native Clipboard (`Ctrl+V`)**: Drag over any diagram or equation to **Send to Side Note**, **Send to Notebook** (auto-creates a Notebook if needed), or **Copy** to Windows clipboard and paste with `Ctrl+V` — drag, resize, and annotate directly over snippets!
- **Browser-style Multi-Window Tabs**: Drag any tab downward out of the tab bar to detach it into its own standalone window.
- **Built-in Audio Mixer & Focus Sounds (`♪`)**:
  - **Now Playing Mini Player**: Shows currently playing Windows media (Spotify, YouTube, Edge, etc.) with artwork/icon, seek bar, timer, and Previous / Play-Pause / Next controls.
  - **Live Windows Per-App Volume Mixer**: Real app icons, individual volume sliders, and mute buttons right inside the app.
  - **Real Offline Ambient Sounds**: High-quality looping recordings of **Rain**, **Trees**, **Waves**, and **Campfire**.
- **Real PDF Saving & Session Drafts**: Embeds strokes, highlights, text, note pages, and snipped images directly into standard PDF files (`pdf-lib`). Closing with unsaved edits prompts **Save & Close**, **Keep in Session**, or **Discard Changes**.
- **Customizable Shortcuts**: Click the keyboard icon in the top bar to rebind any tool or color shortcut (ideal for Wacom pen buttons & ExpressKeys) with automatic conflict clearing.

---

## Default Shortcuts

| Key | Action |
|---|---|
| `Esc` / `H` | Scroll / Hand mode |
| `P` | Pen (current color) — press again for Scroll |
| `1` / `2` / `3` / `4` | Pen: Black / Blue / Red / Green |
| `L` | Highlighter (current color) |
| `5` / `6` / `7` | Highlighter: Yellow / Green / Pink |
| `E` | Eraser |
| `T` | Text tool |
| `S` | Snip area (Side Note / Notebook / Copy) |
| `N` | Add Side Note page |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom In / Out / Reset (or `Ctrl + Wheel`) |
| `Ctrl+O` / `Ctrl+S` / `Ctrl+Shift+S` | Open / Save / Save As |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `Ctrl+V` | Paste clipboard image onto Note/Notebook page |

---

## Run from Source

```bash
npm install
npm start
```

### Credits
- Built with [Electron](https://www.electronjs.org/), [PDF.js](https://mozilla.github.io/pdf.js/), and [pdf-lib](https://pdf-lib.js.org/).
- Ambient nature recordings bundled from [Moodist](https://github.com/remvze/moodist) (MIT License).
