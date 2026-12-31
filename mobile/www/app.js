import * as pdfjsLib from './vendor/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.mjs';

const MAX_MOBILE_CANVAS_PIXELS = 2_000_000; // Caps GPU memory per page (~8MB) so Android WebView NEVER freezes!

const state = {
  tabs: [], // { id, docKey, name, pdfDoc, numPages, pageDims, zoom, scrollTop, scrollLeft, annotations, undoStack, sidePairs, collapsedSlides }
  activeTabId: null,
  tool: 'scroll', // 'scroll' | 'pen' | 'hl' | 'eraser' | 'text'
  penColor: '#2563eb',
  hlColor: '#facc15',
  dualMode: false,
  invertPdf: false,
  theme: localStorage.getItem('ex_theme') || 'dark',
  renderGen: 0,
  isRendering: false,
  bookmarks: JSON.parse(localStorage.getItem('ex_bookmarks') || '{}'),
  positions: JSON.parse(localStorage.getItem('ex_positions') || '{}')
};

const el = {
  html: document.documentElement,
  btnOpen: document.getElementById('btn-open'),
  btnEmptyOpen: document.getElementById('btn-empty-open'),
  btnAddTab: document.getElementById('btn-add-tab'),
  fileInput: document.getElementById('file-input'),
  docTitle: document.getElementById('doc-title'),
  tabStrip: document.getElementById('tab-strip'),
  tabsList: document.getElementById('tabs-list'),
  toolBar: document.getElementById('tool-bar'),
  penDot: document.getElementById('pen-dot'),
  hlDot: document.getElementById('hl-dot'),
  btnUndo: document.getElementById('btn-undo'),
  btnBookmark: document.getElementById('btn-bookmark'),
  bmOutline: document.getElementById('bm-outline'),
  bmFilled: document.getElementById('bm-filled'),
  btnDual: document.getElementById('btn-dual'),
  btnTranslate: document.getElementById('btn-translate'),
  btnInvert: document.getElementById('btn-invert'),
  btnTheme: document.getElementById('btn-theme'),
  viewport: document.getElementById('viewport'),
  emptyState: document.getElementById('empty-state'),
  pagesContainer: document.getElementById('pages-container'),
  bottomBar: document.getElementById('bottom-bar'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  pagePill: document.getElementById('page-pill'),
  curPage: document.getElementById('cur-page'),
  totPages: document.getElementById('tot-pages'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomFit: document.getElementById('btn-zoom-fit'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  sheetBookmarks: document.getElementById('sheet-bookmarks'),
  bmTitle: document.getElementById('bm-title'),
  bmClose: document.getElementById('bm-close'),
  bmInput: document.getElementById('bm-input'),
  bmSave: document.getElementById('bm-save'),
  bmList: document.getElementById('bm-list'),
  sheetTranslate: document.getElementById('sheet-translate'),
  trClose: document.getElementById('tr-close'),
  trDir: document.getElementById('tr-dir'),
  trSource: document.getElementById('tr-source'),
  trRun: document.getElementById('tr-run'),
  trCopy: document.getElementById('tr-copy'),
  trResult: document.getElementById('tr-result'),
  toast: document.getElementById('toast')
};

let pageObserver = null;
const activeRenderTasks = new Map(); // pageNum -> RenderTask
let posSaveTimer = null;

function uid() { return Math.random().toString(36).slice(2, 9); }
function getTab() { return state.tabs.find((t) => t.id === state.activeTabId) || null; }

let toastTimer = null;
function toast(msg, ms = 1500) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
}

function cancelAllRenderTasks() {
  for (const task of activeRenderTasks.values()) {
    try { task.cancel(); } catch {}
  }
  activeRenderTasks.clear();
  if (pageObserver) {
    pageObserver.disconnect();
    pageObserver = null;
  }
}

function computeSafeDpr(cssW, cssH, maxDpr = 2) {
  const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const area = Math.max(1, cssW * cssH);
  const capDpr = Math.sqrt(MAX_MOBILE_CANVAS_PIXELS / area);
  return Math.max(0.75, Math.min(baseDpr, capDpr));
}

function saveAnnotations(tab) {
  if (!tab?.docKey) return;
  try { localStorage.setItem(`ex_ann::${tab.docKey}`, JSON.stringify(tab.annotations)); } catch {}
}

function loadAnnotations(docKey) {
  try {
    const raw = localStorage.getItem(`ex_ann::${docKey}`);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function getPageAnn(tab, pageNum) {
  const k = String(pageNum);
  if (!tab.annotations[k]) tab.annotations[k] = { strokes: [], texts: [] };
  return tab.annotations[k];
}

function pushUndo(tab) {
  tab.undoStack.push(JSON.stringify(tab.annotations));
  if (tab.undoStack.length > 35) tab.undoStack.shift();
}

function applyThemeAndTool() {
  el.html.setAttribute('data-theme', state.theme);
  el.viewport.classList.toggle('invert-pages', state.invertPdf);
  el.btnInvert.classList.toggle('active', state.invertPdf);
  el.btnDual.classList.toggle('active', state.dualMode);
  el.pagesContainer.classList.toggle('dual-mode', state.dualMode);

  el.viewport.classList.remove('tool-scroll', 'tool-pen', 'tool-hl', 'tool-eraser', 'tool-text');
  el.viewport.classList.add(`tool-${state.tool}`);
  el.toolBar.querySelectorAll('.m-tool[data-tool]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === state.tool);
  });
  el.penDot.style.background = state.penColor;
  el.hlDot.style.background = state.hlColor;
}

async function extractEmbeddedMeta(pdfDoc) {
  try {
    const meta = await pdfDoc.getMetadata();
    const rawKw = meta?.info?.Keywords;
    if (!rawKw) return null;
    const kwStr = Array.isArray(rawKw) ? rawKw.join(' ') : String(rawKw);
    const match = kwStr.match(/EXPDF_META:([A-Za-z0-9+/=]+)/);
    if (!match) return null;
    const binStr = atob(match[1]);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    return JSON.parse(new TextDecoder('utf-8').decode(bytes));
  } catch {
    return null;
  }
}

function renderTabs() {
  el.tabsList.innerHTML = '';
  const hasTabs = state.tabs.length > 0;
  el.tabStrip.classList.toggle('hidden', !hasTabs);
  el.toolBar.classList.toggle('hidden', !hasTabs);
  el.bottomBar.classList.toggle('hidden', !hasTabs);
  el.emptyState.classList.toggle('hidden', hasTabs);

  for (const t of state.tabs) {
    const chip = document.createElement('div');
    chip.className = `m-tab${t.id === state.activeTabId ? ' active' : ''}`;
    chip.innerHTML = `<span class="m-tab-title"></span><button class="m-tab-close" aria-label="Close">×</button>`;
    chip.querySelector('.m-tab-title').textContent = t.name;
    chip.onclick = () => switchTab(t.id);
    chip.querySelector('.m-tab-close').onclick = (e) => {
      e.stopPropagation();
      closeTab(t.id);
    };
    el.tabsList.appendChild(chip);
  }
}

function switchTab(id) {
  const prev = getTab();
  if (prev && !state.isRendering) {
    prev.scrollTop = el.viewport.scrollTop;
    prev.scrollLeft = el.viewport.scrollLeft;
    savePosImmediate(prev);
  }
  state.activeTabId = id;
  const cur = getTab();
  el.docTitle.textContent = cur ? cur.name : 'Exception PDF';
  renderTabs();
  renderPdf();
}

function closeTab(id) {
  const idx = state.tabs.findIndex((t) => t.id === id);
  if (idx === -1) return;
  const [removed] = state.tabs.splice(idx, 1);
  savePosImmediate(removed);
  try { removed.pdfDoc?.destroy?.(); } catch {}
  removed.pdfDoc = null;
  removed.origBytes = null;
  if (state.activeTabId === id) {
    state.activeTabId = state.tabs[Math.min(idx, state.tabs.length - 1)]?.id || null;
  }
  if (!state.activeTabId) {
    cancelAllRenderTasks();
    el.pagesContainer.innerHTML = '';
    el.docTitle.textContent = 'Exception PDF';
  }
  renderTabs();
  if (state.activeTabId) renderPdf();
}

function savePosImmediate(tab) {
  if (!tab?.docKey) return;
  state.positions[tab.docKey] = {
    scrollTop: Math.max(0, Math.round(tab.scrollTop || 0)),
    scrollLeft: Math.max(0, Math.round(tab.scrollLeft || 0)),
    zoom: tab.zoom
  };
  try { localStorage.setItem('ex_positions', JSON.stringify(state.positions)); } catch {}
}

function scheduleSavePos(tab) {
  clearTimeout(posSaveTimer);
  posSaveTimer = setTimeout(() => savePosImmediate(tab), 600);
}

function getCurrentPage() {
  const val = parseInt(el.curPage.textContent, 10);
  return Number.isFinite(val) && val > 0 ? val : 1;
}

function updateBookmarkIcon(pageNum = null) {
  const tab = getTab();
  if (!tab) return;
  const cur = pageNum || getCurrentPage();
  const has = (state.bookmarks[tab.docKey] || []).some((b) => b.page === cur);
  el.btnBookmark.classList.toggle('is-bookmarked', has);
  el.bmOutline.classList.toggle('hidden', has);
  el.bmFilled.classList.toggle('hidden', !has);
}

function updatePageIndicator() {
  if (state.isRendering) return;
  const tab = getTab();
  if (!tab) return;
  const vpRect = el.viewport.getBoundingClientRect();
  const midY = vpRect.top + vpRect.height * 0.35;
  const wrappers = el.pagesContainer.querySelectorAll('.pdf-page-wrapper');
  if (!wrappers.length) return;
  let cur = 1;
  for (const w of wrappers) {
    if (w.offsetParent === null) continue;
    if (w.getBoundingClientRect().top <= midY) cur = parseInt(w.dataset.page, 10);
    else break;
  }
  el.curPage.textContent = String(cur);
  updateBookmarkIcon(cur);
  tab.scrollTop = el.viewport.scrollTop;
  tab.scrollLeft = el.viewport.scrollLeft;
  scheduleSavePos(tab);
}

function captureAnchor(clientX = null, clientY = null) {
  const vpRect = el.viewport.getBoundingClientRect();
  const focusY = clientY ?? (vpRect.top + el.viewport.clientHeight * 0.35);
  const focusX = clientX ?? (vpRect.left + el.viewport.clientWidth * 0.5);
  const wrappers = el.pagesContainer.querySelectorAll('.pdf-page-wrapper');
  if (!wrappers.length) return null;

  let chosen = null;
  let bestDist = Infinity;
  for (const w of wrappers) {
    if (w.offsetParent === null) continue;
    const r = w.getBoundingClientRect();
    const d = focusY >= r.top && focusY <= r.bottom ? 0 : Math.min(Math.abs(focusY - r.top), Math.abs(focusY - r.bottom));
    if (d < bestDist) {
      bestDist = d;
      chosen = w;
    }
  }
  if (!chosen) return null;
  const r = chosen.getBoundingClientRect();
  return {
    pageNum: parseInt(chosen.dataset.page, 10),
    fracY: (focusY - r.top) / Math.max(1, r.height),
    fracX: (focusX - r.left) / Math.max(1, r.width),
    focusX,
    focusY
  };
}

function restoreAnchor(anchor) {
  if (!anchor) return false;
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${anchor.pageNum}"]`);
  if (!w || w.offsetParent === null) return false;
  const r = w.getBoundingClientRect();
  const curY = r.top + anchor.fracY * r.height;
  const curX = r.left + anchor.fracX * r.width;
  el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (curY - anchor.focusY));
  el.viewport.scrollLeft = Math.max(0, el.viewport.scrollLeft + (curX - anchor.focusX));
  return true;
}

function jumpToPage(num) {
  const tab = getTab();
  if (!tab) return;
  const target = Math.max(1, Math.min(tab.numPages, num));
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${target}"]`);
  if (!w) return;
  const vpRect = el.viewport.getBoundingClientRect();
  el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (w.getBoundingClientRect().top - vpRect.top) - 8);
  el.curPage.textContent = String(target);
  updateBookmarkIcon(target);
}

async function ensurePageDims(tab) {
  if (tab.pageDims && tab.pageDims.length === tab.numPages) return tab.pageDims;
  const first = await tab.pdfDoc.getPage(1);
  const fvp = first.getViewport({ scale: 1 });
  // Initialize all pages with page 1's aspect ratio immediately (instant layout!), then refine lazily on render
  tab.pageDims = Array.from({ length: tab.numPages }, () => ({ w: fvp.width, h: fvp.height, exact: false }));
  tab.pageDims[0].exact = true;
  return tab.pageDims;
}

async function computeFitScale(tab) {
  if (!tab?.pdfDoc) return 1;
  const dims = await ensurePageDims(tab);
  const pad = state.dualMode ? 28 : 18;
  const availW = Math.max(240, el.viewport.clientWidth - pad);
  const targetW = state.dualMode ? (availW / 2 - 6) : availW;
  return Math.max(0.35, Math.min(3.5, targetW / Math.max(1, dims[0].w)));
}

function drawStroke(ctx, s, w, h) {
  const pts = s.points || [];
  if (!pts.length) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  ctx.globalAlpha = s.tool === 'hl' ? 0.35 : 1;
  const lw = Math.max(1.2, (s.widthNorm || 0.005) * w);
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, lw / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * w, pts[0].y * h);
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = ((pts[i].x + pts[i + 1].x) * 0.5) * w;
    const my = ((pts[i].y + pts[i + 1].y) * 0.5) * h;
    ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, mx, my);
  }
  ctx.lineTo(pts[pts.length - 1].x * w, pts[pts.length - 1].y * h);
  ctx.stroke();
  ctx.restore();
}

