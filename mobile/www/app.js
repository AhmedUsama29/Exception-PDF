import * as pdfjsLib from './vendor/pdf.mjs';

pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.mjs';

const state = {
  pdfDoc: null,
  docKey: null,
  docName: 'Exception PDF',
  numPages: 0,
  zoom: 1,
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
  fileInput: document.getElementById('file-input'),
  docTitle: document.getElementById('doc-title'),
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

let toastTimer = null;
function toast(msg, ms = 1600) {
  el.toast.textContent = msg;
  el.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.add('hidden'), ms);
}

function applyTheme() {
  el.html.setAttribute('data-theme', state.theme);
  el.viewport.classList.toggle('invert-pages', state.invertPdf);
  el.btnInvert.classList.toggle('active', state.invertPdf);
  el.btnDual.classList.toggle('active', state.dualMode);
  el.pagesContainer.classList.toggle('dual-mode', state.dualMode);
}

function getCurrentPage() {
  const val = parseInt(el.curPage.textContent, 10);
  return Number.isFinite(val) && val > 0 ? val : 1;
}

function updateBookmarkIcon(pageNum = null) {
  if (!state.docKey) return;
  const cur = pageNum || getCurrentPage();
  const list = state.bookmarks[state.docKey] || [];
  const has = list.some((b) => b.page === cur);
  el.btnBookmark.classList.toggle('is-bookmarked', has);
  el.bmOutline.classList.toggle('hidden', has);
  el.bmFilled.classList.toggle('hidden', !has);
}

function updatePageIndicator() {
  if (!state.pdfDoc) return;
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
  if (state.docKey) {
    state.positions[state.docKey] = { scrollTop: Math.round(el.viewport.scrollTop), zoom: state.zoom };
    localStorage.setItem('ex_positions', JSON.stringify(state.positions));
  }
}

function jumpToPage(num) {
  if (!state.pdfDoc) return;
  const target = Math.max(1, Math.min(state.numPages, num));
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${target}"]`);
  if (!w) return;
  const vpRect = el.viewport.getBoundingClientRect();
  el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (w.getBoundingClientRect().top - vpRect.top) - 8);
  updatePageIndicator();
}

async function computeFitScale() {
  if (!state.pdfDoc) return 1;
  const first = await state.pdfDoc.getPage(1);
  const vp = first.getViewport({ scale: 1 });
  const pad = state.dualMode ? 28 : 16;
  const availW = Math.max(240, el.viewport.clientWidth - pad);
  const targetW = state.dualMode ? (availW / 2 - 6) : availW;
  return Math.max(0.3, Math.min(3.5, targetW / vp.width));
}

