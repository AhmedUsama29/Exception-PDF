## Exception PDF v1.0.5 — Windows & Android

### Fixed & Improved
- **Mobile Pinch & Button Zoom**: rewritten with exact page anchoring (`pageNum`, `fracY`, `fracX`), atomic DOM swaps, and `isRendering` guard — zooming never jumps back to page 1.
- **PC → Mobile Bookmark Sync**: bookmarks (including Arabic labels like *الفورمولا*) are now embedded directly inside saved PDFs (`EXPDF_META`) and load automatically on Android.
- **PC → Mobile Side-by-Side Notes**: attached side notes stay **side-by-side** next to their slide on Android with a `Note ▸` / `‹` collapse toggle.
- **Arabic / Unicode Text Notes Export**: text notes are exported as crisp 3× high-DPI PNGs inside the PDF so Arabic, English, and emojis render identically on Android and every PDF viewer.
- **Fully Automated Releases**: GitHub Actions automatically builds and publishes both **`ExceptionPDF.zip`** (Windows) and **`ExceptionPDF-Android.apk`** (Android) with full release notes.

### Downloads
- **Windows:** download `ExceptionPDF.zip`, extract anywhere, double-click **`ExceptionPDF.vbs`** (optional: run `Set-As-Default-PDF.bat` once to set as default `.pdf` viewer).
- **Android:** download and install `ExceptionPDF-Android.apk` (supports **Open with → Exception PDF**, tabs, pinch-to-zoom, Pen/Highlighter/Eraser/Text/Undo, Bookmarks, Side-by-Side view, Dark Page Mode, and Arabic translation).

> **Tip:** Re-open and press **Save (`Ctrl+S`)** once on any older PDF in Windows `v1.0.5` to embed its bookmarks, side-note layout, and Arabic text notes before sending it to your phone.
