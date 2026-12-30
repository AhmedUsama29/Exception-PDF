const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, nativeImage, Notification } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { spawn } = require('child_process');
const {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFArray,
  PDFNumber,
  PDFRawStream,
  PDFString,
  PDFHexString,
  decodePDFRawStream,
  rgb,
  StandardFonts,
  degrees
} = require('pdf-lib');

const EDITABLE_ANNOT_SUBTYPES = new Set(['Ink', 'Highlight', 'FreeText']);

function pdfToNormPoint(px, py, page) {
  const { width, height } = page.getSize();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  const w = Math.max(1, width);
  const h = Math.max(1, height);
  if (rot === 90) {
    return { x: py / h, y: px / w };
  }
  if (rot === 180) {
    return { x: 1 - px / w, y: py / h };
  }
  if (rot === 270) {
    return { x: 1 - py / h, y: 1 - px / w };
  }
  return { x: px / w, y: 1 - py / h };
}

function hexToRgbArray(hex) {
  const clean = String(hex || '#000000').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16) || 0;
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255
  ];
}

function rgbArrayToHex(arr, fallback = '#2563eb') {
  if (!Array.isArray(arr) || arr.length < 3) return fallback;
  const toHex = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return `#${toHex(arr[0])}${toHex(arr[1])}${toHex(arr[2])}`;
}

function readNum(doc, item) {
  const obj = doc.context.lookup(item);
  return obj instanceof PDFNumber ? obj.asNumber() : NaN;
}

function readNumArray(doc, pdfObj) {
  const obj = doc.context.lookup(pdfObj);
  if (!(obj instanceof PDFArray)) return [];
  return obj.asArray().map((x) => readNum(doc, x)).filter((n) => Number.isFinite(n));
}

function readPdfText(doc, pdfObj) {
  const obj = doc.context.lookup(pdfObj);
  if (obj instanceof PDFString || obj instanceof PDFHexString) {
    return obj.decodeText();
  }
  return '';
}

function ensurePageAnnotsArray(doc, page) {
  let annots = page.node.lookup(PDFName.of('Annots'));
  if (!(annots instanceof PDFArray)) {
    annots = doc.context.obj([]);
    page.node.set(PDFName.of('Annots'), annots);
  }
  return annots;
}