async function renderPdf() {
  if (!state.pdfDoc) return;
  const gen = ++state.renderGen;
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const keepScroll = el.viewport.scrollTop;

  el.pagesContainer.innerHTML = '';
  el.totPages.textContent = String(state.numPages);
  el.btnZoomFit.textContent = `${Math.round(state.zoom * 100)}%`;

  for (let i = 1; i <= state.numPages; i++) {
    if (gen !== state.renderGen) return;
    const page = await state.pdfDoc.getPage(i);
    const vp = page.getViewport({ scale: state.zoom });

    const wrap = document.createElement('div');
    wrap.className = 'pdf-page-wrapper';
    wrap.dataset.page = String(i);
    wrap.style.width = `${vp.width}px`;
    wrap.style.height = `${vp.height}px`;

    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(vp.width * dpr);
    canvas.height = Math.floor(vp.height * dpr);
    wrap.appendChild(canvas);

    const textLayer = document.createElement('div');
    textLayer.className = 'textLayer';
    textLayer.style.setProperty('--scale-factor', String(state.zoom));
    wrap.appendChild(textLayer);

    const badge = document.createElement('div');
    badge.className = 'page-badge';
    badge.textContent = `${i}`;
    wrap.appendChild(badge);

    el.pagesContainer.appendChild(wrap);

    const ctx = canvas.getContext('2d');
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

  el.viewport.scrollTop = keepScroll;
  updatePageIndicator();
}

async function openPdfBytes(bytes, name, size) {
  try {
    const task = pdfjsLib.getDocument({ data: bytes });
    const doc = await task.promise;
    state.pdfDoc = doc;
    state.numPages = doc.numPages;
    state.docName = name || 'Document.pdf';
    state.docKey = `${state.docName.toLowerCase()}::${size || bytes.byteLength}`;
    el.docTitle.textContent = state.docName;
    el.emptyState.classList.add('hidden');
    el.bottomBar.classList.remove('hidden');

    const saved = state.positions[state.docKey];
    state.zoom = saved?.zoom || (await computeFitScale());
    await renderPdf();
    if (saved?.scrollTop) {
      el.viewport.scrollTop = saved.scrollTop;
      updatePageIndicator();
    }
  } catch (err) {
    toast(`Could not open PDF: ${err.message}`, 2800);
  }
}

function renderBookmarksSheet() {
  if (!state.docKey) return;
  const cur = getCurrentPage();
  const list = (state.bookmarks[state.docKey] || []).slice().sort((a, b) => a.page - b.page);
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
    row.onclick = () => {
      el.sheetBookmarks.classList.add('hidden');
      jumpToPage(bm.page);
    };
    row.querySelector('.bm-del').onclick = (e) => {
      e.stopPropagation();
      state.bookmarks[state.docKey] = (state.bookmarks[state.docKey] || []).filter((x) => x.page !== bm.page);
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
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=ar&dt=t&q=${encodeURIComponent(txt.slice(0, 4000))}`;
    const res = await fetch(url);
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

// Events
el.btnOpen.onclick = () => el.fileInput.click();
el.btnEmptyOpen.onclick = () => el.fileInput.click();
el.fileInput.onchange = async () => {
  const file = el.fileInput.files?.[0];
  if (!file) return;
  const buf = await file.arrayBuffer();
  await openPdfBytes(new Uint8Array(buf), file.name, file.size);
  el.fileInput.value = '';
};

el.btnDual.onclick = async () => {
  state.dualMode = !state.dualMode;
  applyTheme();
  if (state.pdfDoc) {
    state.zoom = await computeFitScale();
    renderPdf();
  }
  toast(state.dualMode ? 'Side-by-Side View' : 'Single Column View');
};

el.btnInvert.onclick = () => {
  state.invertPdf = !state.invertPdf;
  applyTheme();
};

el.btnTheme.onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('ex_theme', state.theme);
  applyTheme();
};

el.btnPrev.onclick = () => jumpToPage(getCurrentPage() - 1);
el.btnNext.onclick = () => jumpToPage(getCurrentPage() + 1);
el.pagePill.onclick = () => {
  if (!state.pdfDoc) return;
  const ans = prompt(`Jump to page (1 - ${state.numPages}):`, String(getCurrentPage()));
  const n = parseInt(ans, 10);
  if (Number.isFinite(n)) jumpToPage(n);
};

el.btnZoomOut.onclick = () => { state.zoom = Math.max(0.35, +(state.zoom - 0.15).toFixed(2)); renderPdf(); };
el.btnZoomIn.onclick = () => { state.zoom = Math.min(3.5, +(state.zoom + 0.15).toFixed(2)); renderPdf(); };
el.btnZoomFit.onclick = async () => { state.zoom = await computeFitScale(); renderPdf(); };

el.btnBookmark.onclick = () => {
  if (!state.pdfDoc) { toast('Open a PDF first'); return; }
  renderBookmarksSheet();
  el.sheetBookmarks.classList.remove('hidden');
};
el.bmClose.onclick = () => el.sheetBookmarks.classList.add('hidden');
el.sheetBookmarks.onclick = (e) => { if (e.target === el.sheetBookmarks) el.sheetBookmarks.classList.add('hidden'); };
el.bmSave.onclick = () => {
  if (!state.docKey) return;
  const cur = getCurrentPage();
  const label = el.bmInput.value.trim() || `Slide ${cur}`;
  const list = (state.bookmarks[state.docKey] || []).filter((b) => b.page !== cur);
  list.push({ page: cur, label });
  state.bookmarks[state.docKey] = list;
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

applyTheme();