function redrawPageInk(tab, pageNum, inkCanvas) {
  if (!inkCanvas) return;
  const ann = getPageAnn(tab, pageNum);
  const strokes = ann.strokes || [];
  let hasPen = false;
  let hasHl = false;
  for (const s of strokes) {
    if (s.tool === 'hl' || s.tool === 'highlighter') hasHl = true;
    else hasPen = true;
  }

  const wrap = inkCanvas.parentElement;
  const hlCanvas = wrap?.querySelector('canvas.hl-canvas');
  let ctx = null;
  let hlCtx = null;

  if (hasPen) {
    ensureInkCanvasSized(wrap, inkCanvas);
    ctx = inkCanvas.getContext('2d');
    ctx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
  } else if (inkCanvas.width > 0 || inkCanvas.height > 0) {
    inkCanvas.width = 0;
    inkCanvas.height = 0;
  }

  if (hlCanvas) {
    if (hasHl) {
      ensureInkCanvasSized(wrap, hlCanvas);
      hlCtx = hlCanvas.getContext('2d');
      hlCtx.clearRect(0, 0, hlCanvas.width, hlCanvas.height);
    } else if (hlCanvas.width > 0 || hlCanvas.height > 0) {
      hlCanvas.width = 0;
      hlCanvas.height = 0;
    }
  }

  for (const s of strokes) {
    if ((s.tool === 'hl' || s.tool === 'highlighter') && hlCtx) {
      drawStroke(hlCtx, s, hlCanvas.width, hlCanvas.height);
    } else if (ctx) {
      drawStroke(ctx, s, inkCanvas.width, inkCanvas.height);
    }
  }
}