function stripStandardEditableAnnotsFromPage(doc, page) {
  const annotsObj = page.node.lookup(PDFName.of('Annots'));
  if (!(annotsObj instanceof PDFArray)) return 0;
  const kept = [];
  let removed = 0;
  for (const ref of annotsObj.asArray()) {
    const dict = doc.context.lookup(ref);
    if (dict instanceof PDFDict) {
      const sub = dict.lookup(PDFName.of('Subtype'));
      const subName = sub instanceof PDFName ? sub.decodeText().replace(/^\//, '') : '';
      if (EDITABLE_ANNOT_SUBTYPES.has(subName)) {
        removed++;
        continue;
      }
    }
    kept.push(ref);
  }
  if (removed > 0) {
    page.node.set(PDFName.of('Annots'), doc.context.obj(kept));
  }
  return removed;
}

function parseColorFromDA(daStr) {
  if (!daStr) return { color: '#111827', fontSize: 14 };
  let fontSize = 14;
  const fMatch = /\/[^\s]+\s+([\d.]+)\s+Tf/.exec(daStr);
  if (fMatch) fontSize = Math.max(8, parseFloat(fMatch[1]) || 14);
  let color = '#111827';
  const rgMatch = /([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg/.exec(daStr);
  if (rgMatch) {
    color = rgbArrayToHex([parseFloat(rgMatch[1]), parseFloat(rgMatch[2]), parseFloat(rgMatch[3])]);
  }
  return { color, fontSize };
}

function addInkAnnotation(doc, page, stroke) {
  if (!stroke || !Array.isArray(stroke.points) || stroke.points.length < 1) return;
  const { width: pageW } = page.getSize();
  const isHl = stroke.tool === 'highlighter';
  const opacity = isHl ? (stroke.opacity ?? 0.35) : (stroke.opacity ?? 1);
  const thickness = Math.max(1, (stroke.widthNorm || 0.003) * pageW);
  const rgbArr = hexToRgbArray(stroke.color || (isHl ? '#facc15' : '#2563eb'));

  const pts = stroke.points.map((pt) => normToPdfPoint(pt.x, pt.y, page));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const flat = [];
  for (const p of pts) {
    flat.push(Number(p.x.toFixed(2)), Number(p.y.toFixed(2)));
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const pad = Math.max(2, thickness / 2 + 1);
  const rect = [minX - pad, minY - pad, maxX + pad, maxY + pad].map((n) => Number(n.toFixed(2)));

  // Standard /AP /N Form XObject so ALL PDF viewers (Edge, Chrome, Adobe, Preview, Xodo, Android) render identically!
  const gsProps = {
    Type: PDFName.of('ExtGState'),
    CA: opacity,
    ca: opacity
  };
  if (isHl) gsProps.BM = PDFName.of('Multiply');
  const gsDict = doc.context.obj(gsProps);
  const resources = doc.context.obj({
    ExtGState: doc.context.obj({ GS0: doc.context.register(gsDict) })
  });

  const pathOps = [
    'q',
    '/GS0 gs',
    `${rgbArr[0].toFixed(3)} ${rgbArr[1].toFixed(3)} ${rgbArr[2].toFixed(3)} RG`,
    `${thickness.toFixed(2)} w`,
    '1 J',
    '1 j'
  ];
  if (pts.length === 1) {
    const p = pts[0];
    pathOps.push(`${p.x.toFixed(2)} ${p.y.toFixed(2)} m`);
    pathOps.push(`${(p.x + 0.01).toFixed(2)} ${p.y.toFixed(2)} l`);
  } else {
    pathOps.push(`${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} m`);
    for (let j = 1; j < pts.length; j++) {
      pathOps.push(`${pts[j].x.toFixed(2)} ${pts[j].y.toFixed(2)} l`);
    }
  }
  pathOps.push('S', 'Q');

  const apStream = doc.context.flateStream(pathOps.join('\n'), {
    Type: PDFName.of('XObject'),
    Subtype: PDFName.of('Form'),
    FormType: 1,
    BBox: doc.context.obj(rect),
    Resources: resources
  });
  const apRef = doc.context.register(apStream);

  const annotDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('Ink'),
    Rect: doc.context.obj(rect),
    InkList: doc.context.obj([doc.context.obj(flat)]),
    C: doc.context.obj(rgbArr.map((v) => Number(v.toFixed(3)))),
    CA: opacity,
    BS: doc.context.obj({
      Type: PDFName.of('Border'),
      W: Number(thickness.toFixed(2)),
      S: PDFName.of('S')
    }),
    F: 4,
    T: PDFString.of('Exception PDF'),
    AP: doc.context.obj({ N: apRef })
  });
  const annotRef = doc.context.register(annotDict);
  ensurePageAnnotsArray(doc, page).push(annotRef);
}

function addFreeTextAnnotation(doc, page, textItem, font, embeddedPng) {
  if (!textItem || !textItem.text || !textItem.text.trim()) return;
  const { width: pageW, height: pageH } = page.getSize();
  const fontSize = Math.max(8, (textItem.fontSizeNorm || 0.022) * pageW);
  const rgbArr = hexToRgbArray(textItem.color || '#111827');
  const da = `${rgbArr[0].toFixed(3)} ${rgbArr[1].toFixed(3)} ${rgbArr[2].toFixed(3)} rg /Helv ${fontSize.toFixed(1)} Tf`;

  let drawW, drawH, drawX, drawY, apStream;
  if (embeddedPng) {
    drawW = Math.max(8, (textItem.wNorm || 0.15) * pageW);
    drawH = Math.max(8, (textItem.hNorm || 0.04) * pageH);
    drawX = Math.max(0, (textItem.x || 0) * pageW);
    drawY = Math.max(0, pageH - ((textItem.y || 0) * pageH) - drawH);
    const ops = [
      'q',
      `${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${drawX.toFixed(2)} ${drawY.toFixed(2)} cm`,
      '/Im0 Do',
      'Q'
    ].join('\n');
    apStream = doc.context.flateStream(ops, {
      Type: PDFName.of('XObject'),
      Subtype: PDFName.of('Form'),
      FormType: 1,
      BBox: doc.context.obj([drawX, drawY, drawX + drawW, drawY + drawH]),
      Resources: doc.context.obj({ XObject: doc.context.obj({ Im0: embeddedPng.ref }) })
    });
  } else {
    const lines = textItem.text.split('\n');
    const lineHeight = fontSize * 1.25;
    const startPt = normToPdfPoint(textItem.x || 0, textItem.y || 0, page);
    const maxChars = Math.max(4, ...lines.map((l) => l.length));
    drawW = Math.max(40, maxChars * fontSize * 0.58);
    drawH = Math.max(fontSize * 1.4, lines.length * lineHeight + 4);
    drawX = startPt.x;
    drawY = Math.max(0, startPt.y - drawH);
    const ops = ['q', `${rgbArr[0].toFixed(3)} ${rgbArr[1].toFixed(3)} ${rgbArr[2].toFixed(3)} rg`];
    lines.forEach((line, idx) => {
      const yPos = startPt.y - (idx + 0.9) * lineHeight;
      const safe = line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
      ops.push(`BT /F0 ${fontSize.toFixed(1)} Tf ${startPt.x.toFixed(2)} ${yPos.toFixed(2)} Td (${safe}) Tj ET`);
    });
    ops.push('Q');
    apStream = doc.context.flateStream(ops.join('\n'), {
      Type: PDFName.of('XObject'),
      Subtype: PDFName.of('Form'),
      FormType: 1,
      BBox: doc.context.obj([drawX, drawY, drawX + drawW, drawY + drawH]),
      Resources: doc.context.obj({ Font: doc.context.obj({ F0: font.ref }) })
    });
  }

  const apRef = doc.context.register(apStream);
  const annotDict = doc.context.obj({
    Type: PDFName.of('Annot'),
    Subtype: PDFName.of('FreeText'),
    Rect: doc.context.obj([drawX, drawY, drawX + drawW, drawY + drawH].map((n) => Number(n.toFixed(2)))),
    Contents: PDFHexString.fromText(textItem.text),
    DA: PDFString.of(da),
    F: 4,
    T: PDFString.of('Exception PDF'),
    AP: doc.context.obj({ N: apRef })
  });
  const annotRef = doc.context.register(annotDict);
  ensurePageAnnotsArray(doc, page).push(annotRef);
}

async function extractStandardAnnotations(bytesBuffer) {
  try {
    const buf = Buffer.isBuffer(bytesBuffer) ? bytesBuffer : Buffer.from(bytesBuffer);
    // Only fast-skip if the PDF has neither plain /Annots nor PDF 1.5+ compressed object/xref streams (/ObjStm, /XRef).
    // Edge, Chrome, and Word often store /Annots inside compressed /ObjStm streams!
    if (!buf.includes('/Annots') && !buf.includes('/ObjStm') && !buf.includes('/XRef')) return null;

    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const pages = doc.getPages();
    const annotations = {};
    let totalImported = 0;

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const annotsObj = page.node.lookup(PDFName.of('Annots'));
      if (!(annotsObj instanceof PDFArray)) continue;

      const { width: pageW } = page.getSize();
      const pageKey = `pdf:${i + 1}`;
      const strokes = [];
      const texts = [];
      const kept = [];
      let pageRemoved = 0;

      for (const ref of annotsObj.asArray()) {
        const dict = doc.context.lookup(ref);
        if (!(dict instanceof PDFDict)) {
          kept.push(ref);
          continue;
        }
        const sub = dict.lookup(PDFName.of('Subtype'));
        const subName = sub instanceof PDFName ? sub.decodeText().replace(/^\//, '') : '';

        if (subName === 'Ink') {
          const inkListObj = doc.context.lookup(dict.lookup(PDFName.of('InkList')));
          const colorArr = readNumArray(doc, dict.lookup(PDFName.of('C')));
          const caVal = readNum(doc, dict.lookup(PDFName.of('CA')));
          const opacity = Number.isFinite(caVal) ? Math.max(0.1, Math.min(1, caVal)) : 1;
          const bs = doc.context.lookup(dict.lookup(PDFName.of('BS')));
          const bsW = bs instanceof PDFDict ? readNum(doc, bs.lookup(PDFName.of('W'))) : NaN;
          const borderArr = readNumArray(doc, dict.lookup(PDFName.of('Border')));
          const borderW = borderArr.length >= 3 && borderArr[2] > 0 ? borderArr[2] : NaN;
          const widthPt = Number.isFinite(bsW) && bsW > 0 ? bsW : (Number.isFinite(borderW) ? borderW : 2.5);
          const isHl = opacity < 0.85 || widthPt >= 10;
          const color = rgbArrayToHex(colorArr, isHl ? '#facc15' : '#2563eb');
          const widthNorm = widthPt / Math.max(1, pageW);

          if (inkListObj instanceof PDFArray) {
            for (const pathObj of inkListObj.asArray()) {
              const coords = readNumArray(doc, pathObj);
              if (coords.length < 2) continue;
              const points = [];
              for (let j = 0; j + 1 < coords.length; j += 2) {
                const np = pdfToNormPoint(coords[j], coords[j + 1], page);
                points.push({ x: np.x, y: np.y });
              }
              if (points.length) {
                strokes.push({ tool: isHl ? 'highlighter' : 'pen', color, opacity, widthNorm, points });
                totalImported++;
              }
            }
          }
          pageRemoved++;
          continue;
        }

        if (subName === 'Highlight') {
          const colorArr = readNumArray(doc, dict.lookup(PDFName.of('C')));
          const caVal = readNum(doc, dict.lookup(PDFName.of('CA')));
          const opacity = Number.isFinite(caVal) ? Math.max(0.15, Math.min(0.85, caVal)) : 0.42;
          const color = rgbArrayToHex(colorArr, '#facc15');
          const quads = readNumArray(doc, dict.lookup(PDFName.of('QuadPoints')));
          if (quads.length >= 8) {
            for (let q = 0; q + 7 < quads.length; q += 8) {
              const x1 = (quads[q] + quads[q + 4]) / 2;
              const y1 = (quads[q + 1] + quads[q + 5]) / 2;
              const x2 = (quads[q + 2] + quads[q + 6]) / 2;
              const y2 = (quads[q + 3] + quads[q + 7]) / 2;
              const hPt = Math.max(6, Math.hypot(quads[q] - quads[q + 4], quads[q + 1] - quads[q + 5]));
              const p1 = pdfToNormPoint(x1, y1, page);
              const p2 = pdfToNormPoint(x2, y2, page);
              strokes.push({
                tool: 'highlighter',
                color,
                opacity,
                widthNorm: hPt / Math.max(1, pageW),
                points: [p1, p2]
              });
              totalImported++;
            }
          } else {
            const rect = readNumArray(doc, dict.lookup(PDFName.of('Rect')));
            if (rect.length >= 4) {
              const midY = (rect[1] + rect[3]) / 2;
              const hPt = Math.max(6, Math.abs(rect[3] - rect[1]));
              const p1 = pdfToNormPoint(Math.min(rect[0], rect[2]), midY, page);
              const p2 = pdfToNormPoint(Math.max(rect[0], rect[2]), midY, page);
              strokes.push({
                tool: 'highlighter',
                color,
                opacity,
                widthNorm: hPt / Math.max(1, pageW),
                points: [p1, p2]
              });
              totalImported++;
            }
          }
          pageRemoved++;
          continue;
        }

        if (subName === 'FreeText') {
          const text = readPdfText(doc, dict.lookup(PDFName.of('Contents')));
          const rect = readNumArray(doc, dict.lookup(PDFName.of('Rect')));
          if (text && rect.length >= 4) {
            const daStr = readPdfText(doc, dict.lookup(PDFName.of('DA')));
            const { color, fontSize } = parseColorFromDA(daStr);
            const topLeft = pdfToNormPoint(Math.min(rect[0], rect[2]), Math.max(rect[1], rect[3]), page);
            texts.push({
              text,
              x: Math.max(0, Math.min(0.98, topLeft.x)),
              y: Math.max(0, Math.min(0.98, topLeft.y)),
              color,
              fontSizeNorm: fontSize / Math.max(1, pageW)
            });
            totalImported++;
          }
          pageRemoved++;
          continue;
        }

        kept.push(ref);
      }

      if (pageRemoved > 0) {
        page.node.set(PDFName.of('Annots'), doc.context.obj(kept));
      }
      if (strokes.length || texts.length) {
        annotations[pageKey] = { strokes, texts };
      }
    }

    if (totalImported === 0) return null;
    const cleanBytes = await doc.save();
    return { annotations, cleanBytes, count: totalImported };
  } catch (err) {
    console.warn('Could not extract standard PDF annotations:', err.message);
    return null;
  }
}

const EMBEDDED_ANN_NAME = 'exception-pdf-annotations.json';
const OVERLAY_START_TAG = '/ExceptionPDF BMC';
const OVERLAY_END_TAG = '/ExceptionPDF_END BMC EMC';

function readStreamText(doc, refOrObj) {
  try {
    const obj = doc.context.lookup(refOrObj);
    if (!obj) return '';
    if (obj instanceof PDFRawStream) {
      const decoded = decodePDFRawStream(obj).decode();
      return Buffer.from(decoded).toString('latin1');
    }
  } catch {}
  return '';
}

function stripOverlayStreamsFromPage(doc, page) {
  try {
    const contentsObj = page.node.lookup(PDFName.of('Contents'));
    if (!contentsObj || !(contentsObj instanceof PDFArray)) return false;
    const arr = contentsObj.asArray();
    const kept = [];
    let inOverlay = false;
    let removedAny = false;
    for (let i = 0; i < arr.length; i++) {
      const ref = arr[i];
      const txt = readStreamText(doc, ref).trim();
      if (txt === OVERLAY_START_TAG || txt.startsWith(OVERLAY_START_TAG + '\n') || txt.startsWith(OVERLAY_START_TAG + '\r')) {
        inOverlay = true;
        removedAny = true;
        // Single-stream overlay (start & end in same stream)
        if (txt.endsWith('EMC')) inOverlay = false;
        continue;
      }
      if (inOverlay) {
        removedAny = true;
        if (txt === 'EMC' || txt === OVERLAY_END_TAG || txt.endsWith('\nEMC') || txt.endsWith(' EMC')) {
          inOverlay = false;
        }
        continue;
      }
      kept.push(ref);
    }
    if (removedAny) {
      const newArr = doc.context.obj(kept);
      page.node.set(PDFName.of('Contents'), newArr);
    }
    return removedAny;
  } catch {
    return false;
  }
}

function getEmbeddedFileName(dict) {
  const candidates = [PDFName.of('UF'), PDFName.of('F')];
  for (const key of candidates) {
    const val = dict.lookup(key);
    if (!val) continue;
    if (val instanceof PDFString || val instanceof PDFHexString) {
      return val.decodeText();
    }
  }
  return '';
}

async function extractEmbeddedAnnotations(bytesBuffer) {
  try {
    // Fast-path (<0.5ms): skip PDFDocument.load if legacy embedded JSON marker isn't present
    const buf = Buffer.isBuffer(bytesBuffer) ? bytesBuffer : Buffer.from(bytesBuffer);
    if (!buf.includes(EMBEDDED_ANN_NAME)) return null;

    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const names = doc.catalog.lookup(PDFName.of('Names'));
    if (!(names instanceof PDFDict)) return null;
    const embeddedFiles = names.lookup(PDFName.of('EmbeddedFiles'));
    if (!(embeddedFiles instanceof PDFDict)) return null;

    let annJsonStr = null;
    const visitTree = (node) => {
      if (!(node instanceof PDFDict) || annJsonStr) return;
      const namesArr = node.lookup(PDFName.of('Names'));
      if (namesArr instanceof PDFArray) {
        const items = namesArr.asArray();
        for (let i = 0; i + 1 < items.length; i += 2) {
          const spec = doc.context.lookup(items[i + 1]);
          if (!(spec instanceof PDFDict)) continue;
          const fileName = getEmbeddedFileName(spec);
          if (fileName !== EMBEDDED_ANN_NAME) continue;
          const ef = spec.lookup(PDFName.of('EF'));
          if (!(ef instanceof PDFDict)) continue;
          const stream = ef.lookup(PDFName.of('UF')) || ef.lookup(PDFName.of('F'));
          if (stream instanceof PDFRawStream) {
            const raw = decodePDFRawStream(stream).decode();
            annJsonStr = Buffer.from(raw).toString('utf8');
            return;
          }
        }
      }
      const kids = node.lookup(PDFName.of('Kids'));
      if (kids instanceof PDFArray) {
        for (const k of kids.asArray()) {
          visitTree(doc.context.lookup(k));
          if (annJsonStr) return;
        }
      }
    };
    visitTree(embeddedFiles);
    if (!annJsonStr) return null;

    const parsed = JSON.parse(annJsonStr);
    const byNum = parsed?.annotationsByPageNum;
    if (!byNum || typeof byNum !== 'object') return null;

    const annotations = {};
    for (const [pageNumStr, val] of Object.entries(byNum)) {
      if (!val) continue;
      const hasContent = (Array.isArray(val.strokes) && val.strokes.length > 0)
        || (Array.isArray(val.texts) && val.texts.length > 0);
      if (hasContent) {
        annotations[`pdf:${pageNumStr}`] = {
          strokes: Array.isArray(val.strokes) ? val.strokes : [],
          texts: Array.isArray(val.texts) ? val.texts : []
        };
      }
    }

    let strippedAny = false;
    for (const page of doc.getPages()) {
      if (stripOverlayStreamsFromPage(doc, page)) strippedAny = true;
    }

    // If we have editable annotations, return clean stripped bytes so strokes never double-render!
    const cleanBytes = strippedAny ? await doc.save() : bytesBuffer;
    return { annotations, cleanBytes };
  } catch (err) {
    console.warn('Could not extract embedded annotations:', err.message);
    return null;
  }
}

// Preserve existing user config/shortcuts if upgrading from earlier versions
try {
  const appData = app.getPath('appData');
  const currentCfg = path.join(appData, 'exception-pdf', 'config.json');
  if (!fs.existsSync(currentCfg)) {
    const legacy = ['ahmed-pdf', 'inkpdf-reader']
      .map((name) => path.join(appData, name))
      .find((dir) => fs.existsSync(path.join(dir, 'config.json')));
    if (legacy) app.setPath('userData', legacy);
  }
} catch {}

const windows = new Set();
const windowStateMap = new WeakMap(); // win -> { allowClose: boolean, detachedTab?: object }
let lastFocusedWindow = null;

function getTargetWindow() {
  if (lastFocusedWindow && !lastFocusedWindow.isDestroyed()) return lastFocusedWindow;
  for (const w of windows) {
    if (!w.isDestroyed()) return w;
  }
  return null;
}

function getDataDir(sub) {
  const dir = path.join(app.getPath('userData'), sub);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function getConfigPath() {
  return path.join(app.getPath('userData'), 'config.json');
}

function hashFilePath(filePath) {
  const norm = path.resolve(filePath).toLowerCase();
  return crypto.createHash('sha1').update(norm).digest('hex');
}

function getAnnotationMetaPath(filePath) {
  return path.join(getDataDir('annotations'), `${hashFilePath(filePath)}.json`);
}

function getBasePdfPath(filePath) {
  return path.join(getDataDir('base-pdfs'), `${hashFilePath(filePath)}.pdf`);
}

function getDraftPath(filePath) {
  return path.join(getDataDir('drafts'), `${hashFilePath(filePath)}.json`);
}

function extractPdfArgs(argv) {
  return argv
    .slice(1)
    .filter((arg) => typeof arg === 'string' && /\.(pdf|docx?)$/i.test(arg) && fs.existsSync(arg))
    .map((arg) => path.resolve(arg));
}

function hexToRgb(hex) {
  const clean = (hex || '#000000').replace('#', '');
  const num = parseInt(clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return rgb(r, g, b);
}

// Convert normalized top-left page coords (0..1) into PDF user space coords
function normToPdfPoint(nx, ny, page) {
  const { width, height } = page.getSize();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  if (rot === 90) {
    return { x: ny * width, y: nx * height };
  }
  if (rot === 180) {
    return { x: (1 - nx) * width, y: ny * height };
  }
  if (rot === 270) {
    return { x: (1 - ny) * width, y: (1 - nx) * height };
  }
  return { x: nx * width, y: (1 - ny) * height };
}

function createWindow({ detachedTab = null, x = undefined, y = undefined } = {}) {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    x,
    y,
    minWidth: 760,
    minHeight: 500,
    frame: false,
    title: 'Exception PDF',
    icon: path.join(__dirname, 'assets', 'icon', 'icon.ico'),
    backgroundColor: '#1f1f1f',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  windows.add(win);
  windowStateMap.set(win, { allowClose: false, detachedTab });
  lastFocusedWindow = win;

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  win.once('ready-to-show', () => {
    win.show();
    win.focus();
  });

  win.on('focus', () => {
    lastFocusedWindow = win;
  });

  win.on('maximize', () => {
    win.webContents.send('window-maximized-changed', true);
  });
  win.on('unmaximize', () => {
    win.webContents.send('window-maximized-changed', false);
  });
  win.on('enter-full-screen', () => {
    win.webContents.send('window-fullscreen-changed', true);
  });
  win.on('leave-full-screen', () => {
    win.webContents.send('window-fullscreen-changed', false);
  });
  win.on('close', (e) => {
    const st = windowStateMap.get(win);
    if (!st?.allowClose) {
      e.preventDefault();
      win.webContents.send('request-close-check');
    }
  });
  win.on('closed', () => {
    windows.delete(win);
    if (lastFocusedWindow === win) {
      lastFocusedWindow = getTargetWindow();
    }
  });
  return win;
}

// Batch & naturally sort multi-file launches from Windows File Explorer
let pendingExternalFiles = [];
let externalBatchTimer = null;
let rendererReadyForExternal = false;

function dedupeAndSortFiles(files) {
  const seen = new Set();
  const out = [];
  for (const f of files) {
    if (!f) continue;
    const key = path.resolve(f).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(path.resolve(f));
  }
  out.sort((a, b) =>
    path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true, sensitivity: 'base' })
  );
  return out;
}

function flushExternalFiles() {
  externalBatchTimer = null;
  if (!pendingExternalFiles.length) return;
  const target = getTargetWindow();
  if (!target || target.webContents.isLoading()) return;
  const batch = dedupeAndSortFiles(pendingExternalFiles);
  pendingExternalFiles = [];
  if (target.isMinimized()) target.restore();
  target.focus();
  target.webContents.send('open-external-files', batch);
}

function enqueueExternalFiles(files) {
  if (!files.length) return;
  pendingExternalFiles.push(...files);
  if (!rendererReadyForExternal) return;
  clearTimeout(externalBatchTimer);
  externalBatchTimer = setTimeout(flushExternalFiles, 180);
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, commandLine) => {
    const files = extractPdfArgs(commandLine);
    const target = getTargetWindow();
    if (target) {
      if (target.isMinimized()) target.restore();
      target.focus();
      if (files.length > 0) {
        enqueueExternalFiles(files);
      }
    } else {
      if (files.length > 0) enqueueExternalFiles(files);
      createWindow();
    }
  });

  app.whenReady().then(() => {
    startAudioWorker(); // pre-warm mixer worker so first click is instant!
    createWindow();
    app.on('activate', () => {
      if (windows.size === 0) createWindow();
    });
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Window controls (per-sender window so multiple windows work independently!)
ipcMain.on('win-minimize', (e) => BrowserWindow.fromWebContents(e.sender)?.minimize());
ipcMain.on('win-maximize', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return;
  if (w.isMaximized()) w.unmaximize();
  else w.maximize();
});
ipcMain.on('win-set-fullscreen', (e, flag) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return;
  w.setFullScreen(!!flag);
});
ipcMain.on('win-close', (e) => BrowserWindow.fromWebContents(e.sender)?.close());
ipcMain.on('win-force-close', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return;
  const st = windowStateMap.get(w);
  if (st) st.allowClose = true;
  w.close();
});
ipcMain.handle('win-is-maximized', (e) => !!BrowserWindow.fromWebContents(e.sender)?.isMaximized());

