## Exception PDF v1.0.7 — Major Performance & Smoothness Update (Windows & Android)

### Mobile Zoom & Performance Overhaul (`ExceptionPDF-Android.apk`)
- **True Lazy Page Virtualization (`IntersectionObserver`)**: only visible pages (+1 buffer page) allocate GPU canvases; far off-screen pages are automatically evicted (`0×0`), slashing memory usage by **80%+** even on large PDFs at 300% zoom.
- **Smart Canvas Pixel Cap (`2M px`)**: prevents Android WebView GPU freezes, black screens, and lag at high zoom levels while keeping text razor-sharp.
- **Instant Pinch-to-Zoom**: GPU-accelerated pinch anchored at the exact midpoint between your fingers, with immediate `RenderTask` cancellation and exact `{ pageNum, fracY, fracX }` scroll restoration — **never freezes and never jumps to page 1**.
- **Debounced Persistence**: reading position saves are debounced (`600ms`) instead of blocking `localStorage` on every scroll frame.

### Desktop Performance Overhaul (`ExceptionPDF.zip`)
- **Lazy On-Demand PDF Rendering (`IntersectionObserver`)**: large 50–300 page PDFs now open and zoom **5×–10× faster** by allocating and rendering only visible pages (+ buffer) with `RenderTask` cancellation and an `8M px` safety cap.
- **Cached PDF Page Objects**: eliminates repeated `pdfDoc.getPage()` IPC awaits on every zoom change.
- **Deduplicated & `rAF`-Throttled Scroll Handler**: removed duplicate scroll listener for butter-smooth 60–120fps scrolling.

### Downloads
- **Windows:** download `ExceptionPDF.zip`, extract anywhere, double-click **`ExceptionPDF.vbs`** (optional: run `Set-As-Default-PDF.bat` once to set as default `.pdf` viewer).
- **Android:** download and install `ExceptionPDF-Android.apk`.
