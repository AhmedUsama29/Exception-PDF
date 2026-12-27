## Exception PDF v1.0.17 — Windows & Android

### What's New
- **True Colors + Jet-Black Highlighted Text** (Windows & Android): separated the highlighter layer (`canvas.hl-canvas` with `multiply` blend) from the pen layer (`canvas.ink-canvas` with `normal` blend) so highlighted text stays crisp black **and** red/blue pen strokes stay vibrant on colored slide backgrounds.
- **Unified Edge-Style Split View** (Windows):
  - Shares **one unified top toolbar** (hides duplicate tab strip, address bar, toolbar, and zoom pill inside the right split pane).
  - Drag a tab from top bar into Split View to **move it exclusively** there (closing it from top tabs), and drag the split title or click **`↑ To Tabs`** to move it back.
  - Declutters **`Open PDF` / `+ Notebook`** buttons once a PDF is loaded, and automatically returns the PDF to top tabs on close.
  - **Independent Zoom per Pane** (tracks whichever side was last clicked) and fixed iframe drag-and-drop swallowing.
- **Cross-Window Tab Merging** (Windows): drag a tab (even from a standalone 1-tab window) over another Exception PDF window to merge it directly into that window's tabs.
- **Full Screen Floating Toolbar Dock** (Windows): dock the floating toolbar at **`Top`**, **`Left`** (vertical), or **`Right`** (vertical) in Full Screen (`F11`), saved automatically.
- **Laser Pointer & Brush Resize** (Windows):
  - Drag in outer margins while in Laser mode to **scroll smoothly**.
  - Added **`Laser Size` (`6–36px`)** slider popover (`▾`).
  - **`Ctrl + Click + Drag`** right/up or left/down to resize **Pen, Highlighter, Eraser, or Laser** live with a visual circle preview!
- **Polish & Fixes** (Windows):
  - Moved **Split Screen** button to the top bar and moved **Print PDF (`Ctrl+P`)** into the **`⋮`** menu.
  - **Copy Slide** always copies the actual PDF slide (never an attached side note) and includes both highlighter & pen layers.
  - **Reminder:** open numeric minute interval input (`1–1440 min`) and English-only UI labels (keeping **Translate** in Arabic).

### Downloads
- **Windows:** users on **`v1.0.16`** will get a one-click **`Update Now`** banner (with automatic **What's New** popup after restart!) — or download `ExceptionPDF.zip` below.
- **Android:** download and install `ExceptionPDF-Android.apk` (or tap the in-app **`Download`** banner).