ipcMain.handle('detach-tab', (_e, payload) => {
  const x = typeof payload?.screenX === 'number' ? Math.max(0, Math.round(payload.screenX - 120)) : undefined;
  const y = typeof payload?.screenY === 'number' ? Math.max(0, Math.round(payload.screenY - 24)) : undefined;
  createWindow({ detachedTab: payload, x, y });
  return true;
});

ipcMain.handle('try-attach-tab', (e, payload) => {
  const senderWin = BrowserWindow.fromWebContents(e.sender);
  const sx = payload?.screenX;
  const sy = payload?.screenY;
  if (typeof sx !== 'number' || typeof sy !== 'number') return { attached: false };

  for (const w of windows) {
    if (w === senderWin || w.isDestroyed() || w.isMinimized()) continue;
    const b = w.getBounds();
    if (sx >= b.x && sx <= b.x + b.width && sy >= b.y && sy <= b.y + b.height) {
      w.webContents.send('attach-tab', payload);
      w.focus();
      return { attached: true };
    }
  }
  return { attached: false };
});

ipcMain.handle('get-detached-tab', (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w) return null;
  const st = windowStateMap.get(w);
  const dt = st?.detachedTab || null;
  if (st) st.detachedTab = null;
  return dt;
});

ipcMain.handle('save-draft', (_event, { filePath, annotations, pagePlan }) => {
  try {
    if (!filePath) return false;
    fs.writeFileSync(getDraftPath(filePath), JSON.stringify({ annotations, pagePlan, savedAt: Date.now() }), 'utf8');
    return true;
  } catch (err) {
    console.error('Failed to save draft:', err);
    return false;
  }
});

