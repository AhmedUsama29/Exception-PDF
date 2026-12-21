import * as pdfjsLib from './vendor/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.mjs';

const state = {
  tabs: [], // { id, docKey, name, pdfDoc, numPages, zoom, scrollTop, scrollLeft, annotations, undoStack }
  activeTabId: null,
  tool: 'scroll', // 'scroll' | 'pen' | 'hl' | 'eraser' | 'text'
  penColor: '#2563eb',
  hlColor: '#facc15',
  dualMode: false,
  invertPdf: false,
  theme: localStorage.getItem('ex_theme') || 'dark',
  renderGen: 0,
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
  trSource: document.getElementById('tr-source'),
  trRun: document.getElementById('tr-run'),
  trCopy: document.getElementById('tr-copy'),
  trResult: document.getElementById('tr-result'),
  toast: document.getElementById('toast')
};

function uid() { return Math.random().toString(36).slice(2, 9); }
function getTab() { return state.tabs.find((t) => t.id === state.activeTabId) || null; }

let toastTimer = null;
function toast(msg, ms = 1500) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
}

function saveAnnotations(tab) {
  if (!tab?.docKey) return;
  try {
    localStorage.setItem(`ex_ann::${tab.docKey}`, JSON.stringify(tab.annotations));
  } catch {}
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
  if (prev) {
    prev.scrollTop = el.viewport.scrollTop;
    prev.scrollLeft = el.viewport.scrollLeft;
    savePos(prev);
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
  savePos(removed);
  if (state.activeTabId === id) {
    state.activeTabId = state.tabs[Math.min(idx, state.tabs.length - 1)]?.id || null;
  }
  if (!state.activeTabId) {
    el.pagesContainer.innerHTML = '';
    el.docTitle.textContent = 'Exception PDF';
  }
  renderTabs();
  if (state.activeTabId) renderPdf();
}

function savePos(tab) {
  if (!tab?.docKey) return;
  state.positions[tab.docKey] = { scrollTop: Math.round(tab.scrollTop || 0), zoom: tab.zoom };
  localStorage.setItem('ex_positions', JSON.stringify(state.positions));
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
  const tab = getTab();
  if (!tab) return;
  const vpRect = el.viewport.getBoundingClientRect();
  const midY = vpRect.top + vpRect.height * 0.35;
  const wrappers = Array.from(el.pagesContainer.querySelectorAll('.pdf-page-wrapper'));
  let cur = 1;
  for (const w of wrappers) {
    if (w.getBoundingClientRect().top <= midY) cur = parseInt(w.dataset.page, 10);
    else break;
  }
  el.curPage.textContent = String(cur);
  updateBookmarkIcon(cur);
  tab.scrollTop = el.viewport.scrollTop;
  tab.scrollLeft = el.viewport.scrollLeft;
  savePos(tab);
}

function jumpToPage(num) {
  const tab = getTab();
  if (!tab) return;
  const target = Math.max(1, Math.min(tab.numPages, num));
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${target}"]`);
  if (!w) return;
  const vpRect = el.viewport.getBoundingClientRect();
  el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (w.getBoundingClientRect().top - vpRect.top) - 8);
  updatePageIndicator();
}

async function computeFitScale(tab) {
  if (!tab?.pdfDoc) return 1;
  const first = await tab.pdfDoc.getPage(1);
  const vp = first.getViewport({ scale: 1 });
  const pad = state.dualMode ? 28 : 16;
  const availW = Math.max(240, el.viewport.clientWidth - pad);
  const targetW = state.dualMode ? (availW / 2 - 6) : availW;
  return Math.max(0.35, Math.min(3.5, targetW / vp.width));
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

function redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer) {
  const ctx = inkCanvas.getContext('2d');
  ctx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
  const ann = getPageAnn(tab, pageNum);
  for (const s of ann.strokes) drawStroke(ctx, s, inkCanvas.width, inkCanvas.height);

  notesLayer.innerHTML = '';
  ann.texts.forEach((t, idx) => {
    const box = document.createElement('div');
    box.className = 'm-text-note';
    box.contentEditable = 'true';
    box.textContent = t.text;
    box.style.left = `${t.x * 100}%`;
    box.style.top = `${t.y * 100}%`;
    box.style.color = t.color || '#111827';
    box.addEventListener('blur', () => {
      const val = box.textContent.trim();
      if (!val) {
        ann.texts.splice(idx, 1);
        redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
      } else {
        t.text = val;
      }
      saveAnnotations(tab);
    });
    notesLayer.appendChild(box);
  });
}