function redrawPageNotes(tab, pageNum, notesLayer, inkCanvas) {
  if (!notesLayer) return;
  notesLayer.innerHTML = '';
  const ann = getPageAnn(tab, pageNum);
  ann.texts.forEach((t, idx) => {
    const box = document.createElement('div');
    box.className = 'm-text-note';
    box.setAttribute('dir', 'auto');
    box.contentEditable = 'true';
    box.textContent = t.text;
    box.style.left = `${t.x * 100}%`;
    box.style.top = `${t.y * 100}%`;
    box.style.color = t.color || '#111827';
    box.addEventListener('blur', () => {
      const val = box.textContent.trim();
      if (!val) {
        ann.texts.splice(idx, 1);
        redrawPageNotes(tab, pageNum, notesLayer, inkCanvas);
      } else {
        t.text = val;
      }
      saveAnnotations(tab);
    });
    notesLayer.appendChild(box);
  });
}

function redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer) {
  redrawPageInk(tab, pageNum, inkCanvas);
  redrawPageNotes(tab, pageNum, notesLayer, inkCanvas);
}

function ensureInkCanvasSized(wrap, inkCanvas) {
  if (inkCanvas.width > 0 && inkCanvas.height > 0) return;
  const cssW = parseFloat(wrap.style.width) || 320;
  const cssH = parseFloat(wrap.style.height) || 440;
  const dpr = computeSafeDpr(cssW, cssH, 1.75);
  inkCanvas.width = Math.floor(cssW * dpr);
  inkCanvas.height = Math.floor(cssH * dpr);
}

function attachInkEvents(wrap, inkCanvas, notesLayer, tab, pageNum) {
  let active = null;
  let erasing = false;
  let paintRaf = null;
  let lastDrawnIdx = 0;

  const paintIncrementalOrFull = () => {
    paintRaf = null;
    if (!active) return;
    // O(1) incremental segment drawing for opaque pen strokes (butter-smooth 120fps even with 200+ strokes!)
    if (active.tool !== 'hl' && active.tool !== 'highlighter' && inkCanvas.width > 0) {
      const pts = active.points;
      const ctx = inkCanvas.getContext('2d');
      const w = inkCanvas.width;
      const h = inkCanvas.height;
      const lw = Math.max(1.2, (active.widthNorm || 0.005) * w);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = active.color;
      ctx.fillStyle = active.color;
      ctx.globalAlpha = 1;
      if (pts.length === 1 && lastDrawnIdx === 0) {
        ctx.beginPath();
        ctx.arc(pts[0].x * w, pts[0].y * h, lw / 2, 0, Math.PI * 2);
        ctx.fill();
        lastDrawnIdx = 1;
      } else if (pts.length > lastDrawnIdx) {
        const start = Math.max(1, lastDrawnIdx);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(pts[start - 1].x * w, pts[start - 1].y * h);
        for (let i = start; i < pts.length; i++) {
          ctx.lineTo(pts[i].x * w, pts[i].y * h);
        }
        ctx.stroke();
        lastDrawnIdx = pts.length;
      }
      ctx.restore();
      return;
    }
    redrawPageInk(tab, pageNum, inkCanvas);
  };

  const scheduleInkPaint = () => {
    if (paintRaf !== null) return;
    paintRaf = requestAnimationFrame(paintIncrementalOrFull);
  };

  const norm = (ev) => {
    const r = inkCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
      y: Math.max(0, Math.min(1, (ev.clientY - r.top) / r.height)),
      w: r.width
    };
  };

  inkCanvas.addEventListener('pointerdown', (e) => {
    if (state.tool === 'scroll') return;
    if (e.pointerType === 'touch' && !e.isPrimary) return;
    e.preventDefault();
    const { x, y, w } = norm(e);
    const ann = getPageAnn(tab, pageNum);

    if (state.tool === 'text') {
      pushUndo(tab);
      ann.texts.push({ x, y, text: 'Text', color: state.penColor });
      redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
      saveAnnotations(tab);
      const last = notesLayer.querySelector('.m-text-note:last-child');
      if (last) last.focus();
      return;
    }

    inkCanvas.setPointerCapture(e.pointerId);
    if (state.tool === 'eraser') {
      erasing = true;
      pushUndo(tab);
      eraseAt(tab, pageNum, x, y, inkCanvas, notesLayer);
      return;
    }

    pushUndo(tab);
    const isHl = state.tool === 'hl';
    if (isHl) {
      const hlCanvas = wrap.querySelector('canvas.hl-canvas');
      if (hlCanvas) ensureInkCanvasSized(wrap, hlCanvas);
    } else {
      ensureInkCanvasSized(wrap, inkCanvas);
    }
    const stroke = {
      tool: state.tool,
      color: isHl ? state.hlColor : state.penColor,
      widthNorm: (isHl ? 18 : 2.6) / Math.max(1, w),
      points: [{ x, y }]
    };
    ann.strokes.push(stroke);
    active = stroke;
    lastDrawnIdx = 0;
    scheduleInkPaint();
  });

  inkCanvas.addEventListener('pointermove', (e) => {
    if (erasing) {
      e.preventDefault();
      const { x, y } = norm(e);
      eraseAt(tab, pageNum, x, y, inkCanvas, notesLayer);
      return;
    }
    if (!active) return;
    e.preventDefault();
    const { x, y } = norm(e);
    const last = active.points[active.points.length - 1];
    if (!last || (x - last.x) ** 2 + (y - last.y) ** 2 > 0.000004) {
      active.points.push({ x, y });
      scheduleInkPaint();
    }
  });

  const end = () => {
    if (paintRaf !== null) {
      cancelAnimationFrame(paintRaf);
      paintRaf = null;
    }
    if (active) {
      // Single clean quadratic-smoothed pass when lifting finger/stylus
      redrawPageInk(tab, pageNum, inkCanvas);
    }
    if (active || erasing) saveAnnotations(tab);
    active = null;
    erasing = false;
    lastDrawnIdx = 0;
  };
  inkCanvas.addEventListener('pointerup', end);
  inkCanvas.addEventListener('pointercancel', end);
}