ipcMain.handle('clear-draft', (_event, filePath) => {
  try {
    if (!filePath) return false;
    const p = getDraftPath(filePath);
    if (fs.existsSync(p)) fs.unlinkSync(p);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('get-initial-files', () => {
  rendererReadyForExternal = true;
  clearTimeout(externalBatchTimer);
  externalBatchTimer = null;
  const combined = dedupeAndSortFiles([...extractPdfArgs(process.argv), ...pendingExternalFiles]);
  pendingExternalFiles = [];
  return combined;
});

ipcMain.handle('convert-word-to-pdf', async (_event, rawPath) => {
  try {
    const resolved = path.resolve(String(rawPath || '').trim().replace(/^["']|["']$/g, ''));
    if (!fs.existsSync(resolved)) return { ok: false, error: 'Word file not found.' };
    const baseName = path.basename(resolved).replace(/\.(docx?)$/i, '');
    const outDir = fs.mkdtempSync(path.join(app.getPath('temp'), 'expdf-word-'));
    const tempPdfPath = path.join(outDir, `${baseName}.pdf`);
    const scriptPath = path.join(__dirname, 'convert-word.ps1');

    const { execFile } = require('child_process');
    await new Promise((resolve, reject) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-InputPath', resolved, '-OutputPath', tempPdfPath],
        { timeout: 60000, windowsHide: true },
        (err, _stdout, stderr) => {
          if (err) return reject(new Error(stderr || err.message || 'Microsoft Word conversion failed'));
          resolve();
        }
      );
    });

    if (!fs.existsSync(tempPdfPath)) {
      return { ok: false, error: 'Conversion did not produce a PDF.' };
    }
    const bytes = fs.readFileSync(tempPdfPath);
    return {
      ok: true,
      bytes: new Uint8Array(bytes),
      tempPdfPath,
      name: `${baseName}.pdf`,
      suggestedSavePath: path.join(path.dirname(resolved), `${baseName}.pdf`)
    };
  } catch (err) {
    return {
      ok: false,
      error: `Word conversion requires Microsoft Word (${err.message || String(err)})`
    };
  }
});

const GITHUB_REPO = 'AhmedUsama29/Exception-PDF';

function compareSemver(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function getLocalAppVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
    return String(pkg.version || '1.0.0');
  } catch {
    return app.getVersion() || '1.0.0';
  }
}

ipcMain.on('open-external-url', (_event, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
    shell.openExternal(url);
  }
});

ipcMain.handle('get-app-version', () => getLocalAppVersion());

ipcMain.handle('check-for-updates', async () => {
  const currentVersion = getLocalAppVersion();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: {
        'User-Agent': 'Exception-PDF-Updater',
        Accept: 'application/vnd.github+json'
      },
      signal: controller.signal
    });
    clearTimeout(timeout);
    if (!res.ok) return { ok: false, currentVersion, error: `HTTP ${res.status}` };
    const data = await res.json();
    const latestTag = String(data?.tag_name || '').trim();
    const latestVersion = latestTag.replace(/^v/i, '');
    const hasUpdate = latestVersion ? compareSemver(latestVersion, currentVersion) > 0 : false;
    return {
      ok: true,
      hasUpdate,
      currentVersion,
      latestVersion,
      tag: latestTag,
      notes: String(data?.body || '').trim(),
      releaseUrl: data?.html_url || `https://github.com/${GITHUB_REPO}/releases/latest`,
      zipballUrl: data?.zipball_url || ''
    };
  } catch (err) {
    return { ok: false, currentVersion, error: err?.message || 'Offline' };
  }
});

