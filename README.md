<p align="center">
  <img src="src/assets/icon/icon.png" width="84" height="84" alt="Exception PDF" />
</p>

<h1 align="center">Exception PDF</h1>

<p align="center">
  A lightweight PDF reader and study notebook for Windows and Android.
</p>

<p align="center">
  <a href="https://github.com/AhmedUsama29/Exception-PDF/releases/latest"><strong>Download Latest Release</strong></a>
  ·
  <a href="#shortcuts">Shortcuts</a>
  ·
  <a href="https://github.com/AhmedUsama29/Exception-PDF/issues/new">Report an Issue</a>
</p>

---

## Install

Get the latest files from [Releases](https://github.com/AhmedUsama29/Exception-PDF/releases).

### Windows
1. Download and extract **`ExceptionPDF.zip`**.
2. Run **`ExceptionPDF.vbs`** to open the app (portable, no installer).
3. *(Optional)* Run **`Set-As-Default-PDF.bat`** once to register Exception PDF for `.pdf` files and Word (`.docx` / `.doc`) Open With.

### Android
1. Download and install **`ExceptionPDF-Android.apk`**.
2. Works offline. Open PDFs from the app or via **Open With / Share**.

---

## What makes it different

- **Side-by-side study notes**: attach blank, lined, or grid note pages next to any slide, and paste snips directly from the PDF.
- **Nested tab groups**: organize tabs into colored groups and put subgroups inside parent groups, with smooth drag-and-drop and horizontal or vertical tabs.
- **Split Screen per tab**: pair any two tabs (including unsaved notebooks) with independent zoom and a single shared toolbar.
- **Real PDF annotations**: pen, multiply-blended highlighter, and Arabic/English (BiDi) text notes save as standard PDF annotations that stay editable in other readers.
- **Built-in study tools**: floating scientific calculator, slide bookmarks, and EN/AR translation.
- **Timer, Reminder & Prayer Times**: Pomodoro study timer, customizable periodic reminders, and automatic prayer times with live countdown and notification sound.
- **Audio Mixer, Focus Sounds & Quran Radio**: per-app volume mixer with Now Playing controls, offline ambient sounds, and live Quran radio streams.
- **Light and fast**: on-demand page rendering and canvas allocation keep memory low even on large PDFs.

---

## Shortcuts

| Key | Action |
|---|---|
| `F11` | Full screen |
| `Esc` / `H` | Scroll tool / exit full screen |
| `P` / `1`-`4` | Pen and colors |
| `L` / `5`-`7` | Highlighter and colors |
| `E` / `T` / `S` / `N` | Eraser / Text / Snip / Add note page |
| `Ctrl + Drag` | Resize active brush, eraser, or laser |
| `Ctrl + =` / `Ctrl + -` / `Ctrl + 0` | Zoom in / out / reset |
| `Ctrl + O` / `Ctrl + S` / `Ctrl + Shift + S` | Open / Save / Save As |
| `Ctrl + P` | Print |
| `Ctrl + Z` / `Ctrl + Y` / `Ctrl + Shift + Z` | Undo / Redo |
| `Ctrl + V` | Paste image onto note page |

Customize any key inside **`⋮` → Shortcuts**.

---

## Development

```bash
npm install
npm start
```

Pushing a `v*` tag triggers [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) to build and publish both `ExceptionPDF.zip` and `ExceptionPDF-Android.apk`.

---

## License

Built with Electron, PDF.js, pdf-lib, and Capacitor. Ambient audio from [Moodist](https://github.com/remvze/moodist) (`MIT`). See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

[MIT License](LICENSE) © 2026 [Ahmed Osama](https://www.linkedin.com/in/ahmedosama29/)