function eraseAt(tab, pageNum, nx, ny, inkCanvas, notesLayer) {
  const ann = getPageAnn(tab, pageNum);
  const r2 = 0.03 * 0.03;
  const before = ann.strokes.length;
  ann.strokes = ann.strokes.filter((s) => !(s.points || []).some((p) => (p.x - nx) ** 2 + (p.y - ny) ** 2 <= r2));
  if (ann.strokes.length !== before) {
    redrawPageInk(tab, pageNum, inkCanvas);
  }
}

async function renderSinglePage(wrap, tab, gen) {
  const pageNum = parseInt(wrap.dataset.page, 10);
  if (!pageNum || wrap.dataset.renderedGen === String(gen)) return;
  wrap.dataset.renderedGen = String(gen);

  try {
    const page = await tab.pdfDoc.getPage(pageNum);
    if (gen !== state.renderGen) return;

    const baseVp = page.getViewport({ scale: 1 });
    tab.pageDims[pageNum - 1] = { w: baseVp.width, h: baseVp.height, exact: true };

    const vp = page.getViewport({ scale: tab.zoom });
    wrap.style.width = `${vp.width}px`;
    wrap.style.height = `${vp.height}px`;

    const dpr = computeSafeDpr(vp.width, vp.height, 2);
    const pdfCanvas = wrap.querySelector('canvas.pdf-canvas');
    pdfCanvas.width = Math.floor(vp.width * dpr);
    pdfCanvas.height = Math.floor(vp.height * dpr);

    // Cancel any old task on this page
    const oldTask = activeRenderTasks.get(pageNum);
    if (oldTask) { try { oldTask.cancel(); } catch {} }

    const ctx = pdfCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const task = page.render({ canvasContext: ctx, viewport: vp });
    activeRenderTasks.set(pageNum, task);
    await task.promise;
    activeRenderTasks.delete(pageNum);

    if (gen !== state.renderGen) return;

    // Size ink/hl canvases only on demand for the layers that actually have strokes!
    const ann = tab.annotations[String(pageNum)];
    const inkCanvas = wrap.querySelector('canvas.ink-canvas');
    const notesLayer = wrap.querySelector('.notes-layer');
    if (ann && (ann.strokes?.length || ann.texts?.length)) {
      redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
    }

    const textLayer = wrap.querySelector('.textLayer');
    if (textLayer && typeof pdfjsLib.TextLayer === 'function') {
      textLayer.innerHTML = '';
      textLayer.style.setProperty('--scale-factor', String(tab.zoom));
      try {
        const tl = new pdfjsLib.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayer,
          viewport: vp
        });
        await tl.render();
      } catch {}
    }
  } catch (err) {
    if (err?.name !== 'RenderingCancelledException') {
      delete wrap.dataset.renderedGen;
    }
  }
}

function evictFarPage(wrap) {
  if (!wrap.dataset.renderedGen) return;
  const pageNum = parseInt(wrap.dataset.page, 10);
  const task = activeRenderTasks.get(pageNum);
  if (task) { try { task.cancel(); } catch {} activeRenderTasks.delete(pageNum); }
  const pdfCanvas = wrap.querySelector('canvas.pdf-canvas');
  if (pdfCanvas) { pdfCanvas.width = 0; pdfCanvas.height = 0; }
  const inkCanvas = wrap.querySelector('canvas.ink-canvas');
  if (inkCanvas) { inkCanvas.width = 0; inkCanvas.height = 0; }
  const hlCanvas = wrap.querySelector('canvas.hl-canvas');
  if (hlCanvas) { hlCanvas.width = 0; hlCanvas.height = 0; }
  const textLayer = wrap.querySelector('.textLayer');
  if (textLayer) textLayer.innerHTML = '';
  delete wrap.dataset.renderedGen;
}

async function renderPdf({ anchor = null } = {}) {
  const tab = getTab();
  if (!tab) return;
  cancelAllRenderTasks();
  const gen = ++state.renderGen;
  state.isRendering = true;

  const dims = await ensurePageDims(tab);
  if (gen !== state.renderGen) { state.isRendering = false; return; }

  el.totPages.textContent = String(tab.numPages);
  el.btnZoomFit.textContent = `${Math.round(tab.zoom * 100)}%`;

  const pairMap = new Map();
  const noteSet = new Set();
  if (!state.dualMode && Array.isArray(tab.sidePairs)) {
    for (const pair of tab.sidePairs) {
      if (pair?.slidePage && Array.isArray(pair.notePages) && pair.notePages.length) {
        pairMap.set(pair.slidePage, pair.notePages);
        pair.notePages.forEach((np) => noteSet.add(np));
      }
    }
  }

  const frag = document.createDocumentFragment();
  const allWrappers = [];

  function createLightweightWrapper(pageNum, isSideNote = false) {
    const d = dims[pageNum - 1] || dims[0];
    const cssW = d.w * tab.zoom;
    const cssH = d.h * tab.zoom;

    const wrap = document.createElement('div');
    wrap.className = `pdf-page-wrapper${isSideNote ? ' side-note-wrapper' : ''}`;
    wrap.dataset.page = String(pageNum);
    wrap.style.width = `${cssW}px`;
    wrap.style.height = `${cssH}px`;

    // Zero-size canvases initially -> 0 GPU RAM until page enters viewport!
    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.className = 'pdf-canvas';
    pdfCanvas.width = 0;
    pdfCanvas.height = 0;
    wrap.appendChild(pdfCanvas);

    const textLayer = document.createElement('div');
    textLayer.className = 'textLayer';
    wrap.appendChild(textLayer);

    const notesLayer = document.createElement('div');
    notesLayer.className = 'notes-layer';
    wrap.appendChild(notesLayer);

    const hlCanvas = document.createElement('canvas');
    hlCanvas.className = 'hl-canvas';
    hlCanvas.width = 0;
    hlCanvas.height = 0;
    wrap.appendChild(hlCanvas);

    const inkCanvas = document.createElement('canvas');
    inkCanvas.className = 'ink-canvas';
    inkCanvas.width = 0;
    inkCanvas.height = 0;
    wrap.appendChild(inkCanvas);

    const badge = document.createElement('div');
    badge.className = 'page-badge';
    badge.textContent = isSideNote ? 'Note' : `${pageNum}`;
    wrap.appendChild(badge);

    attachInkEvents(wrap, inkCanvas, notesLayer, tab, pageNum);
    allWrappers.push(wrap);
    return wrap;
  }

  for (let i = 1; i <= tab.numPages; i++) {
    if (noteSet.has(i)) continue;
    const notePages = pairMap.get(i);
    if (notePages && notePages.length > 0) {
      const row = document.createElement('div');
      row.className = `slide-row${tab.collapsedSlides?.has(i) ? ' is-collapsed' : ''}`;
      row.appendChild(createLightweightWrapper(i, false));
      for (const np of notePages) row.appendChild(createLightweightWrapper(np, true));

      const toggleBtn = document.createElement('button');
      toggleBtn.className = 'side-note-toggle';
      const collapsed = tab.collapsedSlides?.has(i);
      toggleBtn.textContent = collapsed ? 'Note ▸' : '‹';
      toggleBtn.onclick = () => {
        if (!tab.collapsedSlides) tab.collapsedSlides = new Set();
        if (tab.collapsedSlides.has(i)) tab.collapsedSlides.delete(i);
        else tab.collapsedSlides.add(i);
        const nowCollapsed = tab.collapsedSlides.has(i);
        row.classList.toggle('is-collapsed', nowCollapsed);
        toggleBtn.textContent = nowCollapsed ? 'Note ▸' : '‹';
        if (!nowCollapsed) {
          row.querySelectorAll('.side-note-wrapper').forEach((nw) => renderSinglePage(nw, tab, gen));
        }
      };
      row.appendChild(toggleBtn);
      frag.appendChild(row);
    } else {
      frag.appendChild(createLightweightWrapper(i, false));
    }
  }

  // Atomic single-frame DOM swap -> zero flicker, zero jump!
  el.pagesContainer.style.transform = '';
  el.pagesContainer.style.transformOrigin = '';
  el.pagesContainer.replaceChildren(frag);

  if (!anchor || !restoreAnchor(anchor)) {
    el.viewport.scrollTop = tab.scrollTop || 0;
    el.viewport.scrollLeft = tab.scrollLeft || 0;
  }
  state.isRendering = false;
  updatePageIndicator();

  // Lazy-render ONLY visible pages + 1 buffer page; evict far off-screen pages to keep memory tiny!
  pageObserver = new IntersectionObserver((entries) => {
    if (gen !== state.renderGen) return;
    for (const entry of entries) {
      const w = entry.target;
      if (entry.isIntersecting) {
        if (w.offsetParent !== null) renderSinglePage(w, tab, gen);
      } else {
        const r = entry.boundingClientRect;
        const dist = Math.min(Math.abs(r.bottom), Math.abs(r.top - window.innerHeight));
        if (dist > 2200) evictFarPage(w);
      }
    }
  }, { root: el.viewport, rootMargin: '650px 0px' });

  const vpRect = el.viewport.getBoundingClientRect();
  for (const w of allWrappers) {
    pageObserver.observe(w);
    if (w.offsetParent !== null) {
      const r = w.getBoundingClientRect();
      if (r.bottom >= vpRect.top - 350 && r.top <= vpRect.bottom + 350) {
        renderSinglePage(w, tab, gen);
      }
    }
  }
}