ipcMain.handle('apply-update', async (_event, zipballUrl) => {
  if (!zipballUrl || typeof zipballUrl !== 'string') {
    return { ok: false, error: 'Missing update package URL' };
  }
  const appRoot = path.resolve(__dirname, '..');
  const tmpDir = fs.mkdtempSync(path.join(app.getPath('temp'), 'expdf-upd-'));
  const zipPath = path.join(tmpDir, 'update.zip');
  const extractDir = path.join(tmpDir, 'extracted');

  try {
    const res = await fetch(zipballUrl, {
      headers: { 'User-Agent': 'Exception-PDF-Updater' }
    });
    if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
    const arrBuf = await res.arrayBuffer();
    fs.writeFileSync(zipPath, Buffer.from(arrBuf));

    const { execFile } = require('child_process');
    await new Promise((resolve, reject) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', `Expand-Archive -LiteralPath '${zipPath}' -DestinationPath '${extractDir}' -Force`],
        { timeout: 90000, windowsHide: true },
        (err, _out, stderr) => {
          if (err) return reject(new Error(stderr || err.message || 'Extract failed'));
          resolve();
        }
      );
    });

    const entries = fs.readdirSync(extractDir).filter((n) => fs.statSync(path.join(extractDir, n)).isDirectory());
    const srcRoot = entries.length > 0 ? path.join(extractDir, entries[0]) : extractDir;

    // Copy updated source & launcher files (never touches node_modules or user's AppData/config!)
    const copyRecursive = (from, to) => {
      const stat = fs.statSync(from);
      if (stat.isDirectory()) {
        fs.mkdirSync(to, { recursive: true });
        for (const item of fs.readdirSync(from)) {
          copyRecursive(path.join(from, item), path.join(to, item));
        }
      } else {
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(from, to);
      }
    };

    const targets = ['src', 'package.json', 'ExceptionPDF.vbs', 'Register-Default-PDF.ps1', 'Set-As-Default-PDF.bat', 'README.md'];
    for (const rel of targets) {
      const from = path.join(srcRoot, rel);
      const to = path.join(appRoot, rel);
      if (fs.existsSync(from)) copyRecursive(from, to);
    }

    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}

    setTimeout(() => {
      app.relaunch();
      app.exit(0);
    }, 450);

    return { ok: true };
  } catch (err) {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
    return { ok: false, error: err?.message || String(err) };
  }
});

ipcMain.handle('print-pdf', async (_event, payload) => {
  try {
    const filePath = payload?.filePath;
    if (!filePath || !fs.existsSync(filePath)) {
      return { ok: false, error: 'Please save the document first before printing.' };
    }
    // Open a clean visible Chromium PDF Preview window (includes native Print button, page range, printer picker & Save as PDF!)
    const printWin = new BrowserWindow({
      show: true,
      width: 980,
      height: 820,
      autoHideMenuBar: true,
      title: `Print Preview — ${path.basename(filePath)}`,
      icon: path.join(__dirname, 'assets', 'icon', 'icon.ico'),
      backgroundColor: '#2b2b2b',
      webPreferences: {
        sandbox: false
      }
    });
    const pdfUrl = `file:///${path.resolve(filePath).replace(/\\/g, '/')}`;
    await printWin.loadURL(pdfUrl);
    printWin.focus();
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
});

ipcMain.handle('translate-text', async (_event, payload) => {
  const text = String(payload?.text || '').trim();
  const source = String(payload?.source || 'auto').trim();
  const target = String(payload?.target || 'ar').trim();
  if (!text) return { ok: false, error: 'No text to translate' };
  const clipped = text.slice(0, 4500);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(source)}&tl=${encodeURIComponent(target)}&dt=t&q=${encodeURIComponent(clipped)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (res.ok) {
      const data = await res.json();
      const translated = Array.isArray(data?.[0]) ? data[0].map((seg) => seg?.[0] || '').join('') : '';
      if (translated) return { ok: true, translated, sourceLang: data?.[2] || source };
    }
  } catch {}
  try {
    const pairSrc = source === 'auto' ? (target === 'ar' ? 'en' : 'ar') : source;
    const url2 = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(clipped.slice(0, 500))}&langpair=${encodeURIComponent(pairSrc)}|${encodeURIComponent(target)}`;
    const res2 = await fetch(url2);
    if (res2.ok) {
      const d2 = await res2.json();
      const tr = d2?.responseData?.translatedText;
      if (tr) return { ok: true, translated: tr, sourceLang: pairSrc };
    }
  } catch (err) {
    return { ok: false, error: err?.message || 'Translation failed' };
  }
  return { ok: false, error: 'Could not reach translation service' };
});

let globalReminderTimer = null;
let globalReminderInitialized = false;
let globalReminderConfig = {
  enabled: true,
  sound: true,
  intervalMin: 5,
  message: 'صلي على النبي'
};

function normalizeReminderConfig(rem) {
  if (!rem || typeof rem !== 'object') return globalReminderConfig;
  return {
    enabled: !!rem.enabled,
    sound: typeof rem.sound === 'boolean' ? rem.sound : true,
    intervalMin: Math.max(1, parseInt(rem.intervalMin, 10) || 5),
    message: String(rem.message || 'صلي على النبي')
  };
}

function applyGlobalReminderSchedule(rem) {
  if (rem) globalReminderConfig = normalizeReminderConfig(rem);
  if (globalReminderTimer) {
    clearInterval(globalReminderTimer);
    globalReminderTimer = null;
  }
  globalReminderInitialized = true;
  if (!globalReminderConfig.enabled) return;
  const ms = Math.max(1, globalReminderConfig.intervalMin || 5) * 60 * 1000;
  globalReminderTimer = setInterval(() => {
    const target = getTargetWindow();
    if (!target || target.isDestroyed()) return;
    target.webContents.send('reminder-tick', globalReminderConfig);
  }, ms);
}

const PRAYER_NAMES_AR = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Maghrib: 'المغرب',
  Isha: 'العشاء'
};
const PRAYER_NOTIFY_KEYS = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const CAIRO_FALLBACK_LOC = {
  lat: 30.0444,
  lon: 31.2357,
  city: 'القاهرة',
  country: 'مصر',
  countryCode: 'EG',
  isFallback: true
};

let globalPrayerTimer = null;
let globalPrayerData = null; // { dateKey, locationLabel, isFallback, method, timings, hijriDate }
let globalPrayerLoc = null;
let globalPrayerFetchInFlight = null;
const notifiedPrayerKeys = new Set();
let globalPrayerConfig = { enabled: true, sound: true };

function normalizePrayerConfig(pr) {
  if (!pr || typeof pr !== 'object') return globalPrayerConfig;
  return {
    enabled: typeof pr.enabled === 'boolean' ? pr.enabled : true,
    sound: typeof pr.sound === 'boolean' ? pr.sound : true
  };
}

function getLocalDateKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function cleanPrayerTime(raw) {
  const m = String(raw || '').match(/(\d{1,2}:\d{2})/);
  if (!m) return null;
  const [hh, mm] = m[1].split(':');
  return `${hh.padStart(2, '0')}:${mm}`;
}

async function fetchJsonWithTimeout(url, timeoutMs = 4500) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(tid);
  }
}

async function resolvePrayerLocation(forceRefresh = false) {
  if (globalPrayerLoc && !forceRefresh) return globalPrayerLoc;
  try {
    const data = await fetchJsonWithTimeout('https://ipwho.is/', 4000);
    if (data && data.success !== false && typeof data.latitude === 'number' && typeof data.longitude === 'number') {
      const cc = String(data.country_code || '').toUpperCase();
      globalPrayerLoc = {
        lat: data.latitude,
        lon: data.longitude,
        city: String(data.city || '').trim() || (cc === 'EG' ? 'القاهرة' : 'الموقع الحالي'),
        country: String(data.country || '').trim(),
        countryCode: cc,
        isFallback: false
      };
      return globalPrayerLoc;
    }
  } catch {}
  globalPrayerLoc = { ...CAIRO_FALLBACK_LOC };
  return globalPrayerLoc;
}

async function fetchTodayPrayerTimes({ forceRefresh = false } = {}) {
  const now = new Date();
  const dateKey = getLocalDateKey(now);
  if (!forceRefresh && globalPrayerData && globalPrayerData.dateKey === dateKey) {
    return globalPrayerData;
  }
  if (globalPrayerFetchInFlight && !forceRefresh) {
    return globalPrayerFetchInFlight;
  }

  const job = (async () => {
    const loc = await resolvePrayerLocation(forceRefresh);
    const method = loc.countryCode === 'EG' || loc.isFallback ? 5 : 3;
    const dd = String(now.getDate()).padStart(2, '0');
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${encodeURIComponent(loc.lat)}&longitude=${encodeURIComponent(loc.lon)}&method=${method}`;
    try {
      const json = await fetchJsonWithTimeout(url, 6000);
      const t = json?.data?.timings;
      if (!t) throw new Error('Invalid timings response');
      const hijri = json?.data?.date?.hijri;
      const hijriDate = hijri ? `${hijri.day} ${hijri.month?.ar || ''} ${hijri.year}`.trim() : '';
      const locationLabel = loc.isFallback
        ? 'القاهرة، مصر (افتراضي)'
        : [loc.city, loc.country].filter(Boolean).join('، ');
      globalPrayerData = {
        dateKey,
        locationLabel,
        isFallback: !!loc.isFallback,
        method,
        hijriDate,
        timings: {
          Fajr: cleanPrayerTime(t.Fajr),
          Sunrise: cleanPrayerTime(t.Sunrise),
          Dhuhr: cleanPrayerTime(t.Dhuhr),
          Asr: cleanPrayerTime(t.Asr),
          Maghrib: cleanPrayerTime(t.Maghrib),
          Isha: cleanPrayerTime(t.Isha)
        }
      };
      return globalPrayerData;
    } catch (err) {
      return {
        error: err.message || 'تعذر تحميل مواعيد الصلاة',
        dateKey,
        locationLabel: loc.isFallback ? 'القاهرة، مصر (افتراضي)' : [loc.city, loc.country].filter(Boolean).join('، '),
        isFallback: !!loc.isFallback,
        timings: null
      };
    } finally {
      globalPrayerFetchInFlight = null;
    }
  })();

  if (!forceRefresh) globalPrayerFetchInFlight = job;
  return job;
}

