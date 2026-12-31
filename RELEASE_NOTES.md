## Exception PDF v1.1.4 (Windows & Android)

### Changes
- **Smoother tab dragging** (Windows): tabs now move directly under the cursor while neighboring tabs slide aside, with no faded copy left behind. Works in horizontal and vertical layouts, inside and across groups, and supports dropping onto group chips, Split Screen, the empty strip (ungroup), or outside the window (detach/merge).
- **Nested tab groups** (Windows): groups can now be placed inside parent groups. Drag a group chip onto the center of another group to nest it, or onto the edge to wrap both in a new parent group. Right-click options are also available (`Wrap in new parent group…`, `Move inside "…"`, `Remove from parent group`).
- **Calculator `Ans` continuation** (Windows): after pressing `=`, pressing an operator or power key clears the display and starts with `Ans` followed by that operator. Typing a digit or function starts a new expression.
- **Split Screen notebook fix** (Windows): moving an unsaved notebook into Split Screen now preserves all snips, ink strokes, pages, title, and zoom instead of opening a blank notebook.
- **Shortcut fixes** (Windows): fixed stylus button shortcuts under Arabic keyboard layouts and mapped `Ctrl + Shift + Z` to Redo.
- **Performance & memory** (Windows & Android): pen and highlighter canvases are now allocated only when a page has strokes on that layer, off-screen pages clear their text layers and overlay canvases properly, `pdfDoc.destroy()` runs on tab close and Split Screen swaps, and Android pen drawing updates incrementally per frame.

### Downloads
- **Windows:** update in-app from `v1.1.3`, or download `ExceptionPDF.zip` below.
- **Android:** install `ExceptionPDF-Android.apk` (updates in place over `v1.1.3`).