async function applyAnchoredZoom(nextZoom, anchorOverride = null) {
  const tab = getTab();
  if (!tab) return;
  const clamped = Math.max(0.4, Math.min(3.2, +nextZoom.toFixed(2)));
  if (Math.abs(clamped - tab.zoom) < 0.02) return;
  const anchor = anchorOverride || captureAnchor();
  tab.zoom = clamped;
  await renderPdf({ anchor });
}

async function openPdfBytes(bytes, name, size) {
  try {
    const docKey = `${String(name || 'Document.pdf').toLowerCase()}::${size || bytes.byteLength}`;
    const existing = state.tabs.find((t) => t.docKey === docKey);
    if (existing) { switchTab(existing.id); return; }

    const origCopy = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const doc = await pdfjsLib.getDocument({ data: origCopy.slice() }).promise;
    const embedded = await extractEmbeddedMeta(doc);

    if (embedded?.bookmarks && Array.isArray(embedded.bookmarks) && embedded.bookmarks.length > 0) {
      const localList = state.bookmarks[docKey] || [];
      const mergedMap = new Map();
      for (const b of embedded.bookmarks) mergedMap.set(b.page, { page: b.page, label: b.label || `Slide ${b.page}` });
      for (const b of localList) mergedMap.set(b.page, b);
      state.bookmarks[docKey] = Array.from(mergedMap.values()).sort((a, b) => a.page - b.page);
      localStorage.setItem('ex_bookmarks', JSON.stringify(state.bookmarks));
    }

    const saved = state.positions[docKey];
    const prev = getTab();
    if (prev && !state.isRendering) {
      prev.scrollTop = el.viewport.scrollTop;
      prev.scrollLeft = el.viewport.scrollLeft;
      savePosImmediate(prev);
    }
    const tab = {
      id: uid(),
      docKey,
      name: name || 'Document.pdf',
      origBytes: origCopy,
      pdfDoc: doc,
      numPages: doc.numPages,
      pageDims: null,
      zoom: 1,
      scrollTop: saved?.scrollTop || 0,
      scrollLeft: saved?.scrollLeft || 0,
      annotations: loadAnnotations(docKey),
      undoStack: [],
      sidePairs: Array.isArray(embedded?.sidePairs) ? embedded.sidePairs : [],
      collapsedSlides: new Set()
    };
    tab.zoom = saved?.zoom || (await computeFitScale(tab));
    state.tabs.push(tab);
    state.activeTabId = tab.id;
    el.docTitle.textContent = tab.name;
  setImmersiveMode(false);
    renderTabs();
    await renderPdf();
    if (embedded?.bookmarks?.length) toast(`Loaded ${embedded.bookmarks.length} bookmark(s)`);
  } catch (err) {
    toast(`Could not open PDF: ${err.message}`, 2800);
  }
}

// Buttery-smooth two-finger pinch-to-zoom anchored at the EXACT midpoint between fingers!
let pinch = null;
el.viewport.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) {
    const tab = getTab();
    if (!tab) return;
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const midX = (t0.clientX + t1.clientX) * 0.5;
    const midY = (t0.clientY + t1.clientY) * 0.5;
    const vpRect = el.viewport.getBoundingClientRect();
    const ox = el.viewport.scrollLeft + (midX - vpRect.left);
    const oy = el.viewport.scrollTop + (midY - vpRect.top);
    pinch = {
      startDist: Math.max(10, Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY)),
      baseZoom: tab.zoom,
      scale: 1,
      anchor: captureAnchor(midX, midY)
    };
    el.pagesContainer.style.willChange = 'transform';
    el.pagesContainer.style.transformOrigin = `${ox}px ${oy}px`;
  }
}, { passive: true });

el.viewport.addEventListener('touchmove', (e) => {
  if (pinch && e.touches.length === 2) {
    e.preventDefault();
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t0.clientX - t1.clientX, t0.clientY - t1.clientY);
    const rawScale = dist / pinch.startDist;
    const minS = 0.4 / pinch.baseZoom;
    const maxS = 3.2 / pinch.baseZoom;
    pinch.scale = Math.max(minS, Math.min(maxS, rawScale));
    el.pagesContainer.style.transform = `scale(${pinch.scale.toFixed(3)})`;
    el.btnZoomFit.textContent = `${Math.round(pinch.baseZoom * pinch.scale * 100)}%`;
  }
}, { passive: false });

