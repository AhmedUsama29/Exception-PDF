<p align="center">
  <img src="src/assets/icon/icon.png" width="96" height="96" alt="Exception PDF icon" />
</p>

<h1 align="center">Exception PDF</h1>

<p align="center">
  A lightweight, Microsoft Edge-inspired <strong>PDF Reader &amp; Study Notebook</strong> for <strong>Windows</strong> and <strong>Android</strong> — built for Wacom / stylus pen workflows, smooth reading, and effortless studying.
</p>

---

## Download &amp; Run

Go to **[Releases](https://github.com/AhmedUsama29/Exception-PDF/releases)** to download the latest build:

### Windows (`ExceptionPDF.zip`) — No Install Required
1. Download **`ExceptionPDF.zip`** and extract it anywhere on your PC.
2. Double-click **`ExceptionPDF.vbs`** to launch (no Node.js or installation needed).
3. *(Optional)* Run **`Set-As-Default-PDF.bat`** once (no admin required) to:
   - Set **Exception PDF** as your default `.pdf` viewer in **Windows Settings → Apps → Default apps → `.pdf`**.
   - Register the custom **Exception PDF** icon &amp; display name in File Explorer.
   - Add **Exception PDF** to **Open With** for Word files (`.docx` / `.doc`).

### Android (`ExceptionPDF-Android.apk`)
1. Download **`ExceptionPDF-Android.apk`** and install it on your phone.
2. Open PDFs from inside the app or directly via **Open With / Share → Exception PDF** from File Manager, WhatsApp, or Telegram.
3. Works **100% offline** with bundled `pdf.js`.

---

## Key Features

### Windows Desktop
- **Edge-like Minimal UI**: Clean tabs, a decluttered top-right toolbar (Translate, Audio, Print, Save, and **`⋮` More** menu for *Save As*, *Split Screen*, *Shortcuts*, *Dark Page*, and *Theme*), clickable path bar, and **Dark / Light Mode**.
- **Tab Reordering, Grouping &amp; Management**:
  - Drag a tab to the **left/right edge** of another tab to **reorder** cleanly.
  - Drag a tab onto the **middle** of another tab to create or join a colored **Tab Group** (Edge-style).
  - Right-click any tab for **Duplicate tab**, **Open in Split Screen**, group actions, and more.
  - Drag a tab **downward** to detach it into its own standalone window.
  - Select multiple PDFs in File Explorer and press `Enter` — all open together in natural order as tabs.
- **Upgraded Tapered Pressure Ink Engine**:
  - Variable-width tapered ribbon strokes with real **Wacom pressure sensitivity**, `getCoalescedEvents()`, zero-lag cached canvas drawing, and a live colored pen-tip cursor.
  - **Draw &amp; Erase over Text Notes**: Pen, Highlighter, Eraser, and Snip work cleanly on top of text boxes without opening or dragging them — switch to **Text** mode to edit inside any box.
  - **Red Laser Pointer**: compact icon-only glowing red pointer with an auto-fading trail (`1.4s`) that never edits or dirties the PDF.
- **Pen-First Scrolling &amp; Smart Selection**:
  - Smooth mobile-like **momentum/inertia scroll** in Scroll mode (and in the margins outside PDF pages even when a tool is active).
  - **Selectable PDF Text Layer** in Scroll mode with a floating **Selection Action Bar** (**Copy**, **Highlight**, **Translate**) that works across single or multiple pages.
- **Translate (`EN ↔ AR` / `Auto`)**:
  - Choose `Auto → AR`, `EN → AR`, `AR → EN`, or `Auto → EN` with automatic Arabic detection and RTL/LTR switching.
  - Lightweight (`0 KB` added): calls Google Translate's free web endpoint on demand (with MyMemory fallback).
- **Split Screen (`◫`)**: Open **2 PDFs** or a **PDF + Notebook** side-by-side with a draggable resizer and independent tools, zoom, and scroll.
- **Collapsible Side Note Pages &amp; Blank Notebooks**: Attach **Blank / Lined / Grid** note pages side-by-side next to any slide (`‹` / `Note ▸`), or open standalone notebooks with endless `+ Add Page`.
- **Smart Slide Bookmarks**: Star any slide to jump back in one click — **automatically pre-fills the slide's title** (largest heading font) and embeds bookmarks inside saved PDFs so they sync directly to Android.
- **Word to PDF (`Open With` / Drag &amp; Drop)**: Opens `.docx` / `.doc` files by converting them via installed Microsoft Word (zero extra bloat) and prompts to save as `.pdf`.
- **Remember Last Reading Position**: Reopening any PDF restores the exact page, scroll position, and zoom level.
- **Print PDF (`Ctrl+P`)**: Opens a clean native Chromium Print Preview window (saves pending edits first so all ink, highlights, Arabic text notes, and side notes are included).
- **Built-in Audio Mixer &amp; Focus Sounds (`♪`)**: Windows **Now Playing** mini player, live per-app volume mixer with real icons, and offline looping ambient sounds (**Rain**, **Trees**, **Waves**, **Campfire**).
- **Snip &amp; Native Clipboard (`Ctrl+V`)**: Capture any region to a Side Note, Notebook, or Windows clipboard.
- **Real PDF Saving &amp; Smart Save Button**: Embeds strokes, highlights, **3× crisp PNG Arabic/Unicode text notes**, snipped images, side-note pairings, and bookmarks right into standard PDFs (`pdf-lib`). The Save button dims when all changes are saved and lights up when there are unsaved edits.
- **Performance**: Lazy on-demand page rendering (`IntersectionObserver`), `RenderTask` cancellation, page caching, and GPU pixel caps for instant opening and smooth scrolling even on large PDFs.

### Android Mobile App (`ExceptionPDF-Android.apk`)
- **Open With / Share** integration for PDFs from any app
- **Multi-Tab Strip** (each tab keeps its own page, zoom, and annotations)
- **Fixed Toolbars + Smooth Pinch-to-Zoom** (lazy page virtualization + GPU pixel cap — never freezes and never jumps to page 1)
- **Editing Toolbar**: Scroll/Select, **Pen**, **Highlighter**, **Eraser**, **Text**, quick colors, and **Undo** (auto-saved per PDF)
- **PC → Mobile Sync**: Automatically imports **bookmarks**, **side-by-side note pairs** (with `Note ▸` / `‹` toggle), and **Arabic/English text notes** from PDFs saved on Windows
- **Dark Page Mode (Invert PDF)**, **Light/Dark Theme**, **Remember Last Page**, **Dual View (`◫`)**, and **EN ↔ AR Translation**

---

## Default Shortcuts (Windows)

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
| `Ctrl+P` | Print PDF |
| `Ctrl+Z` / `Ctrl+Y` | Undo / Redo |
| `Ctrl+V` | Paste clipboard image onto Note / Notebook page |

*(Click **`⋮` → Shortcuts** inside the app to customize any key, including **Laser Pointer**, for your keyboard or Wacom buttons.)*

---

## Run from Source

```bash
npm install
npm start
```

Releases are built and published automatically via GitHub Actions (`.github/workflows/build-apk.yml`) on every `v*` tag — attaching both **`ExceptionPDF.zip`** (Windows) and **`ExceptionPDF-Android.apk`** (Android) with notes from `RELEASE_NOTES.md`.

### Credits
- Built with [Electron](https://www.electronjs.org/), [PDF.js](https://mozilla.github.io/pdf.js/), [pdf-lib](https://pdf-lib.js.org/), and [Capacitor](https://capacitorjs.com/).
- Ambient nature recordings bundled from [Moodist](https://github.com/remvze/moodist) (MIT License).