function checkPrayerTimeTick() {
  const now = new Date();
  const dateKey = getLocalDateKey(now);
  if (!globalPrayerData || globalPrayerData.dateKey !== dateKey) {
    notifiedPrayerKeys.clear();
    fetchTodayPrayerTimes().catch(() => {});
    return;
  }
  if (!globalPrayerConfig.enabled || !globalPrayerData.timings) return;

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const curHM = `${hh}:${mm}`;

  for (const key of PRAYER_NOTIFY_KEYS) {
    const pTime = globalPrayerData.timings[key];
    if (!pTime || pTime !== curHM) continue;
    const firedKey = `${dateKey}::${key}`;
    if (notifiedPrayerKeys.has(firedKey)) continue;
    notifiedPrayerKeys.add(firedKey);

    const nameAr = PRAYER_NAMES_AR[key] || key;
    const message = `حان الآن موعد صلاة "${nameAr}"`;
    const target = getTargetWindow();
    if (target && !target.isDestroyed()) {
      target.webContents.send('prayer-notify', {
        key,
        nameAr,
        time: pTime,
        message,
        sound: globalPrayerConfig.sound
      });
      if ((target.isMinimized() || !target.isFocused()) && Notification.isSupported()) {
        try {
          new Notification({
            title: 'Exception PDF · مواعيد الصلاة',
            body: message,
            silent: true
          }).show();
        } catch {}
      }
    }
  }
}

function startGlobalPrayerChecker() {
  if (globalPrayerTimer) return;
  fetchTodayPrayerTimes().catch(() => {});
  globalPrayerTimer = setInterval(checkPrayerTimeTick, 15000);
}

ipcMain.handle('get-prayer-times', async (_event, opts) => {
  return await fetchTodayPrayerTimes(opts || {});
});

ipcMain.handle('load-config', () => {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      const cfg = JSON.parse(fs.readFileSync(p, 'utf8'));
      if (!globalReminderInitialized) {
        applyGlobalReminderSchedule(cfg?.reminder || globalReminderConfig);
      }
      if (cfg?.prayer) {
        globalPrayerConfig = normalizePrayerConfig(cfg.prayer);
      }
      startGlobalPrayerChecker();
      return cfg;
    }
  } catch (err) {
    console.error('Failed to load config:', err);
  }
  if (!globalReminderInitialized) {
    applyGlobalReminderSchedule(globalReminderConfig);
  }
  startGlobalPrayerChecker();
  return null;
});

ipcMain.handle('save-config', (_event, config) => {
  try {
    fs.writeFileSync(getConfigPath(), JSON.stringify(config, null, 2), 'utf8');
    if (config && typeof config === 'object') {
      if (config.reminder) applyGlobalReminderSchedule(config.reminder);
      if (config.prayer) globalPrayerConfig = normalizePrayerConfig(config.prayer);
    }
    return true;
  } catch (err) {
    console.error('Failed to save config:', err);
    return false;
  }
});

ipcMain.handle('open-file-dialog', async (e) => {
  const win = BrowserWindow.fromWebContents(e.sender) || getTargetWindow();
  const result = await dialog.showOpenDialog(win, {
    title: 'Open PDF',
    properties: ['openFile', 'multiSelections'],
    filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
  });
  if (result.canceled || !result.filePaths.length) return [];
  return result.filePaths;
});