function attachInkEvents(inkCanvas, notesLayer, tab, pageNum) {
  let active = null;
  let erasing = false;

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
    const stroke = {
      tool: state.tool,
      color: isHl ? state.hlColor : state.penColor,
      widthNorm: (isHl ? 18 : 2.6) / Math.max(1, w),
      points: [{ x, y }]
    };
    ann.strokes.push(stroke);
    active = stroke;
    redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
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
      redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
    }
  });

  const end = () => {
    if (active || erasing) saveAnnotations(tab);
    active = null;
    erasing = false;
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
    redrawPageOverlay(tab, pageNum, inkCanvas, notesLayer);
  }
}

async function renderPdf() {
  const tab = getTab();
  if (!tab) return;
  const gen = ++state.renderGen;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetScrollTop = tab.scrollTop || 0;
  const targetScrollLeft = tab.scrollLeft || 0;

  el.pagesContainer.style.transform = '';
  el.pagesContainer.innerHTML = '';
  el.totPages.textContent = String(tab.numPages);
  el.btnZoomFit.textContent = `${Math.round(tab.zoom * 100)}%`;

  for (let i = 1; i <= tab.numPages; i++) {
    if (gen !== state.renderGen) return;
    const page = await tab.pdfDoc.getPage(i);
    const vp = page.getViewport({ scale: tab.zoom });

    const wrap = document.createElement('div');
    wrap.className = 'pdf-page-wrapper';
    wrap.dataset.page = String(i);
    wrap.style.width = `${vp.width}px`;
    wrap.style.height = `${vp.height}px`;

    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.className = 'pdf-canvas';
    pdfCanvas.width = Math.floor(vp.width * dpr);
    pdfCanvas.height = Math.floor(vp.height * dpr);
    wrap.appendChild(pdfCanvas);

    const textLayer = document.createElement('div');
    textLayer.className = 'textLayer';
    textLayer.style.setProperty('--scale-factor', String(tab.zoom));
    wrap.appendChild(textLayer);

    const notesLayer = document.createElement('div');
    notesLayer.className = 'notes-layer';
    wrap.appendChild(notesLayer);

    const inkCanvas = document.createElement('canvas');
    inkCanvas.className = 'ink-canvas';
    inkCanvas.width = Math.floor(vp.width * dpr);
    inkCanvas.height = Math.floor(vp.height * dpr);
    wrap.appendChild(inkCanvas);

    const badge = document.createElement('div');
    badge.className = 'page-badge';
    badge.textContent = `${i}`;
    wrap.appendChild(badge);

    attachInkEvents(inkCanvas, notesLayer, tab, i);
    redrawPageOverlay(tab, i, inkCanvas, notesLayer);

    el.pagesContainer.appendChild(wrap);

    const ctx = pdfCanvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;

    if (typeof pdfjsLib.TextLayer === 'function' && gen === state.renderGen) {
      try {
        const tl = new pdfjsLib.TextLayer({
          textContentSource: page.streamTextContent(),
          container: textLayer,
          viewport: vp
        });
        await tl.render();
      } catch {}
    }
  }

  el.viewport.scrollTop = targetScrollTop;
  el.viewport.scrollLeft = targetScrollLeft;
  updatePageIndicator();
}

async function openPdfBytes(bytes, name, size) {
  try {
    const docKey = `${String(name || 'Document.pdf').toLowerCase()}::${size || bytes.byteLength}`;
    const existing = state.tabs.find((t) => t.docKey === docKey);
    if (existing) { switchTab(existing.id); return; }

    const doc = await pdfjsLib.getDocument({ data: bytes }).promise;
    const saved = state.positions[docKey];
    const tab = {
      id: uid(),
      docKey,
      name: name || 'Document.pdf',
      pdfDoc: doc,
      numPages: doc.numPages,
      zoom: 1,
      scrollTop: saved?.scrollTop || 0,
      scrollLeft: 0,
      annotations: loadAnnotations(docKey),
      undoStack: []
    };
    tab.zoom = saved?.zoom || (await computeFitScale(tab));
    state.tabs.push(tab);
    state.activeTabId = tab.id;
    el.docTitle.textContent = tab.name;
    renderTabs();
    await renderPdf();
  } catch (err) {
    toast(`Could not open PDF: ${err.message}`, 2800);
  }
}