const finishPinch = (e) => {
  if (!pinch || (e.touches && e.touches.length >= 2)) return;
  const p = pinch;
  pinch = null;
  el.pagesContainer.style.willChange = '';
  el.pagesContainer.style.transform = '';
  el.pagesContainer.style.transformOrigin = '';
  const nextZoom = p.baseZoom * p.scale;
  applyAnchoredZoom(nextZoom, p.anchor);
  // Auto-hide top & bottom bars when user zooms in for 100% pure full-screen PDF reading!
  if (p.scale > 1.04) {
    setImmersiveMode(true);
  }
};
el.viewport.addEventListener('touchend', finishPinch);
el.viewport.addEventListener('touchcancel', finishPinch);

// Immersive full-screen mode (auto-hides chrome on zoom, single tap anywhere on PDF toggles it!)
function setImmersiveMode(on) {
  if (!getTab()) {
    document.body.classList.remove('immersive-mode');
    return;
  }
  document.body.classList.toggle('immersive-mode', !!on);
}

let tapTrack = null;
el.viewport.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1 && state.tool === 'scroll') {
    const t = e.touches[0];
    tapTrack = { x: t.clientX, y: t.clientY, ts: Date.now(), target: e.target };
  } else {
    tapTrack = null;
  }
}, { passive: true });

el.viewport.addEventListener('touchmove', (e) => {
  if (!tapTrack || e.touches.length !== 1) { tapTrack = null; return; }
  const t = e.touches[0];
  if (Math.hypot(t.clientX - tapTrack.x, t.clientY - tapTrack.y) > 10) {
    tapTrack = null;
  }
}, { passive: true });

el.viewport.addEventListener('touchend', (e) => {
  if (!tapTrack || state.tool !== 'scroll') { tapTrack = null; return; }
  const elapsed = Date.now() - tapTrack.ts;
  const target = tapTrack.target;
  tapTrack = null;
  if (elapsed > 280) return;
  if (target?.closest?.('button, input, textarea, select, a, .m-text-note, .side-note-toggle, .sheet')) return;
  if (!getTab()) return;
  const sel = window.getSelection()?.toString()?.trim();
  if (sel) return;
  setImmersiveMode(!document.body.classList.contains('immersive-mode'));
}, { passive: true });

let drainingAndroidPdfs = false;
async function checkIncomingAndroidPdf() {
  if (!window.AndroidPdfBridge || drainingAndroidPdfs) return;
  drainingAndroidPdfs = true;
  try {
    let raw;
    while ((raw = window.AndroidPdfBridge.consumePendingPdf())) {
      const parsed = JSON.parse(raw);
      if (!parsed?.base64) continue;
      const bin = atob(parsed.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      await openPdfBytes(bytes, parsed.name || 'Document.pdf', bytes.byteLength);
    }
  } catch (err) {
    toast('Open error: ' + err.message, 2500);
  } finally {
    drainingAndroidPdfs = false;
  }
}
window.addEventListener('exception-pdf-intent', checkIncomingAndroidPdf);
document.addEventListener('resume', checkIncomingAndroidPdf);

// Tool & Color Events
el.toolBar.querySelectorAll('.m-tool[data-tool]').forEach((btn) => {
  btn.onclick = () => {
    state.tool = btn.dataset.tool;
    applyThemeAndTool();
  };
});
document.querySelectorAll('.c-swatch').forEach((sw) => {
  sw.onclick = () => {
    document.querySelectorAll('.c-swatch').forEach((x) => x.classList.remove('active'));
    sw.classList.add('active');
    if (state.tool === 'hl') state.hlColor = sw.dataset.color;
    else state.penColor = sw.dataset.color;
    applyThemeAndTool();
  };
});
el.btnUndo.onclick = () => {
  const tab = getTab();
  if (!tab || !tab.undoStack.length) return;
  tab.annotations = JSON.parse(tab.undoStack.pop());
  saveAnnotations(tab);
  el.pagesContainer.querySelectorAll('.pdf-page-wrapper').forEach((w) => {
    const p = parseInt(w.dataset.page, 10);
    const ink = w.querySelector('canvas.ink-canvas');
    if (ink && w.dataset.renderedGen) redrawPageOverlay(tab, p, ink, w.querySelector('.notes-layer'));
  });
  toast('Undo');
};

// Bookmarks Sheet
async function extractMobileSlideTitle(tab, pageNum) {
  try {
    if (!tab?.pdfDoc) return `Slide ${pageNum}`;
    const page = await tab.pdfDoc.getPage(pageNum);
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items || []) {
      const str = String(it.str || '').trim();
      if (!str || (/^\d+(\s*\/\s*\d+)?$/.test(str) && str.length <= 7)) continue;
      const t = it.transform || [1, 0, 0, 1, 0, 0];
      const fontSize = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]), it.height || 0);
      if (fontSize < 6) continue;
      items.push({ str, fontSize, y: t[5] || 0, x: t[4] || 0 });
    }
    if (!items.length) return `Slide ${pageNum}`;
    const maxSize = Math.max(...items.map((it) => it.fontSize));
    const big = items.filter((it) => it.fontSize >= maxSize * 0.88);
    const topY = Math.max(...big.map((it) => it.y));
    const band = big.filter((it) => Math.abs(it.y - topY) <= maxSize * 2.2);
    band.sort((a, b) => (Math.abs(a.y - b.y) > maxSize * 0.5 ? b.y - a.y : a.x - b.x));
    const joined = band.map((it) => it.str).join(' ').replace(/\s+/g, ' ').trim();
    if (!joined) return `Slide ${pageNum}`;
    return joined.length > 65 ? `${joined.slice(0, 62).trim()}…` : joined;
  } catch {
    return `Slide ${pageNum}`;
  }
}

function renderBookmarksSheet() {
  const tab = getTab();
  if (!tab) return;
  const cur = getCurrentPage();
  const list = (state.bookmarks[tab.docKey] || []).slice().sort((a, b) => a.page - b.page);
  const existing = list.find((b) => b.page === cur);
  el.bmTitle.textContent = `Bookmarks · Slide ${cur}`;
  el.bmInput.value = existing ? existing.label : `Slide ${cur}`;
  if (!existing) {
    const reqPage = cur;
    extractMobileSlideTitle(tab, reqPage).then((suggested) => {
      if (getCurrentPage() !== reqPage || el.sheetBookmarks.classList.contains('hidden')) return;
      if (el.bmInput.value === `Slide ${reqPage}` || !el.bmInput.value.trim()) {
        el.bmInput.value = suggested;
        el.bmInput.select();
      }
    });
  }
  el.bmList.innerHTML = '';
  if (!list.length) {
    el.bmList.innerHTML = `<div style="text-align:center;color:var(--muted);padding:12px;font-size:13px;">No bookmarks yet</div>`;
    return;
  }
  for (const bm of list) {
    const row = document.createElement('div');
    row.className = 'bm-row';
    row.innerHTML = `<span class="bm-pill">p.${bm.page}</span><span class="bm-label"></span><button class="bm-del" aria-label="Delete">×</button>`;
    row.querySelector('.bm-label').textContent = bm.label;
    row.onclick = () => { el.sheetBookmarks.classList.add('hidden'); jumpToPage(bm.page); };
    row.querySelector('.bm-del').onclick = (e) => {
      e.stopPropagation();
      state.bookmarks[tab.docKey] = (state.bookmarks[tab.docKey] || []).filter((x) => x.page !== bm.page);
      localStorage.setItem('ex_bookmarks', JSON.stringify(state.bookmarks));
      updateBookmarkIcon();
      renderBookmarksSheet();
    };
    el.bmList.appendChild(row);
  }
}