ipcMain.handle('read-pdf-file', async (_event, rawPath) => {
  try {
    let cleaned = String(rawPath || '').trim().replace(/^["']|["']$/g, '');
    if (/^file:\/\//i.test(cleaned)) {
      cleaned = decodeURIComponent(cleaned.replace(/^file:\/\/\/?/i, ''));
      if (/^[a-zA-Z]:/.test(cleaned) === false && process.platform === 'win32') {
        cleaned = cleaned.replace(/^\//, '');
      }
    }
    const resolved = path.resolve(cleaned);
    if (!fs.existsSync(resolved)) {
      return { ok: false, error: `File not found: ${resolved}` };
    }
    const stat = fs.statSync(resolved);
    if (!stat.isFile()) {
      return { ok: false, error: 'Path is not a file.' };
    }

    // Check if we have an unsaved session draft first
    const draftPath = getDraftPath(resolved);
    let isDraft = false;

    // Check if we have a saved clean base PDF + editable annotations
    const metaPath = getAnnotationMetaPath(resolved);
    const basePath = getBasePdfPath(resolved);
    let annotations = {};
    let pagePlan = null;
    let bytesBuffer;
    let loadedFromLocalMeta = false;

    if (fs.existsSync(metaPath) && fs.existsSync(basePath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        const currentStatMtime = stat.mtimeMs;
        // If user hasn't externally modified the PDF since our last save, load clean base + editable strokes
        if (meta && Math.abs((meta.savedMtimeMs || 0) - currentStatMtime) < 2000) {
          bytesBuffer = fs.readFileSync(basePath);
          annotations = meta.annotations || {};
          pagePlan = Array.isArray(meta.pagePlan) ? meta.pagePlan : null;
          loadedFromLocalMeta = true;
        } else {
          bytesBuffer = fs.readFileSync(resolved);
        }
      } catch {
        bytesBuffer = fs.readFileSync(resolved);
      }
    } else {
      bytesBuffer = fs.readFileSync(resolved);
    }

    // ALWAYS check standard ISO PDF annotations (/Ink, /Highlight, /FreeText) from ANY PDF viewer (Edge, Chrome, Adobe, Xodo, Word, Exception PDF).
    // Even if loaded from a legacy local base-pdfs cache, strip & import any unstripped /Annots so the eraser can ALWAYS erase them!
    const std = await extractStandardAnnotations(bytesBuffer);
    if (std) {
      bytesBuffer = std.cleanBytes;
      if (loadedFromLocalMeta) {
        // Merge imported strokes/texts from legacy base-pdf with local meta annotations
        for (const [k, v] of Object.entries(std.annotations)) {
          if (!annotations[k]) {
            annotations[k] = { strokes: v.strokes || [], texts: v.texts || [] };
          } else {
            annotations[k].strokes = [...(v.strokes || []), ...(annotations[k].strokes || [])];
            annotations[k].texts = [...(v.texts || []), ...(annotations[k].texts || [])];
          }
        }
        // Permanently clean the legacy base-pdf cache on disk so it never doubles or slows future opens
        try { fs.writeFileSync(basePath, std.cleanBytes); } catch {}
      } else {
        annotations = std.annotations;
      }
    } else if (!loadedFromLocalMeta) {
      const embedded = await extractEmbeddedAnnotations(bytesBuffer);
      if (embedded) {
        bytesBuffer = embedded.cleanBytes;
        annotations = embedded.annotations;
      }
    }

    if (fs.existsSync(draftPath)) {
      try {
        const draft = JSON.parse(fs.readFileSync(draftPath, 'utf8'));
        if (draft) {
          annotations = draft.annotations || annotations;
          if (Array.isArray(draft.pagePlan)) pagePlan = draft.pagePlan;
          isDraft = true;
        }
      } catch {
        // Ignore broken draft
      }
    }

    return {
      ok: true,
      path: resolved,
      name: path.basename(resolved),
      bytes: new Uint8Array(bytesBuffer),
      annotations,
      pagePlan,
      isDraft
    };
  } catch (err) {
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.handle('save-pdf-file', async (e, payload) => {
  try {
    const win = BrowserWindow.fromWebContents(e.sender) || getTargetWindow();
    const { filePath, sourcePath, saveAs, annotations, pagePlan, defaultName, bookmarks } = payload;
    const isNewNotebook = !filePath || !fs.existsSync(filePath);
    const hasTempSource = !!(sourcePath && fs.existsSync(sourcePath));

    let targetPath = filePath;
    if (saveAs || isNewNotebook) {
      const res = await dialog.showSaveDialog(win, {
        title: hasTempSource ? 'Save Converted Word as PDF' : (isNewNotebook ? 'Save Notebook as PDF' : 'Save PDF As'),
        defaultPath: filePath || defaultName || 'Untitled Notebook.pdf',
        filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
      });
      if (res.canceled || !res.filePath) {
        return { ok: false, canceled: true };
      }
      targetPath = res.filePath;
    }

    let srcDoc = null;
    let srcCount = 0;

    if (hasTempSource && isNewNotebook) {
      const sourceBytes = fs.readFileSync(sourcePath);
      fs.writeFileSync(getBasePdfPath(targetPath), sourceBytes);
      srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
      srcCount = srcDoc.getPageCount();
    } else if (!isNewNotebook) {
      const basePath = getBasePdfPath(filePath);
      const metaPath = getAnnotationMetaPath(filePath);

      // Determine source clean bytes
      let sourceBytes;
      if (fs.existsSync(basePath) && fs.existsSync(metaPath)) {
        try {
          const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          const curMtime = fs.statSync(filePath).mtimeMs;
          if (Math.abs((meta.savedMtimeMs || 0) - curMtime) < 2000) {
            sourceBytes = fs.readFileSync(basePath);
          }
        } catch {
          sourceBytes = null;
        }
      }
      if (!sourceBytes) {
        sourceBytes = fs.readFileSync(filePath);
        fs.writeFileSync(getBasePdfPath(targetPath), sourceBytes);
      } else if (targetPath !== filePath) {
        fs.writeFileSync(getBasePdfPath(targetPath), sourceBytes);
      }

      srcDoc = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
      srcCount = srcDoc.getPageCount();
    }

    const outDoc = await PDFDocument.create();
    const font = await outDoc.embedFont(StandardFonts.Helvetica);

    const plan = Array.isArray(pagePlan) && pagePlan.length > 0
      ? pagePlan
      : Array.from({ length: srcCount }, (_, i) => ({ type: 'pdf', key: `pdf:${i + 1}`, pdfPageIndex: i }));

    const annMap = annotations || {};
    const imageCache = new Map();
    const embeddedByPageNum = {};

    for (let i = 0; i < plan.length; i++) {
      const item = plan[i];
      let page;
      if (item.type === 'pdf' && srcDoc) {
        const srcIdx = item.pdfPageIndex ?? 0;
        if (srcIdx < 0 || srcIdx >= srcCount) continue;
        const [copied] = await outDoc.copyPages(srcDoc, [srcIdx]);
        page = outDoc.addPage(copied);
      } else {
        const w = item.width || 612;
        const h = item.height || 792;
        page = outDoc.addPage([w, h]);
        page.drawRectangle({ x: 0, y: 0, width: w, height: h, color: rgb(1, 1, 1) });

        // Draw subtle ruled lines or grid for note pages
        if (item.template === 'lined') {
          const step = 28;
          for (let y = h - 42; y >= 28; y -= step) {
            page.drawLine({
              start: { x: 36, y },
              end: { x: w - 36, y },
              thickness: 0.7,
              color: rgb(0.84, 0.88, 0.94)
            });
          }
        } else if (item.template === 'grid') {
          const step = 24;
          for (let x = step; x < w; x += step) {
            page.drawLine({
              start: { x, y: 0 },
              end: { x, y: h },
              thickness: 0.5,
              color: rgb(0.87, 0.9, 0.94)
            });
          }
          for (let y = step; y < h; y += step) {
            page.drawLine({
              start: { x: 0, y },
              end: { x: w, y },
              thickness: 0.5,
              color: rgb(0.87, 0.9, 0.94)
            });
          }
        }

        // Embed snipped images placed on this note page
        const images = Array.isArray(item.images) ? item.images : [];
        for (const img of images) {
          if (!img.dataUrl) continue;
          try {
            let embedded = imageCache.get(img.dataUrl);
            if (!embedded) {
              const base64 = img.dataUrl.split(',')[1];
              const bytes = Buffer.from(base64, 'base64');
              if (img.dataUrl.startsWith('data:image/jpeg')) {
                embedded = await outDoc.embedJpg(bytes);
              } else {
                embedded = await outDoc.embedPng(bytes);
              }
              imageCache.set(img.dataUrl, embedded);
            }
            const drawW = (img.w || 0.5) * w;
            const drawH = (img.h || 0.3) * h;
            const drawX = (img.x || 0.05) * w;
            const drawY = h - ((img.y || 0.05) * h) - drawH;
            page.drawImage(embedded, { x: drawX, y: drawY, width: drawW, height: drawH });
          } catch (imgErr) {
            console.error('Failed to embed snip image:', imgErr);
          }
        }
      }

      // Always strip any old ExceptionPDF overlay stream AND previous editable /Annots before writing current live annotations
      stripOverlayStreamsFromPage(outDoc, page);
      stripStandardEditableAnnotsFromPage(outDoc, page);

      const pageKey = item.key || (item.type === 'pdf' ? `pdf:${(item.pdfPageIndex ?? 0) + 1}` : null);
      const pageItems = (pageKey && annMap[pageKey]) || annMap[String(i + 1)];
      if (!pageItems) continue;

      const strokes = Array.isArray(pageItems?.strokes) ? pageItems.strokes : [];
      const texts = Array.isArray(pageItems?.texts) ? pageItems.texts : [];
      if (!strokes.length && !texts.length) continue;

      // Write REAL ISO PDF /Ink annotations (compatible with Edge, Chrome, Adobe, Preview, Xodo, Android!)
      for (const s of strokes) {
        addInkAnnotation(outDoc, page, s);
      }

      // Write REAL ISO PDF /FreeText annotations (with crisp /AP appearance stream for Arabic/Unicode!)
      for (const t of texts) {
        if (!t.text || !t.text.trim()) continue;
        let embeddedPng = null;
        if (t.renderedPng && typeof t.renderedPng === 'string' && t.renderedPng.startsWith('data:image/png')) {
          try {
            embeddedPng = imageCache.get(t.renderedPng);
            if (!embeddedPng) {
              const b64 = t.renderedPng.split(',')[1];
              embeddedPng = await outDoc.embedPng(Buffer.from(b64, 'base64'));
              imageCache.set(t.renderedPng, embeddedPng);
            }
          } catch (pngErr) {
            console.error('Failed to embed text PNG for FreeText annotation:', pngErr);
          }
        }
        addFreeTextAnnotation(outDoc, page, t, font, embeddedPng);
      }
    }

    // Embed bookmarks & side-note pairing metadata inside PDF Keywords so Mobile & other PCs show them!
    try {
      const sidePairs = [];
      let pIdx = 0;
      while (pIdx < plan.length) {
        if (plan[pIdx].type === 'pdf') {
          const slidePage = pIdx + 1;
          const notePages = [];
          let look = pIdx + 1;
          while (look < plan.length && plan[look].type === 'blank') {
            notePages.push(look + 1);
            look++;
          }
          if (notePages.length > 0) sidePairs.push({ slidePage, notePages });
          pIdx = look;
        } else {
          pIdx++;
        }
      }
      const bmClean = Array.isArray(bookmarks)
        ? bookmarks.map((b) => ({ page: b.pageNum ?? b.page, label: String(b.label || '') })).filter((b) => b.page > 0)
        : [];
      if (bmClean.length > 0 || sidePairs.length > 0) {
        const metaPayload = { v: 1, bookmarks: bmClean, sidePairs };
        const encoded = Buffer.from(JSON.stringify(metaPayload), 'utf8').toString('base64');
        outDoc.setKeywords([`EXPDF_META:${encoded}`]);
      }
    } catch (metaErr) {
      console.error('Failed to embed EXPDF_META:', metaErr);
    }

    const outBytes = await outDoc.save();
    fs.writeFileSync(targetPath, outBytes);

    // Strip temporary renderedPng blobs from local editable meta JSON to keep it compact
    const cleanMetaAnn = {};
    for (const [k, v] of Object.entries(annMap)) {
      cleanMetaAnn[k] = {
        strokes: v?.strokes || [],
        texts: (v?.texts || []).map(({ renderedPng, wNorm, hNorm, ...rest }) => rest)
      };
    }

    const savedMtimeMs = fs.statSync(targetPath).mtimeMs;
    fs.writeFileSync(
      getAnnotationMetaPath(targetPath),
      JSON.stringify({ savedMtimeMs, annotations: cleanMetaAnn, pagePlan: plan }),
      'utf8'
    );

    const savedDraft = getDraftPath(targetPath);
    if (fs.existsSync(savedDraft)) fs.unlinkSync(savedDraft);
    if (targetPath !== filePath) {
      const oldDraft = getDraftPath(filePath);
      if (fs.existsSync(oldDraft)) fs.unlinkSync(oldDraft);
    }

    return {
      ok: true,
      path: targetPath,
      name: path.basename(targetPath)
    };
  } catch (err) {
    console.error('Save error:', err);
    return { ok: false, error: err.message || String(err) };
  }
});

ipcMain.on('reveal-in-explorer', (_event, filePath) => {
  if (filePath && fs.existsSync(filePath)) {
    shell.showItemInFolder(filePath);
  }
});

ipcMain.on('copy-text', (_event, text) => {
  clipboard.writeText(String(text || ''));
});

ipcMain.handle('copy-image-dataurl', (_event, dataUrl) => {
  try {
    const img = nativeImage.createFromDataURL(String(dataUrl || ''));
    if (img.isEmpty()) return false;
    clipboard.writeImage(img);
    return true;
  } catch (err) {
    console.error('copy-image-dataurl error:', err);
    return false;
  }
});

ipcMain.handle('read-clipboard-image', () => {
  try {
    const img = clipboard.readImage();
    if (!img || img.isEmpty()) return null;
    const size = img.getSize();
    return { dataUrl: img.toDataURL(), width: size.width, height: size.height };
  } catch {
    return null;
  }
});

// ===== Persistent Audio Mixer & Now Playing Worker (instant ~5ms IPC!) =====
let audioWorker = null;
let audioWorkerReady = false;
let audioStdoutBuf = '';
let audioNextId = 1;
const audioPending = new Map();

function startAudioWorker() {
  if (audioWorker && !audioWorker.killed) return;
  const scriptPath = path.join(__dirname, 'audio-mixer.ps1');
  audioWorkerReady = false;
  audioStdoutBuf = '';

  audioWorker = spawn(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }
  );

  audioWorker.stdout.setEncoding('utf8');
  audioWorker.stdout.on('data', (chunk) => {
    audioStdoutBuf += chunk;
    const lines = audioStdoutBuf.split(/\r?\n/);
    audioStdoutBuf = lines.pop() || '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line === 'READY') {
        audioWorkerReady = true;
        // Flush any queued requests that arrived before READY
        for (const [id, entry] of audioPending.entries()) {
          if (!entry.sent) {
            entry.sent = true;
            audioWorker.stdin.write(JSON.stringify(entry.req) + '\n');
          }
        }
        continue;
      }
      try {
        const msg = JSON.parse(line);
        const entry = audioPending.get(msg.id);
        if (entry) {
          audioPending.delete(msg.id);
          clearTimeout(entry.timer);
          entry.resolve(msg.ok ? msg.result : null);
        }
      } catch {
        // ignore non-JSON line
      }
    }
  });

  audioWorker.on('exit', () => {
    audioWorker = null;
    audioWorkerReady = false;
    for (const entry of audioPending.values()) {
      clearTimeout(entry.timer);
      entry.resolve(null);
    }
    audioPending.clear();
  });
}

function sendAudioReq(payload) {
  startAudioWorker();
  return new Promise((resolve) => {
    const id = audioNextId++;
    const req = { id, ...payload };
    const timer = setTimeout(() => {
      audioPending.delete(id);
      resolve(null);
    }, 5000);
    const entry = { req, resolve, timer, sent: false };
    audioPending.set(id, entry);
    if (audioWorkerReady && audioWorker?.stdin?.writable) {
      entry.sent = true;
      audioWorker.stdin.write(JSON.stringify(req) + '\n');
    }
  });
}

app.on('will-quit', () => {
  try { audioWorker?.kill(); } catch {}
});

ipcMain.handle('audio-list-sessions', async () => {
  const data = await sendAudioReq({ action: 'list' });
  if (!data) return { sessions: [], nowPlaying: null };
  const rawList = Array.isArray(data.sessions) ? data.sessions : [];
  // Deduplicate by app name, preferring active playing (State === 1) session
  const byName = new Map();
  for (const s of rawList) {
    const k = String(s.Name || '').toLowerCase();
    const prev = byName.get(k);
    if (!prev || (s.State === 1 && prev.State !== 1)) {
      byName.set(k, s);
    }
  }
  const sessions = Array.from(byName.values());
  sessions.sort((a, b) => (b.State === 1 ? 1 : 0) - (a.State === 1 ? 1 : 0));
  return { sessions, nowPlaying: data.nowPlaying || null };
});

ipcMain.handle('audio-set-volume', async (_e, { pid, volume }) => {
  return !!(await sendAudioReq({ action: 'volume', pid, volume }));
});

ipcMain.handle('audio-set-mute', async (_e, { pid, muted }) => {
  return !!(await sendAudioReq({ action: 'mute', pid, muted }));
});

ipcMain.handle('audio-media-action', async (_e, { cmd, position }) => {
  return !!(await sendAudioReq({ action: 'media', cmd, position: position || 0 }));
});

ipcMain.on('open-windows-mixer', () => {
  shell.openExternal('ms-settings:apps-volume');
});
