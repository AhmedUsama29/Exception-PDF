## Exception PDF v1.1.4 — Windows & Android

### What's New
- **Chrome / Brave-Style Tab Dragging** (Windows): tabs now glide smoothly directly under your cursor with **no ghost left behind**, while neighboring tabs slide aside in real time (works both horizontally and vertically, inside and across tab groups, plus dropping onto group chips, Split Screen, empty strip to ungroup, or outside to detach/merge windows).
- **Nested Tab Groups (Subgroups Inside Parent Groups)** (Windows): organize study material cleanly by nesting groups inside bigger parent groups (e.g., `Subject` → `Lectures`, `Sections`, `Summaries`).
  - **Drag & Drop**: drag a group chip to the **center** of another group to nest it inside, or to its **edges** to wrap both in a new parent group; drag a nested group onto the empty strip to move it back to top level.
  - **Context Menu**: right-click any group for `Wrap in new parent group…`, `Move inside "…"`, and `Remove from parent group`.
  - Smooth translucent layered color styling (`color-mix`) and full session save/restore.
- **SciCalc 991 Casio-Style `Ans` Continuation** (Windows): after pressing `=`, pressing any operator or power key (`+`, `−`, `×`, `÷`, `^`, `x²`, `x³`, `x⁻¹`, `%`, `!`, `×10ˣ`) clears the previous expression and starts cleanly with `Ans` + the operator (typing a digit or function starts a fresh expression).
- **Split Screen Notebook Preservation Fix** (Windows): moving an unsaved Notebook (with snips, drawings, and added pages) into Split Screen now preserves all snips, ink strokes, pages, title, and zoom instead of opening a blank notebook.
- **Wacom & Arabic Keyboard Shortcut Fixes** (Windows): fixed Wacom pen button shortcuts when Windows is in Arabic layout (shifted Arabic/tashkeel key mappings) and fixed `Ctrl+Shift+Z` to trigger **Redo**.
- **PC & Android Performance & Memory Optimizations** (Windows & Android):
  - **On-Demand Stroke/Highlighter Canvases**: pen and highlighter canvases now allocate `0` GPU RAM until a page actually has strokes on that layer (and free memory automatically when cleared or evicted off-screen), dramatically reducing RAM usage and speeding up zooming on large PDFs.
  - **Fixed Off-Screen Page Eviction & Tab Cleanup**: properly cancels pending render tasks, clears off-screen `TextLayer` DOM nodes and overlay canvases, and calls `pdfDoc.destroy()` when closing tabs or switching Split Screen panes.
  - **O(1) Live Pen Drawing on Android**: pen strokes on Android now draw incrementally per frame instead of redrawing every stroke on the page on every touch move, keeping drawing smooth even on heavily annotated slides.

### Downloads
- **Windows:** users on **`v1.1.3`** will get a one-click **`Update Now`** banner — or download `ExceptionPDF.zip` below.
- **Android:** download and install `ExceptionPDF-Android.apk` (installs smoothly in-place over `v1.1.3`).
