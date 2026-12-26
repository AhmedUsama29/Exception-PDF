## Exception PDF v1.0.14 — Windows & Android

### Mobile Redesign & New Features (Android APK)
- **Clean Native Redesign:** replaced all emoji icons with crisp, uniform stroke SVG icons (`1.7px`) and translucent frosted-glass chrome (`backdrop-filter: blur`).
- **Immersive Full-Screen Reading:** pinching to zoom in (or tapping `+`) automatically hides the top bar, tab strip, toolbar, and bottom pill so **100% of the screen is pure PDF**. Tap anywhere on the page to toggle the bars back in/out smoothly.
- **Send a Copy (Native Share):** tap the new Share icon in the top bar to export your edited PDF (with standard ISO `/Ink` & `/FreeText` annotations via offline `pdf-lib`) and share it directly to **WhatsApp, Telegram, Gmail, Drive**, or any app.

### Performance & Smoothness Optimizations (Windows & Android)
- **PC Off-Screen Canvas Eviction:** large PDFs (>16 pages) now automatically free GPU/RAM memory for far off-screen pages (`>3400px` away) and re-render seamlessly on scroll — dramatically lower memory usage and smoother scrolling on big textbooks.
- **Instant Unannotated PDF Open (PC):** added `<0.5ms` native Buffer fast-path checks before parsing `/Annots`, making large unannotated PDFs open noticeably faster.
- **Mobile 60–120fps Ink Drawing:** separated canvas ink repaints from text-note DOM rebuilds and batched `pointermove` repaints with `requestAnimationFrame` (zero DOM thrashing while drawing or erasing!).
- **GPU Compositor Isolation (PC & Mobile):** added `contain: layout style paint` on every PDF page wrapper and `will-change: transform, opacity` on mobile chrome overlays.

### Downloads
- **Windows:** users on **`v1.0.13`** will get a one-click **`Update Now`** banner inside the app — or download `ExceptionPDF.zip` below.
- **Android:** download and install `ExceptionPDF-Android.apk` (or tap the in-app **`Download`** banner).
