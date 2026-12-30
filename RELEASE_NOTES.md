## Exception PDF v1.1.3 — Windows & Android

### What's New
- **Android In-Place Updates (Fixed Package Conflict)** (Android): APK builds now use a persistent signing key and proper incrementing `versionCode` / `versionName`, so future updates install smoothly over the previous version without uninstalling or losing bookmarks/annotations.
  - *Note:* if you're updating from an older APK built before this fix, uninstall the old version **one last time** before installing `v1.1.3`. Every future update after `v1.1.3` will update in-place automatically.
- **Open External PDFs in a New Tab** (Android): enforced `singleTask` launch mode with a background-threaded intent queue in `MainActivity.java` so opening another PDF from your home screen, Files, or WhatsApp opens it as a **new tab** inside the open app instead of launching a separate window. Also preserves your scroll position in the previous tab.
- **Prayer Times** (Windows): added a lightweight **Prayer Times** popover right under **Reminder** with automatic location detection (falling back to Cairo, Egypt when offline/unavailable), Hijri date, live next-prayer countdown, and a gentle notification sound (`حان الآن موعد صلاة "..."`) firing once in the active window.
- **Single Centralized Reminder Timer** (Windows): moved the periodic reminder timer to the main process so opening multiple windows or Split Screen panes no longer causes duplicate chimes.
- **New Ambient Focus Sounds** (Windows): added live-synthesized **Brown Noise**, **Pink Noise**, and **White Noise** (Web Audio API, zero extra app size) and streamlined all ambient sound cards to clean English-only titles.
- **Star & Feedback Links** (Windows): added compact **Star on GitHub** and **Send feedback** icon buttons in **About** (with **GitHub** pointing to the developer's profile) plus a subtle footer row on the Welcome screen.

### Downloads
- **Windows:** users on **`v1.1.2`** will get a one-click **`Update Now`** banner — or download `ExceptionPDF.zip` below.
- **Android:** download and install `ExceptionPDF-Android.apk` (uninstall the older build once if upgrading from `v1.1.2` or earlier).