// Smooth two-finger pinch-to-zoom ONLY on the PDF viewport (menus stay fixed!)
let pinchStartDist = 0;
let pinchBaseZoom = 1;
let pinchScale = 1;
el.viewport.addEventListener('touchstart', (e) => {
  if (e.touches.length === 2) {
    const tab = getTab();
    if (!tab) return;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy);
    pinchBaseZoom = tab.zoom;
    pinchScale = 1;
  }
}, { passive: true });
el.viewport.addEventListener('touchmove', (e) => {
  if (e.touches.length === 2 && pinchStartDist > 0) {
    e.preventDefault();
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    pinchScale = Math.max(0.4, Math.min(3.0, dist / pinchStartDist));
    el.pagesContainer.style.transform = `scale(${pinchScale})`;
  }
}, { passive: false });
el.viewport.addEventListener('touchend', (e) => {
  if (pinchStartDist > 0 && e.touches.length < 2) {
    const tab = getTab();
    const nextZoom = Math.max(0.35, Math.min(3.5, +(pinchBaseZoom * pinchScale).toFixed(2)));
    pinchStartDist = 0;
    el.pagesContainer.style.transform = '';
    if (tab && Math.abs(nextZoom - tab.zoom) > 0.04) {
      const ratio = nextZoom / tab.zoom;
      tab.scrollTop = el.viewport.scrollTop * ratio;
      tab.zoom = nextZoom;
      renderPdf();
    }
  }
});

// Check for PDFs opened via Android "Open with → Exception PDF"
function checkIncomingAndroidPdf() {
  if (!window.AndroidPdfBridge) return;
  try {
    const raw = window.AndroidPdfBridge.consumePendingPdf();
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed?.base64) return;
    const bin = atob(parsed.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    openPdfBytes(bytes, parsed.name || 'Document.pdf', bytes.byteLength);
  } catch (err) {
    toast('Open error: ' + err.message, 2500);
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
    redrawPageOverlay(tab, p, w.querySelector('canvas.ink-canvas'), w.querySelector('.notes-layer'));
  });
  toast('Undo');
};

// Bookmarks Sheet
function renderBookmarksSheet() {
  const tab = getTab();
  if (!tab) return;
  const cur = getCurrentPage();
  const list = (state.bookmarks[tab.docKey] || []).slice().sort((a, b) => a.page - b.page);
  const existing = list.find((b) => b.page === cur);
  el.bmTitle.textContent = `Bookmarks · Slide ${cur}`;
  el.bmInput.value = existing ? existing.label : '';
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
  el.trSource.value = txt;
  el.trResult.textContent = 'جاري الترجمة...';
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ar&dt=t&q=${encodeURIComponent(txt.slice(0, 4000))}`);
    if (res.ok) {
      const data = await res.json();
      const out = Array.isArray(data?.[0]) ? data[0].map((s) => s?.[0] || '').join('') : '';
      if (out) { el.trResult.textContent = out; return; }
    }
  } catch {}
  try {
    const res2 = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(txt.slice(0, 500))}&langpair=en|ar`);
    const d2 = await res2.json();
    el.trResult.textContent = d2?.responseData?.translatedText || 'تعذر الاتصال بخدمة الترجمة.';
  } catch {
    el.trResult.textContent = 'تعذر الاتصال بخدمة الترجمة.';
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
  if (tab) { tab.zoom = await computeFitScale(tab); renderPdf(); }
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
el.btnZoomOut.onclick = () => {
  const tab = getTab(); if (!tab) return;
  tab.zoom = Math.max(0.35, +(tab.zoom - 0.15).toFixed(2));
  renderPdf();
};
el.btnZoomIn.onclick = () => {
  const tab = getTab(); if (!tab) return;
  tab.zoom = Math.min(3.5, +(tab.zoom + 0.15).toFixed(2));
  renderPdf();
};
el.btnZoomFit.onclick = async () => {
  const tab = getTab(); if (!tab) return;
  tab.zoom = await computeFitScale(tab);
  renderPdf();
};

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
  el.sheetTranslate.classList.remove('hidden');
  if (sel) translateToArabic(sel);
};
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
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    updatePageIndicator();
  });
}, { passive: true });

applyThemeAndTool();
checkIncomingAndroidPdf();
