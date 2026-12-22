## Exception PDF v1.0.8 — Windows & Android

### New Features
- **Custom Exception PDF Viewer Icon** (Windows `.ico`, Electron window/taskbar, File Explorer `.pdf` associations, Android launcher icons & PWA manifest)
- **Smart Auto-Named Bookmarks** (Windows & Android): opening the bookmark dialog automatically pre-fills and selects the slide's title (largest-font heading) instead of an empty textbox
- **Open Word Documents (`.docx` / `.doc`) as PDF** (Windows): right-click *Open With → Exception PDF* or drag & drop converts Word files with zero extra bloat via installed Microsoft Word COM and prompts you to save as `.pdf`
- **Red Laser Pointer Tool** (Windows): compact icon-only glowing red laser pointer in the top toolbar with a smooth auto-fading trail (`1.4s`) — never edits or dirties the PDF, and assignable in *Shortcuts*
- **Translation Direction Options** (Windows & Android): choose `Auto → AR`, `EN → AR`, `AR → EN`, or `Auto → EN` with automatic Arabic detection and RTL/LTR alignment switching
- **Print PDF (`Ctrl+P`)** (Windows): opens a clean native Chromium Print Preview window (saves pending edits first so all ink, highlights, Arabic text notes, and side notes are included)
- **Duplicate Tab** (Windows): right-click any tab → *Duplicate tab* opens an instant zero-RAM copy right beside it with the same page, zoom, group, and annotations

### UI & Bug Fixes
- **Decluttered Top-Right Toolbar** (Windows): keeps only **Translate**, **Audio**, **Print**, **Save**, and **`⋮` More** visible — grouping *Save As…*, *Split Screen*, *Shortcuts*, *Dark Page (Invert PDF)*, and *Dark / Light Theme* inside the clean `⋮` menu
- **Scrollbar Cursor Fix** (Windows): cursor now switches cleanly back to the default arrow when hovering over vertical/horizontal scrollbars in every tool mode
- **File Explorer Icon Refresh** (Windows): `Register-Default-PDF.ps1` now sets `Applications\electron.exe\DefaultIcon` and triggers `SHChangeNotify` + `ie4uinit.exe -show`

### Downloads
- **Windows:** download `ExceptionPDF.zip`, extract anywhere, double-click **`ExceptionPDF.vbs`** (optional: run `Set-As-Default-PDF.bat` once to set as default `.pdf` viewer & refresh icons).
- **Android:** download and install `ExceptionPDF-Android.apk`.