async function translateToArabic(text) {
  const txt = String(text || el.trSource.value || '').trim();
  if (!txt) return;
  const val = el.trDir?.value || 'auto|ar';
  const [srcLang, targetLang] = val.split('|');
  const isTargetAr = targetLang === 'ar';
  el.trSource.value = txt;
  el.trResult.dir = isTargetAr ? 'rtl' : 'ltr';
  el.trResult.style.textAlign = isTargetAr ? 'right' : 'left';
  el.trResult.textContent = isTargetAr ? 'جاري الترجمة...' : 'Translating...';
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(srcLang)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(txt.slice(0, 4000))}`);
    if (res.ok) {
      const data = await res.json();
      const out = Array.isArray(data?.[0]) ? data[0].map((s) => s?.[0] || '').join('') : '';
      if (out) { el.trResult.textContent = out; return; }
    }
  } catch {}
  try {
    const pairSrc = srcLang === 'auto' ? (isTargetAr ? 'en' : 'ar') : srcLang;
    const res2 = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(txt.slice(0, 500))}&langpair=${encodeURIComponent(pairSrc)}|${encodeURIComponent(targetLang)}`);
    const d2 = await res2.json();
    el.trResult.textContent = d2?.responseData?.translatedText || 'Could not reach translation service.';
  } catch {
    el.trResult.textContent = 'Could not reach translation service.';
  }
}

// Header & Footer Events
const triggerOpen = () => el.fileInput.click();
el.btnOpen.onclick = triggerOpen;
el.btnEmptyOpen.onclick = triggerOpen;
el.btnAddTab.onclick = triggerOpen;
el.fileInput.onchange = async () => {
  const files = Array.from(el.fileInput.files || []);
  for (const f of files) {
    const buf = await f.arrayBuffer();
    await openPdfBytes(new Uint8Array(buf), f.name, f.size);
  }
  el.fileInput.value = '';
};

el.btnDual.onclick = async () => {
  state.dualMode = !state.dualMode;
  applyThemeAndTool();
  const tab = getTab();
  if (tab) {
    const anchor = captureAnchor();
    tab.zoom = await computeFitScale(tab);
    renderPdf({ anchor });
  }
  toast(state.dualMode ? 'Side-by-Side View' : 'Single Column');
};
el.btnInvert.onclick = () => { state.invertPdf = !state.invertPdf; applyThemeAndTool(); };
el.btnTheme.onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('ex_theme', state.theme);
  applyThemeAndTool();
};
el.btnPrev.onclick = () => jumpToPage(getCurrentPage() - 1);
el.btnNext.onclick = () => jumpToPage(getCurrentPage() + 1);
el.pagePill.onclick = () => {
  const tab = getTab();
  if (!tab) return;
  const n = parseInt(prompt(`Jump to page (1 - ${tab.numPages}):`, String(getCurrentPage())), 10);
  if (Number.isFinite(n)) jumpToPage(n);
};
el.btnZoomOut.onclick = () => { const t = getTab(); if (t) applyAnchoredZoom(t.zoom - 0.2); };
el.btnZoomIn.onclick = () => { const t = getTab(); if (t) { applyAnchoredZoom(t.zoom + 0.2); setImmersiveMode(true); } };
el.btnZoomFit.onclick = async () => { const t = getTab(); if (t) applyAnchoredZoom(await computeFitScale(t)); };

el.btnBookmark.onclick = () => {
  if (!getTab()) { toast('Open a PDF first'); return; }
  renderBookmarksSheet();
  el.sheetBookmarks.classList.remove('hidden');
};
el.bmClose.onclick = () => el.sheetBookmarks.classList.add('hidden');
el.sheetBookmarks.onclick = (e) => { if (e.target === el.sheetBookmarks) el.sheetBookmarks.classList.add('hidden'); };
el.bmSave.onclick = () => {
  const tab = getTab(); if (!tab) return;
  const cur = getCurrentPage();
  const label = el.bmInput.value.trim() || `Slide ${cur}`;
  const list = (state.bookmarks[tab.docKey] || []).filter((b) => b.page !== cur);
  list.push({ page: cur, label });
  state.bookmarks[tab.docKey] = list;
  localStorage.setItem('ex_bookmarks', JSON.stringify(state.bookmarks));
  updateBookmarkIcon(cur);
  renderBookmarksSheet();
  toast(`Saved slide ${cur}`);
};

el.btnTranslate.onclick = () => {
  const sel = window.getSelection()?.toString()?.trim() || '';
  if (sel && el.trDir) {
    el.trDir.value = /[\u0600-\u06FF]/.test(sel) ? 'ar|en' : 'en|ar';
  }
  el.sheetTranslate.classList.remove('hidden');
  if (sel) translateToArabic(sel);
};
el.trDir?.addEventListener('change', () => {
  if (el.trSource.value.trim()) translateToArabic();
});
el.trClose.onclick = () => el.sheetTranslate.classList.add('hidden');
el.sheetTranslate.onclick = (e) => { if (e.target === el.sheetTranslate) el.sheetTranslate.classList.add('hidden'); };
el.trRun.onclick = () => translateToArabic();
el.trCopy.onclick = async () => {
  const t = el.trResult.textContent?.trim();
  if (!t) return;
  try { await navigator.clipboard.writeText(t); toast('Copied'); } catch {}
};

let scrollRaf = null;
el.viewport.addEventListener('scroll', () => {
  if (state.isRendering || scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    updatePageIndicator();
  });
}, { passive: true });

