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
4. **One-Click In-App Updates**: New versions show an **`Update Now`** banner inside the app (with an automatic **What's New** popup after restart — or check anytime via **`⋮` → Check for Updates**).

### Android (`ExceptionPDF-Android.apk`)
1. Download **`ExceptionPDF-Android.apk`** and install it on your phone.
2. Open PDFs from inside the app or directly via **Open With / Share → Exception PDF** from File Manager, WhatsApp, or Telegram.
3. Works **100% offline** with bundled `pdf.js` and `pdf-lib`.

---

## Key Features

### Windows Desktop
- **Edge-Inspired Minimal UI &amp; Vertical Tabs**:
  - Toggle between **Horizontal** and **Vertical Tabs** (resizable `160–400px` sidebar with slim titlebar, tab groups, and vertical drag-and-drop) from the top-left tab strip button.
  - **Blank New Tab Page**: clicking **`+`** opens a clean `New Tab` with an empty auto-focused address bar and one-click options to **Import / Open PDF** or start a **Blank / Lined / Grid Notebook**.
  - **Open Web Links in Default Browser**: paste or type any URL (`https://...`, `www....`, or a domain like `google.com`) in the address bar and press `Enter` to open it in your default browser while keeping your active PDF path intact.
  - **True OS Full Screen (`F11`)**: hides the **Windows Taskbar**, tab strip, and address bar for **100% pure PDF**, with a floating frosted-glass toolbar you can dock at **`Top`**, **`Left`** (vertical), or **`Right`** (vertical) — or tuck away via `Toolbar ⌄`.
  - **Compact `⋮` More Menu**: top quick-action icon row (`Save As`, `Print`, `Full Screen`, `Invert PDF`, `Theme` — stays open while toggling theme/invert) above **`Reminder`**, **`Shortcuts`**, **`Updates`**, and **`About`** (version, author, GitHub &amp; LinkedIn).
- **Chrome/Brave-Style Tab Dragging, Nested Tab Groups, Cross-Window Merge &amp; Session Restore**:
  - **Smooth Live Tab Reordering**: drag any tab directly along the horizontal or vertical tab strip with **no ghost left behind** while neighboring tabs slide smoothly aside (works inside groups and across groups).
  - **Nested Tab Groups (Subgroups Inside Parent Groups)**: nest multiple groups under a bigger umbrella group (e.g., a Subject group containing Lectures, Sections, and Summaries). Drag a group onto the **center** of another group to nest it inside, onto its **edges** to wrap both in a new parent group, or use the right-click menu (`Wrap in new parent group…`, `Move inside "…"`, `Remove from parent group`).
  - Drag a tab onto a group chip to join it, onto the empty strip to ungroup, or outside to detach into its own window — or drag onto another Exception PDF window to **merge it cleanly**.
  - **Automatic Session Restore**: open tabs and nested tab groups restore automatically by default on next launch; the close prompt only appears when you have unsaved annotations (`Save &amp; Close` / `Discard Changes`).
- **Per-Tab Split View (`◫`)**:
  - One-click **`Split Screen`** button in the top bar (with **Print** neatly moved to **`⋮`**).
  - Shares **one unified main toolbar** with zero duplicate chrome inside the right pane.
  - **Scoped per-tab pairs**: paired tabs (including unsaved **Notebooks** with snips, pages, and drawings) stay visibly separate inside a sleek animated **Split Pair Pill** (horizontal &amp; vertical tabs) and automatically show/hide as you switch to other tabs.
  - Drag either tab out of the pair into the tab strip (or click **`↑ To Tabs`** / **`✕`**) to unpair and close Split Screen, or drag one onto its partner to swap sides.
  - **Independent zoom per pane** based on whichever side was last clicked.
- **Standard ISO PDF Annotations (`/Ink`, `/Highlight`, `/FreeText`)**:
  - Pen and highlighter strokes save as real ISO PDF **`/Ink`** annotations with **`/AP /N`** appearance streams (including **`/BM /Multiply`** for highlights so text stays razor-sharp black!), and text notes save as **`/FreeText`** annotations (including crisp per-line BiDi Arabic/Unicode rendering).
  - **Full Cross-Viewer Compatibility**: Open PDFs annotated in **Microsoft Edge, Chrome, Adobe Acrobat, Xodo, Foxit, or Apple Preview** (including PDF 1.5+ compressed `/ObjStm` streams!) and **erase or edit their annotations directly** in Exception PDF — and send your annotated PDFs to anyone else to edit or erase in their viewer too!
  - Preserves clickable `/Link` annotations inside PDFs.
- **Separated Highlighter (`multiply`) &amp; Pen (`normal`) Layers + Tapered Ink Engine**:
  - Dedicated `hl-canvas` (`multiply`) keeps highlighted text **100% jet-black**, while `ink-canvas` (`normal`) keeps **red/blue pen strokes vibrant** even over colored slide backgrounds!
  - **Upgraded Highlighter**: minimal Edge-style vertical bar cursor, **auto-snap to PDF text lines** on sweep (with freehand fallback), and **Darkness / Contrast** slider (`15%–85%`, default `48%`).
  - Variable-width tapered ribbon strokes with real **Wacom pressure sensitivity** and `getCoalescedEvents()`.
  - **Red Laser Pointer**: fades automatically (`1.4s`), scrolls smoothly when dragged in outer margins, and includes a **`Laser Size` (`6–36px`)** slider.
  - **`Ctrl + Click + Drag` Live Brush Resize**: hold `Ctrl` + drag right/up or left/down to resize **Pen, Highlighter, Eraser, or Laser** live with a visual circle preview!
- **Mixed Arabic / English (BiDi) Text Notes &amp; Translation (`EN ↔ AR` / `Auto`)**:
  - `dir="auto"` + `unicode-bidi: plaintext` + per-line RTL/LTR detection when saving to PDF so Arabic sentences with English words flow naturally and never scramble.
  - Selectable PDF text layer with floating **Selection Action Bar** (**Copy**, **Highlight**, **Translate**).
- **Built-in Study Suite**:
  - **SciCalc 991 Floating Scientific Calculator**: draggable scientific calculator with solar panel accent, REPLAY pad, **Natural-VPAM stacked fractions (`a/b`)**, **Casio-style `Ans` continuation** (pressing an operator right after `=` clears the display to `Ans` + operator), dedicated keys for every function, `SHIFT` inverse trig, `S⇔D`, `DEG/RAD`, `Ans`, `M+/MR/MC`, History, Copy, keyboard input, and **`BASE` (`DEC/HEX/BIN/OCT`)** converter (`0%` CPU/RAM when closed).
  - **Study / Pomodoro Timer** (`15m` / `25m` / `45m` / `60m` / custom).
  - **Prayer Times &amp; Periodic Reminder**: automatic location-based **Prayer Times** popover with Hijri date, live next-prayer countdown, and gentle notification sound; plus a centralized periodic reminder (`1–1440 min`, custom message, optional soft chime).
  - **Audio Mixer, Focus Sounds &amp; Live Quran Radio (`♪`)**: Windows **Now Playing** mini player, live per-app volume mixer, offline looping ambient sounds (**Rain**, **Trees**, **Waves**, **Campfire**, plus live-synthesized **Brown / Pink / White Noise**), and live **Quran Radio** streams (**Cairo Quran Radio** &amp; **MP3Quran.net**).
  - **Smart Slide Bookmarks** (auto-fills slide titles &amp; syncs to Android), **Word to PDF** (`.docx` / `.doc`), **Print PDF (`Ctrl+P`)**, **Copy Slide** (always copies the actual PDF slide with both highlight &amp; pen layers), **Snip &amp; Paste (`Ctrl+V`)**, and **Remember Last Reading Position**.
- **High-Speed Performance Engine**:
  - Lazy on-demand page rendering (`IntersectionObserver`), **on-demand pen &amp; highlighter canvas allocation** (`0` GPU RAM on clean/off-screen pages), automatic off-screen page/text-layer/canvas eviction, and full `pdfDoc.destroy()` cleanup on tab close.
  - Proportional damped **touchpad pinch-to-zoom** (`Ctrl + Wheel`) for smooth Edge-like zoom sensitivity.
  - Fast-path Buffer pre-scan, `RenderTask` cancellation, and CSS `contain: layout style paint` compositor isolation.

### Android Mobile App (`ExceptionPDF-Android.apk`)
- **Clean Native Redesign**: Crisp uniform stroke SVG icons (`1.7px`) and frosted-glass translucent chrome (`backdrop-filter: blur`).
- **Immersive Full-Screen Reading**: Pinching to zoom in (or tapping `+`) automatically hides all top and bottom bars so **100% of the screen is pure PDF**; tap once anywhere on the page to toggle the bars smoothly.
- **In-Place Updates &amp; Multi-Tab Intents**: Persistent signing key for seamless in-place APK updates, and `singleTask` intent queue so opening external PDFs from Files / WhatsApp opens them as new tabs inside the app.
- **Send a Copy (Native Share)**: Export your edited PDF (with standard ISO `/Ink` &amp; `/FreeText` annotations and `/BM /Multiply` highlights via offline `pdf-lib`) and share directly to **WhatsApp, Telegram, Gmail, Drive**, or any app.
- **Separated Highlighter (`multiply`) &amp; Pen (`normal`) Layers** + **Mixed Arabic/English BiDi Text Direction**.
- **60–120fps O(1) Ink Drawing**: Incremental `requestAnimationFrame`-batched pen drawing, on-demand per-layer canvas allocation, full off-screen page + overlay canvas eviction, `pdfDoc.destroy()` tab cleanup, and GPU pixel caps.
- **Full Study Suite**: Multi-tab strip, **Open With / Share**, **Pen / Highlighter / Eraser / Text / Undo**, **PC → Mobile sync** (annotations, bookmarks, side-note pairings), **Dual View (`◫`)**, **Dark Page Mode**, **Light/Dark Theme**, **EN ↔ AR Translation**, and in-app update banner.

---

## Default Shortcuts (Windows)

| Key | Action |
|---|---|
| `F11` | Toggle Full Screen (hides Windows Taskbar) |
| `Esc` / `H` | Scroll / Hand mode (or exit Full Screen) |
| `P` | Pen (current color) — press again for Scroll |
| `1` / `2` / `3` / `4` | Pen: Black / Blue / Red / Green |
| `L` | Highlighter (current color) |
| `5` / `6` / `7` | Highlighter: Yellow / Green / Pink |
| `E` | Eraser |
| `T` | Text tool |
| `S` | Snip area (Side Note / Notebook / Copy) |
| `N` | Add Side Note page |
| `Ctrl + Click + Drag` | Live resize active tool (Pen / Highlighter / Eraser / Laser) |
| `Ctrl+=` / `Ctrl+-` / `Ctrl+0` | Zoom In / Out / Reset (or `Ctrl + Wheel` / Pinch) |
| `Ctrl+O` / `Ctrl+S` / `Ctrl+Shift+S` | Open / Save / Save As |
| `Ctrl+P` | Print PDF |
| `Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z` | Undo / Redo |
| `Ctrl+V` | Paste clipboard image onto Note / Notebook page |

*(Click **`⋮` → Shortcuts** inside the app to customize any key, including **Laser Pointer**, for your keyboard or Wacom buttons.)*

---

## Run from Source

```bash
npm install
npm start
```

Releases are built and published automatically via GitHub Actions (`.github/workflows/build-apk.yml`) on every `v*` tag — attaching both **`ExceptionPDF.zip`** (Windows) and **`ExceptionPDF-Android.apk`** (Android) with notes from `RELEASE_NOTES.md`.

### Credits &amp; Third-Party Notices
- Built with [Electron](https://www.electronjs.org/) (`MIT`), [PDF.js](https://mozilla.github.io/pdf.js/) (`Apache-2.0`), [pdf-lib](https://pdf-lib.js.org/) (`MIT`), and [Capacitor](https://capacitorjs.com/) (`MIT`).
- Ambient nature recordings bundled from [Moodist](https://github.com/remvze/moodist) (`MIT`).
- See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for full license attribution.
- Created by **[Ahmed Osama](https://www.linkedin.com/in/ahmedosama29/)**.

## License

Licensed under the **[MIT License](LICENSE)** © 2026 **Ahmed Osama**. You are free to use, modify, and distribute this project provided that the original copyright notice and credit are preserved.
