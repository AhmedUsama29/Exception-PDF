<p align="center">
  <img src="src/assets/icon/icon.png" width="96" height="96" alt="Exception PDF icon" />
</p>

<h1 align="center">Exception PDF</h1>

<p align="center">
  A fast, lightweight, Edge-inspired <strong>PDF Reader &amp; Study Notebook</strong> for <strong>Windows</strong> and <strong>Android</strong> — built for Wacom / stylus pen workflows, standard cross-app PDF annotations, smooth full-screen reading, and effortless studying.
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
4. **One-Click In-App Updates**: New versions show an **`Update Now`** banner inside the app (or check anytime via **`⋮` → Check for Updates**).

### Android (`ExceptionPDF-Android.apk`)
1. Download **`ExceptionPDF-Android.apk`** and install it on your phone.
2. Open PDFs from inside the app or directly via **Open With / Share → Exception PDF** from File Manager, WhatsApp, or Telegram.
3. Works **100% offline** with bundled `pdf.js` and `pdf-lib`.

---

## Key Features

### Windows Desktop
- **Edge-Inspired Minimal UI &amp; Vertical Tabs**:
  - Toggle between **Horizontal** and **Vertical Tabs** (resizable `160–400px` sidebar with slim titlebar, tab groups, and vertical drag-and-drop) from the top-left tab strip button or **`⋮` → Vertical Tabs**.
  - **Blank New Tab Page**: clicking **`+`** opens a clean `New Tab` with an empty auto-focused address bar and one-click options to **Import / Open PDF** or start a **Blank / Lined / Grid Notebook**.
  - **Open Web Links in Default Browser**: paste or type any URL (`https://...`, `www....`, or a domain like `google.com`) in the address bar and press `Enter` to open it in your default browser while keeping your active PDF path intact.
  - Clean **Dark / Light Mode** and **Dark Page (Invert PDF)** toggle.
- **Tab Reordering, Grouping &amp; Session Restore**:
  - Drag a tab to the edge of another tab to **reorder**, or onto the middle to create/join a colored **Tab Group**.
  - Drag a tab outside the bar/sidebar to detach it into its own standalone window.
  - Choose **`Keep in Session`** on exit to preserve unsaved drafts &amp; open tabs — restored reliably even when launching by double-clicking a new PDF in File Explorer.
- **Standard ISO PDF Annotations (`/Ink`, `/Highlight`, `/FreeText`)**:
  - Pen and highlighter strokes save as real ISO PDF **`/Ink`** annotations with **`/AP /N`** appearance streams (round caps/joins &amp; transparency), and text notes save as **`/FreeText`** annotations (including crisp Arabic/Unicode rendering).
  - **Full Cross-Viewer Compatibility**: Open PDFs annotated in **Microsoft Edge, Chrome, Adobe Acrobat, Xodo, Foxit, or Apple Preview** and **erase or edit their annotations directly** in Exception PDF — and send your annotated PDFs to anyone else to edit or erase in their viewer too!
  - Preserves clickable `/Link` annotations inside PDFs.
- **Upgraded Tapered Pressure Ink Engine**:
  - Variable-width tapered ribbon strokes with real **Wacom pressure sensitivity**, `getCoalescedEvents()`, zero-lag cached canvas drawing, and a live colored pen-tip cursor.
  - **Draw &amp; Erase over Text Notes** without accidentally selecting or moving text boxes.
  - **Red Laser Pointer**: glowing red pointer with an auto-fading trail (`1.4s`) that never edits or dirties the PDF.
- **Pen-First Scrolling, Smart Selection &amp; Translation (`EN ↔ AR` / `Auto`)**:
  - Smooth momentum/inertia scroll, selectable PDF text layer, and floating **Selection Action Bar** (**Copy**, **Highlight**, **Translate**).
  - Lightweight on-demand translation (`Auto → AR`, `EN → AR`, `AR → EN`, `Auto → EN`) with automatic RTL/LTR layout.
- **Split Screen (`◫`), Side Note Pages &amp; Blank Notebooks**:
  - Open **2 PDFs** or a **PDF + Notebook** side-by-side with a draggable resizer.
  - Attach collapsible **Blank / Lined / Grid** Side Note pages next to any slide (`‹` / `Note ▸`), or create standalone notebooks.
- **Study Tools**:
  - **Study / Pomodoro Timer** with presets (`15m` / `25m` / `45m` / `60m`) and custom durations.
  - **Periodic Reminder (`تذكير`)**: non-intrusive floating reminder banner (enabled every 5 minutes by default, fully customizable or toggleable in **`⋮` → Reminder**).
  - **Built-in Audio Mixer &amp; Focus Sounds (`♪`)**: Windows **Now Playing** mini player, live per-app volume mixer, and offline looping ambient sounds (**Rain**, **Trees**, **Waves**, **Campfire**).
  - **Smart Slide Bookmarks** (auto-fills slide titles &amp; syncs to Android), **Word to PDF** (`.docx` / `.doc`), **Print PDF (`Ctrl+P`)**, **Snip &amp; Paste (`Ctrl+V`)**, and **Remember Last Reading Position**.
- **High-Speed Performance Engine**:
  - Lazy on-demand page rendering (`IntersectionObserver`) with **automatic off-screen canvas eviction** (`>3400px`) on large PDFs to keep RAM/GPU tiny and scrolling silky smooth.
  - Fast-path `<0.5ms` Buffer pre-scan on PDF open, `RenderTask` cancellation, and CSS `contain: layout style paint` compositor isolation.

### Android Mobile App (`ExceptionPDF-Android.apk`)
- **Clean Native Redesign**: Crisp uniform stroke SVG icons (`1.7px`) and frosted-glass translucent chrome (`backdrop-filter: blur`).
- **Immersive Full-Screen Reading**: Pinching to zoom in (or tapping `+`) automatically hides all top and bottom bars so **100% of the screen is pure PDF**; tap once anywhere on the page to toggle the bars smoothly.
- **Send a Copy (Native Share)**: Export your edited PDF (with standard ISO `/Ink` &amp; `/FreeText` annotations via offline `pdf-lib`) and share directly to **WhatsApp, Telegram, Gmail, Drive**, or any app.
- **60–120fps Ink Drawing**: `requestAnimationFrame`-batched canvas drawing separated from text-note DOM updates, plus off-screen page eviction and GPU pixel caps.
- **Full Study Suite**: Multi-tab strip, **Open With / Share** integration, **Pen / Highlighter / Eraser / Text / Undo**, **PC → Mobile sync** (annotations, bookmarks, side-note pairings), **Dual View (`◫`)**, **Dark Page Mode**, **Light/Dark Theme**, **EN ↔ AR Translation**, and in-app update banner.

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