// ===== Send a Copy (Export edited PDF with standard ISO /Ink & /FreeText annotations & Share!) =====
function hexToRgbArr(hex) {
  const c = String(hex || '#111827').replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function normToPdfPtMobile(nx, ny, page) {
  const { width, height } = page.getSize();
  const rot = ((page.getRotation().angle % 360) + 360) % 360;
  if (rot === 90) return { x: ny * width, y: nx * height };
  if (rot === 180) return { x: (1 - nx) * width, y: ny * height };
  if (rot === 270) return { x: (1 - ny) * width, y: (1 - nx) * height };
  return { x: nx * width, y: (1 - ny) * height };
}

function uint8ToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function exportEditedPdfBytes(tab) {
  if (!tab?.origBytes) return null;
  const PL = window.PDFLib;
  if (!PL?.PDFDocument) return tab.origBytes;

  const { PDFDocument, PDFName, PDFArray, PDFString, PDFHexString } = PL;
  const doc = await PDFDocument.load(tab.origBytes, { ignoreEncryption: true });
  const pages = doc.getPages();

  for (let i = 0; i < pages.length; i++) {
    const pageNum = i + 1;
    const ann = tab.annotations?.[pageNum] || tab.annotations?.[String(pageNum)];
    if (!ann) continue;
    const strokes = Array.isArray(ann.strokes) ? ann.strokes : [];
    const texts = Array.isArray(ann.texts) ? ann.texts : [];
    if (!strokes.length && !texts.length) continue;

    const page = pages[i];
    const { width: pageW } = page.getSize();
    let annotsArr = page.node.lookup(PDFName.of('Annots'));
    if (!(annotsArr instanceof PDFArray)) {
      annotsArr = doc.context.obj([]);
      page.node.set(PDFName.of('Annots'), annotsArr);
    }

    for (const s of strokes) {
      if (!Array.isArray(s.points) || !s.points.length) continue;
      const isHl = s.tool === 'hl' || s.tool === 'highlighter';
      const opacity = isHl ? 0.35 : 1;
      const thickness = Math.max(1, (s.widthNorm || (isHl ? 0.025 : 0.004)) * pageW);
      const rgbArr = hexToRgbArr(s.color || (isHl ? '#facc15' : '#2563eb'));
      const pts = s.points.map((pt) => normToPdfPtMobile(pt.x, pt.y, page));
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
      const gsProps = { Type: PDFName.of('ExtGState'), CA: opacity, ca: opacity };
      if (isHl) gsProps.BM = PDFName.of('Multiply');
      const gsRef = doc.context.register(doc.context.obj(gsProps));
      const ops = [
        'q', '/GS0 gs',
        `${rgbArr[0].toFixed(3)} ${rgbArr[1].toFixed(3)} ${rgbArr[2].toFixed(3)} RG`,
        `${thickness.toFixed(2)} w`, '1 J', '1 j',
        `${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)} m`
      ];
      if (pts.length === 1) ops.push(`${(pts[0].x + 0.01).toFixed(2)} ${pts[0].y.toFixed(2)} l`);
      else for (let j = 1; j < pts.length; j++) ops.push(`${pts[j].x.toFixed(2)} ${pts[j].y.toFixed(2)} l`);
      ops.push('S', 'Q');
      const apRef = doc.context.register(doc.context.flateStream(ops.join('\n'), {
        Type: PDFName.of('XObject'),
        Subtype: PDFName.of('Form'),
        FormType: 1,
        BBox: doc.context.obj(rect),
        Resources: doc.context.obj({ ExtGState: doc.context.obj({ GS0: gsRef }) })
      }));
      const annotRef = doc.context.register(doc.context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('Ink'),
        Rect: doc.context.obj(rect),
        InkList: doc.context.obj([doc.context.obj(flat)]),
        C: doc.context.obj(rgbArr.map((v) => Number(v.toFixed(3)))),
        CA: opacity,
        BS: doc.context.obj({ Type: PDFName.of('Border'), W: Number(thickness.toFixed(2)), S: PDFName.of('S') }),
        F: 4,
        T: PDFString.of('Exception PDF'),
        AP: doc.context.obj({ N: apRef })
      }));
      annotsArr.push(annotRef);
    }

    for (const t of texts) {
      if (!t.text || !t.text.trim()) continue;
      const fontSize = Math.max(8, (t.fontSizeNorm || 0.022) * pageW);
      const rgbArr = hexToRgbArr(t.color || '#111827');
      const pt = normToPdfPtMobile(t.x || 0.1, t.y || 0.1, page);
      const rect = [pt.x, Math.max(0, pt.y - fontSize * 1.6), pt.x + Math.max(60, t.text.length * fontSize * 0.6), pt.y].map((n) => Number(n.toFixed(2)));
      const annotRef = doc.context.register(doc.context.obj({
        Type: PDFName.of('Annot'),
        Subtype: PDFName.of('FreeText'),
        Rect: doc.context.obj(rect),
        Contents: PDFHexString.fromText(t.text),
        DA: PDFString.of(`${rgbArr[0].toFixed(3)} ${rgbArr[1].toFixed(3)} ${rgbArr[2].toFixed(3)} rg /Helv ${fontSize.toFixed(1)} Tf`),
        F: 4,
        T: PDFString.of('Exception PDF')
      }));
      annotsArr.push(annotRef);
    }
  }
  return await doc.save();
}

async function shareCurrentCopy() {
  const tab = getTab();
  if (!tab) {
    toast('Open a PDF first');
    return;
  }
  try {
    toast('Preparing copy...');
    const outBytes = await exportEditedPdfBytes(tab);
    const outName = tab.name || 'ExceptionPDF.pdf';
    if (window.AndroidPdfBridge?.sharePdf) {
      const b64 = uint8ToBase64(outBytes);
      const ok = window.AndroidPdfBridge.sharePdf(outName, b64);
      if (!ok) toast('Could not open share sheet');
      return;
    }
    const blob = new Blob([outBytes], { type: 'application/pdf' });
    const file = new File([blob], outName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: outName });
    } else {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = outName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
  } catch (err) {
    toast(`Share failed: ${err.message || err}`, 2600);
  }
}

document.getElementById('btn-share')?.addEventListener('click', shareCurrentCopy);

applyThemeAndTool();
checkIncomingAndroidPdf();

// Lightweight silent update check on Android (opens latest APK download on tap)
(async function checkMobileUpdate() {
  const CURRENT_VER = '1.1.4';
  const cmp = (a, b) => {
    const pa = String(a).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b).replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < 3; i++) {
      if ((pa[i] || 0) > (pb[i] || 0)) return 1;
      if ((pa[i] || 0) < (pb[i] || 0)) return -1;
    }
    return 0;
  };
  try {
    const res = await fetch('https://api.github.com/repos/AhmedUsama29/Exception-PDF/releases/latest', {
      headers: { Accept: 'application/vnd.github+json' }
    });
    if (!res.ok) return;
    const data = await res.json();
    const latest = String(data?.tag_name || '').replace(/^v/i, '');
    if (!latest || cmp(latest, CURRENT_VER) <= 0) return;
    const apkAsset = Array.isArray(data?.assets)
      ? data.assets.find((a) => String(a?.name || '').toLowerCase().endsWith('.apk'))
      : null;
    const targetUrl = apkAsset?.browser_download_url || data?.html_url;
    if (!targetUrl) return;
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;top:56px;left:50%;transform:translateX(-50%);z-index:80;background:#2563eb;color:#fff;padding:8px 14px;border-radius:999px;font-size:12.5px;font-weight:700;display:flex;align-items:center;gap:10px;box-shadow:0 6px 20px rgba(0,0,0,0.4);';
    bar.innerHTML = `<span>Update v${latest} available</span><a href="${targetUrl}" target="_blank" style="background:#fff;color:#1d4ed8;padding:4px 10px;border-radius:999px;text-decoration:none;font-size:12px;">Download</a><span style="cursor:pointer;padding:0 2px;font-size:15px;">×</span>`;
    bar.lastElementChild.onclick = () => bar.remove();
    document.body.appendChild(bar);
  } catch {}
})();
