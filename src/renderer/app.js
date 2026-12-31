import * as pdfjsLib from '../../node_modules/pdfjs-dist/build/pdf.mjs';

const IS_SPLIT_MODE = new URLSearchParams(window.location.search).get('split') === '1';
if (IS_SPLIT_MODE) {
  document.body.classList.add('is-split-mode');
  if (!window.api && window.parent && window.parent.api) {
    window.api = window.parent.api;
  }
}

pdfjsLib.GlobalWorkerOptions.workerSrc = '../../node_modules/pdfjs-dist/build/pdf.worker.mjs';

// ===== Constants =====
const PEN_PALETTE = [
  { name: 'Black', color: '#111827' },
  { name: 'Blue', color: '#2563eb' },
  { name: 'Red', color: '#dc2626' },
  { name: 'Green', color: '#16a34a' },
  { name: 'Purple', color: '#9333ea' },
  { name: 'Orange', color: '#ea580c' }
];

const HL_PALETTE = [
  { name: 'Yellow', color: '#facc15' },
  { name: 'Green', color: '#4ade80' },
  { name: 'Pink', color: '#f472b6' },
  { name: 'Cyan', color: '#38bdf8' },
  { name: 'Orange', color: '#fb923c' },
  { name: 'Violet', color: '#c084fc' }
];

const ERASER_PALETTE = [
  { name: 'Red', color: '#ef4444' },
  { name: 'Blue', color: '#3b82f6' },
  { name: 'Purple', color: '#8b5cf6' },
  { name: 'Green', color: '#10b981' },
  { name: 'Orange', color: '#f97316' },
  { name: 'Slate', color: '#475569' }
];

const TEXT_PALETTE = [
  { name: 'Black', color: '#111827' },
  { name: 'Blue', color: '#2563eb' },
  { name: 'Red', color: '#dc2626' },
  { name: 'Green', color: '#16a34a' },
  { name: 'Purple', color: '#9333ea' },
  { name: 'White', color: '#f9fafb' }
];

const GROUP_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

const SHORTCUT_DEFS = [
  { id: 'scroll', label: 'Scroll / Hand Mode', defaultKey: 'h' },
  { id: 'pen', label: 'Pen (Current Color)', defaultKey: 'p' },
  { id: 'pen_black', label: 'Pen · Black', defaultKey: '1', dot: '#111827' },
  { id: 'pen_blue', label: 'Pen · Blue', defaultKey: '2', dot: '#2563eb' },
  { id: 'pen_red', label: 'Pen · Red', defaultKey: '3', dot: '#dc2626' },
  { id: 'pen_green', label: 'Pen · Green', defaultKey: '4', dot: '#16a34a' },
  { id: 'highlighter', label: 'Highlighter (Current Color)', defaultKey: 'l' },
  { id: 'hl_yellow', label: 'Highlighter · Yellow', defaultKey: '5', dot: '#facc15' },
  { id: 'hl_green', label: 'Highlighter · Green', defaultKey: '6', dot: '#4ade80' },
  { id: 'hl_pink', label: 'Highlighter · Pink', defaultKey: '7', dot: '#f472b6' },
  { id: 'eraser', label: 'Eraser', defaultKey: 'e' },
  { id: 'text', label: 'Text Tool', defaultKey: 't' },
  { id: 'snip', label: 'Snip Area to Note Page', defaultKey: 's' },
  { id: 'laser', label: 'Laser Pointer', defaultKey: '' },
  { id: 'add_note_page', label: 'Add Blank Note Page', defaultKey: 'n' },
  { id: 'zoom_in', label: 'Zoom In', defaultKey: 'ctrl+=' },
  { id: 'zoom_out', label: 'Zoom Out', defaultKey: 'ctrl+-' },
  { id: 'zoom_reset', label: 'Reset Zoom (100%)', defaultKey: 'ctrl+0' },
  { id: 'open', label: 'Open PDF', defaultKey: 'ctrl+o' },
  { id: 'save', label: 'Save PDF', defaultKey: 'ctrl+s' },
  { id: 'undo', label: 'Undo', defaultKey: 'ctrl+z' },
  { id: 'redo', label: 'Redo', defaultKey: 'ctrl+y' }
];

function getDefaultShortcuts() {
  const map = {};
  for (const d of SHORTCUT_DEFS) map[d.id] = d.defaultKey;
  return map;
}

// ===== State =====
const state = {
  tabs: [], // { id, path, name, pdfDoc, numPages, zoom, scrollTop, scrollLeft, groupId, annotations, dirty, undoStack, redoStack }
  groups: [], // { id, name, color, collapsed }
  readingPositions: {}, // { [lowercasePath]: { scrollTop, scrollLeft, zoom, updatedAt } }
  bookmarks: {}, // { [lowercasePath]: [{ pageNum, pageKey, label, createdAt }] }
  reminder: { enabled: true, intervalMin: 5, message: 'صلي على النبي', sound: true },
  prayer: { enabled: true },
  activeTabId: null,
  tool: 'scroll', // 'scroll' | 'pen' | 'highlighter' | 'eraser' | 'text' | 'snip'
  penColor: '#2563eb',
  penWidth: 2.5,
  hlColor: '#facc15',
  hlWidth: 18,
  hlOpacity: 0.48,
  eraserColor: '#ef4444',
  eraserSize: 18,
  laserSize: 15,
  textColor: '#111827',
  textSize: 16,
  noteTemplate: 'blank',
  pendingSnip: null, // { dataUrl, aspect, sourcePageIndex }
  theme: 'dark',
  invertPdf: false,
  tabLayout: 'horizontal', // 'horizontal' | 'vertical'
  verticalTabsWidth: 230,
  fsToolbarPos: 'top', // 'top' | 'left' | 'right'
  shortcuts: getDefaultShortcuts(),
  recordingShortcutId: null
};

// ===== DOM Refs =====
const el = {
  html: document.documentElement,
  tabStrip: document.getElementById('tab-strip'),
  tabsContainer: document.getElementById('tabs-container'),
  btnNewTab: document.getElementById('btn-new-tab'),
  btnToggleVtabs: document.getElementById('btn-toggle-vtabs'),
  btnToggleVtabsMenu: document.getElementById('btn-toggle-vtabs-menu'),
  vtabsMenuLabel: document.getElementById('vtabs-menu-label'),
  btnVtabsHorizontal: document.getElementById('btn-vtabs-horizontal'),
  verticalTabsPane: document.getElementById('vertical-tabs-pane'),
  vtabsSlot: document.getElementById('vtabs-slot'),
  vtabsFooter: document.getElementById('vtabs-footer'),
  vtabsResizer: document.getElementById('vtabs-resizer'),
  vtabsWindowTitle: document.getElementById('vtabs-window-title'),
  winMin: document.getElementById('win-min'),
  winMax: document.getElementById('win-max'),
  winClose: document.getElementById('win-close'),
  btnOpenFile: document.getElementById('btn-open-file'),
  addressInput: document.getElementById('address-input'),
  btnRevealFile: document.getElementById('btn-reveal-file'),
  btnCopyPath: document.getElementById('btn-copy-path'),
  btnSave: document.getElementById('btn-save'),
  btnTimer: document.getElementById('btn-timer'),
  timerBadge: document.getElementById('timer-badge'),
  popoverTimer: document.getElementById('popover-timer'),
  tmClose: document.getElementById('tm-close'),
  tmDisplay: document.getElementById('tm-display'),
  tmCustomMin: document.getElementById('tm-custom-min'),
  tmSetBtn: document.getElementById('tm-set-btn'),
  tmToggleBtn: document.getElementById('tm-toggle-btn'),
  tmResetBtn: document.getElementById('tm-reset-btn'),
  btnReminder: document.getElementById('btn-reminder'),
  popoverReminder: document.getElementById('popover-reminder'),
  rmClose: document.getElementById('rm-close'),
  rmEnabled: document.getElementById('rm-enabled'),
  rmSound: document.getElementById('rm-sound'),
  rmInterval: document.getElementById('rm-interval'),
  rmMessage: document.getElementById('rm-message'),
  rmSaveBtn: document.getElementById('rm-save-btn'),
  rmTestBtn: document.getElementById('rm-test-btn'),
  reminderBanner: document.getElementById('reminder-banner'),
  reminderBannerText: document.getElementById('reminder-banner-text'),
  reminderBannerClose: document.getElementById('reminder-banner-close'),
  btnPrayer: document.getElementById('btn-prayer'),
  popoverPrayer: document.getElementById('popover-prayer'),
  prRefresh: document.getElementById('pr-refresh'),
  prClose: document.getElementById('pr-close'),
  prLocation: document.getElementById('pr-location'),
  prHijri: document.getElementById('pr-hijri'),
  prCountdown: document.getElementById('pr-countdown'),
  prTimesList: document.getElementById('pr-times-list'),
  prEnabled: document.getElementById('pr-enabled'),
  btnCheckUpdate: document.getElementById('btn-check-update'),
  updateBanner: document.getElementById('update-banner'),
  updateBannerText: document.getElementById('update-banner-text'),
  updateNowBtn: document.getElementById('update-now-btn'),
  updateDismissBtn: document.getElementById('update-dismiss-btn'),
  btnMore: document.getElementById('btn-more'),
  popoverMore: document.getElementById('popover-more'),
  btnSplit: document.getElementById('btn-split'),
  splitPane: document.getElementById('split-pane'),
  splitResizer: document.getElementById('split-resizer'),
  splitFrame: document.getElementById('split-frame'),
  splitOpenPdf: document.getElementById('split-open-pdf'),
  splitNewNb: document.getElementById('split-new-nb'),
  splitClose: document.getElementById('split-close'),
  btnTranslate: document.getElementById('btn-translate'),
  popoverTranslate: document.getElementById('popover-translate'),
  trClose: document.getElementById('tr-close'),
  trDir: document.getElementById('tr-dir'),
  trSource: document.getElementById('tr-source'),
  trRun: document.getElementById('tr-run'),
  trCopy: document.getElementById('tr-copy'),
  trResult: document.getElementById('tr-result'),
  selectionActionBar: document.getElementById('selection-action-bar'),
  selCopyBtn: document.getElementById('sel-copy-btn'),
  selHlBtn: document.getElementById('sel-hl-btn'),
  selTranslateBtn: document.getElementById('sel-translate-btn'),
  btnAudio: document.getElementById('btn-audio'),
  popoverAudio: document.getElementById('popover-audio'),
  audioTabApps: document.getElementById('audio-tab-apps'),
  audioTabAmbient: document.getElementById('audio-tab-ambient'),
  audioTabRadio: document.getElementById('audio-tab-radio'),
  audioRefreshBtn: document.getElementById('audio-refresh-btn'),
  audioPanelApps: document.getElementById('audio-panel-apps'),
  audioPanelAmbient: document.getElementById('audio-panel-ambient'),
  audioPanelRadio: document.getElementById('audio-panel-radio'),
  audioAppsList: document.getElementById('audio-apps-list'),
  nowPlayingCard: document.getElementById('now-playing-card'),
  npArt: document.getElementById('np-art'),
  npTitle: document.getElementById('np-title'),
  npArtist: document.getElementById('np-artist'),
  npPos: document.getElementById('np-pos'),
  npDur: document.getElementById('np-dur'),
  npSeek: document.getElementById('np-seek'),
  npPrev: document.getElementById('np-prev'),
  npToggle: document.getElementById('np-toggle'),
  npNext: document.getElementById('np-next'),
  audioChannels: document.getElementById('audio-channels'),
  audioStopAll: document.getElementById('audio-stop-all'),
  btnSaveAs: document.getElementById('btn-save-as'),
  btnPrint: document.getElementById('btn-print'),
  btnShortcuts: document.getElementById('btn-shortcuts'),
  btnInvertPdf: document.getElementById('btn-invert-pdf'),
  btnTheme: document.getElementById('btn-theme'),
  themeIconMoon: document.getElementById('theme-icon-moon'),
  themeIconSun: document.getElementById('theme-icon-sun'),
  btnPrevPage: document.getElementById('btn-prev-page'),
  btnNextPage: document.getElementById('btn-next-page'),
  btnBookmark: document.getElementById('btn-bookmark'),
  btnCopySlide: document.getElementById('btn-copy-slide'),
  bmIconOutline: document.getElementById('bm-icon-outline'),
  bmIconFilled: document.getElementById('bm-icon-filled'),
  bmCount: document.getElementById('bm-count'),
  popoverBookmarks: document.getElementById('popover-bookmarks'),
  bmHeaderTitle: document.getElementById('bm-header-title'),
  bmClose: document.getElementById('bm-close'),
  bmLabelInput: document.getElementById('bm-label-input'),
  bmSaveBtn: document.getElementById('bm-save-btn'),
  bmRemoveBtn: document.getElementById('bm-remove-btn'),
  bmList: document.getElementById('bm-list'),
  pageInput: document.getElementById('page-input'),
  pageCount: document.getElementById('page-count'),
  toolScroll: document.getElementById('tool-scroll'),
  toolPen: document.getElementById('tool-pen'),
  toolHl: document.getElementById('tool-highlighter'),
  toolEraser: document.getElementById('tool-eraser'),
  toolText: document.getElementById('tool-text'),
  toolSnip: document.getElementById('tool-snip'),
  toolLaser: document.getElementById('tool-laser'),
  laserOverlay: document.getElementById('laser-overlay'),
  btnAddNotePage: document.getElementById('btn-add-note-page'),
  btnNoteOptions: document.getElementById('btn-note-options'),
  popoverNote: document.getElementById('popover-note'),
  popoverNewTab: document.getElementById('popover-new-tab'),
  ntImportPdf: document.getElementById('nt-import-pdf'),
  snipActionBar: document.getElementById('snip-action-bar'),
  snipThumb: document.getElementById('snip-thumb'),
  snipToNote: document.getElementById('snip-to-note'),
  snipToNotebook: document.getElementById('snip-to-notebook'),
  snipCopyImg: document.getElementById('snip-copy-img'),
  snipDismiss: document.getElementById('snip-dismiss'),
  penColorDot: document.getElementById('pen-color-dot'),
  hlColorDot: document.getElementById('hl-color-dot'),
  eraserColorDot: document.getElementById('eraser-color-dot'),
  textColorDot: document.getElementById('text-color-dot'),
  btnPenOptions: document.getElementById('btn-pen-options'),
  btnHlOptions: document.getElementById('btn-hl-options'),
  btnEraserOptions: document.getElementById('btn-eraser-options'),
  btnLaserOptions: document.getElementById('btn-laser-options'),
  btnTextOptions: document.getElementById('btn-text-options'),
  popoverPen: document.getElementById('popover-pen'),
  popoverHl: document.getElementById('popover-hl'),
  popoverEraser: document.getElementById('popover-eraser'),
  popoverLaser: document.getElementById('popover-laser'),
  laserSize: document.getElementById('laser-size'),
  laserSizeVal: document.getElementById('laser-size-val'),
  brushResizeHud: document.getElementById('brush-resize-hud'),
  brushResizeCircle: document.getElementById('brush-resize-circle'),
  brushResizeLabel: document.getElementById('brush-resize-label'),
  popoverText: document.getElementById('popover-text'),
  penColors: document.getElementById('pen-colors'),
  hlColors: document.getElementById('hl-colors'),
  eraserColors: document.getElementById('eraser-colors'),
  textColors: document.getElementById('text-colors'),
  penCustomColor: document.getElementById('pen-custom-color'),
  hlCustomColor: document.getElementById('hl-custom-color'),
  eraserCustomColor: document.getElementById('eraser-custom-color'),
  textCustomColor: document.getElementById('text-custom-color'),
  penSize: document.getElementById('pen-size'),
  hlSize: document.getElementById('hl-size'),
  eraserSize: document.getElementById('eraser-size'),
  textSize: document.getElementById('text-size'),
  penSizeVal: document.getElementById('pen-size-val'),
  hlSizeVal: document.getElementById('hl-size-val'),
  hlOpacity: document.getElementById('hl-opacity'),
  hlOpacityVal: document.getElementById('hl-opacity-val'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  btnFullscreenMenu: document.getElementById('btn-fullscreen-menu'),
  btnFsDock: document.getElementById('btn-fs-dock'),
  btnFsHideTb: document.getElementById('btn-fs-hide-tb'),
  btnFsReveal: document.getElementById('btn-fs-reveal'),
  eraserSizeVal: document.getElementById('eraser-size-val'),
  textSizeVal: document.getElementById('text-size-val'),
  eraserCursor: document.getElementById('eraser-cursor'),
  btnUndo: document.getElementById('btn-undo'),
  btnRedo: document.getElementById('btn-redo'),
  btnZoomOut: document.getElementById('btn-zoom-out'),
  btnZoomIn: document.getElementById('btn-zoom-in'),
  zoomInput: document.getElementById('zoom-input'),
  btnFitWidth: document.getElementById('btn-fit-width'),
  btnFitPage: document.getElementById('btn-fit-page'),
  btnZoomReset: document.getElementById('btn-zoom-reset'),
  floatingZoom: document.getElementById('floating-zoom'),
  fzOut: document.getElementById('fz-out'),
  fzVal: document.getElementById('fz-val'),
  fzIn: document.getElementById('fz-in'),
  viewport: document.getElementById('viewport'),
  emptyState: document.getElementById('empty-state'),
  btnEmptyOpen: document.getElementById('btn-empty-open'),
  pagesContainer: document.getElementById('pages-container'),
  statusToast: document.getElementById('status-toast'),
  ctxMenu: document.getElementById('tab-context-menu'),
  groupModal: document.getElementById('group-modal'),
  groupModalTitle: document.getElementById('group-modal-title'),
  groupModalClose: document.getElementById('group-modal-close'),
  groupModalCancel: document.getElementById('group-modal-cancel'),
  groupModalSave: document.getElementById('group-modal-save'),
  groupNameInput: document.getElementById('group-name-input'),
  groupColorPicker: document.getElementById('group-color-picker'),
  shortcutsModal: document.getElementById('shortcuts-modal'),
  closeModal: document.getElementById('close-modal'),
  closeModalX: document.getElementById('close-modal-x'),
  closeModalMsg: document.getElementById('close-modal-msg'),
  closeDiscardBtn: document.getElementById('close-discard-btn'),
  closeKeepBtn: document.getElementById('close-keep-btn'),
  closeSaveBtn: document.getElementById('close-save-btn'),
  shortcutsClose: document.getElementById('shortcuts-close'),
  shortcutsList: document.getElementById('shortcuts-list'),
  shortcutsReset: document.getElementById('shortcuts-reset'),
  shortcutsDone: document.getElementById('shortcuts-done')
};

let toastTimer = null;
let renderGeneration = 0;
let isRenderingTab = false;
let pcPageObserver = null;
const pcActiveRenderTasks = new Map();
const MAX_PC_CANVAS_PIXELS = 8_000_000;

function cancelPcRenderTasks() {
  for (const task of pcActiveRenderTasks.values()) {
    try { task.cancel(); } catch {}
  }
  pcActiveRenderTasks.clear();
  if (pcPageObserver) {
    pcPageObserver.disconnect();
    pcPageObserver = null;
  }
}

function computePcSafeDpr(cssW, cssH) {
  const baseDpr = Math.min(window.devicePixelRatio || 1, 2);
  const area = Math.max(1, cssW * cssH);
  const capDpr = Math.sqrt(MAX_PC_CANVAS_PIXELS / area);
  return Math.max(1, Math.min(baseDpr, capDpr));
}

function showToast(msg, ms = 1500) {
  el.statusToast.textContent = msg;
  el.statusToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.statusToast.classList.add('hidden'), ms);
}

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function getActiveTab() {
  return state.tabs.find((t) => t.id === state.activeTabId) || null;
}

function getPageAnnotations(tab, pageKey) {
  if (!tab.annotations[pageKey]) {
    tab.annotations[pageKey] = { strokes: [], texts: [] };
  }
  return tab.annotations[pageKey];
}

function cloneAnnotations(ann) {
  return JSON.parse(JSON.stringify(ann || {}));
}

function pushUndo(tab) {
  tab.undoStack.push(cloneAnnotations(tab.annotations));
  if (tab.undoStack.length > 60) tab.undoStack.shift();
  tab.redoStack = [];
  tab.dirty = true;
  renderTabs();
}

function doUndo() {
  const tab = getActiveTab();
  if (!tab || !tab.undoStack.length) return;
  tab.redoStack.push(cloneAnnotations(tab.annotations));
  tab.annotations = tab.undoStack.pop();
  tab.dirty = true;
  redrawAllOverlayCanvases(tab);
  renderTabs();
  showToast('Undo');
}

function doRedo() {
  const tab = getActiveTab();
  if (!tab || !tab.redoStack.length) return;
  tab.undoStack.push(cloneAnnotations(tab.annotations));
  tab.annotations = tab.redoStack.pop();
  tab.dirty = true;
  redrawAllOverlayCanvases(tab);
  renderTabs();
  showToast('Redo');
}

// ===== Config Persistence =====
let scrollSaveTimer = null;

function rememberReadingPosition(tab) {
  if (!tab || !tab.path) return;
  const key = tab.path.toLowerCase();
  state.readingPositions[key] = {
    scrollTop: Math.max(0, Math.round(tab.scrollTop || 0)),
    scrollLeft: Math.max(0, Math.round(tab.scrollLeft || 0)),
    zoom: tab.zoom || 1.15,
    updatedAt: Date.now()
  };
  // Keep config compact (most recent 200 PDFs)
  const keys = Object.keys(state.readingPositions);
  if (keys.length > 200) {
    keys
      .sort((a, b) => (state.readingPositions[a].updatedAt || 0) - (state.readingPositions[b].updatedAt || 0))
      .slice(0, keys.length - 200)
      .forEach((k) => delete state.readingPositions[k]);
  }
}

async function saveConfig({ restoreSession = false } = {}) {
  if (IS_SPLIT_MODE) return;
  syncToolToSplit();
  const active = getActiveTab();
  if (active && active.path && el.viewport) {
    active.scrollTop = el.viewport.scrollTop;
    active.scrollLeft = el.viewport.scrollLeft;
  }
  for (const t of state.tabs) {
    if (t.path) rememberReadingPosition(t);
  }
  const openTabsList = restoreSession
    ? state.tabs.filter((t) => t.path).map((t) => ({ path: t.path, groupId: t.groupId || null, zoom: t.zoom }))
    : [];
  const activeGroupIds = new Set(openTabsList.map((t) => t.groupId).filter(Boolean));
  for (const gid of Array.from(activeGroupIds)) {
    let cur = state.groups.find((g) => g.id === gid);
    const seen = new Set();
    while (cur && cur.parentGroupId && !seen.has(cur.parentGroupId)) {
      seen.add(cur.parentGroupId);
      activeGroupIds.add(cur.parentGroupId);
      cur = state.groups.find((g) => g.id === cur.parentGroupId);
    }
  }
  const cfg = {
    theme: state.theme,
    invertPdf: state.invertPdf,
    tabLayout: state.tabLayout,
    verticalTabsWidth: state.verticalTabsWidth,
    fsToolbarPos: state.fsToolbarPos,
    penColor: state.penColor,
    penWidth: state.penWidth,
    hlColor: state.hlColor,
    hlWidth: state.hlWidth,
    hlOpacity: state.hlOpacity,
    eraserColor: state.eraserColor,
    eraserSize: state.eraserSize,
    laserSize: state.laserSize,
    textColor: state.textColor,
    textSize: state.textSize,
    shortcuts: state.shortcuts,
    groups: restoreSession ? state.groups.filter((g) => activeGroupIds.has(g.id)) : [],
    readingPositions: state.readingPositions,
    bookmarks: state.bookmarks,
    reminder: state.reminder,
    prayer: state.prayer,
    restoreSession: !!restoreSession,
    openTabs: openTabsList,
    activePath: restoreSession ? (active?.path || null) : null
  };
  await window.api.saveConfig(cfg);
}

function updateVtabsWindowTitle() {
  if (!el.vtabsWindowTitle) return;
  const tab = getActiveTab();
  el.vtabsWindowTitle.textContent = tab ? tab.name : 'Exception PDF';
}

function applyTabLayout() {
  const isVertical = !IS_SPLIT_MODE && state.tabLayout === 'vertical';
  document.body.classList.toggle('vertical-tabs', isVertical);

  if (el.verticalTabsPane) {
    el.verticalTabsPane.classList.toggle('hidden', !isVertical);
    if (isVertical) {
      el.verticalTabsPane.style.width = `${Math.max(160, Math.min(400, state.verticalTabsWidth || 230))}px`;
    }
  }
  if (el.vtabsResizer) {
    el.vtabsResizer.classList.toggle('hidden', !isVertical);
  }
  if (el.vtabsWindowTitle) {
    el.vtabsWindowTitle.classList.toggle('hidden', !isVertical);
    updateVtabsWindowTitle();
  }
  if (el.btnToggleVtabs) {
    el.btnToggleVtabs.classList.toggle('active', isVertical);
    el.btnToggleVtabs.title = isVertical ? 'Turn off vertical tabs' : 'Turn on vertical tabs';
  }
  if (el.vtabsMenuLabel) {
    el.vtabsMenuLabel.textContent = isVertical ? 'Horizontal Tabs' : 'Vertical Tabs';
  }

  if (el.tabsContainer && el.btnNewTab) {
    if (isVertical && el.vtabsSlot && el.vtabsFooter) {
      if (el.tabsContainer.parentElement !== el.vtabsSlot) {
        el.vtabsSlot.appendChild(el.tabsContainer);
      }
      if (el.btnNewTab.parentElement !== el.vtabsFooter) {
        el.vtabsFooter.appendChild(el.btnNewTab);
      }
    } else if (el.tabStrip && el.vtabsWindowTitle) {
      if (el.tabsContainer.parentElement !== el.tabStrip) {
        el.tabStrip.insertBefore(el.tabsContainer, el.vtabsWindowTitle);
      }
      if (el.btnNewTab.parentElement !== el.tabStrip) {
        el.tabStrip.insertBefore(el.btnNewTab, el.vtabsWindowTitle);
      }
    }
  }
}

function toggleVerticalTabs() {
  state.tabLayout = state.tabLayout === 'vertical' ? 'horizontal' : 'vertical';
  applyTabLayout();
  saveConfig();
}

function syncToolToSplit() {
  if (IS_SPLIT_MODE || !el.splitFrame?.contentWindow || el.splitPane?.classList.contains('hidden')) return;
  el.splitFrame.contentWindow.postMessage({
    type: 'split-sync-tool',
    tool: state.tool,
    penColor: state.penColor,
    penWidth: state.penWidth,
    hlColor: state.hlColor,
    hlWidth: state.hlWidth,
    hlOpacity: state.hlOpacity,
    eraserSize: state.eraserSize,
    laserSize: state.laserSize,
    textColor: state.textColor,
    textSize: state.textSize
  }, '*');
}

function applyTheme() {
  el.html.setAttribute('data-theme', state.theme);
  el.themeIconMoon.classList.toggle('hidden', state.theme !== 'dark');
  el.themeIconSun.classList.toggle('hidden', state.theme === 'dark');
  el.viewport.classList.toggle('invert-pages', state.invertPdf);
  el.btnInvertPdf.classList.toggle('active', state.invertPdf);
  if (!IS_SPLIT_MODE && el.splitFrame?.contentWindow && !el.splitPane?.classList.contains('hidden')) {
    el.splitFrame.contentWindow.postMessage({ type: 'split-set-theme', theme: state.theme, invertPdf: state.invertPdf }, '*');
  }
}

// ===== Tool Management =====
function setTool(nextTool, { toggle = false, silent = false } = {}) {
  if (toggle && state.tool === nextTool && nextTool !== 'scroll') {
    state.tool = 'scroll';
  } else {
    state.tool = nextTool;
  }

  const btns = {
    scroll: el.toolScroll,
    pen: el.toolPen,
    highlighter: el.toolHl,
    eraser: el.toolEraser,
    text: el.toolText,
    snip: el.toolSnip,
    laser: el.toolLaser
  };
  for (const [k, b] of Object.entries(btns)) {
    if (b) b.classList.toggle('active', state.tool === k);
  }

  el.viewport.classList.remove('mode-scroll', 'mode-pen', 'mode-highlighter', 'mode-eraser', 'mode-text', 'mode-snip', 'mode-laser');
  el.viewport.classList.add(`mode-${state.tool}`);
  if (el.laserOverlay) {
    el.laserOverlay.classList.toggle('hidden', state.tool !== 'laser');
    if (state.tool === 'laser') {
      resizeLaserCanvas();
    } else {
      clearLaserOverlay();
    }
  }

  el.penColorDot.style.background = state.penColor;
  el.hlColorDot.style.background = state.hlColor;
  if (el.eraserColorDot) el.eraserColorDot.style.background = state.eraserColor;
  el.textColorDot.style.background = state.textColor;
  updatePenCursor();
  updateHlCursor();
  syncToolToSplit();

  // In Scroll mode let clicks pass through inkCanvas so pasted images can be dragged/resized/deleted;
  // in any drawing/editing tool mode inkCanvas sits on top so you can draw right over snippets!
  const inkPointer = state.tool === 'scroll' ? 'none' : 'auto';
  el.pagesContainer.querySelectorAll('canvas.ink-canvas').forEach((c) => {
    c.style.pointerEvents = inkPointer;
  });

  if (state.tool !== 'eraser') {
    el.eraserCursor.classList.add('hidden');
  }
  if (state.tool !== 'scroll') {
    window.getSelection()?.removeAllRanges();
    el.selectionActionBar?.classList.add('hidden');
  }

  if (!silent) {
    const names = {
      scroll: 'Scroll Mode (Drag to scroll)',
      pen: 'Pen Mode (Scroll locked)',
      highlighter: 'Highlighter Mode (Scroll locked)',
      eraser: 'Eraser Mode (Scroll locked)',
      text: 'Text Mode (Click PDF to add text)',
      snip: 'Snip Mode (Drag over area to copy to note page)',
      laser: 'Laser Pointer (Temporary red trail)'
    };
    showToast(names[state.tool] || state.tool);
  }
}

// ===== Popovers =====
function closePopovers() {
  el.popoverPen.classList.add('hidden');
  el.popoverHl.classList.add('hidden');
  el.popoverEraser.classList.add('hidden');
  el.popoverLaser?.classList.add('hidden');
  el.popoverText.classList.add('hidden');
  el.popoverNote.classList.add('hidden');
  el.popoverNewTab.classList.add('hidden');
  el.popoverAudio.classList.add('hidden');
  el.popoverTranslate?.classList.add('hidden');
  el.popoverBookmarks?.classList.add('hidden');
  el.popoverMore?.classList.add('hidden');
  el.popoverTimer?.classList.add('hidden');
  el.popoverReminder?.classList.add('hidden');
  el.popoverPrayer?.classList.add('hidden');
  if (typeof stopPrayerCountdown === 'function') stopPrayerCountdown();
}

function positionPopover(popover, anchorBtn) {
  const rect = anchorBtn.getBoundingClientRect();
  popover.style.top = `${rect.bottom + 6}px`;
  popover.style.left = `${Math.max(120, Math.min(window.innerWidth - 120, rect.left + rect.width / 2))}px`;
}

function renderPalettes() {
  const buildSwatches = (container, list, current, onPick) => {
    container.innerHTML = '';
    for (const p of list) {
      const b = document.createElement('button');
      b.className = `color-swatch${current.toLowerCase() === p.color.toLowerCase() ? ' selected' : ''}`;
      b.style.background = p.color;
      b.title = p.name;
      b.onclick = () => onPick(p.color);
      container.appendChild(b);
    }
  };

  buildSwatches(el.penColors, PEN_PALETTE, state.penColor, (c) => {
    state.penColor = c;
    el.penColorDot.style.background = c;
    el.penCustomColor.value = c;
    setTool('pen', { silent: true });
    renderPalettes();
    saveConfig();
  });

  buildSwatches(el.hlColors, HL_PALETTE, state.hlColor, (c) => {
    state.hlColor = c;
    el.hlColorDot.style.background = c;
    el.hlCustomColor.value = c;
    setTool('highlighter', { silent: true });
    renderPalettes();
    saveConfig();
  });

  if (el.eraserColors) {
    buildSwatches(el.eraserColors, ERASER_PALETTE, state.eraserColor, (c) => {
      state.eraserColor = c;
      if (el.eraserColorDot) el.eraserColorDot.style.background = c;
      if (el.eraserCustomColor) el.eraserCustomColor.value = c;
      updateEraserCursorStyle();
      setTool('eraser', { silent: true });
      renderPalettes();
      saveConfig();
    });
  }

  buildSwatches(el.textColors, TEXT_PALETTE, state.textColor, (c) => {
    state.textColor = c;
    el.textColorDot.style.background = c;
    el.textCustomColor.value = c;
    setTool('text', { silent: true });
    renderPalettes();
    saveConfig();
  });

  el.penCustomColor.value = state.penColor;
  el.hlCustomColor.value = state.hlColor;
  if (el.eraserCustomColor) el.eraserCustomColor.value = state.eraserColor;
  el.textCustomColor.value = state.textColor;

  el.penSize.value = state.penWidth;
  el.penSizeVal.textContent = `${state.penWidth}px`;
  el.hlSize.value = state.hlWidth;
  el.hlSizeVal.textContent = `${state.hlWidth}px`;
  if (el.hlOpacity) {
    el.hlOpacity.value = state.hlOpacity;
    el.hlOpacityVal.textContent = `${Math.round(state.hlOpacity * 100)}%`;
  }
  updateHlCursor();
  if (el.eraserSize) {
    el.eraserSize.value = state.eraserSize;
    el.eraserSizeVal.textContent = `${state.eraserSize}px`;
  }
  if (el.laserSize) {
    el.laserSize.value = state.laserSize;
    el.laserSizeVal.textContent = `${state.laserSize}px`;
  }
  el.textSize.value = state.textSize;
  el.textSizeVal.textContent = `${state.textSize}px`;
  updateEraserCursorStyle();
}

function hexToRgba(hex, alpha) {
  const clean = (hex || '#ef4444').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function updateEraserCursorStyle() {
  const d = Math.max(8, state.eraserSize * 2);
  el.eraserCursor.style.width = `${d}px`;
  el.eraserCursor.style.height = `${d}px`;
  el.eraserCursor.style.borderColor = state.eraserColor;
  el.eraserCursor.style.background = hexToRgba(state.eraserColor, 0.14);
}

// ===== Tabs & Tab Groups =====
let draggedTabId = null;
let draggedGroupId = null;
let droppedOnTabBar = false;

function getGroupById(id) {
  if (!id) return null;
  return state.groups.find((g) => g.id === id) || null;
}

function isGroupDescendant(candidateId, ancestorId) {
  if (!candidateId || !ancestorId) return false;
  let curId = candidateId;
  const visited = new Set();
  while (curId && !visited.has(curId)) {
    if (curId === ancestorId) return true;
    visited.add(curId);
    const g = getGroupById(curId);
    curId = g ? g.parentGroupId || null : null;
  }
  return false;
}

function getRootGroup(grp) {
  let cur = grp;
  const visited = new Set();
  while (cur && cur.parentGroupId && !visited.has(cur.id)) {
    visited.add(cur.id);
    const parent = getGroupById(cur.parentGroupId);
    if (!parent) break;
    cur = parent;
  }
  return cur;
}

function getImmediateChildGroupFor(parentGroupId, descendantGroupId) {
  let cur = getGroupById(descendantGroupId);
  const visited = new Set();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    if ((cur.parentGroupId || null) === parentGroupId) return cur;
    cur = getGroupById(cur.parentGroupId);
  }
  return null;
}

function getDescendantGroupIds(groupId) {
  const result = new Set([groupId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const g of state.groups) {
      if (g.parentGroupId && result.has(g.parentGroupId) && !result.has(g.id)) {
        result.add(g.id);
        changed = true;
      }
    }
  }
  return result;
}

function getGroupDisplayPath(grp) {
  const parts = [];
  let cur = grp;
  const visited = new Set();
  while (cur && !visited.has(cur.id)) {
    visited.add(cur.id);
    parts.unshift(cur.name);
    cur = getGroupById(cur.parentGroupId);
  }
  return parts.join(' › ');
}

function cleanupEmptyGroups() {
  // Normalize dangling or circular parentGroupId links
  const byId = new Map(state.groups.map((g) => [g.id, g]));
  for (const g of state.groups) {
    if (!g.parentGroupId || !byId.has(g.parentGroupId) || g.parentGroupId === g.id) {
      g.parentGroupId = null;
    }
  }
  for (const g of state.groups) {
    const visited = new Set([g.id]);
    let pId = g.parentGroupId;
    while (pId) {
      if (visited.has(pId)) {
        g.parentGroupId = null;
        break;
      }
      visited.add(pId);
      const p = byId.get(pId);
      pId = p ? p.parentGroupId || null : null;
    }
  }

  // Keep groups that have tabs directly OR contain non-empty child groups
  const used = new Set(state.tabs.map((t) => t.groupId).filter((id) => byId.has(id)));
  for (const id of Array.from(used)) {
    let cur = byId.get(id);
    const visited = new Set();
    while (cur && cur.parentGroupId && !visited.has(cur.parentGroupId)) {
      visited.add(cur.parentGroupId);
      if (byId.has(cur.parentGroupId)) used.add(cur.parentGroupId);
      cur = byId.get(cur.parentGroupId);
    }
  }
  state.groups = state.groups.filter((g) => used.has(g.id));
}

function moveTabRelative(dragTab, targetTab, pos = 'after') {
  const fromIdx = state.tabs.findIndex((t) => t.id === dragTab.id);
  if (fromIdx === -1) return;
  const [moved] = state.tabs.splice(fromIdx, 1);
  const toIdx = state.tabs.findIndex((t) => t.id === targetTab.id);
  if (toIdx === -1) {
    state.tabs.push(moved);
  } else {
    state.tabs.splice(pos === 'before' ? toIdx : toIdx + 1, 0, moved);
  }
}

function getTabDropZone(itemEl, clientX, clientY) {
  const r = itemEl.getBoundingClientRect();
  const isVertical = !IS_SPLIT_MODE && state.tabLayout === 'vertical';
  const frac = isVertical
    ? (clientY - r.top) / Math.max(1, r.height)
    : (clientX - r.left) / Math.max(1, r.width);
  if (frac < 0.28) return 'before';
  if (frac > 0.72) return 'after';
  return 'group';
}

function updateSaveButtonState() {
  if (!el.btnSave) return;
  const tab = getActiveTab();
  const isDirty = !!(tab && tab.dirty);
  el.btnSave.classList.toggle('is-dirty', isDirty);
  el.btnSave.classList.toggle('is-clean', !isDirty);
  el.btnSave.disabled = !isDirty;
  el.btnSave.title = isDirty
    ? 'Save unsaved changes into PDF (Ctrl+S)'
    : 'All changes saved';
}

function clearTabDropIndicators() {
  el.tabsContainer.querySelectorAll('.drop-group-target, .drop-target, .drop-insert-before, .drop-insert-after, .drop-wrap-before, .drop-wrap-after').forEach((node) => {
    node.classList.remove('drop-group-target', 'drop-target', 'drop-insert-before', 'drop-insert-after', 'drop-wrap-before', 'drop-wrap-after');
  });
  const strip = document.getElementById('tab-strip');
  if (strip) strip.classList.remove('drop-ungroup');
  if (el.verticalTabsPane) el.verticalTabsPane.classList.remove('drop-ungroup');
}

function getSplitPair(tab) {
  if (!tab?.splitPairId) return null;
  const members = state.tabs.filter((t) => t.splitPairId === tab.splitPairId);
  if (members.length < 2) {
    for (const m of members) {
      m.splitPairId = null;
      m.splitSide = null;
    }
    return null;
  }
  const left = members.find((t) => t.splitSide === 'left') || members[0];
  const right = members.find((t) => t.id !== left.id) || members[1];
  left.splitSide = 'left';
  right.splitSide = 'right';
  return { pairId: tab.splitPairId, left, right };
}

function unpairSplit(pairId, { toast = null } = {}) {
  if (!pairId) return;
  const members = state.tabs.filter((t) => t.splitPairId === pairId);
  for (const m of members) {
    m.splitPairId = null;
    m.splitSide = null;
  }
  loadedSplitKey = '';
  const active = getActiveTab();
  if (!active || !getSplitPair(active)) {
    const st = el.splitPane?.querySelector('.split-title');
    if (st) st.textContent = 'Split View';
    document.getElementById('split-to-tabs')?.classList.add('hidden');
    el.splitOpenPdf?.classList.remove('hidden');
    el.splitNewNb?.classList.remove('hidden');
    el.splitPane?.classList.add('hidden');
    el.splitResizer?.classList.add('hidden');
    el.btnSplit?.classList.remove('active');
    activeSplitSide = 'left';
    sendToSplit({ type: 'split-clear' });
  }
  renderTabs();
  saveConfig();
  if (toast) showToast(toast);
}

async function pairTabsInSplit(leftTab, rightTab) {
  if (!leftTab || !rightTab || leftTab.id === rightTab.id || IS_SPLIT_MODE) return;
  if (leftTab.splitPairId) unpairSplit(leftTab.splitPairId);
  if (rightTab.splitPairId) unpairSplit(rightTab.splitPairId);

  const pairId = uid();
  leftTab.splitPairId = pairId;
  leftTab.splitSide = 'left';
  rightTab.splitPairId = pairId;
  rightTab.splitSide = 'right';
  rightTab.groupId = leftTab.groupId || null;

  moveTabRelative(rightTab, leftTab, 'after');
  cleanupEmptyGroups();

  state.activeTabId = leftTab.id;
  activeSplitSide = 'left';
  loadedSplitKey = '';
  renderTabs();
  await renderActiveTab();
  syncActiveTabSplitView(leftTab);
  saveConfig();
  showToast(`Split Screen: "${leftTab.name}" + "${rightTab.name}"`);
}

function renderTabOrPair(container, tab, renderedSplitPairs) {
  if (tab.splitPairId) {
    if (renderedSplitPairs.has(tab.splitPairId)) return;
    const pair = getSplitPair(tab);
    if (pair) {
      renderedSplitPairs.add(pair.pairId);
      const wrap = document.createElement('div');
      const isPairActive = state.activeTabId === pair.left.id || state.activeTabId === pair.right.id;
      wrap.className = `split-tab-pair${isPairActive ? ' pair-active' : ''}`;
      wrap.dataset.pairId = pair.pairId;
      wrap.appendChild(createTabEl(pair.left));
      const div = document.createElement('div');
      div.className = 'split-pair-divider';
      wrap.appendChild(div);
      wrap.appendChild(createTabEl(pair.right));
      container.appendChild(wrap);
      return;
    }
  }
  container.appendChild(createTabEl(tab));
}

function renderGroupNode(grp, renderedGroups, renderedSplitPairs, depth = 0) {
  renderedGroups.add(grp.id);

  const grpWrap = document.createElement('div');
  grpWrap.className = `tab-group-wrapper${depth > 0 ? ' is-nested' : ''}`;
  grpWrap.dataset.groupId = grp.id;
  grpWrap.dataset.depth = String(depth);
  grpWrap.style.setProperty('--group-color', grp.color);

  const chip = document.createElement('div');
  chip.className = 'tab-group-chip';
  chip.draggable = true;
  chip.textContent = grp.collapsed ? `${grp.name} ▸` : grp.name;
  chip.title = grp.collapsed
    ? 'Expand group'
    : 'Collapse group (Right-click for options, drag onto another group to nest)';
  chip.onclick = () => {
    grp.collapsed = !grp.collapsed;
    renderTabs();
    saveConfig();
  };
  chip.oncontextmenu = (e) => {
    e.preventDefault();
    e.stopPropagation();
    openGroupContextMenu(e.clientX, e.clientY, grp);
  };

  chip.addEventListener('dragstart', (e) => {
    e.stopPropagation();
    draggedGroupId = grp.id;
    draggedTabId = null;
    droppedOnTabBar = false;
    chip.classList.add('is-dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', `group:${grp.id}`);
  });
  chip.addEventListener('dragend', () => {
    draggedGroupId = null;
    droppedOnTabBar = false;
    chip.classList.remove('is-dragging');
    clearTabDropIndicators();
  });

  // Allow dropping a tab OR another group onto a group chip
  // For groups: center = nest inside, edges (before/after) = wrap both in a new parent group
  chip.addEventListener('dragover', (e) => {
    if (draggedGroupId) {
      if (draggedGroupId === grp.id || isGroupDescendant(grp.id, draggedGroupId)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'move';
      const zone = getTabDropZone(chip, e.clientX, e.clientY);
      const wantBefore = zone === 'before';
      const wantAfter = zone === 'after';
      const wantCenter = zone === 'group';
      if (chip.classList.contains('drop-wrap-before') !== wantBefore) chip.classList.toggle('drop-wrap-before', wantBefore);
      if (chip.classList.contains('drop-wrap-after') !== wantAfter) chip.classList.toggle('drop-wrap-after', wantAfter);
      if (chip.classList.contains('drop-target') !== wantCenter) chip.classList.toggle('drop-target', wantCenter);
      if (grpWrap.classList.contains('drop-target') !== wantCenter) grpWrap.classList.toggle('drop-target', wantCenter);
      return;
    }
    if (!draggedTabId) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (!chip.classList.contains('drop-target')) chip.classList.add('drop-target');
    if (!grpWrap.classList.contains('drop-target')) grpWrap.classList.add('drop-target');
  });
  chip.addEventListener('dragleave', () => {
    chip.classList.remove('drop-target', 'drop-wrap-before', 'drop-wrap-after');
    grpWrap.classList.remove('drop-target', 'drop-wrap-before', 'drop-wrap-after');
  });
  chip.addEventListener('drop', (e) => {
    e.preventDefault();
    e.stopPropagation();
    droppedOnTabBar = true;
    const zone = draggedGroupId ? getTabDropZone(chip, e.clientX, e.clientY) : 'group';
    clearTabDropIndicators();

    if (draggedGroupId) {
      const dragGrp = getGroupById(draggedGroupId);
      if (!dragGrp || dragGrp.id === grp.id || isGroupDescendant(grp.id, dragGrp.id)) return;
      if (zone === 'before' || zone === 'after') {
        openGroupModal({ mode: 'create-parent-pair', groupIds: [grp.id, dragGrp.id] });
      } else {
        if (dragGrp.parentGroupId === grp.id) return;
        dragGrp.parentGroupId = grp.id;
        grp.collapsed = false;
        cleanupEmptyGroups();
        renderTabs();
        saveConfig();
        showToast(`Moved "${dragGrp.name}" into "${grp.name}"`);
      }
      return;
    }

    const dragTab = state.tabs.find((t) => t.id === draggedTabId);
    if (!dragTab || dragTab.groupId === grp.id) return;
    if (dragTab.splitPairId) unpairSplit(dragTab.splitPairId);
    dragTab.groupId = grp.id;
    grp.collapsed = false;
    cleanupEmptyGroups();
    renderTabs();
    saveConfig();
    showToast(`Added to "${grp.name}"`);
  });

  grpWrap.appendChild(chip);

  if (!grp.collapsed) {
    for (const t of state.tabs) {
      if (!t.groupId) continue;
      if (t.groupId === grp.id) {
        renderTabOrPair(grpWrap, t, renderedSplitPairs);
      } else if (isGroupDescendant(t.groupId, grp.id)) {
        const childGrp = getImmediateChildGroupFor(grp.id, t.groupId);
        if (childGrp && !renderedGroups.has(childGrp.id)) {
          grpWrap.appendChild(renderGroupNode(childGrp, renderedGroups, renderedSplitPairs, depth + 1));
        }
      }
    }
  }
  return grpWrap;
}

function renderTabs() {
  el.tabsContainer.innerHTML = '';

  const renderedGroups = new Set();
  const renderedSplitPairs = new Set();

  for (const tab of state.tabs) {
    if (tab.groupId) {
      const grp = getGroupById(tab.groupId);
      if (!grp) {
        tab.groupId = null;
      } else {
        const rootGrp = getRootGroup(grp);
        if (renderedGroups.has(rootGrp.id)) continue;
        el.tabsContainer.appendChild(renderGroupNode(rootGrp, renderedGroups, renderedSplitPairs, 0));
        continue;
      }
    }

    renderTabOrPair(el.tabsContainer, tab, renderedSplitPairs);
  }
  updateSaveButtonState();
  updateVtabsWindowTitle();
}

// Allow dropping a grouped/split-paired tab or nested group onto the empty tab strip / sidebar
(function wireTabStripUngroupDrop() {
  const targets = [document.getElementById('tab-strip'), el.verticalTabsPane].filter(Boolean);
  for (const strip of targets) {
    strip.addEventListener('dragover', (e) => {
      if (!draggedTabId && !draggedGroupId) return;
      if (e.target.closest('.tab-item, .tab-group-chip, #window-controls, #btn-toggle-vtabs')) return;
      if (draggedGroupId) {
        const dragGrp = getGroupById(draggedGroupId);
        if (!dragGrp || !dragGrp.parentGroupId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        strip.classList.add('drop-ungroup');
        return;
      }
      const dragTab = state.tabs.find((t) => t.id === draggedTabId);
      if (!dragTab) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dragTab.groupId || dragTab.splitPairId) strip.classList.add('drop-ungroup');
    });
    strip.addEventListener('dragleave', (e) => {
      if (!strip.contains(e.relatedTarget)) strip.classList.remove('drop-ungroup');
    });
    strip.addEventListener('drop', (e) => {
      if (!draggedTabId && !draggedGroupId) return;
      if (e.target.closest('.tab-item, .tab-group-chip, #window-controls, #btn-toggle-vtabs')) return;
      e.preventDefault();
      droppedOnTabBar = true;
      clearTabDropIndicators();

      if (draggedGroupId) {
        const dragGrp = getGroupById(draggedGroupId);
        if (!dragGrp || !dragGrp.parentGroupId) return;
        dragGrp.parentGroupId = null;
        cleanupEmptyGroups();
        renderTabs();
        saveConfig();
        showToast(`Moved "${dragGrp.name}" to top level`);
        return;
      }

      const dragTab = state.tabs.find((t) => t.id === draggedTabId);
      if (!dragTab) return;
      let msg = null;
      if (dragTab.splitPairId) {
        unpairSplit(dragTab.splitPairId);
        msg = 'Removed from Split Screen';
      }
      const idx = state.tabs.findIndex((t) => t.id === dragTab.id);
      if (idx !== -1) {
        const [moved] = state.tabs.splice(idx, 1);
        state.tabs.push(moved);
      }
      if (dragTab.groupId) {
        dragTab.groupId = null;
        cleanupEmptyGroups();
        msg = msg || 'Removed from group';
      }
      if (msg) showToast(msg);
      renderTabs();
      saveConfig();
    });
  }
})();

function createTabEl(tab) {
  const item = document.createElement('div');
  const pair = tab.splitPairId ? getSplitPair(tab) : null;
  const isPairActive = pair && (state.activeTabId === pair.left.id || state.activeTabId === pair.right.id);
  const isSplitFocused = isPairActive && (
    (tab.splitSide === 'left' && activeSplitSide !== 'right') ||
    (tab.splitSide === 'right' && activeSplitSide === 'right')
  );
  item.className = `tab-item${!pair && tab.id === state.activeTabId ? ' active' : ''}${isSplitFocused ? ' split-focused' : ''}`;
  item.dataset.tabId = tab.id;
  item.title = tab.path;

  const title = document.createElement('span');
  title.className = 'tab-title';
  title.textContent = tab.name;
  item.appendChild(title);

  if (tab.dirty) {
    const dot = document.createElement('span');
    dot.className = 'tab-dirty';
    dot.title = 'Unsaved changes';
    item.appendChild(dot);
  }

  const closeBtn = document.createElement('button');
  closeBtn.className = 'tab-close';
  closeBtn.textContent = '×';
  closeBtn.title = 'Close tab';
  closeBtn.onclick = (e) => {
    e.stopPropagation();
    closeTab(tab.id);
  };
  item.appendChild(closeBtn);

  item.onclick = () => {
    if (item.dataset.justDragged === '1') {
      delete item.dataset.justDragged;
      return;
    }
    switchTab(tab.id);
  };
  item.oncontextmenu = (e) => {
    e.preventDefault();
    openTabContextMenu(e.clientX, e.clientY, tab);
  };

  // Chrome / Brave-style smooth pointer tab dragging:
  // The REAL tab glides under your cursor with NO ghost left behind, while siblings slide aside live!
  item.draggable = false;
  item.addEventListener('pointerdown', (downEv) => {
    if (downEv.button !== 0) return;
    if (downEv.target.closest('.tab-close')) return;

    const startX = downEv.clientX;
    const startY = downEv.clientY;
    const isVertical = !IS_SPLIT_MODE && state.tabLayout === 'vertical';
    const pairWrap = item.closest('.split-tab-pair');
    const pairWrapRect = pairWrap ? pairWrap.getBoundingClientRect() : null;
    let isDragging = false;
    let didReorder = false;
    let originX = startX;
    let originY = startY;
    let lastPtrX = startX;
    let lastPtrY = startY;
    let hoveredChip = null;
    const pointerId = downEv.pointerId;

    const setHoveredChip = (chipEl) => {
      if (hoveredChip === chipEl) return;
      if (hoveredChip) {
        hoveredChip.classList.remove('drop-target');
        hoveredChip.closest('.tab-group-wrapper')?.classList.remove('drop-target');
      }
      hoveredChip = chipEl;
      if (hoveredChip) {
        hoveredChip.classList.add('drop-target');
        hoveredChip.closest('.tab-group-wrapper')?.classList.add('drop-target');
      }
    };

    const getTransformFor = (clientX, clientY, tearingOut) => {
      const dx = clientX - originX;
      const dy = clientY - originY;
      if (tearingOut) return `translate3d(${dx}px, ${dy}px, 0)`;
      return isVertical ? `translate3d(0px, ${dy}px, 0)` : `translate3d(${dx}px, 0px, 0)`;
    };

    const startDrag = () => {
      isDragging = true;
      draggedTabId = tab.id;
      droppedOnTabBar = false;
      item.dataset.dragging = '1';
      item.classList.add('is-chrome-dragging');
      document.body.classList.add('is-dragging-tab');
      if (pairWrap) pairWrap.classList.add('is-unpairing');
      if (el.splitFrame) el.splitFrame.style.pointerEvents = 'none';
      try { item.setPointerCapture(pointerId); } catch (_) {}
    };

    const onMove = (e) => {
      if (e.pointerId !== pointerId) return;
      const moveDist = Math.hypot(e.clientX - startX, e.clientY - startY);
      if (!isDragging) {
        if (moveDist < 5) return;
        startDrag();
      }

      const paneRight = el.verticalTabsPane ? el.verticalTabsPane.getBoundingClientRect().right : 240;
      const outside = isVertical
        ? (e.clientX > paneRight + 48 || e.clientX < -20 || e.clientY < -18 || e.clientY > window.innerHeight + 20)
        : (e.clientY > 68 || e.clientY < -18 || e.clientX < -20 || e.clientX > window.innerWidth + 20);

      // Update Split Screen drop highlight
      let overSplit = false;
      if (el.splitPane && !el.splitPane.classList.contains('hidden')) {
        const sr = el.splitPane.getBoundingClientRect();
        overSplit = e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom;
        el.splitPane.classList.toggle('split-drop-active', overSplit);
      }

      // Apply 1:1 cursor tracking transform FIRST so hit-test below hides the dragged tab
      item.style.pointerEvents = 'none';
      const underEl = document.elementFromPoint(e.clientX, e.clientY);
      const chipEl = !outside && !overSplit ? underEl?.closest('.tab-group-chip') || null : null;
      setHoveredChip(chipEl);

      // Live Chrome/Brave sibling swap while inside the tab strip (works inside groups & across groups!)
      if (!outside && !overSplit && !chipEl && !pairWrap) {
        const moveDelta = isVertical ? (e.clientY - lastPtrY) : (e.clientX - lastPtrX);
        const siblings = Array.from(el.tabsContainer.querySelectorAll('.tab-item'))
          .filter((n) => n !== item && !n.closest('.split-tab-pair'));
        const ptrPos = isVertical ? e.clientY : e.clientX;

        for (const sib of siblings) {
          const sr = sib.getBoundingClientRect();
          const sibMid = isVertical ? (sr.top + sr.height / 2) : (sr.left + sr.width / 2);
          const itemPos = item.compareDocumentPosition(sib);
          const sibIsAfter = !!(itemPos & Node.DOCUMENT_POSITION_FOLLOWING);
          const sibIsBefore = !!(itemPos & Node.DOCUMENT_POSITION_PRECEDING);

          const shouldMoveAfter = sibIsAfter && moveDelta > 0 && ptrPos > sibMid;
          const shouldMoveBefore = sibIsBefore && moveDelta < 0 && ptrPos < sibMid;
          if (!shouldMoveAfter && !shouldMoveBefore) continue;

          // Measure BEFORE (FLIP: First)
          const animSibs = siblings.map((s) => ({ el: s, rect: s.getBoundingClientRect() }));
          const oldItemRect = item.getBoundingClientRect();
          const oldTx = e.clientX - originX;
          const oldTy = e.clientY - originY;

          // Insert dragged tab into its new real DOM slot (zero ghost left behind!)
          const refNode = shouldMoveBefore ? sib : sib.nextSibling;
          sib.parentNode.insertBefore(item, refNode);
          didReorder = true;

          // Measure dragged tab's new un-transformed layout box so it stays locked under cursor
          const newItemRectRaw = item.getBoundingClientRect();
          const rawNewLeft = newItemRectRaw.left - (isVertical ? 0 : oldTx);
          const rawNewTop = newItemRectRaw.top - (isVertical ? oldTy : 0);
          const rawOldLeft = oldItemRect.left - (isVertical ? 0 : oldTx);
          const rawOldTop = oldItemRect.top - (isVertical ? oldTy : 0);
          originX += (rawNewLeft - rawOldLeft);
          originY += (rawNewTop - rawOldTop);

          // Smoothly slide displaced sibling(s) into their new slots (FLIP: Last, Invert, Play)
          for (const entry of animSibs) {
            const nr = entry.el.getBoundingClientRect();
            const sdx = entry.rect.left - nr.left;
            const sdy = entry.rect.top - nr.top;
            if (Math.abs(sdx) < 0.5 && Math.abs(sdy) < 0.5) continue;
            entry.el.style.transition = 'none';
            entry.el.style.transform = `translate3d(${sdx}px, ${sdy}px, 0)`;
            requestAnimationFrame(() => {
              entry.el.style.transition = 'transform 170ms cubic-bezier(0.22, 1, 0.36, 1)';
              entry.el.style.transform = 'translate3d(0, 0, 0)';
              setTimeout(() => {
                if (entry.el.style.transform === 'translate3d(0px, 0px, 0px)' || entry.el.style.transform === 'translate3d(0, 0, 0)') {
                  entry.el.style.transform = '';
                  entry.el.style.transition = '';
                }
              }, 190);
            });
          }
          break;
        }
      }

      lastPtrX = e.clientX;
      lastPtrY = e.clientY;
      item.style.transform = getTransformFor(e.clientX, e.clientY, outside || overSplit);
    };

    const cleanupDrag = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      try { item.releasePointerCapture(pointerId); } catch (_) {}
      setHoveredChip(null);
      item.style.pointerEvents = '';
      item.style.transform = '';
      delete item.dataset.dragging;
      item.classList.remove('is-chrome-dragging', 'is-dragging', 'is-drag-preview');
      document.body.classList.remove('is-dragging-tab');
      document.querySelectorAll('.split-tab-pair.is-unpairing').forEach((n) => n.classList.remove('is-unpairing'));
      if (el.splitFrame) el.splitFrame.style.pointerEvents = '';
      el.splitPane?.classList.remove('split-drop-active');
      clearTabDropIndicators();
      draggedTabId = null;
      droppedOnTabBar = false;
    };

    const onUp = async (e) => {
      if (e.pointerId !== pointerId) return;
      const wasDragging = isDragging;
      const targetChip = hoveredChip;
      cleanupDrag();
      if (!wasDragging) return;

      item.dataset.justDragged = '1';
      setTimeout(() => { delete item.dataset.justDragged; }, 60);

      // 1. Dropped over Split Screen pane -> pair it there!
      if (el.splitPane && !el.splitPane.classList.contains('hidden')) {
        const sr = el.splitPane.getBoundingClientRect();
        if (e.clientX >= sr.left && e.clientX <= sr.right && e.clientY >= sr.top && e.clientY <= sr.bottom) {
          await moveTabIntoSplit(tab);
          return;
        }
      }

      // 2. Dropped directly onto a group chip -> add tab to that group!
      if (targetChip) {
        const grpId = targetChip.closest('.tab-group-wrapper')?.dataset.groupId || null;
        const grp = grpId ? getGroupById(grpId) : null;
        if (grp && tab.groupId !== grp.id) {
          if (tab.splitPairId) unpairSplit(tab.splitPairId);
          tab.groupId = grp.id;
          grp.collapsed = false;
          cleanupEmptyGroups();
          renderTabs();
          saveConfig();
          showToast(`Added to "${grp.name}"`);
          return;
        }
      }

      // 3. Check if dragged outside the tab bar / sidebar
      const paneRight = el.verticalTabsPane ? el.verticalTabsPane.getBoundingClientRect().right : 240;
      const droppedOutside = isVertical
        ? (e.clientX > paneRight + 48 || e.clientX < -20 || e.clientY < -18 || e.clientY > window.innerHeight + 20)
        : (e.clientY > 68 || e.clientY < -18 || e.clientX < -20 || e.clientX > window.innerWidth + 20);

      // 4. Split-paired tab dragged out of its pair pill within the tab bar -> unpair!
      if (!droppedOutside && tab.splitPairId && pairWrapRect) {
        const outsidePair = isVertical
          ? (e.clientY < pairWrapRect.top - 4 || e.clientY > pairWrapRect.bottom + 4)
          : (e.clientX < pairWrapRect.left - 4 || e.clientX > pairWrapRect.right + 4);
        if (outsidePair) {
          const pair = getSplitPair(tab);
          const partner = pair ? (pair.left.id === tab.id ? pair.right : pair.left) : null;
          unpairSplit(tab.splitPairId, { toast: 'Removed from Split Screen' });
          if (partner) {
            const placeBefore = isVertical ? e.clientY < pairWrapRect.top : e.clientX < pairWrapRect.left;
            moveTabRelative(tab, partner, placeBefore ? 'before' : 'after');
            renderTabs();
            saveConfig();
          }
          return;
        }
      }

      // 5. Dropped inside the tab strip -> commit new order & group from DOM (or ungroup if dropped on empty strip!)
      if (!droppedOutside) {
        if (didReorder) {
          const domItems = Array.from(el.tabsContainer.querySelectorAll('.tab-item'));
          const byId = new Map(state.tabs.map((t) => [t.id, t]));
          const newOrder = [];
          for (const node of domItems) {
            const t = byId.get(node.dataset.tabId);
            if (!t) continue;
            newOrder.push(t);
            byId.delete(t.id);
          }
          for (const rest of byId.values()) newOrder.push(rest);
          state.tabs = newOrder;

          const newGroupId = item.closest('.tab-group-wrapper')?.dataset.groupId || null;
          tab.groupId = newGroupId || null;
          cleanupEmptyGroups();
          renderTabs();
          saveConfig();
          return;
        }
        // If dragged from inside a group out onto empty tab strip space -> remove from group!
        if (tab.groupId) {
          const underDrop = document.elementFromPoint(e.clientX, e.clientY);
          const inGroupWrap = underDrop?.closest('.tab-group-wrapper');
          if (!inGroupWrap) {
            const idx = state.tabs.findIndex((t) => t.id === tab.id);
            if (idx !== -1) {
              const [moved] = state.tabs.splice(idx, 1);
              state.tabs.push(moved);
            }
            tab.groupId = null;
            cleanupEmptyGroups();
            renderTabs();
            saveConfig();
            showToast('Removed from group');
          }
        }
        return;
      }

      // 6. Dropped clearly outside -> attach to another window OR tear out into a new window
      if (tab.splitPairId) unpairSplit(tab.splitPairId);

      const payload = {
        path: tab.path,
        name: tab.name,
        isNotebook: !!tab.isNotebook,
        isNewTab: !!tab.isNewTab,
        zoom: tab.zoom,
        annotations: cloneAnnotations(tab.annotations),
        pagePlan: JSON.parse(JSON.stringify(tab.pagePlan || [])),
        dirty: !!tab.dirty,
        screenX: e.screenX,
        screenY: e.screenY
      };

      const attachRes = await window.api.tryAttachTab?.(payload);
      if (attachRes?.attached) {
        const idx = state.tabs.findIndex((t) => t.id === tab.id);
        if (idx !== -1) state.tabs.splice(idx, 1);
        cleanupEmptyGroups();
        if (state.tabs.length === 0) {
          window.api.forceClose();
          return;
        }
        if (state.activeTabId === tab.id) {
          state.activeTabId = state.tabs[Math.min(idx, state.tabs.length - 1)]?.id || null;
        }
        renderTabs();
        await renderActiveTab();
        saveConfig();
        return;
      }

      if (state.tabs.length < 2) {
        renderTabs();
        return;
      }
      await window.api.detachTab(payload);

      const idx = state.tabs.findIndex((t) => t.id === tab.id);
      if (idx !== -1) {
        state.tabs.splice(idx, 1);
        cleanupEmptyGroups();
        if (state.activeTabId === tab.id) {
          state.activeTabId = state.tabs[Math.min(idx, state.tabs.length - 1)]?.id || null;
        }
        renderTabs();
        await renderActiveTab();
        saveConfig();
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  });
  return item;
}

function hideContextMenu() {
  el.ctxMenu.classList.add('hidden');
}

function addCtxItem(label, onClick, { danger = false, dotColor = null } = {}) {
  const b = document.createElement('button');
  b.className = `ctx-item${danger ? ' danger' : ''}`;
  if (dotColor) {
    const dot = document.createElement('span');
    dot.className = 'ctx-dot';
    dot.style.background = dotColor;
    b.appendChild(dot);
  }
  b.appendChild(document.createTextNode(label));
  b.onclick = () => {
    hideContextMenu();
    onClick();
  };
  el.ctxMenu.appendChild(b);
}

function addCtxSep() {
  const s = document.createElement('div');
  s.className = 'ctx-sep';
  el.ctxMenu.appendChild(s);
}

function showCtxAt(x, y) {
  el.ctxMenu.classList.remove('hidden');
  const maxX = window.innerWidth - 210;
  const maxY = window.innerHeight - 240;
  el.ctxMenu.style.left = `${Math.max(8, Math.min(maxX, x))}px`;
  el.ctxMenu.style.top = `${Math.max(8, Math.min(maxY, y))}px`;
}

function duplicateTab(tab) {
  if (!tab) return;
  if (tab.id === state.activeTabId) {
    tab.scrollTop = el.viewport.scrollTop;
    tab.scrollLeft = el.viewport.scrollLeft;
  }
  const clone = {
    id: uid(),
    path: tab.path,
    sourcePath: tab.sourcePath || null,
    suggestedSavePath: tab.suggestedSavePath || null,
    name: tab.name,
    isNotebook: !!tab.isNotebook,
    pdfDoc: tab.pdfDoc,
    pdfPageCache: tab.pdfPageCache || null,
    numPages: tab.numPages,
    pagePlan: JSON.parse(JSON.stringify(tab.pagePlan || [])),
    zoom: tab.zoom,
    scrollTop: tab.scrollTop || 0,
    scrollLeft: tab.scrollLeft || 0,
    groupId: tab.groupId || null,
    annotations: cloneAnnotations(tab.annotations),
    dirty: !!tab.dirty,
    undoStack: [],
    redoStack: []
  };
  const idx = state.tabs.findIndex((t) => t.id === tab.id);
  state.tabs.splice(idx >= 0 ? idx + 1 : state.tabs.length, 0, clone);
  state.activeTabId = clone.id;
  renderTabs();
  renderActiveTab();
  saveConfig();
  showToast('Tab duplicated');
}

function openTabContextMenu(x, y, tab) {
  el.ctxMenu.innerHTML = '';
  addCtxItem('Duplicate tab', () => duplicateTab(tab));
  addCtxItem('Add tab to new group…', () => openGroupModal({ mode: 'create', tabId: tab.id }));

  if (state.groups.length > 0) {
    for (const g of state.groups) {
      if (g.id === tab.groupId) continue;
      addCtxItem(`Move to "${getGroupDisplayPath(g)}"`, () => {
        tab.groupId = g.id;
        renderTabs();
        saveConfig();
      }, { dotColor: g.color });
    }
  }

  if (tab.groupId) {
    addCtxItem('Remove from group', () => {
      tab.groupId = null;
      cleanupEmptyGroups();
      renderTabs();
      saveConfig();
    });
  }

  addCtxSep();
  if (!IS_SPLIT_MODE && tab.path) {
    addCtxItem('Open in Split Screen', () => openSplitScreen({ pdfPath: tab.path }));
  }
  addCtxItem('Show in Explorer', () => window.api.revealInExplorer(tab.path));
  addCtxItem('Copy file path', () => {
    window.api.copyText(tab.path);
    showToast('Path copied');
  });
  addCtxSep();
  addCtxItem('Close tab', () => closeTab(tab.id));
  if (state.tabs.length > 1) {
    addCtxItem('Close other tabs', () => {
      state.tabs = [tab];
      switchTab(tab.id);
    }, { danger: true });
  }
  showCtxAt(x, y);
}

function openGroupContextMenu(x, y, grp) {
  el.ctxMenu.innerHTML = '';
  addCtxItem('Rename / recolor group…', () => openGroupModal({ mode: 'edit', group: grp }));
  addCtxItem(grp.collapsed ? 'Expand group' : 'Collapse group', () => {
    grp.collapsed = !grp.collapsed;
    renderTabs();
    saveConfig();
  });

  addCtxSep();
  addCtxItem('Wrap in new parent group…', () => openGroupModal({ mode: 'create-parent', group: grp }));

  const validParents = state.groups.filter((g) => g.id !== grp.id && !isGroupDescendant(g.id, grp.id));
  for (const target of validParents) {
    if (target.id === grp.parentGroupId) continue;
    addCtxItem(`Move inside "${getGroupDisplayPath(target)}"`, () => {
      grp.parentGroupId = target.id;
      target.collapsed = false;
      cleanupEmptyGroups();
      renderTabs();
      saveConfig();
      showToast(`Moved "${grp.name}" into "${target.name}"`);
    }, { dotColor: target.color });
  }

  if (grp.parentGroupId) {
    addCtxItem('Remove from parent group', () => {
      grp.parentGroupId = null;
      cleanupEmptyGroups();
      renderTabs();
      saveConfig();
      showToast(`Moved "${grp.name}" to top level`);
    });
  }

  addCtxSep();
  addCtxItem('Ungroup tabs', () => {
    const parentId = grp.parentGroupId || null;
    for (const t of state.tabs) {
      if (t.groupId === grp.id) t.groupId = parentId;
    }
    for (const g of state.groups) {
      if (g.parentGroupId === grp.id) g.parentGroupId = parentId;
    }
    state.groups = state.groups.filter((g) => g.id !== grp.id);
    cleanupEmptyGroups();
    renderTabs();
    saveConfig();
  });
  addCtxItem('Close all tabs in group', () => {
    const groupIds = getDescendantGroupIds(grp.id);
    const remaining = state.tabs.filter((t) => !groupIds.has(t.groupId));
    state.groups = state.groups.filter((g) => !groupIds.has(g.id));
    state.tabs = remaining;
    if (!state.tabs.find((t) => t.id === state.activeTabId)) {
      state.activeTabId = state.tabs[0]?.id || null;
    }
    cleanupEmptyGroups();
    renderTabs();
    renderActiveTab();
    saveConfig();
  }, { danger: true });
  showCtxAt(x, y);
}

// Group Modal
let groupModalCtx = null;
let selectedGroupColor = GROUP_COLORS[0];

function openGroupModal(ctx) {
  groupModalCtx = ctx;
  el.groupModalTitle.textContent = ctx.mode === 'edit'
    ? 'Edit Tab Group'
    : ((ctx.mode === 'create-parent' || ctx.mode === 'create-parent-pair') ? 'New Parent Group' : 'New Tab Group');
  el.groupNameInput.value = ctx.mode === 'edit' ? ctx.group.name : '';
  selectedGroupColor = ctx.mode === 'edit' ? ctx.group.color : GROUP_COLORS[state.groups.length % GROUP_COLORS.length];

  el.groupColorPicker.innerHTML = '';
  for (const c of GROUP_COLORS) {
    const sw = document.createElement('button');
    sw.className = `color-swatch${c === selectedGroupColor ? ' selected' : ''}`;
    sw.style.background = c;
    sw.onclick = () => {
      selectedGroupColor = c;
      for (const node of el.groupColorPicker.children) node.classList.remove('selected');
      sw.classList.add('selected');
    };
    el.groupColorPicker.appendChild(sw);
  }

  el.groupModal.classList.remove('hidden');
  setTimeout(() => {
    el.groupNameInput.focus();
    if (ctx.selectAll) el.groupNameInput.select();
  }, 20);
}

function closeGroupModal() {
  el.groupModal.classList.add('hidden');
  groupModalCtx = null;
}

el.groupModalClose.onclick = closeGroupModal;
el.groupModalCancel.onclick = closeGroupModal;
el.groupModalSave.onclick = () => {
  const name = el.groupNameInput.value.trim() || 'Group';
  if (!groupModalCtx) return;
  if (groupModalCtx.mode === 'edit') {
    groupModalCtx.group.name = name;
    groupModalCtx.group.color = selectedGroupColor;
  } else if (groupModalCtx.mode === 'create-parent' && groupModalCtx.group) {
    const childGrp = groupModalCtx.group;
    const parentGrp = {
      id: uid(),
      name,
      color: selectedGroupColor,
      collapsed: false,
      parentGroupId: childGrp.parentGroupId || null
    };
    state.groups.push(parentGrp);
    childGrp.parentGroupId = parentGrp.id;
    cleanupEmptyGroups();
    showToast(`Created parent group "${parentGrp.name}"`);
  } else if (groupModalCtx.mode === 'create-parent-pair' && Array.isArray(groupModalCtx.groupIds)) {
    const [targetId, dragId] = groupModalCtx.groupIds;
    const targetGrp = getGroupById(targetId);
    const dragGrp = getGroupById(dragId);
    if (targetGrp && dragGrp && targetGrp.id !== dragGrp.id) {
      const parentGrp = {
        id: uid(),
        name,
        color: selectedGroupColor,
        collapsed: false,
        parentGroupId: targetGrp.parentGroupId || null
      };
      state.groups.push(parentGrp);
      targetGrp.parentGroupId = parentGrp.id;
      dragGrp.parentGroupId = parentGrp.id;
      cleanupEmptyGroups();
      showToast(`Grouped "${targetGrp.name}" & "${dragGrp.name}" under "${parentGrp.name}"`);
    }
  } else if (groupModalCtx.mode === 'create-pair' && Array.isArray(groupModalCtx.tabIds)) {
    const grp = { id: uid(), name, color: selectedGroupColor, collapsed: false, parentGroupId: null };
    state.groups.push(grp);
    const [targetId, dragId] = groupModalCtx.tabIds;
    const targetTab = state.tabs.find((t) => t.id === targetId);
    const dragTab = state.tabs.find((t) => t.id === dragId);
    if (targetTab) targetTab.groupId = grp.id;
    if (dragTab) dragTab.groupId = grp.id;
    if (targetTab && dragTab) moveTabRelative(dragTab, targetTab, 'after');
    cleanupEmptyGroups();
    showToast(`Created group "${grp.name}"`);
  } else {
    const grp = { id: uid(), name, color: selectedGroupColor, collapsed: false, parentGroupId: null };
    state.groups.push(grp);
    const tab = state.tabs.find((t) => t.id === groupModalCtx.tabId);
    if (tab) tab.groupId = grp.id;
  }
  closeGroupModal();
  renderTabs();
  saveConfig();
};
el.groupNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') el.groupModalSave.click();
  if (e.key === 'Escape') closeGroupModal();
});

// ===== PDF Loading & Tabs =====
async function openPdfPath(rawPath, { groupId = null, zoom = 1.15, activate = true } = {}) {
  const isWordFile = /\.(docx?)$/i.test(String(rawPath || '').trim());
  let res;
  let suggestedSavePath = null;
  let fromWord = false;

  if (isWordFile) {
    showToast('Converting Word document to PDF…', 4000);
    res = await window.api.convertWordToPdf(rawPath);
    if (!res.ok) {
      showToast(res.error || 'Failed to convert Word file', 3200);
      return null;
    }
    suggestedSavePath = res.suggestedSavePath || null;
    fromWord = true;
  } else {
    // If already open, just focus it (ignore blank Notebooks with empty path)
    const existing = state.tabs.find((t) => t.path && t.path.toLowerCase() === String(rawPath).toLowerCase());
    if (existing) {
      if (activate) switchTab(existing.id);
      return existing;
    }
    res = await window.api.readPdfFile(rawPath);
    if (!res.ok) {
      showToast(res.error || 'Failed to open PDF', 2600);
      return null;
    }
  }

  try {
    const loadingTask = pdfjsLib.getDocument({ data: res.bytes });
    const pdfDoc = await loadingTask.promise;

    // Build pagePlan (either restored from saved metadata or default 1..numPages)
    let pagePlan = Array.isArray(res.pagePlan) && res.pagePlan.length > 0
      ? res.pagePlan
      : Array.from({ length: pdfDoc.numPages }, (_, i) => ({
          type: 'pdf',
          key: `pdf:${i + 1}`,
          pdfPageIndex: i
        }));

    // Migrate old numeric annotation keys ("1", "2") to stable "pdf:1" keys if present
    const annotations = res.annotations || {};
    for (let i = 1; i <= pdfDoc.numPages; i++) {
      const legacy = annotations[String(i)];
      if (legacy && !annotations[`pdf:${i}`]) {
        annotations[`pdf:${i}`] = legacy;
        delete annotations[String(i)];
      }
    }

    const savedPos = res.path ? state.readingPositions[res.path.toLowerCase()] : null;
    const restoredZoom = savedPos?.zoom || zoom;

    const tab = {
      id: uid(),
      path: fromWord ? '' : res.path,
      sourcePath: fromWord ? res.tempPdfPath : null,
      suggestedSavePath,
      name: res.name,
      pdfDoc,
      numPages: pagePlan.length,
      pagePlan,
      zoom: restoredZoom,
      scrollTop: savedPos?.scrollTop || 0,
      scrollLeft: savedPos?.scrollLeft || 0,
      groupId,
      annotations,
      dirty: fromWord || !!res.isDraft,
      undoStack: [],
      redoStack: []
    };

    const replaceIdx = activate ? consumeActiveNewTabIfPresent() : -1;
    if (replaceIdx >= 0) state.tabs.splice(replaceIdx, 0, tab);
    else state.tabs.push(tab);
    if (activate || !state.activeTabId) {
      state.activeTabId = tab.id;
    }
    renderTabs();
    if (activate || state.tabs.length === 1) {
      await renderActiveTab();
    }
    saveConfig();
    return tab;
  } catch (err) {
    showToast(`Invalid PDF: ${err.message}`, 2600);
    return null;
  }
}

async function createNewTab() {
  const tab = {
    id: uid(),
    path: '',
    name: 'New Tab',
    isNewTab: true,
    isNotebook: false,
    pdfDoc: null,
    numPages: 0,
    pagePlan: [],
    zoom: 1.0,
    scrollTop: 0,
    scrollLeft: 0,
    groupId: null,
    annotations: {},
    dirty: false,
    undoStack: [],
    redoStack: []
  };
  state.tabs.push(tab);
  state.activeTabId = tab.id;
  renderTabs();
  await renderActiveTab();
  el.addressInput.value = '';
  el.addressInput.focus();
  return tab;
}

function consumeActiveNewTabIfPresent() {
  const active = getActiveTab();
  if (!active || !active.isNewTab) return -1;
  const idx = state.tabs.findIndex((t) => t.id === active.id);
  if (idx !== -1) state.tabs.splice(idx, 1);
  return idx;
}

async function createNewNotebook(template = 'blank') {
  state.noteTemplate = template;
  const num = state.tabs.filter((t) => t.isNotebook).length + 1;
  const name = `Notebook ${num}`;
  const replaceIdx = consumeActiveNewTabIfPresent();
  const tab = {
    id: uid(),
    path: '',
    name,
    isNotebook: true,
    pdfDoc: null,
    numPages: 1,
    pagePlan: [{
      type: 'blank',
      key: `note:${uid()}`,
      template,
      width: 612,
      height: 792,
      collapsed: false,
      images: []
    }],
    zoom: 1.0,
    scrollTop: 0,
    scrollLeft: 0,
    groupId: null,
    annotations: {},
    dirty: false,
    undoStack: [],
    redoStack: []
  };
  if (replaceIdx >= 0) state.tabs.splice(replaceIdx, 0, tab);
  else state.tabs.push(tab);
  state.activeTabId = tab.id;
  renderTabs();
  await renderActiveTab();
  showToast(`Created ${template} notebook`);
  return tab;
}

async function appendNotebookPage(template = state.noteTemplate) {
  const tab = getActiveTab();
  if (!tab) return;
  const last = tab.pagePlan[tab.pagePlan.length - 1];
  const newItem = {
    type: 'blank',
    key: `note:${uid()}`,
    template,
    width: last?.width || 612,
    height: last?.height || 792,
    collapsed: false,
    images: []
  };
  tab.pagePlan.push(newItem);
  tab.dirty = true;
  renderTabs();
  await renderActiveTab();
  jumpToPage(tab.pagePlan.length);
  showToast(`Added ${template} page`);
}

async function openFileDialog() {
  const paths = await window.api.openFileDialog();
  for (let i = 0; i < paths.length; i++) {
    await openPdfPath(paths[i], { activate: i === paths.length - 1 });
  }
}

function saveCurrentScroll() {
  const tab = getActiveTab();
  if (tab) {
    tab.scrollTop = el.viewport.scrollTop;
    tab.scrollLeft = el.viewport.scrollLeft;
  }
}

async function switchTab(tabId) {
  const targetTab = state.tabs.find((t) => t.id === tabId);
  if (!targetTab) return;

  const targetPair = !IS_SPLIT_MODE ? getSplitPair(targetTab) : null;
  const effectiveLeftId = targetPair ? targetPair.left.id : tabId;
  const desiredSide = targetPair && targetTab.id === targetPair.right.id ? 'right' : 'left';

  // Clicking between the left and right tab of the SAME active split pair just shifts focus!
  if (state.activeTabId === effectiveLeftId) {
    if (!IS_SPLIT_MODE && targetPair) {
      activeSplitSide = desiredSide;
      const focusedTab = desiredSide === 'right' ? targetPair.right : targetPair.left;
      const pct = `${Math.round((focusedTab.zoom || 1) * 100)}%`;
      el.zoomInput.value = pct;
      el.fzVal.textContent = pct;
      syncActiveTabSplitView(targetPair.left);
      renderTabs();
    }
    return;
  }

  stopMomentum();
  saveCurrentScroll();
  // Snapshot latest state of the outgoing tab's Split View partner (if any) before switching
  const prevTab = getActiveTab();
  const prevPair = !IS_SPLIT_MODE ? getSplitPair(prevTab) : null;
  if (!IS_SPLIT_MODE && prevPair && el.splitFrame?.contentWindow && !el.splitPane?.classList.contains('hidden')) {
    el.splitFrame.contentWindow.postMessage({ type: 'split-snapshot-state', ownerTabId: prevPair.right.id }, '*');
  }
  state.activeTabId = effectiveLeftId;
  activeSplitSide = desiredSide;
  renderTabs();
  await renderActiveTab();
  if (!IS_SPLIT_MODE) syncActiveTabSplitView(getActiveTab());
  saveConfig();
}

function releaseTabPdfResources(tab) {
  if (!tab) return;
  if (tab.pdfPageCache?.clear) tab.pdfPageCache.clear();
  if (tab.pdfDoc) {
    const sharedByOther = state.tabs.some((t) => t !== tab && t.pdfDoc === tab.pdfDoc);
    if (!sharedByOther) {
      try { tab.pdfDoc.destroy(); } catch {}
    }
    tab.pdfDoc = null;
  }
}

function finalizeCloseTab(tabId) {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const tab = state.tabs[idx];
  if (tab.id === state.activeTabId) {
    tab.scrollTop = el.viewport.scrollTop;
    tab.scrollLeft = el.viewport.scrollLeft;
  }
  if (!IS_SPLIT_MODE && tab.splitPairId) {
    unpairSplit(tab.splitPairId);
  }
  rememberReadingPosition(tab);
  state.tabs.splice(idx, 1);
  releaseTabPdfResources(tab);
  cleanupEmptyGroups();
  if (state.activeTabId === tabId) {
    state.activeTabId = state.tabs[Math.min(idx, state.tabs.length - 1)]?.id || null;
  }
  renderTabs();
  renderActiveTab();
  if (!IS_SPLIT_MODE) syncActiveTabSplitView(getActiveTab());
  saveConfig();
}

function closeTab(tabId) {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return;
  const tab = state.tabs[idx];
  if (tab.dirty) {
    pendingCloseTabId = tab.id;
    el.closeModalMsg.textContent = `"${tab.name}" has unsaved changes. Would you like to save before closing this tab?`;
    el.closeDiscardBtn.textContent = 'Discard';
    el.closeKeepBtn.textContent = 'Cancel';
    el.closeKeepBtn.classList.remove('hidden');
    el.closeSaveBtn.textContent = 'Save & Close';
    el.closeModal.classList.remove('hidden');
    return;
  }
  finalizeCloseTab(tabId);
}

// ===== Rendering PDF + Annotation Layers =====
async function renderActiveTab({ anchor = null } = {}) {
  const tab = getActiveTab();
  const gen = ++renderGeneration;
  isRenderingTab = true;
  const restoreScrollTop = tab ? (tab.scrollTop || 0) : 0;
  const restoreScrollLeft = tab ? (tab.scrollLeft || 0) : 0;

  if (!tab || tab.isNewTab) {
    cancelPcRenderTasks();
    el.emptyState.classList.remove('hidden');
    el.pagesContainer.innerHTML = '';
    el.addressInput.value = '';
    updateVtabsWindowTitle();
    el.pageInput.value = '0';
    el.pageCount.textContent = '0';
    el.zoomInput.value = '100%';
    el.fzVal.textContent = '100%';
    isRenderingTab = false;
    return;
  }

  el.emptyState.classList.add('hidden');
  el.addressInput.value = tab.path;
  updateVtabsWindowTitle();
  if (IS_SPLIT_MODE && window.parent !== window) {
    window.parent.postMessage({ type: 'split-active-title', name: tab.name, path: tab.path, isNotebook: !!tab.isNotebook }, '*');
  }
  tab.numPages = tab.pagePlan.length;
  el.pageCount.textContent = String(tab.numPages);
  el.zoomInput.value = `${Math.round(tab.zoom * 100)}%`;
  el.fzVal.textContent = `${Math.round(tab.zoom * 100)}%`;

  // Build new DOM off-screen in a DocumentFragment so the current view NEVER blanks or jumps while rendering!
  const frag = document.createDocumentFragment();
  const renderQueue = [];

  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  async function buildPageWrapper(i, planItem, scaleOverride = null) {
    const pageNum = i + 1;
    const pageKey = planItem.key;
    const effectiveScale = scaleOverride ?? tab.zoom;
    let cssW;
    let cssH;
    let pdfPageObj = null;
    let pdfVp = null;

    if (planItem.type === 'pdf') {
      const idx1 = (planItem.pdfPageIndex ?? 0) + 1;
      if (!tab.pdfPageCache) tab.pdfPageCache = new Map();
      pdfPageObj = tab.pdfPageCache.get(idx1);
      if (!pdfPageObj) {
        pdfPageObj = await tab.pdfDoc.getPage(idx1);
        tab.pdfPageCache.set(idx1, pdfPageObj);
      }
      pdfVp = pdfPageObj.getViewport({ scale: effectiveScale });
      cssW = pdfVp.width;
      cssH = pdfVp.height;
    } else {
      cssW = (planItem.width || 612) * effectiveScale;
      cssH = (planItem.height || 792) * effectiveScale;
    }

    const wrapper = document.createElement('div');
    wrapper.className = `pdf-page-wrapper${planItem.type === 'blank' ? ' note-page' : ''}`;
    wrapper.dataset.page = String(pageNum);
    wrapper.dataset.pageKey = pageKey;
    wrapper.dataset.planIndex = String(i);
    wrapper.style.width = `${cssW}px`;
    wrapper.style.height = `${cssH}px`;

    const pdfCanvas = document.createElement('canvas');
    pdfCanvas.className = `pdf-canvas${planItem.type === 'blank' ? ` note-${planItem.template || 'blank'}` : ''}`;
    if (planItem.type === 'pdf') {
      // Lazy-allocated by IntersectionObserver when page nears viewport -> huge RAM & zoom speed win!
      pdfCanvas.width = 0;
      pdfCanvas.height = 0;
    } else {
      const safeDpr = computePcSafeDpr(cssW, cssH);
      pdfCanvas.width = Math.floor(cssW * safeDpr);
      pdfCanvas.height = Math.floor(cssH * safeDpr);
    }
    pdfCanvas.style.width = `${cssW}px`;
    pdfCanvas.style.height = `${cssH}px`;

    const imagesLayer = document.createElement('div');
    imagesLayer.className = 'note-images-layer';

    const pdfTextLayer = planItem.type === 'pdf' ? document.createElement('div') : null;
    if (pdfTextLayer) {
      pdfTextLayer.className = 'textLayer pdf-text-layer';
      pdfTextLayer.style.setProperty('--scale-factor', String(effectiveScale));
    }

    const hlCanvas = document.createElement('canvas');
    hlCanvas.className = 'hl-canvas';
    hlCanvas.dataset.page = String(pageNum);
    hlCanvas.dataset.pageKey = pageKey;
    hlCanvas.width = 0;
    hlCanvas.height = 0;
    hlCanvas.style.width = `${cssW}px`;
    hlCanvas.style.height = `${cssH}px`;

    const inkCanvas = document.createElement('canvas');
    inkCanvas.className = 'ink-canvas';
    inkCanvas.dataset.page = String(pageNum);
    inkCanvas.dataset.pageKey = pageKey;
    inkCanvas.width = 0;
    inkCanvas.height = 0;
    inkCanvas.style.width = `${cssW}px`;
    inkCanvas.style.height = `${cssH}px`;
    inkCanvas.style.pointerEvents = state.tool === 'scroll' ? 'none' : 'auto';

    const textLayer = document.createElement('div');
    textLayer.className = 'text-layer-annotations';
    textLayer.dataset.page = String(pageNum);

    wrapper.appendChild(pdfCanvas);
    if (pdfTextLayer) wrapper.appendChild(pdfTextLayer);
    wrapper.appendChild(imagesLayer);
    wrapper.appendChild(hlCanvas);
    wrapper.appendChild(inkCanvas);
    wrapper.appendChild(textLayer);

    if (planItem.type === 'blank') {
      wrapper.appendChild(buildNotePageToolbar(tab, i, planItem, pdfCanvas));
      renderNoteImages(tab, planItem, imagesLayer, cssW, cssH);
    }

    attachInkEvents(inkCanvas, tab, pageKey, pdfCanvas, i);
    // For blank note pages or pages with existing text notes, render text layer immediately;
    // stroke canvases stay 0x0 until page is rendered on-screen or user draws (huge GPU RAM savings!)
    if (planItem.type === 'blank' || tab.annotations[pageKey]?.texts?.length) {
      redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
    }

    return { wrapper, pdfCanvas, pdfTextLayer, pdfPageObj, pdfVp, inkCanvas, hlCanvas, textLayer, pageKey };
  }

  for (let i = 0; i < tab.pagePlan.length; i++) {
    if (gen !== renderGeneration) return;
    const planItem = tab.pagePlan[i];

    // Group PDF slide with any immediately following Note pages SIDE-BY-SIDE
    if (planItem.type === 'pdf') {
      const row = document.createElement('div');
      row.className = 'pdf-slide-row';

      const attachedNotes = [];
      let lookAhead = i + 1;
      while (lookAhead < tab.pagePlan.length && tab.pagePlan[lookAhead].type === 'blank') {
        attachedNotes.push({ idx: lookAhead, item: tab.pagePlan[lookAhead] });
        lookAhead++;
      }

      const expandedNotes = attachedNotes.filter((n) => !n.item.collapsed);
      const anyCollapsed = attachedNotes.some((n) => n.item.collapsed);

      // Compute smart fit scale so slide + expanded side note ALWAYS fit cleanly inside the viewport width!
      let rowScale = tab.zoom;
      if (expandedNotes.length > 0) {
        const mainPdfPage = await tab.pdfDoc.getPage((planItem.pdfPageIndex ?? 0) + 1);
        const baseVp = mainPdfPage.getViewport({ scale: 1 });
        const totalBaseW = baseVp.width + expandedNotes.reduce((sum, n) => sum + (n.item.width || 612), 0);
        const availW = Math.max(480, el.viewport.clientWidth - 72 - (anyCollapsed ? 42 : 0));
        const fitSideScale = availW / Math.max(1, totalBaseW);
        rowScale = Math.min(tab.zoom, fitSideScale);
      }

      const mainBuilt = await buildPageWrapper(i, planItem, rowScale);
      if (gen !== renderGeneration) return;
      row.appendChild(mainBuilt.wrapper);

      const pendingRender = [mainBuilt];

      if (attachedNotes.length > 0) {
        const allCollapsed = expandedNotes.length === 0;

        for (const n of expandedNotes) {
          row.classList.add('has-expanded-note');
          const noteBuilt = await buildPageWrapper(n.idx, n.item, rowScale);
          if (gen !== renderGeneration) return;
          row.appendChild(noteBuilt.wrapper);
          pendingRender.push(noteBuilt);
        }

        if (anyCollapsed) {
          const tabBtn = document.createElement('button');
          tabBtn.className = 'side-note-tab';
          const countCollapsed = attachedNotes.length - expandedNotes.length;
          tabBtn.title = allCollapsed ? 'Expand Note Page side-by-side' : `Expand ${countCollapsed} hidden Note Page(s)`;
          tabBtn.innerHTML = `<span class="tab-note-badge">▸</span><span>Note${countCollapsed > 1 ? ` (${countCollapsed})` : ''}</span>`;
          tabBtn.onclick = async (e) => {
            e.stopPropagation();
            tab.scrollTop = el.viewport.scrollTop;
            tab.scrollLeft = el.viewport.scrollLeft;
            for (const n of attachedNotes) n.item.collapsed = false;
            await renderActiveTab();
          };
          row.appendChild(tabBtn);
        }
      }

      frag.appendChild(row);
      renderQueue.push(...pendingRender);

      i = lookAhead - 1;
    } else {
      // Orphan note page (e.g. before page 1)
      const built = await buildPageWrapper(i, planItem);
      frag.appendChild(built.wrapper);
    }
  }

  if (gen !== renderGeneration) return;

  // If this is a standalone Notebook tab, show a sleek "+ Add Page" bar right beneath the last page!
  if (tab.isNotebook || tab.pagePlan.every((p) => p.type === 'blank')) {
    const addBar = document.createElement('div');
    addBar.className = 'notebook-add-bar';
    addBar.innerHTML = `<span style="font-size:12px;font-weight:600;">+ Add Page:</span>`;
    ['blank', 'lined', 'grid'].forEach((tpl) => {
      const b = document.createElement('button');
      b.textContent = tpl[0].toUpperCase() + tpl.slice(1);
      b.onclick = () => appendNotebookPage(tpl);
      addBar.appendChild(b);
    });
    frag.appendChild(addBar);
  }

  // Atomic single-frame DOM swap + restore exact scroll anchor so there is ZERO jump!
  cancelPcRenderTasks();
  el.pagesContainer.replaceChildren(frag);
  if (anchor && restoreViewportAnchor(anchor)) {
    // anchored precisely
  } else {
    el.viewport.scrollTop = restoreScrollTop;
    el.viewport.scrollLeft = restoreScrollLeft;
  }
  tab.scrollTop = el.viewport.scrollTop;
  tab.scrollLeft = el.viewport.scrollLeft;
  if (gen === renderGeneration) isRenderingTab = false;
  updateCurrentPageIndicator();

  // Lazy-render visible PDF pages + buffer via IntersectionObserver (5x-10x faster on big PDFs & zoom!)
  const renderMap = new Map();
  for (const b of renderQueue) {
    if (b.pdfPageObj && b.pdfVp) renderMap.set(b.wrapper, b);
  }

  const renderPcItem = async (b) => {
    if (gen !== renderGeneration || b.rendered) return;
    b.rendered = true;
    try {
      const safeDpr = computePcSafeDpr(b.pdfVp.width, b.pdfVp.height);
      b.pdfCanvas.width = Math.floor(b.pdfVp.width * safeDpr);
      b.pdfCanvas.height = Math.floor(b.pdfVp.height * safeDpr);
      const ctx = b.pdfCanvas.getContext('2d');
      ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
      const task = b.pdfPageObj.render({ canvasContext: ctx, viewport: b.pdfVp });
      pcActiveRenderTasks.set(b.wrapper, task);
      await task.promise;
      pcActiveRenderTasks.delete(b.wrapper);

      if (gen === renderGeneration && b.inkCanvas && b.textLayer && tab.annotations[b.pageKey]?.strokes?.length) {
        redrawPageOverlay(tab, b.pageKey, b.inkCanvas, b.textLayer);
      }

      if (b.pdfTextLayer && gen === renderGeneration && typeof pdfjsLib.TextLayer === 'function') {
        try {
          b.pdfTextLayer.innerHTML = '';
          const textLayerTask = new pdfjsLib.TextLayer({
            textContentSource: b.pdfPageObj.streamTextContent(),
            container: b.pdfTextLayer,
            viewport: b.pdfVp
          });
          await textLayerTask.render();
        } catch (err) {
          console.warn('TextLayer render skipped:', err);
        }
      }
    } catch (err) {
      if (err?.name !== 'RenderingCancelledException') {
        b.rendered = false;
      }
    }
  };

  const evictFarPcPage = (item) => {
    if (!item || !item.rendered) return;
    const task = pcActiveRenderTasks.get(item.wrapper);
    if (task) {
      try { task.cancel(); } catch {}
      pcActiveRenderTasks.delete(item.wrapper);
    }
    if (item.pdfCanvas) {
      item.pdfCanvas.width = 0;
      item.pdfCanvas.height = 0;
    }
    if (item.inkCanvas) {
      item.inkCanvas.width = 0;
      item.inkCanvas.height = 0;
    }
    if (item.hlCanvas) {
      item.hlCanvas.width = 0;
      item.hlCanvas.height = 0;
    }
    if (item.pdfTextLayer) {
      item.pdfTextLayer.innerHTML = '';
    }
    item.rendered = false;
  };

  if (renderMap.size > 0) {
    pcPageObserver = new IntersectionObserver((entries) => {
      if (gen !== renderGeneration) return;
      const vpH = el.viewport.clientHeight || window.innerHeight;
      for (const entry of entries) {
        const item = renderMap.get(entry.target);
        if (!item) continue;
        if (entry.isIntersecting) {
          renderPcItem(item);
        } else if (renderMap.size > 16) {
          const r = entry.boundingClientRect;
          const dist = Math.min(Math.abs(r.bottom), Math.abs(r.top - vpH));
          if (dist > 3400) evictFarPcPage(item);
        }
      }
    }, { root: el.viewport, rootMargin: '1100px 0px' });

    const vpRect = el.viewport.getBoundingClientRect();
    for (const [w, item] of renderMap.entries()) {
      pcPageObserver.observe(w);
      const r = w.getBoundingClientRect();
      if (r.bottom >= vpRect.top - 500 && r.top <= vpRect.bottom + 500) {
        renderPcItem(item);
      }
    }
  }
}

function ensurePcCanvasSized(canvas) {
  if (!canvas) return false;
  if (canvas.width > 0 && canvas.height > 0) return true;
  const cssW = parseFloat(canvas.style.width) || 600;
  const cssH = parseFloat(canvas.style.height) || 800;
  const safeDpr = computePcSafeDpr(cssW, cssH);
  canvas.width = Math.max(1, Math.floor(cssW * safeDpr));
  canvas.height = Math.max(1, Math.floor(cssH * safeDpr));
  return true;
}

function redrawAllOverlayCanvases(tab) {
  const wrappers = el.pagesContainer.querySelectorAll('.pdf-page-wrapper');
  wrappers.forEach((w) => {
    const pdfCanvas = w.querySelector('canvas.pdf-canvas');
    // Skip evicted/not-yet-rendered off-screen PDF pages so Undo/Redo stays instant & low-RAM
    if (pdfCanvas && pdfCanvas.width === 0) return;
    const pageKey = w.dataset.pageKey;
    const inkCanvas = w.querySelector('canvas.ink-canvas');
    const textLayer = w.querySelector('.text-layer-annotations');
    if (inkCanvas && textLayer && pageKey) {
      redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
    }
  });
}

function redrawPageOverlay(tab, pageKey, inkCanvas, textLayer) {
  const pageAnn = tab.annotations[pageKey];
  const strokes = pageAnn?.strokes || [];
  let hasPen = false;
  let hasHl = false;
  for (const s of strokes) {
    if (s.tool === 'highlighter') hasHl = true;
    else hasPen = true;
  }

  const hlCanvas = inkCanvas.parentElement?.querySelector('canvas.hl-canvas');
  let ctx = null;
  let hlCtx = null;

  if (hasPen) {
    ensurePcCanvasSized(inkCanvas);
    ctx = inkCanvas.getContext('2d');
    ctx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);
  } else if (inkCanvas.width > 0 || inkCanvas.height > 0) {
    inkCanvas.width = 0;
    inkCanvas.height = 0;
  }

  if (hlCanvas) {
    if (hasHl) {
      ensurePcCanvasSized(hlCanvas);
      hlCtx = hlCanvas.getContext('2d');
      hlCtx.clearRect(0, 0, hlCanvas.width, hlCanvas.height);
    } else if (hlCanvas.width > 0 || hlCanvas.height > 0) {
      hlCanvas.width = 0;
      hlCanvas.height = 0;
    }
  }

  if (strokes.length) {
    for (const s of strokes) {
      if (s.tool === 'highlighter' && hlCtx) {
        drawStrokeOnCanvas(hlCtx, s, hlCanvas.width, hlCanvas.height);
      } else if (ctx) {
        drawStrokeOnCanvas(ctx, s, inkCanvas.width, inkCanvas.height);
      }
    }
  }

  // Rebuild text notes
  textLayer.innerHTML = '';
  const cssW = parseFloat(inkCanvas.style.width) || 600;
  const cssH = parseFloat(inkCanvas.style.height) || 800;

  if (pageAnn?.texts) {
    pageAnn.texts.forEach((t, idx) => {
      const note = document.createElement('div');
      note.className = 'text-note';
      note.setAttribute('dir', 'auto');
      note.style.left = `${t.x * cssW}px`;
      note.style.top = `${t.y * cssH}px`;
      note.style.color = t.color || '#111827';
      note.style.fontSize = `${Math.max(10, (t.fontSizeNorm || 0.022) * cssW)}px`;

      const content = document.createElement('span');
      content.className = 'note-content';
      content.setAttribute('dir', 'auto');
      content.textContent = t.text;
      content.contentEditable = 'true';
      content.spellcheck = false;

      content.addEventListener('pointerdown', (e) => e.stopPropagation());
      content.addEventListener('focus', () => note.classList.add('editing'));
      content.addEventListener('blur', () => {
        note.classList.remove('editing');
        const nextText = content.textContent || '';
        if (!nextText.trim()) {
          pushUndo(tab);
          pageAnn.texts.splice(idx, 1);
          redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
        } else if (nextText !== t.text) {
          pushUndo(tab);
          t.text = nextText;
        }
      });

      const del = document.createElement('button');
      del.className = 'note-del';
      del.textContent = '×';
      del.title = 'Delete text';
      del.addEventListener('pointerdown', (e) => e.stopPropagation());
      del.onclick = (e) => {
        e.stopPropagation();
        pushUndo(tab);
        pageAnn.texts.splice(idx, 1);
        redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
      };

      // Drag text box
      let dragStart = null;
      note.addEventListener('pointerdown', (e) => {
        if (document.activeElement === content || e.target === del) return;
        e.stopPropagation();
        dragStart = { x: e.clientX, y: e.clientY, origX: t.x, origY: t.y };
        note.setPointerCapture(e.pointerId);
      });
      note.addEventListener('pointermove', (e) => {
        if (!dragStart) return;
        const dx = (e.clientX - dragStart.x) / cssW;
        const dy = (e.clientY - dragStart.y) / cssH;
        note.style.left = `${(dragStart.origX + dx) * cssW}px`;
        note.style.top = `${(dragStart.origY + dy) * cssH}px`;
      });
      note.addEventListener('pointerup', (e) => {
        if (!dragStart) return;
        const dx = (e.clientX - dragStart.x) / cssW;
        const dy = (e.clientY - dragStart.y) / cssH;
        if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) {
          pushUndo(tab);
          t.x = Math.max(0, Math.min(0.95, dragStart.origX + dx));
          t.y = Math.max(0, Math.min(0.95, dragStart.origY + dy));
        }
        dragStart = null;
      });

      note.appendChild(content);
      note.appendChild(del);
      textLayer.appendChild(note);
    });
  }
}

function updatePenCursor() {
  const c = state.penColor || '#2563eb';
  const r = Math.max(2.5, Math.min(6, state.penWidth * 0.85));
  const size = Math.ceil(r * 2 + 6);
  const mid = size / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${mid}" cy="${mid}" r="${r + 1}" fill="#ffffff" fill-opacity="0.9"/><circle cx="${mid}" cy="${mid}" r="${r}" fill="${c}"/></svg>`;
  const uri = `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${mid} ${mid}, crosshair`;
  el.viewport.style.setProperty('--pen-cursor', uri);
}

function updateHlCursor() {
  const c = state.hlColor || '#facc15';
  const op = Math.max(0.55, Math.min(0.95, state.hlOpacity || 0.48));
  // Clean minimal Microsoft Edge-style highlighter bar cursor (no bulky marker drawing)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="24" viewBox="0 0 16 24"><rect x="5" y="2" width="6" height="20" rx="2" fill="${c}" fill-opacity="${op}" stroke="#18181b" stroke-opacity="0.55" stroke-width="1"/></svg>`;
  const uri = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 8 12, text`;
  el.viewport.style.setProperty('--hl-cursor', uri);
}

function getSnappedTextLines(wrapper, sx, sy, ex, ey) {
  const textLayer = wrapper?.querySelector('.textLayer');
  if (!textLayer) return [];
  const wr = wrapper.getBoundingClientRect();
  if (!wr.width || !wr.height) return [];

  const px1 = wr.left + Math.min(sx, ex) * wr.width;
  const px2 = wr.left + Math.max(sx, ex) * wr.width;
  const py1 = wr.top + Math.min(sy, ey) * wr.height;
  const py2 = wr.top + Math.max(sy, ey) * wr.height;

  const hits = [];
  const spans = textLayer.querySelectorAll('span');
  for (const sp of spans) {
    if (!sp.textContent || !sp.textContent.trim()) continue;
    const sr = sp.getBoundingClientRect();
    if (sr.width < 2 || sr.height < 2) continue;
    const vMid = (sr.top + sr.bottom) * 0.5;
    if (vMid < py1 - sr.height * 0.45 || vMid > py2 + sr.height * 0.45) continue;
    if (sr.right < px1 || sr.left > px2) continue;
    const left = Math.max(sr.left, px1);
    const right = Math.min(sr.right, px2);
    if (right - left < 3) continue;
    hits.push({ left, right, top: sr.top, bottom: sr.bottom, h: sr.height, cy: vMid });
  }
  if (!hits.length) return [];

  hits.sort((a, b) => a.cy - b.cy || a.left - b.left);
  const lines = [];
  for (const h of hits) {
    const prev = lines[lines.length - 1];
    if (prev && Math.abs(h.cy - prev.cy) <= Math.max(prev.h, h.h) * 0.55) {
      prev.left = Math.min(prev.left, h.left);
      prev.right = Math.max(prev.right, h.right);
      prev.top = Math.min(prev.top, h.top);
      prev.bottom = Math.max(prev.bottom, h.bottom);
      prev.h = prev.bottom - prev.top;
      prev.cy = (prev.top + prev.bottom) * 0.5;
    } else {
      lines.push({ ...h });
    }
  }

  return lines.map((l) => ({
    x1: Math.max(0, (l.left - wr.left) / wr.width),
    x2: Math.min(1, (l.right - wr.left) / wr.width),
    y: Math.max(0, Math.min(1, (l.cy - wr.top) / wr.height)),
    hNorm: Math.max(0.014, (l.h * 1.12) / wr.height),
    wNorm: Math.max(0.014, (l.h * 1.12) / wr.width)
  }));
}

function drawStrokeOnCanvas(ctx, s, w, h) {
  if (!s.points || s.points.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = s.color;
  ctx.fillStyle = s.color;
  const isHl = s.tool === 'highlighter';
  ctx.globalAlpha = isHl ? (s.opacity ?? 0.35) : 1;
  const baseLw = Math.max(0.9, (s.widthNorm || 0.0025) * w);
  const pts = s.points;

  if (pts.length === 1) {
    ctx.beginPath();
    const pr = !isHl && s.hasPressure ? (0.35 + Math.pow(Math.max(0.05, pts[0].p ?? 0.5), 0.72) * 0.9) : 0.85;
    ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(0.5, (baseLw * pr) / 2), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Highlighter: uniform flat-alpha smooth quadratic Bezier curve
  if (isHl) {
    ctx.lineWidth = baseLw;
    ctx.beginPath();
    ctx.moveTo(pts[0].x * w, pts[0].y * h);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x * w, pts[1].y * h);
    } else {
      for (let i = 1; i < pts.length - 1; i++) {
        const midX = ((pts[i].x + pts[i + 1].x) * 0.5) * w;
        const midY = ((pts[i].y + pts[i + 1].y) * 0.5) * h;
        ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, midX, midY);
      }
      const last = pts[pts.length - 1];
      ctx.lineTo(last.x * w, last.y * h);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Pen: Edge/Windows-Ink style smooth variable-width tapered ribbon polygon!
  // 1. Densify stroke with quadratic midpoint curve interpolation so loops are silky smooth
  const dense = [];
  const pushDense = (x, y, p) => {
    const prev = dense[dense.length - 1];
    if (prev) {
      const dist = Math.hypot(x - prev.x, y - prev.y);
      if (dist < 0.35) return;
      dense.push({ x, y, p, s: prev.s + dist });
    } else {
      dense.push({ x, y, p, s: 0 });
    }
  };

  pushDense(pts[0].x * w, pts[0].y * h, pts[0].p ?? 0.5);
  if (pts.length === 2) {
    const p0x = pts[0].x * w;
    const p0y = pts[0].y * h;
    const p1x = pts[1].x * w;
    const p1y = pts[1].y * h;
    const p0 = pts[0].p ?? 0.5;
    const p1 = pts[1].p ?? 0.5;
    for (let k = 1; k <= 4; k++) {
      const t = k / 4;
      pushDense(p0x + (p1x - p0x) * t, p0y + (p1y - p0y) * t, p0 + (p1 - p0) * t);
    }
  } else {
    let prevMidX = pts[0].x * w;
    let prevMidY = pts[0].y * h;
    let prevMidP = pts[0].p ?? 0.5;
    for (let i = 1; i < pts.length - 1; i++) {
      const cx = pts[i].x * w;
      const cy = pts[i].y * h;
      const cp = pts[i].p ?? 0.5;
      const nextMidX = ((pts[i].x + pts[i + 1].x) * 0.5) * w;
      const nextMidY = ((pts[i].y + pts[i + 1].y) * 0.5) * h;
      const nextMidP = (cp + (pts[i + 1].p ?? 0.5)) * 0.5;
      const segDist = Math.hypot(cx - prevMidX, cy - prevMidY) + Math.hypot(nextMidX - cx, nextMidY - cy);
      const steps = Math.max(2, Math.min(8, Math.ceil(segDist / 3.2)));
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const mt = 1 - t;
        const x = mt * mt * prevMidX + 2 * mt * t * cx + t * t * nextMidX;
        const y = mt * mt * prevMidY + 2 * mt * t * cy + t * t * nextMidY;
        const p = mt * mt * prevMidP + 2 * mt * t * cp + t * t * nextMidP;
        pushDense(x, y, p);
      }
      prevMidX = nextMidX;
      prevMidY = nextMidY;
      prevMidP = nextMidP;
    }
    const last = pts[pts.length - 1];
    pushDense(last.x * w, last.y * h, last.p ?? 0.5);
  }

  if (dense.length < 2) {
    ctx.beginPath();
    ctx.arc(pts[0].x * w, pts[0].y * h, Math.max(0.5, baseLw * 0.35), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 2. Smooth pressure along the stroke so nib width transitions feel natural and never jittery
  const totalLen = dense[dense.length - 1].s || 1;
  const smoothP = new Float32Array(dense.length);
  smoothP[0] = dense[0].p;
  for (let i = 1; i < dense.length; i++) {
    smoothP[i] = smoothP[i - 1] * 0.45 + dense[i].p * 0.55;
  }

  // 3. Build tapered left/right normal ribbon outline
  const baseR = baseLw * 0.54;
  const taperIn = Math.min(baseLw * 2.2, totalLen * 0.2);
  const taperOut = Math.min(baseLw * 3.0, totalLen * 0.26);
  const left = new Array(dense.length);
  const right = new Array(dense.length);

  for (let i = 0; i < dense.length; i++) {
    const prev = dense[Math.max(0, i - 1)];
    const next = dense[Math.min(dense.length - 1, i + 1)];
    let dx = next.x - prev.x;
    let dy = next.y - prev.y;
    const mag = Math.hypot(dx, dy) || 1;
    dx /= mag;
    dy /= mag;
    const nx = -dy;
    const ny = dx;

    let pFactor;
    if (s.hasPressure) {
      pFactor = 0.28 + Math.pow(Math.max(0.02, Math.min(1, smoothP[i])), 0.72) * 1.05;
    } else {
      pFactor = 0.88;
    }

    // Subtle graceful tapers at entry & exit (never blunt sausage ends)
    let taper = 1;
    if (taperIn > 0 && dense[i].s < taperIn) {
      const t = dense[i].s / taperIn;
      taper *= 0.36 + 0.64 * Math.sin(t * Math.PI * 0.5);
    }
    const distFromEnd = totalLen - dense[i].s;
    if (taperOut > 0 && distFromEnd < taperOut) {
      const t = Math.max(0, distFromEnd / taperOut);
      taper *= 0.28 + 0.72 * Math.sin(t * Math.PI * 0.5);
    }

    const r = Math.max(0.35, baseR * pFactor * taper);
    left[i] = { x: dense[i].x + nx * r, y: dense[i].y + ny * r, r };
    right[i] = { x: dense[i].x - nx * r, y: dense[i].y - ny * r, r };
  }

  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (let i = 1; i < left.length; i++) {
    ctx.lineTo(left[i].x, left[i].y);
  }
  const endPt = dense[dense.length - 1];
  const startPt = dense[0];
  ctx.arc(endPt.x, endPt.y, left[left.length - 1].r, Math.atan2(left[left.length - 1].y - endPt.y, left[left.length - 1].x - endPt.x), Math.atan2(right[right.length - 1].y - endPt.y, right[right.length - 1].x - endPt.x), true);
  for (let i = right.length - 1; i >= 0; i--) {
    ctx.lineTo(right[i].x, right[i].y);
  }
  ctx.arc(startPt.x, startPt.y, left[0].r, Math.atan2(right[0].y - startPt.y, right[0].x - startPt.x), Math.atan2(left[0].y - startPt.y, left[0].x - startPt.x), true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ===== Hit testing for Eraser =====
function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

function eraseAtPoint(tab, pageKey, nx, ny, inkCanvas, textLayer, eraserState) {
  const pageAnn = tab.annotations[pageKey];
  if (!pageAnn || !pageAnn.strokes.length) return;

  const cssW = parseFloat(inkCanvas.style.width) || 700;
  const hitRadius = Math.max(0.008, state.eraserSize / cssW);
  let removed = false;

  pageAnn.strokes = pageAnn.strokes.filter((s) => {
    const pts = s.points || [];
    if (pts.length === 0) return false;
    const extra = (s.widthNorm || 0.004) * 0.6;
    const effRSq = (hitRadius + extra) ** 2;
    if (pts.length === 1) {
      if ((nx - pts[0].x) ** 2 + (ny - pts[0].y) ** 2 <= effRSq) {
        removed = true;
        return false;
      }
      return true;
    }
    for (let i = 1; i < pts.length; i++) {
      if (pointToSegmentDistSq(nx, ny, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <= effRSq) {
        removed = true;
        return false;
      }
    }
    return true;
  });

  if (removed) {
    if (!eraserState.pushedUndo) {
      eraserState.pushedUndo = true;
      tab.undoStack.push(eraserState.beforeSnapshot);
      if (tab.undoStack.length > 60) tab.undoStack.shift();
      tab.redoStack = [];
      tab.dirty = true;
      renderTabs();
    }
    redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
  }
}

// ===== Note Page Controls & Snipped Images =====
function buildNotePageToolbar(tab, planIndex, planItem, pdfCanvas) {
  const bar = document.createElement('div');
  bar.className = 'note-page-toolbar';

  const label = document.createElement('span');
  label.textContent = 'Note';
  label.style.opacity = '0.75';
  label.style.padding = '0 4px';
  bar.appendChild(label);

  ['blank', 'lined', 'grid'].forEach((tpl) => {
    const b = document.createElement('button');
    b.className = `note-tb-btn${(planItem.template || 'blank') === tpl ? ' active' : ''}`;
    b.textContent = tpl[0].toUpperCase() + tpl.slice(1);
    b.onclick = (e) => {
      e.stopPropagation();
      planItem.template = tpl;
      pdfCanvas.className = `pdf-canvas note-${tpl}`;
      for (const child of bar.querySelectorAll('.note-tb-btn[data-tpl]')) {
        child.classList.toggle('active', child.dataset.tpl === tpl);
      }
      tab.dirty = true;
      renderTabs();
    };
    b.dataset.tpl = tpl;
    bar.appendChild(b);
  });

  if (!tab.isNotebook) {
    const collapseBtn = document.createElement('button');
    collapseBtn.className = 'note-tb-btn';
    collapseBtn.textContent = '‹ Hide';
    collapseBtn.title = 'Collapse note page to the side';
    collapseBtn.onclick = async (e) => {
      e.stopPropagation();
      tab.scrollTop = el.viewport.scrollTop;
      tab.scrollLeft = el.viewport.scrollLeft;
      planItem.collapsed = true;
      await renderActiveTab();
    };
    bar.appendChild(collapseBtn);
  }

  const del = document.createElement('button');
  del.className = 'note-tb-btn del';
  del.textContent = '×';
  del.title = 'Delete this note page';
  del.onclick = async (e) => {
    e.stopPropagation();
    if (!confirm('Delete this note page?')) return;
    tab.scrollTop = el.viewport.scrollTop;
    tab.scrollLeft = el.viewport.scrollLeft;
    delete tab.annotations[planItem.key];
    tab.pagePlan.splice(planIndex, 1);
    tab.dirty = true;
    renderTabs();
    await renderActiveTab();
  };
  bar.appendChild(del);

  return bar;
}

function renderNoteImages(tab, planItem, imagesLayer, cssW, cssH) {
  imagesLayer.innerHTML = '';
  const imgs = Array.isArray(planItem.images) ? planItem.images : [];
  imgs.forEach((imgObj, idx) => {
    const card = document.createElement('div');
    card.className = 'note-image-card';
    card.style.left = `${imgObj.x * cssW}px`;
    card.style.top = `${imgObj.y * cssH}px`;
    card.style.width = `${imgObj.w * cssW}px`;
    card.style.height = `${imgObj.h * cssH}px`;

    const img = document.createElement('img');
    img.src = imgObj.dataUrl;
    card.appendChild(img);

    const del = document.createElement('button');
    del.className = 'note-del';
    del.textContent = '×';
    del.title = 'Remove image';
    del.addEventListener('pointerdown', (e) => e.stopPropagation());
    del.onclick = (e) => {
      e.stopPropagation();
      planItem.images.splice(idx, 1);
      tab.dirty = true;
      renderTabs();
      renderNoteImages(tab, planItem, imagesLayer, cssW, cssH);
    };
    card.appendChild(del);

    const handle = document.createElement('div');
    handle.className = 'img-resize-handle';
    card.appendChild(handle);

    // Drag image card
    let drag = null;
    card.addEventListener('pointerdown', (e) => {
      if (state.tool !== 'scroll' && state.tool !== 'text') return;
      if (e.target === del || e.target === handle) return;
      e.stopPropagation();
      drag = { x: e.clientX, y: e.clientY, ox: imgObj.x, oy: imgObj.y };
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - drag.x) / cssW;
      const dy = (e.clientY - drag.y) / cssH;
      imgObj.x = Math.max(0, Math.min(0.95, drag.ox + dx));
      imgObj.y = Math.max(0, Math.min(0.95, drag.oy + dy));
      card.style.left = `${imgObj.x * cssW}px`;
      card.style.top = `${imgObj.y * cssH}px`;
    });
    card.addEventListener('pointerup', () => {
      if (!drag) return;
      drag = null;
      tab.dirty = true;
      renderTabs();
    });

    // Resize image card
    let resize = null;
    handle.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      resize = { x: e.clientX, y: e.clientY, ow: imgObj.w, oh: imgObj.h, aspect: (imgObj.w * cssW) / Math.max(1, imgObj.h * cssH) };
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener('pointermove', (e) => {
      if (!resize) return;
      const dw = (e.clientX - resize.x) / cssW;
      const nextW = Math.max(0.08, Math.min(0.96, resize.ow + dw));
      const nextH = (nextW * cssW) / resize.aspect / cssH;
      imgObj.w = nextW;
      imgObj.h = Math.max(0.04, Math.min(0.96, nextH));
      card.style.width = `${imgObj.w * cssW}px`;
      card.style.height = `${imgObj.h * cssH}px`;
    });
    handle.addEventListener('pointerup', () => {
      if (!resize) return;
      resize = null;
      tab.dirty = true;
      renderTabs();
    });

    imagesLayer.appendChild(card);
  });
}

async function addNotePageAfterCurrent(template = state.noteTemplate) {
  const tab = getActiveTab();
  if (!tab) return null;
  const curPageNum = parseInt(el.pageInput.value, 10) || 1;
  const insertAt = Math.min(tab.pagePlan.length, Math.max(1, curPageNum));
  tab.scrollTop = el.viewport.scrollTop;
  tab.scrollLeft = el.viewport.scrollLeft;

  // Match height of current slide, with a sleek note-sheet width (75% of slide width)
  let w = 612;
  let h = 792;
  const ref = tab.pagePlan[insertAt - 1];
  if (ref?.type === 'pdf') {
    const p = await tab.pdfDoc.getPage((ref.pdfPageIndex ?? 0) + 1);
    const vp = p.getViewport({ scale: 1 });
    w = Math.max(360, Math.round(vp.width * 0.72));
    h = vp.height;
  } else if (ref) {
    w = ref.width || 612;
    h = ref.height || 792;
  }

  const newItem = {
    type: 'blank',
    key: `note:${uid()}`,
    template,
    width: w,
    height: h,
    collapsed: false,
    images: []
  };

  // Keep current scroll position stable so slide + new side note appear right in front of you
  tab.pagePlan.splice(insertAt, 0, newItem);
  tab.dirty = true;
  renderTabs();
  await renderActiveTab();
  jumpToPage(insertAt);
  showToast(`Added ${template} side note page`);
  return newItem;
}

async function compressImageDataUrl(dataUrl, maxWidth = 1400) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxWidth && dataUrl.length < 1_500_000) {
        resolve({ dataUrl, aspect: img.width / Math.max(1, img.height) });
        return;
      }
      const scale = Math.min(1, maxWidth / Math.max(1, img.width));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * scale));
      c.height = Math.max(1, Math.round(img.height * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve({
        dataUrl: c.toDataURL('image/png'),
        aspect: c.width / Math.max(1, c.height)
      });
    };
    img.onerror = () => resolve({ dataUrl, aspect: 1.5 });
    img.src = dataUrl;
  });
}

async function sendImageToNotePage(rawDataUrl, rawAspect, sourcePlanIndex) {
  const tab = getActiveTab();
  if (!tab) return;

  const { dataUrl, aspect } = await compressImageDataUrl(rawDataUrl);
  const effAspect = aspect || rawAspect || 1.5;

  let afterIdx;
  let targetItem;
  let targetPageNum;
  let existedAsVisible = false;

  // If pasting via Ctrl+V while already viewing a blank Notebook/Note page, paste RIGHT onto it!
  if (sourcePlanIndex == null) {
    const curIdx = Math.max(0, Math.min(tab.pagePlan.length - 1, (parseInt(el.pageInput.value, 10) || 1) - 1));
    if (tab.pagePlan[curIdx]?.type === 'blank') {
      targetItem = tab.pagePlan[curIdx];
      targetPageNum = curIdx + 1;
      afterIdx = curIdx;
      existedAsVisible = !targetItem.collapsed;
    } else {
      afterIdx = curIdx + 1;
      targetItem = tab.pagePlan[afterIdx];
      targetPageNum = afterIdx + 1;
      existedAsVisible = !!(targetItem && targetItem.type === 'blank' && !targetItem.collapsed);
    }
  } else {
    afterIdx = sourcePlanIndex + 1;
    targetItem = tab.pagePlan[afterIdx];
    targetPageNum = afterIdx + 1;
    existedAsVisible = !!(targetItem && targetItem.type === 'blank' && !targetItem.collapsed);
  }

  if (!targetItem || targetItem.type !== 'blank') {
    let w = 612;
    let h = 792;
    const ref = tab.pagePlan[Math.max(0, afterIdx - 1)];
    if (ref?.type === 'pdf' && tab.pdfDoc) {
      const p = await tab.pdfDoc.getPage((ref.pdfPageIndex ?? 0) + 1);
      const vp = p.getViewport({ scale: 1 });
      w = Math.max(360, Math.round(vp.width * 0.72));
      h = vp.height;
    } else if (ref) {
      w = ref.width || 612;
      h = ref.height || 792;
    }
    targetItem = {
      type: 'blank',
      key: `note:${uid()}`,
      template: state.noteTemplate,
      width: w,
      height: h,
      collapsed: false,
      images: []
    };
    tab.pagePlan.splice(afterIdx, 0, targetItem);
    targetPageNum = afterIdx + 1;
    existedAsVisible = false;
  } else {
    targetItem.collapsed = false;
  }

  if (!Array.isArray(targetItem.images)) targetItem.images = [];
  const wNorm = Math.min(0.86, Math.max(0.28, 0.72));
  const hNorm = Math.min(0.7, (wNorm * targetItem.width) / Math.max(0.2, effAspect) / targetItem.height);
  const yOffset = Math.min(0.82 - hNorm, 0.05 + targetItem.images.length * 0.08);

  targetItem.images.push({
    dataUrl,
    x: 0.07,
    y: Math.max(0.04, yOffset),
    w: wNorm,
    h: hNorm
  });

  tab.dirty = true;
  renderTabs();

  // Fast path: if the target Note/Notebook page is ALREADY mounted on screen,
  // update ONLY its images layer — zero full-PDF tear-down, zero freeze!
  if (existedAsVisible) {
    const wrapper = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page-key="${targetItem.key}"]`);
    if (wrapper) {
      const imagesLayer = wrapper.querySelector('.note-images-layer');
      const cssW = parseFloat(wrapper.style.width) || (targetItem.width * tab.zoom);
      const cssH = parseFloat(wrapper.style.height) || (targetItem.height * tab.zoom);
      if (imagesLayer) {
        renderNoteImages(tab, targetItem, imagesLayer, cssW, cssH);
        showToast('Pasted snippet! Drag or resize in Scroll mode');
        return;
      }
    }
  }

  tab.scrollTop = el.viewport.scrollTop;
  tab.scrollLeft = el.viewport.scrollLeft;
  await renderActiveTab();
  jumpToPage(targetPageNum);
  showToast('Added snippet to Note Page');
}

function hideSnipBar() {
  state.pendingSnip = null;
  el.snipActionBar.classList.add('hidden');
}

// ===== Pointer Events for Pen, Highlighter, Eraser, Text, Snip =====
function attachInkEvents(inkCanvas, tab, pageKey, pdfCanvas, planIndex) {
  let activeStroke = null;
  let strokeCacheCanvas = null;
  let strokeRaf = null;
  let eraserState = null;
  let snipState = null;

  const paintActiveStroke = () => {
    strokeRaf = null;
    if (!activeStroke || !strokeCacheCanvas) return;
    const targetCanvas = (activeStroke.tool === 'highlighter' && inkCanvas.parentElement?.querySelector('canvas.hl-canvas')) || inkCanvas;
    const ctx = targetCanvas.getContext('2d');
    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(strokeCacheCanvas, 0, 0);
    drawStrokeOnCanvas(ctx, activeStroke, targetCanvas.width, targetCanvas.height);
  };

  const getNormCoords = (e) => {
    const rect = inkCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
      rectW: rect.width,
      rectH: rect.height
    };
  };

  const isHardwareEraser = (e) => e.pointerType === 'pen' && ((e.buttons & 32) !== 0 || e.button === 5);

  inkCanvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && !isHardwareEraser(e)) return;

    const effectiveTool = isHardwareEraser(e) ? 'eraser' : state.tool;

    // In Scroll mode, let event bubble to viewport smooth-scroll handler!
    if (effectiveTool === 'scroll') return;

    // LOCK SCROLL: stop propagation so viewport NEVER scrolls while using pen/hl/eraser/text/snip
    e.stopPropagation();
    e.preventDefault();

    const { x, y, rectW, rectH } = getNormCoords(e);
    const textLayer = inkCanvas.parentElement.querySelector('.text-layer-annotations');

    if (effectiveTool === 'snip') {
      inkCanvas.setPointerCapture(e.pointerId);
      const box = document.createElement('div');
      box.className = 'snip-rect';
      inkCanvas.parentElement.appendChild(box);
      snipState = { sx: x, sy: y, ex: x, ey: y, box, rectW, rectH };
      return;
    }

    if (effectiveTool === 'text') {
      const pageAnn = getPageAnnotations(tab, pageKey);
      pushUndo(tab);
      pageAnn.texts.push({
        x,
        y,
        text: 'Text',
        color: state.textColor,
        fontSizeNorm: state.textSize / Math.max(rectW, 1)
      });
      redrawPageOverlay(tab, pageKey, inkCanvas, textLayer);
      const lastContent = textLayer.querySelector('.text-note:last-child .note-content');
      if (lastContent) {
        lastContent.focus();
        const range = document.createRange();
        range.selectNodeContents(lastContent);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
      }
      return;
    }

    inkCanvas.setPointerCapture(e.pointerId);

    if (effectiveTool === 'eraser') {
      eraserState = {
        beforeSnapshot: cloneAnnotations(tab.annotations),
        pushedUndo: false
      };
      eraseAtPoint(tab, pageKey, x, y, inkCanvas, textLayer, eraserState);
      return;
    }

    if (effectiveTool === 'pen' || effectiveTool === 'highlighter') {
      const isHl = effectiveTool === 'highlighter';
      const targetCanvas = (isHl && inkCanvas.parentElement?.querySelector('canvas.hl-canvas')) || inkCanvas;
      ensurePcCanvasSized(targetCanvas);
      // Cache all already-committed strokes on THAT layer ONCE before drawing starts -> zero lag!
      strokeCacheCanvas = document.createElement('canvas');
      strokeCacheCanvas.width = targetCanvas.width;
      strokeCacheCanvas.height = targetCanvas.height;
      strokeCacheCanvas.getContext('2d').drawImage(targetCanvas, 0, 0);

      pushUndo(tab);
      const isPen = e.pointerType === 'pen';
      const hasPressure = !isHl && isPen && e.pressure > 0 && Math.abs(e.pressure - 0.5) > 0.02;
      const stroke = {
        tool: effectiveTool,
        color: isHl ? state.hlColor : state.penColor,
        widthNorm: (isHl ? state.hlWidth : state.penWidth) / Math.max(rectW, 1),
        opacity: isHl ? state.hlOpacity : 1,
        hasPressure,
        points: [{ x, y, p: isPen && e.pressure > 0 ? e.pressure : 0.5 }]
      };
      getPageAnnotations(tab, pageKey).strokes.push(stroke);
      activeStroke = stroke;
      if (isHl) {
        activeStroke._hlStartX = x;
        activeStroke._hlStartY = y;
        activeStroke._hlEndX = x;
        activeStroke._hlEndY = y;
        activeStroke._snapped = false;
      }
      paintActiveStroke();
    }
  });

  inkCanvas.addEventListener('pointermove', (e) => {
    const textLayer = inkCanvas.parentElement.querySelector('.text-layer-annotations');
    if (snipState) {
      e.stopPropagation();
      e.preventDefault();
      const { x, y, rectW, rectH } = getNormCoords(e);
      snipState.ex = x;
      snipState.ey = y;
      const lx = Math.min(snipState.sx, x) * rectW;
      const ty = Math.min(snipState.sy, y) * rectH;
      const bw = Math.abs(x - snipState.sx) * rectW;
      const bh = Math.abs(y - snipState.sy) * rectH;
      snipState.box.style.left = `${lx}px`;
      snipState.box.style.top = `${ty}px`;
      snipState.box.style.width = `${bw}px`;
      snipState.box.style.height = `${bh}px`;
      return;
    }
    if (eraserState) {
      e.stopPropagation();
      e.preventDefault();
      const { x, y } = getNormCoords(e);
      eraseAtPoint(tab, pageKey, x, y, inkCanvas, textLayer, eraserState);
      return;
    }
    if (activeStroke) {
      e.stopPropagation();
      e.preventDefault();
      // Drain hardware coalesced samples so Wacom handwriting loops are silky smooth!
      const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
      const list = events && events.length ? events : [e];
      const pts = activeStroke.points;
      let added = false;
      for (const ev of list) {
        const { x, y } = getNormCoords(ev);
        if (activeStroke.tool === 'highlighter') {
          activeStroke._hlEndX = x;
          activeStroke._hlEndY = y;
        }
        const last = pts[pts.length - 1];
        if (!last || (x - last.x) ** 2 + (y - last.y) ** 2 > 0.0000004) {
          const isPen = ev.pointerType === 'pen';
          const pVal = isPen && ev.pressure > 0 ? ev.pressure : 0.5;
          if (activeStroke.tool !== 'highlighter' && isPen && ev.pressure > 0 && Math.abs(ev.pressure - 0.5) > 0.02) {
            activeStroke.hasPressure = true;
          }
          pts.push({ x, y, p: pVal });
          added = true;
        }
      }
      // Smart text-snapping preview when dragging Highlighter over PDF text!
      if (activeStroke.tool === 'highlighter' && inkCanvas.parentElement) {
        const snapped = getSnappedTextLines(
          inkCanvas.parentElement,
          activeStroke._hlStartX,
          activeStroke._hlStartY,
          activeStroke._hlEndX,
          activeStroke._hlEndY
        );
        let preview = inkCanvas.parentElement.querySelector('.hl-snap-preview-layer');
        if (snapped.length > 0) {
          activeStroke._snapped = snapped;
          if (!preview) {
            preview = document.createElement('div');
            preview.className = 'hl-snap-preview-layer';
            inkCanvas.parentElement.appendChild(preview);
          }
          preview.innerHTML = '';
          for (const seg of snapped) {
            const d = document.createElement('div');
            d.className = 'hl-snap-rect';
            d.style.left = `${seg.x1 * 100}%`;
            d.style.width = `${(seg.x2 - seg.x1) * 100}%`;
            d.style.top = `${(seg.y - seg.hNorm * 0.5) * 100}%`;
            d.style.height = `${seg.hNorm * 100}%`;
            d.style.background = activeStroke.color;
            d.style.opacity = String(activeStroke.opacity);
            preview.appendChild(d);
          }
          const hlTarget = inkCanvas.parentElement?.querySelector('canvas.hl-canvas');
          if (strokeCacheCanvas && hlTarget) {
            const ctx = hlTarget.getContext('2d');
            ctx.clearRect(0, 0, hlTarget.width, hlTarget.height);
            ctx.drawImage(strokeCacheCanvas, 0, 0);
          }
          return;
        } else {
          activeStroke._snapped = false;
          if (preview) preview.remove();
        }
      }
      if (added && strokeRaf === null) {
        strokeRaf = requestAnimationFrame(paintActiveStroke);
      }
    }
  });

  const endPointer = (e) => {
    if (snipState) {
      e.stopPropagation();
      const { sx, sy, ex, ey, box } = snipState;
      box.remove();
      snipState = null;

      const x1 = Math.min(sx, ex);
      const y1 = Math.min(sy, ey);
      const nw = Math.abs(ex - sx);
      const nh = Math.abs(ey - sy);
      if (nw < 0.02 || nh < 0.02) return;

      const cx = Math.floor(x1 * pdfCanvas.width);
      const cy = Math.floor(y1 * pdfCanvas.height);
      const cw = Math.max(10, Math.floor(nw * pdfCanvas.width));
      const ch = Math.max(10, Math.floor(nh * pdfCanvas.height));

      const tmp = document.createElement('canvas');
      tmp.width = cw;
      tmp.height = ch;
      const tctx = tmp.getContext('2d');
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, cw, ch);
      tctx.drawImage(pdfCanvas, cx, cy, cw, ch, 0, 0, cw, ch);
      tctx.drawImage(inkCanvas, cx, cy, cw, ch, 0, 0, cw, ch);

      const dataUrl = tmp.toDataURL('image/png');
      state.pendingSnip = { dataUrl, aspect: cw / ch, sourcePlanIndex: planIndex };
      el.snipThumb.src = dataUrl;
      el.snipActionBar.classList.remove('hidden');
      return;
    }
    if (activeStroke || eraserState) {
      e.stopPropagation();
      if (activeStroke) {
        if (strokeRaf !== null) {
          cancelAnimationFrame(strokeRaf);
          strokeRaf = null;
        }
        const preview = inkCanvas.parentElement?.querySelector('.hl-snap-preview-layer');
        if (preview) preview.remove();

        if (activeStroke.tool === 'highlighter' && Array.isArray(activeStroke._snapped) && activeStroke._snapped.length > 0) {
          const arr = getPageAnnotations(tab, pageKey).strokes;
          const idx = arr.indexOf(activeStroke);
          if (idx !== -1) arr.splice(idx, 1);
          for (const seg of activeStroke._snapped) {
            arr.push({
              tool: 'highlighter',
              color: activeStroke.color,
              widthNorm: seg.wNorm,
              opacity: activeStroke.opacity,
              hasPressure: false,
              points: [{ x: seg.x1, y: seg.y, p: 0.5 }, { x: seg.x2, y: seg.y, p: 0.5 }]
            });
          }
          redrawPageOverlay(tab, pageKey, inkCanvas, inkCanvas.parentElement.querySelector('.text-layer-annotations'));
        } else {
          delete activeStroke._hlStartX;
          delete activeStroke._hlStartY;
          delete activeStroke._hlEndX;
          delete activeStroke._hlEndY;
          delete activeStroke._snapped;
          paintActiveStroke();
        }
      }
      activeStroke = null;
      strokeCacheCanvas = null;
      eraserState = null;
    }
  };
  inkCanvas.addEventListener('pointerup', endPointer);
  inkCanvas.addEventListener('pointercancel', endPointer);
}

// ===== Smooth Inertial / Momentum Drag-to-Scroll (Mobile-like flick with Pen, Touch, Mouse) =====
let scrollDrag = null;
let momentumRaf = null;
let momentumVelX = 0;
let momentumVelY = 0;

function stopMomentum() {
  if (momentumRaf !== null) {
    cancelAnimationFrame(momentumRaf);
    momentumRaf = null;
  }
  momentumVelX = 0;
  momentumVelY = 0;
}

function startMomentum(vx, vy) {
  stopMomentum();
  // Minimum speed threshold to trigger glide (px per ms)
  if (Math.hypot(vx, vy) < 0.08) return;
  momentumVelX = Math.max(-4.5, Math.min(4.5, vx));
  momentumVelY = Math.max(-4.5, Math.min(4.5, vy));
  let lastTime = performance.now();

  const step = (now) => {
    const dt = Math.min(32, Math.max(1, now - lastTime));
    lastTime = now;

    // Smooth phone-like exponential friction
    const friction = Math.pow(0.94, dt / 16);
    momentumVelX *= friction;
    momentumVelY *= friction;

    const prevTop = el.viewport.scrollTop;
    const prevLeft = el.viewport.scrollLeft;
    el.viewport.scrollTop -= momentumVelY * dt;
    el.viewport.scrollLeft -= momentumVelX * dt;

    // Stop if velocity faded or we hit scroll bounds
    const hitVertical = el.viewport.scrollTop === prevTop;
    const hitHorizontal = el.viewport.scrollLeft === prevLeft;
    if (hitVertical) momentumVelY = 0;
    if (hitHorizontal) momentumVelX = 0;

    if (Math.hypot(momentumVelX, momentumVelY) < 0.02) {
      stopMomentum();
      return;
    }
    momentumRaf = requestAnimationFrame(step);
  };

  momentumRaf = requestAnimationFrame(step);
}

el.viewport.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  // Don't hijack scrollbar clicks, buttons, inputs, or note cards
  if (e.target.closest('button, input, textarea, .text-note, .empty-card, .note-page-toolbar, .note-image-card')) return;
  // When a drawing/editing tool is active, lock scroll INSIDE the PDF page,
  // but still allow smooth scrolling from the margins OUTSIDE the PDF page!
  if (state.tool !== 'scroll' && e.target.closest('.pdf-page-wrapper')) return;
  // In Scroll mode, clicking/dragging directly on PDF text with mouse or pen performs native text selection
  // (drag on empty space/margins or use touch finger to momentum-scroll smoothly).
  if (state.tool === 'scroll' && e.pointerType !== 'touch' && e.target.closest('.textLayer span')) return;
  const rect = el.viewport.getBoundingClientRect();
  if (e.clientX > rect.right - 16 || e.clientY > rect.bottom - 16) return;

  stopMomentum();
  const now = performance.now();
  scrollDrag = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    startScrollLeft: el.viewport.scrollLeft,
    startScrollTop: el.viewport.scrollTop,
    samples: [{ x: e.clientX, y: e.clientY, t: now }]
  };
  el.viewport.classList.add('is-dragging');
  el.viewport.setPointerCapture(e.pointerId);
});

// Switch back to normal arrow cursor when hovering over the vertical/horizontal scrollbar
el.viewport.addEventListener('pointermove', (e) => {
  const rect = el.viewport.getBoundingClientRect();
  const hasV = el.viewport.scrollHeight > el.viewport.clientHeight;
  const hasH = el.viewport.scrollWidth > el.viewport.clientWidth;
  const overV = hasV && e.clientX >= rect.right - 16 && e.clientX <= rect.right;
  const overH = hasH && e.clientY >= rect.bottom - 16 && e.clientY <= rect.bottom;
  const over = overV || overH;
  el.viewport.classList.toggle('over-scrollbar', over);
  if (over && el.eraserCursor) el.eraserCursor.classList.add('hidden');
}, { passive: true });
el.viewport.addEventListener('pointerleave', () => {
  el.viewport.classList.remove('over-scrollbar');
});

el.viewport.addEventListener('pointermove', (e) => {
  if (!scrollDrag || e.pointerId !== scrollDrag.pointerId) return;
  const dx = e.clientX - scrollDrag.startX;
  const dy = e.clientY - scrollDrag.startY;
  el.viewport.scrollLeft = scrollDrag.startScrollLeft - dx;
  el.viewport.scrollTop = scrollDrag.startScrollTop - dy;

  const now = performance.now();
  scrollDrag.samples.push({ x: e.clientX, y: e.clientY, t: now });
  // Keep only the last ~110ms of movement samples for responsive flick velocity
  const cutoff = now - 110;
  while (scrollDrag.samples.length > 2 && scrollDrag.samples[0].t < cutoff) {
    scrollDrag.samples.shift();
  }
});

function endScrollDrag(e) {
  if (!scrollDrag) return;
  const samples = scrollDrag.samples;
  scrollDrag = null;
  el.viewport.classList.remove('is-dragging');

  if (samples && samples.length >= 2) {
    const first = samples[0];
    const last = samples[samples.length - 1];
    const dt = last.t - first.t;
    if (dt > 0 && performance.now() - last.t < 90) {
      const vx = (last.x - first.x) / dt;
      const vy = (last.y - first.y) / dt;
      // Only lock to vertical if mostly vertical so diagonal flicks don't wobble sideways
      const absX = Math.abs(vx);
      const absY = Math.abs(vy);
      startMomentum(absY > absX * 2.2 ? 0 : vx, vy);
    }
  }
}
el.viewport.addEventListener('pointerup', endScrollDrag);
el.viewport.addEventListener('pointercancel', endScrollDrag);
el.viewport.addEventListener('wheel', () => stopMomentum(), { passive: true });

// ===== Page indicator & Zoom =====
function updateCurrentPageIndicator() {
  const tab = getActiveTab();
  if (!tab) return;
  const vpRect = el.viewport.getBoundingClientRect();
  const midY = vpRect.top + el.viewport.clientHeight * 0.35;
  const wrappers = Array.from(el.pagesContainer.querySelectorAll('.pdf-page-wrapper'));
  let current = 1;
  for (const w of wrappers) {
    const r = w.getBoundingClientRect();
    if (r.top <= midY) current = parseInt(w.dataset.page, 10);
    else break;
  }
  if (document.activeElement !== el.pageInput) {
    el.pageInput.value = String(current);
  }
  updateBookmarkButtonState(current);
}

function jumpToPage(num) {
  const tab = getActiveTab();
  if (!tab) return;
  const target = Math.max(1, Math.min(tab.numPages, num));
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${target}"]`);
  if (w) {
    const vpRect = el.viewport.getBoundingClientRect();
    const wRect = w.getBoundingClientRect();
    el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (wRect.top - vpRect.top) - 16);
    updateCurrentPageIndicator();
  }
}

let zoomCommitTimer = null;
let zoomPreviewBaseZoom = null;
let zoomAnchor = null;

function captureViewportAnchor() {
  const vpRect = el.viewport.getBoundingClientRect();
  const focusY = vpRect.top + el.viewport.clientHeight * 0.35;
  const wrappers = Array.from(el.pagesContainer.querySelectorAll('.pdf-page-wrapper'));
  for (const w of wrappers) {
    const r = w.getBoundingClientRect();
    if (r.bottom >= focusY) {
      return {
        pageKey: w.dataset.pageKey,
        relY: (focusY - r.top) / Math.max(1, r.height)
      };
    }
  }
  return null;
}

function restoreViewportAnchor(anchor) {
  if (!anchor?.pageKey) return false;
  const w = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page-key="${anchor.pageKey}"]`);
  if (!w) return false;
  const vpRect = el.viewport.getBoundingClientRect();
  const r = w.getBoundingClientRect();
  const targetFocusY = vpRect.top + el.viewport.clientHeight * 0.35;
  const desiredY = r.top + anchor.relY * r.height;
  el.viewport.scrollTop = Math.max(0, el.viewport.scrollTop + (desiredY - targetFocusY));
  return true;
}

function syncZoomLabels(z) {
  const pct = `${Math.round(z * 100)}%`;
  el.zoomInput.value = pct;
  el.fzVal.textContent = pct;
}

function applySmoothZoomPreview(nextZoom) {
  const tab = getActiveTab();
  if (!tab) return;
  const clamped = Math.max(0.25, Math.min(4, Math.round(nextZoom * 100) / 100));
  if (zoomPreviewBaseZoom === null) {
    zoomPreviewBaseZoom = tab.zoom;
    zoomAnchor = captureViewportAnchor();
  }
  const ratio = clamped / zoomPreviewBaseZoom;
  tab.zoom = clamped;
  syncZoomLabels(clamped);

  // Anchor the GPU transform directly at the center of the user's CURRENT view (not top of Page 1!)
  const originX = el.viewport.scrollLeft + el.viewport.clientWidth * 0.5;
  const originY = el.viewport.scrollTop + el.viewport.clientHeight * 0.35;
  el.pagesContainer.style.transformOrigin = `${originX}px ${originY}px`;
  el.pagesContainer.style.transform = `scale(${ratio})`;

  clearTimeout(zoomCommitTimer);
  zoomCommitTimer = setTimeout(async () => {
    const savedAnchor = zoomAnchor;
    zoomPreviewBaseZoom = null;
    zoomAnchor = null;
    el.pagesContainer.style.transform = '';
    el.pagesContainer.style.transformOrigin = '';
    await renderActiveTab({ anchor: savedAnchor });
  }, 180);
}

async function setZoom(nextZoom, { instant = false } = {}) {
  const tab = getActiveTab();
  if (!tab) return;
  const clamped = Math.max(0.25, Math.min(4, Math.round(nextZoom * 100) / 100));
  if (!instant) {
    applySmoothZoomPreview(clamped);
    return;
  }
  clearTimeout(zoomCommitTimer);
  const savedAnchor = captureViewportAnchor();
  zoomPreviewBaseZoom = null;
  zoomAnchor = null;
  el.pagesContainer.style.transform = '';
  el.pagesContainer.style.transformOrigin = '';
  tab.zoom = clamped;
  await renderActiveTab({ anchor: savedAnchor });
  showToast(`Zoom ${Math.round(clamped * 100)}%`);
}

async function fitWidth() {
  const tab = getActiveTab();
  if (!tab) return;
  const page = await tab.pdfDoc.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const avail = el.viewport.clientWidth - 64;
  await setZoom(avail / vp.width, { instant: true });
}

async function fitPage() {
  const tab = getActiveTab();
  if (!tab) return;
  const page = await tab.pdfDoc.getPage(1);
  const vp = page.getViewport({ scale: 1 });
  const availH = el.viewport.clientHeight - 40;
  const availW = el.viewport.clientWidth - 64;
  await setZoom(Math.min(availH / vp.height, availW / vp.width), { instant: true });
}

// Ctrl + Wheel / Touchpad Pinch-to-Zoom (proportional damped sensitivity — smooth like Edge!)
el.viewport.addEventListener('wheel', (e) => {
  if (e.ctrlKey) {
    e.preventDefault();
    stopMomentum();
    const tab = getActiveTab();
    if (!tab) return;
    // Precision touchpads fire rapid tiny deltaY values (2-25); mouse wheels fire notches (~100).
    const clamped = Math.max(-80, Math.min(80, e.deltaY));
    const sensitivity = Math.abs(e.deltaY) < 40 ? 0.0042 : 0.0014;
    const factor = 1 - clamped * sensitivity;
    applySmoothZoomPreview(tab.zoom * factor);
  }
}, { passive: false });

// Floating bottom-right zoom pill (controls whichever pane is focused in Split View!)
el.fzOut.onclick = () => { if (!sendZoomToRightSplit('out')) { const t = getActiveTab(); if (t) applySmoothZoomPreview(t.zoom - 0.15); } };
el.fzIn.onclick = () => { if (!sendZoomToRightSplit('in')) { const t = getActiveTab(); if (t) applySmoothZoomPreview(t.zoom + 0.15); } };
el.fzVal.onclick = () => { if (!sendZoomToRightSplit('reset')) setZoom(1.0, { instant: true }); };
el.floatingZoom.addEventListener('wheel', (e) => {
  e.preventDefault();
  const t = getActiveTab();
  if (!t) return;
  applySmoothZoomPreview(t.zoom + (e.deltaY < 0 ? 0.1 : -0.1));
}, { passive: false });

// ===== Save PDF =====
function renderTextNoteToPng(t, basePageW = 700, basePageH = 900) {
  // Always render non-WinAnsi text (Arabic, emojis, etc.) AND keep crisp shaping!
  const text = String(t.text || '');
  if (!text.trim()) return null;
  const scale = 3; // high-DPI crispness
  const fontSize = Math.max(10, (t.fontSizeNorm || 0.022) * basePageW);
  const lines = text.split('\n');
  const lineH = fontSize * 1.32;
  const isRtl = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(text);

  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `500 ${fontSize}px "Segoe UI", Arial, sans-serif`;
  let maxW = 24;
  for (const ln of lines) {
    maxW = Math.max(maxW, probe.measureText(ln || ' ').width);
  }
  const padX = 8;
  const padY = 6;
  const cssW = Math.ceil(maxW + padX * 2);
  const cssH = Math.ceil(lines.length * lineH + padY * 2);

  const c = document.createElement('canvas');
  c.width = cssW * scale;
  c.height = cssH * scale;
  const ctx = c.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = `500 ${fontSize}px "Segoe UI", Arial, sans-serif`;
  ctx.fillStyle = t.color || '#111827';
  ctx.textBaseline = 'top';
  // Detect direction per line from the first strong character (Unicode plaintext BiDi rule)
  const isLineRtl = (ln) => {
    const m = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FFA-Za-z]/.exec(ln || '');
    return m ? /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(m[0]) : isRtl;
  };
  lines.forEach((ln, idx) => {
    const lineRtl = isLineRtl(ln);
    ctx.direction = lineRtl ? 'rtl' : 'ltr';
    ctx.textAlign = lineRtl ? 'right' : 'left';
    const x = lineRtl ? cssW - padX : padX;
    ctx.fillText(ln, x, padY + idx * lineH);
  });

  return {
    renderedPng: c.toDataURL('image/png'),
    wNorm: cssW / basePageW,
    hNorm: cssH / basePageH
  };
}

async function prepareAnnotationsForExport(tab) {
  const cloned = cloneAnnotations(tab.annotations);
  for (let i = 0; i < tab.pagePlan.length; i++) {
    const item = tab.pagePlan[i];
    const pageKey = item.key || (item.type === 'pdf' ? `pdf:${(item.pdfPageIndex ?? 0) + 1}` : null);
    const ann = pageKey ? cloned[pageKey] : null;
    if (!ann || !Array.isArray(ann.texts) || !ann.texts.length) continue;

    let baseW = item.width || 612;
    let baseH = item.height || 792;
    if (item.type === 'pdf' && tab.pdfDoc) {
      try {
        const pg = await tab.pdfDoc.getPage((item.pdfPageIndex ?? 0) + 1);
        const vp = pg.getViewport({ scale: 1 });
        baseW = vp.width;
        baseH = vp.height;
      } catch {}
    }

    for (const t of ann.texts) {
      // Embed crisp PNG for EVERY text note so English + Arabic + emojis ALL show identically on Mobile!
      const pngInfo = renderTextNoteToPng(t, baseW, baseH);
      if (pngInfo) {
        t.renderedPng = pngInfo.renderedPng;
        t.wNorm = pngInfo.wNorm;
        t.hNorm = pngInfo.hNorm;
      }
    }
  }
  return cloned;
}

async function saveActivePdf(saveAs = false) {
  const tab = getActiveTab();
  if (!tab) return;
  showToast('Saving PDF…', 1200);
  const exportAnnotations = await prepareAnnotationsForExport(tab);
  const bmList = getTabBookmarks(tab);
  const res = await window.api.savePdfFile({
    filePath: tab.path,
    sourcePath: tab.sourcePath || null,
    saveAs: saveAs || !tab.path,
    defaultName: tab.suggestedSavePath || `${tab.name}.pdf`,
    annotations: exportAnnotations,
    pagePlan: tab.pagePlan,
    bookmarks: bmList
  });
  if (res.canceled) return;
  if (!res.ok) {
    showToast(`Save failed: ${res.error}`, 3000);
    return;
  }
  tab.path = res.path;
  tab.sourcePath = null;
  tab.name = res.name;
  tab.isNotebook = false;
  tab.dirty = false;
  el.addressInput.value = res.path;
  renderTabs();
  saveConfig();
  showToast('Saved!', 1400);
}

async function printActivePdf() {
  const tab = getActiveTab();
  if (!tab) return;
  if (!tab.path || tab.dirty) {
    // Save changes first so printed pages include all ink, highlights, text notes & side notes!
    await saveActivePdf(!tab.path);
    if (!tab.path) return;
  }
  showToast('Opening print dialog…', 1500);
  const res = await window.api.printPdf({ filePath: tab.path });
  if (!res?.ok && res?.error) {
    showToast(`Print failed: ${res.error}`, 3000);
  }
}

el.btnMore?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !el.popoverMore.classList.contains('hidden');
  closePopovers();
  if (wasOpen) return;
  const r = el.btnMore.getBoundingClientRect();
  el.popoverMore.style.top = `${r.bottom + 6}px`;
  el.popoverMore.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  el.popoverMore.classList.remove('hidden');
});
el.popoverMore?.querySelectorAll('.more-item, .more-quick-btn').forEach((btn) => {
  if (btn.id === 'btn-invert-pdf' || btn.id === 'btn-theme') return;
  btn.addEventListener('click', () => el.popoverMore.classList.add('hidden'));
});

el.btnPrint?.addEventListener('click', () => printActivePdf());

// ===== Shortcuts System =====
const ARABIC_TO_EN_KEY = {
  // Unshifted Arabic (101) layout
  'ض': 'q', 'ص': 'w', 'ث': 'e', 'ق': 'r', 'ف': 't', 'غ': 'y', 'ع': 'u', 'ه': 'i', 'خ': 'o', 'ح': 'p',
  'ج': '[', 'د': ']',
  'ش': 'a', 'س': 's', 'ي': 'd', 'ب': 'f', 'ل': 'g', 'ا': 'h', 'ت': 'j', 'ن': 'k', 'م': 'l',
  'ك': ';', 'ط': "'",
  'ئ': 'z', 'ء': 'x', 'ؤ': 'c', 'ر': 'v', 'لا': 'b', 'ى': 'n', 'ة': 'm',
  'و': ',', 'ز': '.', 'ظ': '/', 'ذ': '`',
  // Shifted Arabic (101) layout (handles Wacom/tablet buttons mapped to uppercase e.g. Shift+E -> 'ُ')
  '\u064e': 'q', // َ Fatha
  '\u064b': 'w', // ً Tanween Fath
  '\u064f': 'e', // ُ Damma (Shift+E)
  '\u064c': 'r', // ٌ Tanween Damm
  'لإ': 't',
  'إ': 'y',
  '‘': 'u',
  '÷': 'i',
  '×': 'o',
  '؛': 'p',
  '\u0650': 'a', // ِ Kasra
  '\u064d': 's', // ٍ Tanween Kasr
  'لأ': 'g',
  'أ': 'h',
  'ـ': 'j',
  '،': 'k',
  '~': 'z',
  '\u0652': 'x', // ْ Sukun
  'لآ': 'b',
  'آ': 'n',
  '’': 'm',
  '\u0651': '`'  // ّ Shadda
};

function getPhysicalKey(e) {
  // 1. Hardware physical code (real keyboards in any language)
  const code = e.code || '';
  if (/^Key[A-Z]$/.test(code)) return code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(code)) return code.slice(5);
  if (code === 'Space') return 'space';
  if (code === 'Equal' || code === 'NumpadAdd') return '=';
  if (code === 'Minus' || code === 'NumpadSubtract') return '-';
  if (code === 'BracketLeft') return '[';
  if (code === 'BracketRight') return ']';
  if (code === 'Backslash') return '\\';
  if (code === 'Semicolon') return ';';
  if (code === 'Quote') return "'";
  if (code === 'Comma') return ',';
  if (code === 'Period') return '.';
  if (code === 'Slash') return '/';
  if (code === 'Backquote') return '`';

  // 2. Windows Virtual Key code (handles Wacom/tablet synthetic Keystrokes where e.code is empty!)
  const kc = e.keyCode || e.which || 0;
  if (kc >= 65 && kc <= 90) return String.fromCharCode(kc + 32);
  if (kc >= 48 && kc <= 57) return String.fromCharCode(kc);
  if (kc >= 96 && kc <= 105) return String.fromCharCode(kc - 48); // numpad 0-9
  if (kc === 32) return 'space';
  if (kc === 187 || kc === 107) return '=';
  if (kc === 189 || kc === 109) return '-';
  if (kc === 219) return '[';
  if (kc === 221) return ']';
  if (kc === 220) return '\\';
  if (kc === 186) return ';';
  if (kc === 222) return "'";
  if (kc === 188) return ',';
  if (kc === 190) return '.';
  if (kc === 191) return '/';
  if (kc === 192) return '`';

  // 3. Arabic Unicode fallback (in case driver injects KEYEVENTF_UNICODE only)
  const rawKey = (e.key || '').toLowerCase();
  if (ARABIC_TO_EN_KEY[rawKey]) return ARABIC_TO_EN_KEY[rawKey];

  // 4. Standard key name fallback
  if (rawKey === ' ') return 'space';
  if (rawKey === '+') return '=';
  return rawKey;
}

function normalizeKeyCombo(e) {
  if (e.key === 'Control' || e.key === 'Alt' || e.key === 'Shift' || e.key === 'Meta') return null;
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('ctrl');
  if (e.altKey) parts.push('alt');
  if (e.shiftKey && (e.key || '').length > 1) parts.push('shift');
  const key = getPhysicalKey(e);
  if (!key) return null;
  parts.push(key);
  return parts.join('+');
}

function formatCombo(combo) {
  if (!combo) return 'Unset';
  return combo
    .split('+')
    .map((p) => (p.length === 1 ? p.toUpperCase() : p[0].toUpperCase() + p.slice(1)))
    .join(' + ');
}

function executeShortcutAction(actionId) {
  const tab = getActiveTab();
  switch (actionId) {
    case 'scroll': setTool('scroll'); break;
    case 'pen': setTool('pen', { toggle: true }); break;
    case 'pen_black': togglePenColor('#111827', 'Black'); break;
    case 'pen_blue': togglePenColor('#2563eb', 'Blue'); break;
    case 'pen_red': togglePenColor('#dc2626', 'Red'); break;
    case 'pen_green': togglePenColor('#16a34a', 'Green'); break;
    case 'highlighter': setTool('highlighter', { toggle: true }); break;
    case 'hl_yellow': toggleHlColor('#facc15', 'Yellow'); break;
    case 'hl_green': toggleHlColor('#4ade80', 'Green'); break;
    case 'hl_pink': toggleHlColor('#f472b6', 'Pink'); break;
    case 'eraser': setTool('eraser', { toggle: true }); break;
    case 'text': setTool('text', { toggle: true }); break;
    case 'snip': setTool('snip', { toggle: true }); break;
    case 'laser': setTool('laser', { toggle: true }); break;
    case 'add_note_page': addNotePageAfterCurrent(state.noteTemplate); break;
    case 'zoom_in': if (tab) setZoom(tab.zoom + 0.15); break;
    case 'zoom_out': if (tab) setZoom(tab.zoom - 0.15); break;
    case 'zoom_reset': if (tab) setZoom(1.0); break;
    case 'open': openFileDialog(); break;
    case 'save': saveActivePdf(false); break;
    case 'undo': doUndo(); break;
    case 'redo': doRedo(); break;
    default: break;
  }
}

function togglePenColor(color, name) {
  if (state.tool === 'pen' && state.penColor === color) {
    setTool('scroll');
    return;
  }
  state.penColor = color;
  el.penColorDot.style.background = color;
  renderPalettes();
  setTool('pen', { silent: true });
  showToast(`Pen · ${name} (Scroll locked)`);
}

function toggleHlColor(color, name) {
  if (state.tool === 'highlighter' && state.hlColor === color) {
    setTool('scroll');
    return;
  }
  state.hlColor = color;
  el.hlColorDot.style.background = color;
  renderPalettes();
  setTool('highlighter', { silent: true });
  showToast(`Highlighter · ${name} (Scroll locked)`);
}

function renderShortcutsModal() {
  el.shortcutsList.innerHTML = '';
  for (const def of SHORTCUT_DEFS) {
    const row = document.createElement('div');
    row.className = 'shortcut-row';

    const label = document.createElement('div');
    label.className = 'sc-label';
    if (def.dot) {
      const dot = document.createElement('span');
      dot.className = 'tool-color-dot';
      dot.style.background = def.dot;
      label.appendChild(dot);
    }
    label.appendChild(document.createTextNode(def.label));

    const btn = document.createElement('button');
    btn.className = `shortcut-key-btn${state.recordingShortcutId === def.id ? ' recording' : ''}`;
    btn.textContent = state.recordingShortcutId === def.id
      ? 'Press key…'
      : formatCombo(state.shortcuts[def.id]);
    btn.onclick = () => {
      state.recordingShortcutId = state.recordingShortcutId === def.id ? null : def.id;
      renderShortcutsModal();
    };

    row.appendChild(label);
    row.appendChild(btn);
    el.shortcutsList.appendChild(row);
  }
}

document.addEventListener('keydown', (e) => {
  // Recording custom shortcut
  if (state.recordingShortcutId) {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      state.recordingShortcutId = null;
      renderShortcutsModal();
      return;
    }
    const combo = normalizeKeyCombo(e);
    if (!combo) return;

    const targetId = state.recordingShortcutId;
    const clearedLabels = [];
    for (const def of SHORTCUT_DEFS) {
      if (def.id !== targetId && state.shortcuts[def.id] && state.shortcuts[def.id].toLowerCase() === combo) {
        state.shortcuts[def.id] = '';
        clearedLabels.push(def.label);
      }
    }

    state.shortcuts[targetId] = combo;
    state.recordingShortcutId = null;
    saveConfig();
    renderShortcutsModal();
    if (clearedLabels.length > 0) {
      showToast(`${formatCombo(combo)} moved (cleared from ${clearedLabels.join(', ')})`, 2400);
    }
    return;
  }

  // Always let F11 toggle Full Screen mode
  if (e.key === 'F11') {
    e.preventDefault();
    toggleFullScreen();
    return;
  }

  // Always let Escape close popovers/modals, return to Scroll mode, or exit Full Screen
  if (e.key === 'Escape') {
    if (!el.closeModal.classList.contains('hidden')) {
      hideCloseModal();
      return;
    }
    if (!el.shortcutsModal.classList.contains('hidden')) {
      el.shortcutsModal.classList.add('hidden');
      return;
    }
    if (!el.groupModal.classList.contains('hidden')) {
      closeGroupModal();
      return;
    }
    closePopovers();
    hideContextMenu();
    if (document.activeElement?.isContentEditable) {
      document.activeElement.blur();
      return;
    }
    if (state.tool !== 'scroll') {
      setTool('scroll');
      return;
    }
    if (document.body.classList.contains('pc-fullscreen')) {
      toggleFullScreen(false);
    }
    return;
  }

  // Ignore single-key shortcuts while typing in inputs or text notes
  const target = e.target;
  const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);

  const combo = normalizeKeyCombo(e);
  if (!combo) return;

  if (typing && !combo.includes('ctrl+') && !combo.includes('alt+')) return;

  // Built-in Ctrl+Shift+Z for Redo (works in Arabic & English keyboard layouts!)
  const phys = getPhysicalKey(e);
  if (e.ctrlKey && e.shiftKey && !e.altKey && phys === 'z') {
    e.preventDefault();
    doRedo();
    return;
  }

  // Built-in Ctrl+Shift+S for Save As (works in Arabic & English keyboard layouts!)
  if (e.ctrlKey && e.shiftKey && phys === 's') {
    e.preventDefault();
    saveActivePdf(true);
    return;
  }

  // Built-in Ctrl+P for Print
  if (e.ctrlKey && !e.shiftKey && !e.altKey && phys === 'p') {
    e.preventDefault();
    printActivePdf();
    return;
  }

  // Rock-solid Ctrl+V image paste via Electron native clipboard (works even when no input is focused!)
  if (e.ctrlKey && !e.shiftKey && !e.altKey && phys === 'v' && !typing) {
    e.preventDefault();
    (async () => {
      const img = await window.api.readClipboardImage();
      if (img?.dataUrl) {
        await sendImageToNotePage(img.dataUrl, img.width / Math.max(1, img.height), null);
      } else {
        showToast('No image in clipboard', 1600);
      }
    })();
    return;
  }

  for (const [actionId, bound] of Object.entries(state.shortcuts)) {
    if (bound && bound.toLowerCase() === combo) {
      e.preventDefault();
      executeShortcutAction(actionId);
      return;
    }
  }
});

// ===== Wire Up UI Events =====
el.winMin.onclick = () => window.api.minimize();
el.winMax.onclick = () => window.api.maximize();
el.winClose.onclick = () => window.api.close();

el.btnNewTab.onclick = (e) => {
  e.stopPropagation();
  closePopovers();
  createNewTab();
};
el.ntImportPdf.onclick = () => {
  closePopovers();
  openFileDialog();
};
el.popoverNewTab.querySelectorAll('[data-new-tpl]').forEach((btn) => {
  btn.onclick = () => {
    const tpl = btn.dataset.newTpl;
    closePopovers();
    createNewNotebook(tpl);
  };
});
document.querySelectorAll('[data-empty-tpl]').forEach((btn) => {
  btn.onclick = () => {
    const tpl = btn.dataset.emptyTpl || 'blank';
    createNewNotebook(tpl);
  };
});
el.btnOpenFile.onclick = openFileDialog;
el.btnEmptyOpen.onclick = openFileDialog;

function parseExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || /\s/.test(s)) return null;
  // Ignore Windows local/UNC paths and file:// URLs
  if (/^[a-zA-Z]:[\\/]/.test(s) || s.startsWith('\\\\') || /^file:\/\//i.test(s)) return null;
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : null;
    } catch {
      return null;
    }
  }
  if (/^www\.[^\s.]+\.[^\s]+/i.test(s)) {
    try {
      return new URL(`https://${s}`).href;
    } catch {
      return null;
    }
  }
  // Bare domain like google.com or github.com/owner/repo (skip local document extensions)
  if (/^([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(s)) {
    if (/\.(pdf|docx?|rtf|txt)$/i.test(s) && !s.includes('/')) return null;
    try {
      return new URL(`https://${s}`).href;
    } catch {
      return null;
    }
  }
  return null;
}

el.btnToggleVtabs?.addEventListener('click', toggleVerticalTabs);
el.btnToggleVtabsMenu?.addEventListener('click', toggleVerticalTabs);
el.btnVtabsHorizontal?.addEventListener('click', toggleVerticalTabs);

if (el.vtabsResizer && el.verticalTabsPane) {
  let resizingVtabs = false;
  el.vtabsResizer.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizingVtabs = true;
    el.vtabsResizer.classList.add('is-resizing');
    el.vtabsResizer.setPointerCapture(e.pointerId);
  });
  el.vtabsResizer.addEventListener('pointermove', (e) => {
    if (!resizingVtabs) return;
    const w = Math.max(160, Math.min(400, Math.round(e.clientX)));
    state.verticalTabsWidth = w;
    el.verticalTabsPane.style.width = `${w}px`;
  });
  const stopVtabsResize = () => {
    if (!resizingVtabs) return;
    resizingVtabs = false;
    el.vtabsResizer.classList.remove('is-resizing');
    saveConfig();
  };
  el.vtabsResizer.addEventListener('pointerup', stopVtabsResize);
  el.vtabsResizer.addEventListener('pointercancel', stopVtabsResize);
}

el.addressInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = el.addressInput.value.trim();
    if (val) {
      const externalUrl = parseExternalUrl(val);
      if (externalUrl) {
        window.api.openExternalUrl(externalUrl);
        const tab = getActiveTab();
        el.addressInput.value = tab ? tab.path : '';
        showToast('Opened link in default browser');
      } else {
        openPdfPath(val);
      }
    }
    el.addressInput.blur();
  }
});
el.addressInput.addEventListener('focus', () => el.addressInput.select());

el.btnRevealFile.onclick = () => {
  const tab = getActiveTab();
  if (tab) window.api.revealInExplorer(tab.path);
};
el.btnCopyPath.onclick = () => {
  const tab = getActiveTab();
  if (!tab) return;
  window.api.copyText(tab.path);
  showToast('File path copied');
};

el.btnSave.onclick = () => saveActivePdf(false);
el.btnSaveAs.onclick = () => saveActivePdf(true);

el.btnShortcuts.onclick = () => {
  state.recordingShortcutId = null;
  renderShortcutsModal();
  el.shortcutsModal.classList.remove('hidden');
};
el.shortcutsClose.onclick = () => el.shortcutsModal.classList.add('hidden');
el.shortcutsDone.onclick = () => el.shortcutsModal.classList.add('hidden');
el.shortcutsReset.onclick = () => {
  state.shortcuts = getDefaultShortcuts();
  saveConfig();
  renderShortcutsModal();
  showToast('Shortcuts reset');
};

el.btnInvertPdf.onclick = () => {
  state.invertPdf = !state.invertPdf;
  applyTheme();
  saveConfig();
};
el.btnTheme.onclick = () => {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  applyTheme();
  saveConfig();
};

el.btnPrevPage.onclick = () => {
  const cur = parseInt(el.pageInput.value, 10) || 1;
  jumpToPage(cur - 1);
};
el.btnNextPage.onclick = () => {
  const cur = parseInt(el.pageInput.value, 10) || 1;
  jumpToPage(cur + 1);
};
el.pageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const n = parseInt(el.pageInput.value, 10);
    if (!Number.isNaN(n)) jumpToPage(n);
    el.pageInput.blur();
  }
});

// Tool buttons (clicking active tool toggles back to Scroll!)
el.toolScroll.onclick = () => { closePopovers(); setTool('scroll'); };
el.toolPen.onclick = () => { closePopovers(); setTool('pen', { toggle: true }); };
el.toolHl.onclick = () => { closePopovers(); setTool('highlighter', { toggle: true }); };
el.toolEraser.onclick = () => { closePopovers(); setTool('eraser', { toggle: true }); };
el.toolText.onclick = () => { closePopovers(); setTool('text', { toggle: true }); };
el.toolSnip.onclick = () => { closePopovers(); setTool('snip', { toggle: true }); };
el.toolLaser?.addEventListener('click', () => { closePopovers(); setTool('laser', { toggle: true }); });

// ===== Red Laser Pointer (temporary glowing trail, never edits or dirties the PDF!) =====
const LASER_FADE_MS = 2800;
let laserTrail = []; // { x, y, t, down }
let laserCursor = null; // { x, y }
let laserRaf = null;
let laserDown = false;

function resizeLaserCanvas() {
  if (!el.laserOverlay) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  el.laserOverlay.width = Math.floor(window.innerWidth * dpr);
  el.laserOverlay.height = Math.floor(window.innerHeight * dpr);
  const ctx = el.laserOverlay.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function clearLaserOverlay() {
  laserTrail = [];
  laserCursor = null;
  laserDown = false;
  if (laserRaf !== null) {
    cancelAnimationFrame(laserRaf);
    laserRaf = null;
  }
  if (el.laserOverlay) {
    const ctx = el.laserOverlay.getContext('2d');
    ctx.clearRect(0, 0, el.laserOverlay.width, el.laserOverlay.height);
  }
}

function drawLaserFrame() {
  laserRaf = null;
  if (!el.laserOverlay || state.tool !== 'laser') {
    clearLaserOverlay();
    return;
  }
  if (el.laserOverlay.width === 0) resizeLaserCanvas();
  const ctx = el.laserOverlay.getContext('2d');
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  const now = performance.now();
  laserTrail = laserTrail.filter((p) => now - p.t < LASER_FADE_MS);

  const ls = Math.max(6, Math.min(36, state.laserSize || 15));
  const trailScale = ls / 15;

  // Draw glowing red laser trail segments with smooth fade-out
  if (laserTrail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < laserTrail.length; i++) {
      const a = laserTrail[i - 1];
      const b = laserTrail[i];
      if (!b.connected) continue;
      const life = Math.max(0, 1 - (now - b.t) / LASER_FADE_MS);
      const alpha = life * life;
      // Outer red glow
      ctx.strokeStyle = `rgba(239, 68, 68, ${(alpha * 0.45).toFixed(3)})`;
      ctx.lineWidth = (4 + life * 8) * trailScale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Inner hot red/white core
      ctx.strokeStyle = `rgba(255, 220, 220, ${(alpha * 0.95).toFixed(3)})`;
      ctx.lineWidth = (1.5 + life * 2.5) * trailScale;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Draw live glowing red dot cursor
  if (laserCursor) {
    ctx.save();
    const grad = ctx.createRadialGradient(laserCursor.x, laserCursor.y, 1, laserCursor.x, laserCursor.y, ls);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    grad.addColorStop(0.28, 'rgba(239, 68, 68, 0.95)');
    grad.addColorStop(0.6, 'rgba(239, 68, 68, 0.35)');
    grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(laserCursor.x, laserCursor.y, ls, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Keep animating ONLY while trail points remain -> 0% idle CPU!
  if (laserTrail.length > 0) {
    laserRaf = requestAnimationFrame(drawLaserFrame);
  }
}

function scheduleLaserFrame() {
  if (laserRaf === null) laserRaf = requestAnimationFrame(drawLaserFrame);
}

window.addEventListener('resize', () => { if (state.tool === 'laser') resizeLaserCanvas(); });
el.viewport.addEventListener('pointerdown', (e) => {
  if (state.tool !== 'laser' || e.button !== 0 || e.ctrlKey) return;
  // Let drags in the outer margins scroll smoothly instead of drawing laser trails!
  if (!e.target.closest('.pdf-page-wrapper')) return;
  e.stopPropagation();
  e.preventDefault();
  resizeLaserCanvas();
  laserDown = true;
  laserCursor = { x: e.clientX, y: e.clientY };
  laserTrail.push({ x: e.clientX, y: e.clientY, t: performance.now(), connected: false });
  scheduleLaserFrame();
}, true);
el.viewport.addEventListener('pointermove', (e) => {
  if (state.tool !== 'laser') return;
  laserCursor = { x: e.clientX, y: e.clientY };
  if (laserDown) {
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const list = events && events.length ? events : [e];
    const now = performance.now();
    for (const ev of list) {
      laserTrail.push({ x: ev.clientX, y: ev.clientY, t: now, connected: true });
    }
  }
  scheduleLaserFrame();
}, true);
const stopLaserStroke = () => { laserDown = false; };
window.addEventListener('pointerup', stopLaserStroke);
window.addEventListener('pointercancel', stopLaserStroke);
el.viewport.addEventListener('pointerleave', () => {
  if (state.tool !== 'laser') return;
  laserCursor = null;
  laserDown = false;
  scheduleLaserFrame();
});
el.btnAddNotePage.onclick = () => { closePopovers(); addNotePageAfterCurrent(state.noteTemplate); };
el.btnNoteOptions.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverNote.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    const rect = el.btnNoteOptions.getBoundingClientRect();
    el.popoverNote.style.top = `${rect.bottom + 6}px`;
    el.popoverNote.style.left = `${Math.max(16, Math.min(window.innerWidth - 196, rect.left - 80))}px`;
    el.popoverNote.classList.remove('hidden');
  }
};
el.popoverNote.querySelectorAll('[data-note-template]').forEach((btn) => {
  btn.onclick = () => {
    state.noteTemplate = btn.dataset.noteTemplate;
    closePopovers();
    addNotePageAfterCurrent(state.noteTemplate);
  };
});

el.snipToNote.onclick = async () => {
  if (!state.pendingSnip) return;
  const { dataUrl, aspect, sourcePlanIndex } = state.pendingSnip;
  hideSnipBar();
  setTool('scroll', { silent: true });
  await sendImageToNotePage(dataUrl, aspect, sourcePlanIndex);
};
el.snipToNotebook.onclick = async () => {
  if (!state.pendingSnip) return;
  const { dataUrl, aspect } = state.pendingSnip;
  hideSnipBar();
  setTool('scroll', { silent: true });

  // Find existing Notebook tab or CREATE a brand-new one automatically!
  let nbTab = state.tabs.find((t) => t.isNotebook);
  if (!nbTab) {
    nbTab = await createNewNotebook(state.noteTemplate || 'blank');
  } else {
    await switchTab(nbTab.id);
  }
  await sendImageToNotePage(dataUrl, aspect, null);
  showToast(`Sent snippet to ${nbTab.name}`);
};
el.snipCopyImg.onclick = async () => {
  if (!state.pendingSnip) return;
  const ok = await window.api.copyImageDataUrl(state.pendingSnip.dataUrl);
  if (ok) {
    hideSnipBar();
    setTool('scroll', { silent: true });
    showToast('Copied! Press Ctrl+V in any Notebook');
  } else {
    showToast('Could not copy image');
  }
};
el.snipDismiss.onclick = hideSnipBar;

// Paste clipboard image straight onto a note page (Ctrl+V fallback if event fires)
document.addEventListener('paste', async (e) => {
  const target = e.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
  const tab = getActiveTab();
  if (!tab) return;
  e.preventDefault();
  const img = await window.api.readClipboardImage();
  if (img?.dataUrl) {
    await sendImageToNotePage(img.dataUrl, img.width / Math.max(1, img.height), null);
  }
});

el.btnPenOptions.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverPen.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    positionPopover(el.popoverPen, el.btnPenOptions);
    el.popoverPen.classList.remove('hidden');
  }
};
el.btnHlOptions.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverHl.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    positionPopover(el.popoverHl, el.btnHlOptions);
    el.popoverHl.classList.remove('hidden');
  }
};
el.btnEraserOptions.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverEraser.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    positionPopover(el.popoverEraser, el.btnEraserOptions);
    el.popoverEraser.classList.remove('hidden');
  }
};
el.btnLaserOptions?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isHidden = el.popoverLaser.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    positionPopover(el.popoverLaser, el.btnLaserOptions);
    el.popoverLaser.classList.remove('hidden');
  }
});
el.laserSize?.addEventListener('input', () => {
  state.laserSize = Math.max(6, Math.min(36, parseInt(el.laserSize.value, 10) || 15));
  el.laserSizeVal.textContent = `${state.laserSize}px`;
  if (state.tool === 'laser') scheduleLaserFrame();
  saveConfig();
});

// ===== Ctrl + Click + Drag to Resize Active Tool (Pen / Highlighter / Eraser / Laser) =====
let brushResize = null;
function getResizableToolSpec() {
  if (state.tool === 'pen') return { key: 'penWidth', min: 0.8, max: 14, step: 0.06, color: state.penColor, format: (v) => `${v.toFixed(1)}px`, slider: el.penSize, label: el.penSizeVal, after: () => updatePenCursor() };
  if (state.tool === 'highlighter') return { key: 'hlWidth', min: 6, max: 48, step: 0.22, color: state.hlColor, format: (v) => `${Math.round(v)}px`, slider: el.hlSize, label: el.hlSizeVal, after: () => updateHlCursor() };
  if (state.tool === 'eraser') return { key: 'eraserSize', min: 6, max: 56, step: 0.25, color: state.eraserColor, format: (v) => `${Math.round(v)}px`, slider: el.eraserSize, label: el.eraserSizeVal, after: () => updateEraserCursorStyle() };
  if (state.tool === 'laser') return { key: 'laserSize', min: 6, max: 36, step: 0.16, color: '#ef4444', format: (v) => `${Math.round(v)}px`, slider: el.laserSize, label: el.laserSizeVal, after: () => scheduleLaserFrame() };
  return null;
}

el.viewport.addEventListener('pointerdown', (e) => {
  if (!e.ctrlKey || e.button !== 0) return;
  const spec = getResizableToolSpec();
  if (!spec) return;
  e.preventDefault();
  e.stopPropagation();
  brushResize = {
    spec,
    startX: e.clientX,
    startY: e.clientY,
    startVal: state[spec.key]
  };
  el.brushResizeHud.style.left = `${e.clientX}px`;
  el.brushResizeHud.style.top = `${e.clientY}px`;
  el.brushResizeCircle.style.borderColor = spec.color;
  el.brushResizeCircle.style.background = hexToRgba(spec.color, 0.22);
  const d = Math.max(4, Math.min(84, brushResize.startVal * (state.tool === 'pen' ? 3 : 1)));
  el.brushResizeCircle.style.width = `${d}px`;
  el.brushResizeCircle.style.height = `${d}px`;
  el.brushResizeLabel.textContent = spec.format(brushResize.startVal);
  el.brushResizeHud.classList.remove('hidden');
  el.viewport.setPointerCapture(e.pointerId);
}, true);

el.viewport.addEventListener('pointermove', (e) => {
  if (!brushResize) return;
  e.preventDefault();
  e.stopPropagation();
  const { spec, startX, startY, startVal } = brushResize;
  // Right or Up increases size; Left or Down decreases size!
  const delta = (e.clientX - startX) + (startY - e.clientY);
  let next = startVal + delta * spec.step;
  next = Math.max(spec.min, Math.min(spec.max, next));
  next = spec.key === 'penWidth' ? Number(next.toFixed(1)) : Math.round(next);
  state[spec.key] = next;
  if (spec.slider) spec.slider.value = next;
  if (spec.label) spec.label.textContent = spec.format(next);
  const d = Math.max(4, Math.min(84, next * (spec.key === 'penWidth' ? 3 : 1)));
  el.brushResizeCircle.style.width = `${d}px`;
  el.brushResizeCircle.style.height = `${d}px`;
  el.brushResizeLabel.textContent = spec.format(next);
  spec.after();
}, true);

const endBrushResize = () => {
  if (!brushResize) return;
  brushResize = null;
  el.brushResizeHud.classList.add('hidden');
  saveConfig();
};
el.viewport.addEventListener('pointerup', endBrushResize, true);
el.viewport.addEventListener('pointercancel', endBrushResize, true);
el.btnTextOptions.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverText.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    positionPopover(el.popoverText, el.btnTextOptions);
    el.popoverText.classList.remove('hidden');
  }
};

el.penCustomColor.addEventListener('input', () => {
  state.penColor = el.penCustomColor.value;
  el.penColorDot.style.background = state.penColor;
  renderPalettes();
  saveConfig();
});
el.hlCustomColor.addEventListener('input', () => {
  state.hlColor = el.hlCustomColor.value;
  el.hlColorDot.style.background = state.hlColor;
  updateHlCursor();
  renderPalettes();
  saveConfig();
});
el.eraserCustomColor?.addEventListener('input', () => {
  state.eraserColor = el.eraserCustomColor.value;
  if (el.eraserColorDot) el.eraserColorDot.style.background = state.eraserColor;
  updateEraserCursorStyle();
  renderPalettes();
  saveConfig();
});
el.textCustomColor.addEventListener('input', () => {
  state.textColor = el.textCustomColor.value;
  el.textColorDot.style.background = state.textColor;
  renderPalettes();
  saveConfig();
});

el.penSize.addEventListener('input', () => {
  state.penWidth = parseFloat(el.penSize.value);
  el.penSizeVal.textContent = `${state.penWidth}px`;
  updatePenCursor();
  updateHlCursor();
  syncToolToSplit();
  saveConfig();
});
el.hlSize.addEventListener('input', () => {
  state.hlWidth = parseInt(el.hlSize.value, 10);
  el.hlSizeVal.textContent = `${state.hlWidth}px`;
  saveConfig();
});
el.hlOpacity?.addEventListener('input', () => {
  state.hlOpacity = Math.max(0.15, Math.min(0.85, parseFloat(el.hlOpacity.value) || 0.48));
  el.hlOpacityVal.textContent = `${Math.round(state.hlOpacity * 100)}%`;
  updateHlCursor();
  saveConfig();
});

function applyFsToolbarPos() {
  const pos = state.fsToolbarPos || 'top';
  document.body.classList.remove('fs-tb-left', 'fs-tb-right');
  if (pos === 'left') document.body.classList.add('fs-tb-left');
  if (pos === 'right') document.body.classList.add('fs-tb-right');
  if (el.btnFsDock) {
    el.btnFsDock.title = `Toolbar position: ${pos.toUpperCase()} (click to move Top / Left / Right)`;
  }
}

function applyFullScreenClass(next) {
  document.body.classList.toggle('pc-fullscreen', !!next);
  document.body.classList.remove('pc-fs-tb-hidden');
  el.btnFsReveal?.classList.add('hidden');
  el.btnFullscreen?.classList.toggle('active', !!next);
  applyFsToolbarPos();
}

el.btnFsDock?.addEventListener('click', () => {
  const order = ['top', 'left', 'right'];
  const curIdx = Math.max(0, order.indexOf(state.fsToolbarPos || 'top'));
  state.fsToolbarPos = order[(curIdx + 1) % order.length];
  applyFsToolbarPos();
  saveConfig();
  showToast(`Toolbar docked: ${state.fsToolbarPos.toUpperCase()}`);
});

function toggleFullScreen(forceState) {
  const next = typeof forceState === 'boolean'
    ? forceState
    : !document.body.classList.contains('pc-fullscreen');
  applyFullScreenClass(next);
  window.api.setFullScreen?.(next);
  if (next) {
    showToast('Full Screen (F11 or Esc to exit)');
  }
}

window.api.onFullScreenChanged?.((val) => {
  if (IS_SPLIT_MODE) return;
  applyFullScreenClass(val);
});

el.btnFullscreen?.addEventListener('click', () => toggleFullScreen());
el.btnFullscreenMenu?.addEventListener('click', () => toggleFullScreen());
el.btnFsHideTb?.addEventListener('click', () => {
  closePopovers();
  document.body.classList.add('pc-fs-tb-hidden');
  el.btnFsReveal?.classList.remove('hidden');
});
el.btnFsReveal?.addEventListener('click', () => {
  document.body.classList.remove('pc-fs-tb-hidden');
  el.btnFsReveal?.classList.add('hidden');
});
el.eraserSize.addEventListener('input', () => {
  state.eraserSize = parseInt(el.eraserSize.value, 10);
  el.eraserSizeVal.textContent = `${state.eraserSize}px`;
  updateEraserCursorStyle();
  saveConfig();
});
el.textSize.addEventListener('input', () => {
  state.textSize = parseInt(el.textSize.value, 10);
  el.textSizeVal.textContent = `${state.textSize}px`;
  saveConfig();
});

// Live Eraser cursor preview (capture phase so it NEVER freezes while erasing!)
window.addEventListener('pointermove', (e) => {
  if (state.tool === 'eraser') {
    const vpRect = el.viewport.getBoundingClientRect();
    const insideVp = e.clientX >= vpRect.left && e.clientX <= vpRect.right && e.clientY >= vpRect.top && e.clientY <= vpRect.bottom;
    if (insideVp && (e.target.closest?.('.pdf-page-wrapper') || e.buttons > 0)) {
      el.eraserCursor.style.left = `${e.clientX}px`;
      el.eraserCursor.style.top = `${e.clientY}px`;
      el.eraserCursor.classList.remove('hidden');
      return;
    }
  }
  el.eraserCursor.classList.add('hidden');
}, true);
window.addEventListener('pointerleave', () => {
  el.eraserCursor.classList.add('hidden');
});

el.btnUndo.onclick = doUndo;
el.btnRedo.onclick = doRedo;

let activeSplitSide = 'left'; // 'left' | 'right'

function isRightSplitTarget() {
  return !IS_SPLIT_MODE
    && activeSplitSide === 'right'
    && el.splitPane
    && !el.splitPane.classList.contains('hidden')
    && !!el.splitFrame?.contentWindow;
}

function sendZoomToRightSplit(action, val) {
  if (!isRightSplitTarget()) return false;
  el.splitFrame.contentWindow.postMessage({ type: 'split-zoom-cmd', action, val }, '*');
  return true;
}

el.viewport?.addEventListener('pointerdown', () => {
  if (!IS_SPLIT_MODE && activeSplitSide !== 'left') {
    activeSplitSide = 'left';
    const t = getActiveTab();
    if (t) {
      const pct = `${Math.round(t.zoom * 100)}%`;
      el.zoomInput.value = pct;
      el.fzVal.textContent = pct;
    }
    renderTabs();
  }
}, true);

el.btnZoomOut.onclick = () => { if (!sendZoomToRightSplit('out')) { const t = getActiveTab(); if (t) setZoom(t.zoom - 0.15); } };
el.btnZoomIn.onclick = () => { if (!sendZoomToRightSplit('in')) { const t = getActiveTab(); if (t) setZoom(t.zoom + 0.15); } };
el.btnFitWidth.onclick = () => { if (!sendZoomToRightSplit('fit-width')) fitWidth(); };
el.btnFitPage.onclick = () => { if (!sendZoomToRightSplit('fit-page')) fitPage(); };
el.btnZoomReset.onclick = () => { if (!sendZoomToRightSplit('reset')) setZoom(1.0); };
el.zoomInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    const val = parseFloat(el.zoomInput.value.replace('%', ''));
    if (!Number.isNaN(val)) setZoom(val / 100);
    el.zoomInput.blur();
  }
});

// ===== Built-in Windows Per-App Volume Mixer & REAL Ambient Focus Sounds =====
const AMBIENT_CHANNELS = [
  {
    id: 'rain', name: 'Rain', sub: 'Real rain', src: '../assets/audio/rain.mp3', vol: 0.55, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M6 12a3.5 3.5 0 0 1-.4-6.98A4.5 4.5 0 0 1 14.3 6a3 3 0 0 1 .2 6H6Zm1.2 2-.8 2.6a.6.6 0 1 0 1.15.35l.8-2.6a.6.6 0 1 0-1.15-.35Zm3.5 0-.8 2.6a.6.6 0 1 0 1.15.35l.8-2.6a.6.6 0 1 0-1.15-.35Zm3.5 0-.8 2.6a.6.6 0 1 0 1.15.35l.8-2.6a.6.6 0 1 0-1.15-.35Z"/></svg>'
  },
  {
    id: 'trees', name: 'Trees', sub: 'Wind & leaves', src: '../assets/audio/trees.mp3', vol: 0.55, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M10 2 5 8.5h2.4L4.2 13h4.9v4.5h1.8V13h4.9l-3.2-4.5H15L10 2Z"/></svg>'
  },
  {
    id: 'waves', name: 'Waves', sub: 'Ocean waves', src: '../assets/audio/waves.mp3', vol: 0.5, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M2.5 8.2c1.4-1.4 3.2-1.4 4.6 0 .8.8 1.9.8 2.7 0 1.4-1.4 3.2-1.4 4.6 0 .8.8 1.9.8 2.7 0a.75.75 0 1 1 1 1.1c-1.4 1.4-3.3 1.4-4.7 0-.8-.8-1.8-.8-2.6 0-1.4 1.4-3.3 1.4-4.7 0-.8-.8-1.8-.8-2.6 0a.75.75 0 1 1-1-1.1Zm0 4c1.4-1.4 3.2-1.4 4.6 0 .8.8 1.9.8 2.7 0 1.4-1.4 3.2-1.4 4.6 0 .8.8 1.9.8 2.7 0a.75.75 0 1 1 1 1.1c-1.4 1.4-3.3 1.4-4.7 0-.8-.8-1.8-.8-2.6 0-1.4 1.4-3.3 1.4-4.7 0-.8-.8-1.8-.8-2.6 0a.75.75 0 1 1-1-1.1Z"/></svg>'
  },
  {
    id: 'campfire', name: 'Campfire', sub: 'Crackling fire', src: '../assets/audio/campfire.mp3', vol: 0.45, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M10.8 2.2c.2 2.4-1.2 3.8-2.2 5-.7.8-1.1 1.7-1.1 2.7 0 .3.04.6.1.9-.9-.5-1.3-1.4-1.3-2.3 0-.5.1-.9.3-1.3C4.8 8.4 4 10.3 4 12a6 6 0 1 0 12 0c0-3.5-2.6-6.2-5.2-9.8ZM10 16.5a2.7 2.7 0 0 1-2.6-2.7c0-1.2.8-2.2 1.8-3 .4 1 .9 1.6 1.7 2 .4.2.7-.2.6-.6-.1-.4-.1-.8.1-1.2.7.7 1.1 1.7 1.1 2.8a2.7 2.7 0 0 1-2.7 2.7Z"/></svg>'
  },
  {
    id: 'brown', name: 'Brown Noise', sub: 'Deep focus', synth: 'brown', vol: 0.45, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M2 12.5c2-4 4-4 6 0s4 4 6 0 4-4 4-4v6.5H2v-2.5Z"/></svg>'
  },
  {
    id: 'pink', name: 'Pink Noise', sub: 'Soft balance', synth: 'pink', vol: 0.4, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M2 10h2v4H2v-4Zm3.5-3h2v8h-2V7ZM9 4h2v12H9V4Zm3.5 2.5h2v7h-2v-7ZM16 9h2v4h-2V9Z"/></svg>'
  },
  {
    id: 'white', name: 'White Noise', sub: 'Mask chatter', synth: 'white', vol: 0.3, active: false,
    icon: '<svg viewBox="0 0 20 20" width="16" height="16"><path fill="currentColor" d="M3 10a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm3.5-3a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm0 6a1 1 0 1 1 2 0 1 1 0 0 1-2 0ZM10 4a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm0 6a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm0 6a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm3.5-9a1 1 0 1 1 2 0 1 1 0 0 1-2 0Zm0 6a1 1 0 1 1 2 0 1 1 0 0 1-2 0Z"/></svg>'
  }
];

const APP_BRAND_STYLES = {
  spotify: { label: 'Spotify', color: '#1db954', letter: 'S' },
  discord: { label: 'Discord', color: '#5865f2', letter: 'D' },
  msedge: { label: 'Microsoft Edge', color: '#0ea5e9', letter: 'E' },
  chrome: { label: 'Chrome', color: '#f59e0b', letter: 'C' },
  brave: { label: 'Brave', color: '#f97316', letter: 'B' },
  firefox: { label: 'Firefox', color: '#ea580c', letter: 'F' },
  vlc: { label: 'VLC Media', color: '#f97316', letter: 'V' },
  steam: { label: 'Steam', color: '#475569', letter: 'S' },
  electron: { label: 'Exception PDF', color: '#2563eb', letter: 'E' },
  code: { label: 'VS Code', color: '#0284c7', letter: 'V' }
};

const ambientAudioEls = new Map();
const ambientSynthNodes = new Map();
let activeAudioTab = 'apps';
const volTimers = new Map();

function createNoiseBuffer(ctx, type) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    if (type === 'brown') {
      let lastOut = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        out[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = out[i];
        out[i] *= 3.2;
      }
    } else if (type === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    } else {
      for (let i = 0; i < len; i++) out[i] = (Math.random() * 2 - 1) * 0.32;
    }
  }
  return buf;
}

function getAmbientAudioEl(ch) {
  let a = ambientAudioEls.get(ch.id);
  if (!a) {
    a = new Audio(ch.src);
    a.loop = true;
    a.preload = 'auto';
    a.volume = ch.vol;
    ambientAudioEls.set(ch.id, a);
  }
  return a;
}

function startAmbientChannel(ch) {
  if (ch.synth) {
    stopAmbientChannel(ch.id);
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, ch.synth);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = ch.synth === 'brown' ? 500 : ch.synth === 'pink' ? 3200 : 6500;
      const gain = ctx.createGain();
      gain.gain.value = ch.vol * 0.65;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      ambientSynthNodes.set(ch.id, { ctx, src, gain });
    } catch (err) {
      showToast(`Audio error: ${err.message}`, 2200);
    }
    return;
  }
  const a = getAmbientAudioEl(ch);
  a.volume = ch.vol;
  a.play().catch((err) => showToast(`Audio error: ${err.message}`, 2200));
}

function stopAmbientChannel(id) {
  const synth = ambientSynthNodes.get(id);
  if (synth) {
    try { synth.src.stop(); } catch {}
    try { synth.ctx.close(); } catch {}
    ambientSynthNodes.delete(id);
    return;
  }
  const a = ambientAudioEls.get(id);
  if (!a) return;
  a.pause();
}

function updateAudioIconGlow() {
  const anyActive = AMBIENT_CHANNELS.some((c) => c.active);
  el.btnAudio.classList.toggle('active', anyActive);
}

function renderAmbientGrid() {
  el.audioChannels.innerHTML = '';
  for (const ch of AMBIENT_CHANNELS) {
    const card = document.createElement('div');
    card.className = `ambient-card${ch.active ? ' playing' : ''}`;

    const top = document.createElement('div');
    top.className = 'ambient-card-top';
    top.innerHTML = `
      <span class="ambient-icon-circle">${ch.icon}</span>
      <div class="ambient-card-label">${ch.name}</div>
    `;
    top.onclick = (e) => {
      e.stopPropagation();
      ch.active = !ch.active;
      if (ch.active) startAmbientChannel(ch);
      else stopAmbientChannel(ch.id);
      card.classList.toggle('playing', ch.active);
      updateAudioIconGlow();
    };

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '1';
    slider.step = '0.02';
    slider.value = String(ch.vol);
    slider.oninput = (e) => {
      e.stopPropagation();
      ch.vol = parseFloat(slider.value);
      const synth = ambientSynthNodes.get(ch.id);
      if (synth) synth.gain.gain.value = ch.vol * 0.65;
      const a = ambientAudioEls.get(ch.id);
      if (a) a.volume = ch.vol;
      if (!ch.active && ch.vol > 0) {
        ch.active = true;
        startAmbientChannel(ch);
        card.classList.add('playing');
        updateAudioIconGlow();
      }
    };

    card.appendChild(top);
    card.appendChild(slider);
    el.audioChannels.appendChild(card);
  }
  updateAudioIconGlow();
}

let audioPollTimer = null;
let npIsSeeking = false;
let npDuration = 0;

function formatTimeSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

function renderNowPlaying(np, sessions) {
  if (!np || (!np.title && !np.artist)) {
    el.nowPlayingCard.classList.add('hidden');
    return;
  }
  el.nowPlayingCard.classList.remove('hidden');
  el.npTitle.textContent = np.title || 'Now Playing';
  const appLabel = (np.appId || '').replace(/\.exe$/i, '');
  el.npArtist.textContent = [np.artist, appLabel].filter(Boolean).join(' · ') || 'Media';

  // Use album art thumbnail if available, otherwise fall back to the REAL Windows app icon!
  el.npArt.innerHTML = '';
  let artUrl = np.thumbnail || '';
  if (!artUrl && sessions?.length) {
    const match = sessions.find((s) => appLabel && String(s.Name || '').toLowerCase().includes(appLabel.toLowerCase()));
    if (match?.Icon) artUrl = match.Icon;
  }
  if (artUrl) {
    const img = document.createElement('img');
    img.src = artUrl;
    el.npArt.appendChild(img);
  } else {
    el.npArt.textContent = '♪';
  }

  npDuration = np.duration || 0;
  el.npDur.textContent = formatTimeSec(npDuration);
  if (!npIsSeeking) {
    el.npPos.textContent = formatTimeSec(np.position || 0);
    el.npSeek.max = String(Math.max(1, Math.floor(npDuration)));
    el.npSeek.value = String(Math.min(npDuration, Math.floor(np.position || 0)));
  }

  const playing = String(np.status || '').toLowerCase() === 'playing';
  el.npToggle.textContent = playing ? '❚❚' : '▶';
  el.npToggle.title = playing ? 'Pause' : 'Play';
}

function startAudioPolling() {
  stopAudioPolling();
  audioPollTimer = setInterval(() => {
    if (el.popoverAudio.classList.contains('hidden') || activeAudioTab !== 'apps') {
      stopAudioPolling();
      return;
    }
    if (!npIsSeeking) loadAndRenderAppSessions({ silent: true });
  }, 1500);
}

function stopAudioPolling() {
  if (audioPollTimer) {
    clearInterval(audioPollTimer);
    audioPollTimer = null;
  }
}

async function loadAndRenderAppSessions({ silent = false } = {}) {
  if (!silent && !el.audioAppsList.children.length) {
    el.audioAppsList.innerHTML = `<div class="audio-empty">Loading active audio apps…</div>`;
  }
  const res = await window.api.audioListSessions();
  const sessions = Array.isArray(res) ? res : (res?.sessions || []);
  const nowPlaying = Array.isArray(res) ? null : (res?.nowPlaying || null);

  renderNowPlaying(nowPlaying, sessions);

  if (!sessions || sessions.length === 0) {
    el.audioAppsList.innerHTML = `<div class="audio-empty">No audio apps detected yet.<br/>Open Spotify, Edge, or YouTube and press ↻</div>`;
    return;
  }

  // Don't clobber a slider the user is actively dragging during background polling!
  if (silent && document.activeElement && el.audioAppsList.contains(document.activeElement) && document.activeElement.type === 'range') {
    return;
  }

  el.audioAppsList.innerHTML = '';
  for (const s of sessions) {
    const key = String(s.Name || '').toLowerCase();
    const brand = APP_BRAND_STYLES[key] || {
      label: s.Name || 'App',
      color: '#6366f1',
      letter: (s.Name || 'A')[0].toUpperCase()
    };
    const isPlaying = s.State === 1;
    let isMuted = !!s.Muted;
    let pctVal = Math.round((s.Volume ?? 1) * 100);

    const row = document.createElement('div');
    row.className = `app-mixer-row${isPlaying ? ' playing' : ''}`;

    const badge = document.createElement('div');
    badge.className = `app-badge-icon${s.Icon ? ' has-real-icon' : ''}`;
    if (s.Icon) {
      const ico = document.createElement('img');
      ico.src = s.Icon;
      badge.appendChild(ico);
    } else {
      badge.style.background = brand.color;
      badge.textContent = brand.letter;
    }
    if (isPlaying) {
      const liveDot = document.createElement('span');
      liveDot.className = 'app-live-dot';
      liveDot.title = 'Currently playing';
      badge.appendChild(liveDot);
    }

    const meta = document.createElement('div');
    meta.className = 'app-mixer-meta';

    const topRow = document.createElement('div');
    topRow.className = 'app-mixer-top';
    const nameEl = document.createElement('span');
    nameEl.className = 'app-mixer-name';
    nameEl.textContent = brand.label;
    const pctEl = document.createElement('span');
    pctEl.className = 'app-mixer-pct';
    pctEl.textContent = isMuted ? 'Muted' : `${pctVal}%`;
    topRow.appendChild(nameEl);
    topRow.appendChild(pctEl);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(pctVal);
    slider.oninput = (e) => {
      e.stopPropagation();
      pctVal = parseInt(slider.value, 10);
      pctEl.textContent = isMuted ? 'Muted' : `${pctVal}%`;
      clearTimeout(volTimers.get(s.ProcessId));
      volTimers.set(
        s.ProcessId,
        setTimeout(() => window.api.audioSetVolume(s.ProcessId, pctVal / 100), 35)
      );
    };

    const muteBtn = document.createElement('button');
    muteBtn.className = `app-mute-btn${isMuted ? ' muted' : ''}`;
    muteBtn.textContent = isMuted ? '🔇' : '🔊';
    muteBtn.title = 'Mute / Unmute';
    muteBtn.onclick = async (e) => {
      e.stopPropagation();
      isMuted = !isMuted;
      muteBtn.classList.toggle('muted', isMuted);
      muteBtn.textContent = isMuted ? '🔇' : '🔊';
      pctEl.textContent = isMuted ? 'Muted' : `${pctVal}%`;
      await window.api.audioSetMute(s.ProcessId, isMuted);
    };

    meta.appendChild(topRow);
    meta.appendChild(slider);
    row.appendChild(badge);
    row.appendChild(meta);
    row.appendChild(muteBtn);
    el.audioAppsList.appendChild(row);
  }
}

el.npPrev.onclick = async () => {
  await window.api.audioMediaAction('prev');
  setTimeout(() => loadAndRenderAppSessions({ silent: true }), 250);
};
el.npToggle.onclick = async () => {
  await window.api.audioMediaAction('toggle');
  setTimeout(() => loadAndRenderAppSessions({ silent: true }), 200);
};
el.npNext.onclick = async () => {
  await window.api.audioMediaAction('next');
  setTimeout(() => loadAndRenderAppSessions({ silent: true }), 250);
};
el.npSeek.addEventListener('pointerdown', () => { npIsSeeking = true; });
el.npSeek.addEventListener('input', () => {
  el.npPos.textContent = formatTimeSec(parseFloat(el.npSeek.value));
});
el.npSeek.addEventListener('change', async () => {
  const pos = parseFloat(el.npSeek.value);
  npIsSeeking = false;
  await window.api.audioMediaAction('seek', pos);
  setTimeout(() => loadAndRenderAppSessions({ silent: true }), 250);
});

function setAudioTab(tabName) {
  activeAudioTab = tabName;
  el.audioTabApps.classList.toggle('active', tabName === 'apps');
  el.audioTabAmbient.classList.toggle('active', tabName === 'ambient');
  el.audioTabRadio?.classList.toggle('active', tabName === 'radio');
  el.audioPanelApps.classList.toggle('hidden', tabName !== 'apps');
  el.audioPanelAmbient.classList.toggle('hidden', tabName !== 'ambient');
  el.audioPanelRadio?.classList.toggle('hidden', tabName !== 'radio');
  el.audioRefreshBtn.classList.toggle('hidden', tabName !== 'apps');
  if (tabName === 'apps') {
    loadAndRenderAppSessions();
    startAudioPolling();
  } else {
    stopAudioPolling();
    renderAmbientGrid();
  }
}

// Prevent clicks inside popover from ever closing it!
el.popoverAudio.addEventListener('click', (e) => e.stopPropagation());
el.popoverAudio.addEventListener('pointerdown', (e) => e.stopPropagation());

el.audioTabApps.onclick = () => setAudioTab('apps');
el.audioTabAmbient.onclick = () => setAudioTab('ambient');
if (el.audioTabRadio) el.audioTabRadio.onclick = () => setAudioTab('radio');

// ===== Live Quran Radio Player (streamed directly from public broadcasts) =====
(function wireQuranRadio() {
  const stationsBox = document.getElementById('quran-stations');
  const toggleBtn = document.getElementById('quran-toggle-btn');
  const statusEl = document.getElementById('quran-status');
  const volEl = document.getElementById('quran-volume');
  if (!stationsBox || !toggleBtn || !statusEl || !volEl) return;

  const radioAudio = new Audio();
  radioAudio.preload = 'none';
  radioAudio.volume = parseFloat(volEl.value) || 0.7;

  let activeUrl = stationsBox.querySelector('.quran-station.active')?.dataset.stream || 'https://stream.radiojar.com/8s5u5tpdtwzuv';
  let isPlaying = false;

  const syncUi = (statusText, isLive = false) => {
    toggleBtn.textContent = isPlaying ? '■ Stop' : '▶ Play Live';
    toggleBtn.classList.toggle('is-playing', isPlaying);
    statusEl.textContent = statusText;
    statusEl.classList.toggle('live', isLive);
    stationsBox.querySelectorAll('.quran-station').forEach((b) => {
      const act = b.dataset.stream === activeUrl;
      b.classList.toggle('active', act);
      b.classList.toggle('is-playing', act && isPlaying);
    });
  };

  const stopRadio = () => {
    isPlaying = false;
    radioAudio.pause();
    radioAudio.removeAttribute('src');
    radioAudio.load();
    syncUi('Stopped', false);
  };

  const playRadio = async (url) => {
    activeUrl = url || activeUrl;
    isPlaying = true;
    syncUi('Connecting…', false);
    try {
      radioAudio.src = activeUrl;
      radioAudio.volume = parseFloat(volEl.value) || 0.7;
      await radioAudio.play();
      syncUi('● LIVE', true);
    } catch {
      if (activeUrl === 'https://stream.radiojar.com/8s5u5tpdtwzuv') {
        syncUi('Switching stream…', false);
        try {
          activeUrl = 'https://backup.qurango.net/radio/mix';
          radioAudio.src = activeUrl;
          await radioAudio.play();
          syncUi('● LIVE', true);
          return;
        } catch {}
      }
      isPlaying = false;
      syncUi('Offline / Stream error', false);
    }
  };

  toggleBtn.addEventListener('click', () => {
    if (isPlaying) stopRadio();
    else playRadio(activeUrl);
  });

  stationsBox.querySelectorAll('.quran-station').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.dataset.stream;
      if (isPlaying && url === activeUrl) {
        stopRadio();
      } else {
        playRadio(url);
      }
    });
  });

  volEl.addEventListener('input', () => {
    radioAudio.volume = Math.max(0, Math.min(1, parseFloat(volEl.value) || 0));
  });

  radioAudio.addEventListener('playing', () => {
    if (isPlaying) syncUi('● LIVE', true);
  });
  radioAudio.addEventListener('waiting', () => {
    if (isPlaying) syncUi('Buffering…', false);
  });
  radioAudio.addEventListener('error', () => {
    if (isPlaying) {
      isPlaying = false;
      syncUi('Stream unavailable', false);
    }
  });
})();
el.audioRefreshBtn.onclick = () => loadAndRenderAppSessions();

el.btnAudio.onclick = (e) => {
  e.stopPropagation();
  const isHidden = el.popoverAudio.classList.contains('hidden');
  closePopovers();
  if (isHidden) {
    const rect = el.btnAudio.getBoundingClientRect();
    el.popoverAudio.style.top = `${rect.bottom + 6}px`;
    el.popoverAudio.style.right = `${Math.max(12, window.innerWidth - rect.right - 20)}px`;
    el.popoverAudio.classList.remove('hidden');
    setAudioTab(activeAudioTab);
  }
};

el.audioStopAll.onclick = () => {
  for (const ch of AMBIENT_CHANNELS) {
    if (ch.active) {
      ch.active = false;
      stopAmbientChannel(ch.id);
    }
  }
  renderAmbientGrid();
};

// Close popovers / context menu on outside click
document.addEventListener('click', (e) => {
  if (
    !e.target.closest('.tool-popover, .tb-caret, .audio-popover, #btn-audio, #popover-reminder, #btn-reminder, #popover-prayer, #btn-prayer, #popover-timer, #btn-timer, #popover-translate, #btn-translate, #popover-bookmarks, #btn-bookmark, #popover-more, #btn-more')
  ) {
    closePopovers();
  }
  if (!e.target.closest('.context-menu')) {
    hideContextMenu();
  }
});

// Drag & Drop PDFs anywhere on window (Electron 32+ uses webUtils.getPathForFile)
window.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer?.types?.includes('Files')) {
    el.viewport.classList.add('drag-over');
  }
});
window.addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) el.viewport.classList.remove('drag-over');
});
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  el.viewport.classList.remove('drag-over');
  const files = Array.from(e.dataTransfer?.files || []);
  for (const f of files) {
    let filePath = '';
    try {
      filePath = window.api.getPathForFile ? window.api.getPathForFile(f) : f.path;
    } catch {
      filePath = f.path || '';
    }
    if (filePath && /\.(pdf|docx?)$/i.test(filePath)) {
      await openPdfPath(filePath);
    }
  }
});

let externalOpenChain = Promise.resolve();
window.api.onOpenExternalFiles((files) => {
  if (IS_SPLIT_MODE) return;
  externalOpenChain = externalOpenChain.then(async () => {
    const list = Array.isArray(files) ? files : [files];
    for (let i = 0; i < list.length; i++) {
      await openPdfPath(list[i], { activate: i === 0 });
    }
  });
});

// ===== Floating Text Selection Bar (Copy / Highlight / Translate) & Arabic Translator =====
let lastSelectionRange = null;
let lastSelectionText = '';
let selBarTimer = null;

function isNodeInPdfTextLayer(node) {
  const elNode = node && (node.nodeType === 1 ? node : node.parentElement);
  return !!(elNode && elNode.closest('.pdf-page-wrapper .textLayer'));
}

function getActivePdfSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const text = sel.toString().trim();
  if (!text) return null;
  const range = sel.getRangeAt(0);
  const startIn = isNodeInPdfTextLayer(range.startContainer);
  const endIn = isNodeInPdfTextLayer(range.endContainer);
  const commonEl = range.commonAncestorContainer.nodeType === 1
    ? range.commonAncestorContainer
    : range.commonAncestorContainer.parentElement;
  const spansPdf = !!(commonEl && commonEl.closest('#pages-container') && (startIn || endIn));
  if (!startIn && !endIn && !spansPdf) return null;
  return { sel, range, text };
}

function getBestSelectionRect(range) {
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1 && r.height < 140);
  if (rects.length > 0) {
    // Prefer a rect currently visible inside the viewport (great for multi-page selections!)
    const visible = rects.find((r) => r.bottom > 100 && r.top < window.innerHeight - 40);
    return visible || rects[0];
  }
  return range.getBoundingClientRect();
}

function hideSelectionBar() {
  el.selectionActionBar?.classList.add('hidden');
}

function updateSelectionBar() {
  if (state.tool !== 'scroll') {
    hideSelectionBar();
    return;
  }
  const info = getActivePdfSelection();
  if (!info) {
    hideSelectionBar();
    return;
  }
  const rect = getBestSelectionRect(info.range);
  if (!rect || (rect.width === 0 && rect.height === 0)) {
    hideSelectionBar();
    return;
  }
  lastSelectionRange = info.range.cloneRange();
  lastSelectionText = info.text;

  el.selectionActionBar.classList.remove('hidden');
  const barW = el.selectionActionBar.offsetWidth || 190;
  const left = Math.max(12, Math.min(window.innerWidth - barW - 12, rect.left + rect.width / 2 - barW / 2));
  const top = rect.top > 135 ? rect.top - 42 : rect.bottom + 8;
  el.selectionActionBar.style.left = `${Math.round(left)}px`;
  el.selectionActionBar.style.top = `${Math.round(Math.max(8, Math.min(window.innerHeight - 44, top)))}px`;
}

document.addEventListener('selectionchange', () => {
  clearTimeout(selBarTimer);
  selBarTimer = setTimeout(updateSelectionBar, 90);
});
let viewportScrollRaf = null;
el.viewport.addEventListener('scroll', () => {
  hideSelectionBar();
  if (isRenderingTab) return;
  if (!viewportScrollRaf) {
    viewportScrollRaf = requestAnimationFrame(() => {
      viewportScrollRaf = null;
      if (!isRenderingTab) updateCurrentPageIndicator();
    });
  }
  const active = getActiveTab();
  if (!active || !active.path) return;
  active.scrollTop = el.viewport.scrollTop;
  active.scrollLeft = el.viewport.scrollLeft;
  clearTimeout(scrollSaveTimer);
  scrollSaveTimer = setTimeout(() => {
    if (!isRenderingTab) {
      rememberReadingPosition(active);
      saveConfig();
    }
  }, 550);
}, { passive: true });
el.selectionActionBar.addEventListener('pointerdown', (e) => e.stopPropagation());
el.popoverTranslate.addEventListener('pointerdown', (e) => e.stopPropagation());

el.selCopyBtn.addEventListener('click', () => {
  const txt = getActivePdfSelection()?.text || lastSelectionText;
  if (!txt) return;
  window.api.copyText(txt);
  showToast('Copied text');
  hideSelectionBar();
});

el.selHlBtn.addEventListener('click', () => {
  const tab = getActiveTab();
  const range = getActivePdfSelection()?.range || lastSelectionRange;
  if (!tab || !range) return;

  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 1 && r.height > 1 && r.height < 140);
  if (!rects.length) return;

  const wrappers = Array.from(el.pagesContainer.querySelectorAll('.pdf-page-wrapper'));
  const touched = new Set();
  let added = 0;

  pushUndo(tab);
  for (const r of rects) {
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const w = wrappers.find((pw) => {
      const pr = pw.getBoundingClientRect();
      return cx >= pr.left && cx <= pr.right && cy >= pr.top && cy <= pr.bottom;
    });
    if (!w) continue;
    const pr = w.getBoundingClientRect();
    const pageKey = w.dataset.pageKey;
    if (!pageKey || pr.width <= 0 || pr.height <= 0) continue;
    // Skip container-sized rects that sometimes appear during multi-page selections
    if (r.height > pr.height * 0.22) continue;

    const x1 = Math.max(0, Math.min(1, (r.left - pr.left) / pr.width));
    const x2 = Math.max(0, Math.min(1, (r.right - pr.left) / pr.width));
    const yMid = Math.max(0, Math.min(1, (r.top + r.height / 2 - pr.top) / pr.height));
    if (x2 - x1 < 0.002) continue;

    const pageAnn = getPageAnnotations(tab, pageKey);
    pageAnn.strokes.push({
      tool: 'highlighter',
      color: state.hlColor || '#facc15',
      widthNorm: Math.max(0.008, (r.height * 0.92) / pr.width),
      opacity: 0.35,
      hasPressure: false,
      points: [
        { x: x1, y: yMid, p: 0.5 },
        { x: x2, y: yMid, p: 0.5 }
      ]
    });
    touched.add(w);
    added++;
  }

  for (const w of touched) {
    const inkCanvas = w.querySelector('canvas.ink-canvas');
    const textLayer = w.querySelector('.text-layer-annotations');
    if (inkCanvas && textLayer) redrawPageOverlay(tab, w.dataset.pageKey, inkCanvas, textLayer);
  }
  window.getSelection()?.removeAllRanges();
  hideSelectionBar();
  if (added > 0) {
    tab.dirty = true;
    renderTabs();
    showToast('Highlighted');
  }
});

async function runTranslateToArabic(sourceText) {
  const txt = String(sourceText ?? el.trSource.value ?? '').trim();
  if (!txt) {
    el.trResult.textContent = 'اكتب أو حدد نص عشان تترجمه.';
    el.trResult.classList.add('is-muted');
    return;
  }
  const hasArabic = /[\u0600-\u06FF]/.test(txt);
  const val = el.trDir?.value || 'auto|ar';
  const [srcLang, targetLang] = val.split('|');
  const isTargetAr = targetLang === 'ar';

  el.trSource.value = txt;
  el.trResult.dir = isTargetAr ? 'rtl' : 'ltr';
  el.trResult.style.textAlign = isTargetAr ? 'right' : 'left';
  el.trResult.textContent = isTargetAr ? 'جاري الترجمة...' : 'Translating...';
  el.trResult.classList.add('is-muted');

  const res = await window.api.translateText(txt, targetLang, srcLang || (hasArabic ? 'ar' : 'auto'));
  if (res?.ok && res.translated) {
    el.trResult.textContent = res.translated;
    el.trResult.classList.remove('is-muted');
  } else {
    el.trResult.textContent = res?.error || 'Could not reach translation service.';
    el.trResult.classList.add('is-muted');
  }
}

function openTranslatePopover(prefillText = '') {
  const wasOpen = !el.popoverTranslate.classList.contains('hidden');
  closePopovers();
  if (wasOpen && !prefillText) return;
  const rect = el.btnTranslate.getBoundingClientRect();
  el.popoverTranslate.style.top = `${rect.bottom + 8}px`;
  el.popoverTranslate.style.left = `${Math.max(185, Math.min(window.innerWidth - 185, rect.left + rect.width / 2))}px`;
  el.popoverTranslate.classList.remove('hidden');
  if (prefillText) {
    // Auto-flip direction if the selected text is Arabic
    if (el.trDir && /[\u0600-\u06FF]/.test(prefillText)) {
      el.trDir.value = 'ar|en';
    } else if (el.trDir && el.trDir.value === 'ar|en') {
      el.trDir.value = 'en|ar';
    }
    runTranslateToArabic(prefillText);
  } else {
    setTimeout(() => el.trSource.focus(), 20);
  }
}
el.trDir?.addEventListener('change', () => {
  if (el.trSource.value.trim()) runTranslateToArabic();
});

el.btnTranslate.addEventListener('click', (e) => {
  e.stopPropagation();
  const selText = getActivePdfSelection()?.text || '';
  openTranslatePopover(selText);
});
el.selTranslateBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  const selText = getActivePdfSelection()?.text || lastSelectionText;
  hideSelectionBar();
  openTranslatePopover(selText);
});
el.trClose.addEventListener('click', () => el.popoverTranslate.classList.add('hidden'));
el.trRun.addEventListener('click', () => runTranslateToArabic());
el.trSource.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    runTranslateToArabic();
  }
});
el.trCopy.addEventListener('click', () => {
  const txt = el.trResult.textContent?.trim();
  if (!txt || el.trResult.classList.contains('is-muted')) return;
  window.api.copyText(txt);
  showToast('Translation copied');
});

async function copyCurrentSlideScreenshot() {
  const tab = getActiveTab();
  if (!tab) {
    showToast('Open a PDF first');
    return;
  }
  const cur = getCurrentPageNum();
  let wrapper = el.pagesContainer.querySelector(`.pdf-page-wrapper[data-page="${cur}"]`);
  // If the matched page is a side Note attached to a PDF slide, ALWAYS copy the PDF slide itself (never the Note by mistake!)
  if (wrapper && (!wrapper.dataset.pageKey?.startsWith('pdf:'))) {
    const row = wrapper.closest('.slide-row');
    const slideWrapper = row?.querySelector('.pdf-page-wrapper[data-page-key^="pdf:"]');
    if (slideWrapper) {
      wrapper = slideWrapper;
    }
  }
  if (!wrapper) {
    showToast('Could not locate current slide');
    return;
  }
  const targetPageNum = parseInt(wrapper.dataset.page, 10) || cur;
  const pdfCanvas = wrapper.querySelector('canvas.pdf-canvas');
  const hlCanvas = wrapper.querySelector('canvas.hl-canvas');
  const inkCanvas = wrapper.querySelector('canvas.ink-canvas');
  if (!pdfCanvas || pdfCanvas.width === 0 || pdfCanvas.height === 0) {
    showToast('Slide is still loading, try again in a moment');
    return;
  }

  const out = document.createElement('canvas');
  out.width = pdfCanvas.width;
  out.height = pdfCanvas.height;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.drawImage(pdfCanvas, 0, 0, out.width, out.height);

  // Include any snipped images placed on a note page
  const pagePlanItem = tab.pagePlan?.[targetPageNum - 1];
  if (pagePlanItem?.images?.length) {
    for (const imgData of pagePlanItem.images) {
      if (!imgData?.dataUrl) continue;
      try {
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = imgData.dataUrl;
        });
        ctx.drawImage(
          img,
          (imgData.x || 0) * out.width,
          (imgData.y || 0) * out.height,
          (imgData.w || 0.5) * out.width,
          (imgData.h || 0.3) * out.height
        );
      } catch {}
    }
  }

  // Include all highlighter strokes (with multiply blend so text stays jet-black!)
  if (hlCanvas && hlCanvas.width > 0 && hlCanvas.height > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(hlCanvas, 0, 0, out.width, out.height);
    ctx.restore();
  }

  // Include all pen strokes (normal blend so colors stay true!)
  if (inkCanvas && inkCanvas.width > 0 && inkCanvas.height > 0) {
    ctx.drawImage(inkCanvas, 0, 0, out.width, out.height);
  }

  // Include text notes (with per-line Arabic/English BiDi shaping!)
  const pageKey = wrapper.dataset.pageKey;
  const texts = pageKey ? tab.annotations[pageKey]?.texts || [] : [];
  for (const t of texts) {
    if (!t.text || !t.text.trim()) continue;
    const fontSize = Math.max(12, (t.fontSizeNorm || 0.022) * out.width);
    const lines = t.text.split('\n');
    const isRtl = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(t.text);
    const isLineRtl = (ln) => {
      const m = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FFA-Za-z]/.exec(ln || '');
      return m ? /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(m[0]) : isRtl;
    };
    ctx.save();
    ctx.font = `500 ${fontSize}px "Segoe UI", Arial, sans-serif`;
    ctx.fillStyle = t.color || '#111827';
    ctx.textBaseline = 'top';
    const baseX = (t.x || 0) * out.width;
    const baseY = (t.y || 0) * out.height;
    lines.forEach((ln, idx) => {
      const rtl = isLineRtl(ln);
      ctx.direction = rtl ? 'rtl' : 'ltr';
      ctx.textAlign = rtl ? 'right' : 'left';
      ctx.fillText(ln, baseX, baseY + idx * fontSize * 1.3);
    });
    ctx.restore();
  }

  const dataUrl = out.toDataURL('image/png');
  await window.api.copyImageDataUrl(dataUrl);
  showToast(`Slide ${targetPageNum} copied to clipboard!`);
}

el.btnCopySlide?.addEventListener('click', () => copyCurrentSlideScreenshot());

// ===== Slide Bookmarks / Starred Pages =====
function getTabBookmarkKey(tab) {
  return tab?.path ? tab.path.toLowerCase() : null;
}

function getTabBookmarks(tab) {
  const key = getTabBookmarkKey(tab);
  if (!key) return [];
  const list = state.bookmarks[key];
  return Array.isArray(list) ? list : [];
}

function getCurrentPageNum() {
  const val = parseInt(el.pageInput.value, 10);
  return Number.isFinite(val) && val > 0 ? val : 1;
}

function updateBookmarkButtonState(pageNum = null) {
  if (!el.btnBookmark) return;
  const tab = getActiveTab();
  if (!tab || !tab.path) {
    el.btnBookmark.classList.remove('is-bookmarked');
    el.bmIconOutline.classList.remove('hidden');
    el.bmIconFilled.classList.add('hidden');
    el.bmCount.classList.add('hidden');
    return;
  }
  const cur = pageNum || getCurrentPageNum();
  const list = getTabBookmarks(tab);
  const isBm = list.some((b) => b.pageNum === cur);
  el.btnBookmark.classList.toggle('is-bookmarked', isBm);
  el.bmIconOutline.classList.toggle('hidden', isBm);
  el.bmIconFilled.classList.toggle('hidden', !isBm);
  el.bmCount.textContent = String(list.length);
  el.bmCount.classList.toggle('hidden', list.length === 0);
}

async function extractSlideTitle(tab, pageNum) {
  try {
    const planItem = tab.pagePlan?.[pageNum - 1];
    if (!planItem || planItem.type !== 'pdf' || !tab.pdfDoc) {
      return `Note Page ${pageNum}`;
    }
    const idx1 = (planItem.pdfPageIndex ?? 0) + 1;
    const page = tab.pdfPageCache?.get(idx1) || await tab.pdfDoc.getPage(idx1);
    const tc = await page.getTextContent();
    const items = [];
    for (const it of tc.items || []) {
      const str = String(it.str || '').trim();
      if (!str) continue;
      // Ignore standalone page numbers / tiny punctuation noise
      if (/^\d+(\s*\/\s*\d+)?$/.test(str) && str.length <= 7) continue;
      const t = it.transform || [1, 0, 0, 1, 0, 0];
      const fontSize = Math.max(Math.hypot(t[0], t[1]), Math.hypot(t[2], t[3]), it.height || 0);
      if (fontSize < 6) continue;
      items.push({ str, fontSize, y: t[5] || 0, x: t[4] || 0 });
    }
    if (!items.length) return `Slide ${pageNum}`;

    // Find the largest font size on the slide
    let maxSize = 0;
    for (const it of items) if (it.fontSize > maxSize) maxSize = it.fontSize;

    // Group items near the largest font size, preferring the topmost heading line(s)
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

function renderBookmarksPopover() {
  const tab = getActiveTab();
  if (!tab) return;
  const cur = getCurrentPageNum();
  const list = getTabBookmarks(tab).slice().sort((a, b) => a.pageNum - b.pageNum);
  const existing = list.find((b) => b.pageNum === cur);

  el.bmHeaderTitle.textContent = `Bookmarks · Slide ${cur}`;
  el.bmLabelInput.value = existing ? existing.label : `Slide ${cur}`;
  el.bmSaveBtn.textContent = existing ? 'Update' : 'Save';
  el.bmRemoveBtn.classList.toggle('hidden', !existing);

  if (!existing) {
    const reqPage = cur;
    extractSlideTitle(tab, reqPage).then((suggested) => {
      if (getCurrentPageNum() !== reqPage) return;
      if (el.popoverBookmarks.classList.contains('hidden')) return;
      if (el.bmLabelInput.value === `Slide ${reqPage}` || !el.bmLabelInput.value.trim()) {
        el.bmLabelInput.value = suggested;
        el.bmLabelInput.select();
      }
    });
  }

  el.bmList.innerHTML = '';
  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'bm-empty';
    empty.textContent = 'No bookmarked slides yet. Name slide ' + cur + ' above!';
    el.bmList.appendChild(empty);
    return;
  }

  for (const bm of list) {
    const row = document.createElement('div');
    row.className = `bm-item${bm.pageNum === cur ? ' is-current' : ''}`;
    row.title = `Jump to slide ${bm.pageNum}`;

    const pill = document.createElement('span');
    pill.className = 'bm-page-pill';
    pill.textContent = `p. ${bm.pageNum}`;

    const label = document.createElement('span');
    label.className = 'bm-item-label';
    label.textContent = bm.label || `Slide ${bm.pageNum}`;

    const del = document.createElement('button');
    del.className = 'bm-item-del';
    del.type = 'button';
    del.title = 'Remove bookmark';
    del.textContent = '×';
    del.onclick = (e) => {
      e.stopPropagation();
      const key = getTabBookmarkKey(tab);
      if (!key) return;
      state.bookmarks[key] = getTabBookmarks(tab).filter((x) => x.pageNum !== bm.pageNum);
      if (state.bookmarks[key].length === 0) delete state.bookmarks[key];
      updateBookmarkButtonState();
      renderBookmarksPopover();
      saveConfig();
    };

    row.onclick = () => {
      el.popoverBookmarks.classList.add('hidden');
      jumpToPage(bm.pageNum);
    };

    row.appendChild(pill);
    row.appendChild(label);
    row.appendChild(del);
    el.bmList.appendChild(row);
  }
}

function saveCurrentBookmark() {
  const tab = getActiveTab();
  const key = getTabBookmarkKey(tab);
  if (!tab || !key) {
    showToast('Save the notebook first to bookmark slides');
    return;
  }
  const cur = getCurrentPageNum();
  const label = el.bmLabelInput.value.trim() || `Slide ${cur}`;
  const list = getTabBookmarks(tab).filter((b) => b.pageNum !== cur);
  const planItem = tab.pagePlan[cur - 1];
  list.push({
    pageNum: cur,
    pageKey: planItem?.key || `pdf:${cur}`,
    label,
    createdAt: Date.now()
  });
  list.sort((a, b) => a.pageNum - b.pageNum);
  state.bookmarks[key] = list;
  updateBookmarkButtonState(cur);
  renderBookmarksPopover();
  saveConfig();
  showToast(`Bookmarked slide ${cur}: ${label}`);
}

el.popoverBookmarks?.addEventListener('pointerdown', (e) => e.stopPropagation());
el.btnBookmark?.addEventListener('click', (e) => {
  e.stopPropagation();
  const tab = getActiveTab();
  if (!tab || !tab.path) {
    showToast('Open a PDF to bookmark slides');
    return;
  }
  const wasOpen = !el.popoverBookmarks.classList.contains('hidden');
  closePopovers();
  if (wasOpen) return;
  const rect = el.btnBookmark.getBoundingClientRect();
  el.popoverBookmarks.style.top = `${rect.bottom + 8}px`;
  el.popoverBookmarks.style.left = `${Math.max(165, Math.min(window.innerWidth - 165, rect.left + rect.width / 2))}px`;
  renderBookmarksPopover();
  el.popoverBookmarks.classList.remove('hidden');
  setTimeout(() => {
    el.bmLabelInput.focus();
    el.bmLabelInput.select();
  }, 20);
});
el.bmClose?.addEventListener('click', () => el.popoverBookmarks.classList.add('hidden'));
el.bmSaveBtn?.addEventListener('click', saveCurrentBookmark);
el.bmLabelInput?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    saveCurrentBookmark();
  }
});
el.bmRemoveBtn?.addEventListener('click', () => {
  const tab = getActiveTab();
  const key = getTabBookmarkKey(tab);
  if (!tab || !key) return;
  const cur = getCurrentPageNum();
  state.bookmarks[key] = getTabBookmarks(tab).filter((b) => b.pageNum !== cur);
  if (state.bookmarks[key].length === 0) delete state.bookmarks[key];
  updateBookmarkButtonState(cur);
  renderBookmarksPopover();
  saveConfig();
  showToast(`Removed bookmark from slide ${cur}`);
});

// ===== Split Screen (2 PDFs or PDF + Notebook side-by-side!) =====
let splitFrameLoaded = false;
let splitPendingQueue = [];

function flushSplitQueue() {
  if (!splitFrameLoaded || !el.splitFrame?.contentWindow) return;
  while (splitPendingQueue.length > 0) {
    const msg = splitPendingQueue.shift();
    el.splitFrame.contentWindow.postMessage(msg, '*');
  }
}

function sendToSplit(msg) {
  splitPendingQueue.push(msg);
  flushSplitQueue();
}

function ensureSplitFrameLoaded() {
  if (!el.splitFrame) return;
  if (!el.splitFrame.src || el.splitFrame.src === 'about:blank' || !el.splitFrame.src.includes('split=1')) {
    splitFrameLoaded = false;
    el.splitFrame.addEventListener('load', () => {
      splitFrameLoaded = true;
      el.splitFrame.contentWindow.postMessage({ type: 'split-set-theme', theme: state.theme, invertPdf: state.invertPdf }, '*');
      syncToolToSplit();
      flushSplitQueue();
    }, { once: true });
    el.splitFrame.src = 'index.html?split=1';
  }
}

async function openSplitScreen({ pdfPath = null, notebookTemplate = null } = {}) {
  if (IS_SPLIT_MODE) return;
  const wasHidden = el.splitPane.classList.contains('hidden');
  el.splitPane.classList.remove('hidden');
  el.splitResizer.classList.remove('hidden');
  el.btnSplit.classList.add('active');

  ensureSplitFrameLoaded();

  const active = getActiveTab();
  if (pdfPath) {
    if (active) {
      const opened = await openPdfPath(pdfPath, { activate: false });
      if (opened) {
        await pairTabsInSplit(active, opened);
        return;
      }
    }
    sendToSplit({ type: 'split-open-pdf', path: pdfPath });
  } else if (notebookTemplate) {
    if (active) {
      const nb = await createNewNotebook(notebookTemplate);
      if (nb) {
        await pairTabsInSplit(active, nb);
        return;
      }
    }
    sendToSplit({ type: 'split-new-notebook', template: notebookTemplate });
  } else if (!getSplitPair(active)) {
    // Opening a fresh empty Split Screen for a tab with no partner yet: clear any previous tab's doc
    loadedSplitKey = '';
    const st = el.splitPane?.querySelector('.split-title');
    if (st) st.textContent = 'Split View';
    document.getElementById('split-to-tabs')?.classList.add('hidden');
    el.splitOpenPdf?.classList.remove('hidden');
    el.splitNewNb?.classList.remove('hidden');
    sendToSplit({ type: 'split-clear' });
    if (wasHidden) showToast('Split Screen opened — drag a tab here or pick a PDF');
  } else if (wasHidden) {
    syncActiveTabSplitView(active);
  }
}

let loadedSplitKey = '';

function syncActiveTabSplitView(tab) {
  if (IS_SPLIT_MODE || !el.splitPane || !el.splitResizer || !el.btnSplit) return;
  const splitToTabsBtn = document.getElementById('split-to-tabs');
  const st = el.splitPane.querySelector('.split-title');
  const pair = getSplitPair(tab);
  const partner = pair?.right || null;

  if (!partner) {
    el.splitPane.classList.add('hidden');
    el.splitResizer.classList.add('hidden');
    el.btnSplit.classList.remove('active');
    return;
  }

  ensureSplitFrameLoaded();
  el.splitPane.classList.remove('hidden');
  el.splitResizer.classList.remove('hidden');
  el.btnSplit.classList.add('active');
  if (st) st.textContent = partner.name || 'Split View';
  splitToTabsBtn?.classList.remove('hidden');
  el.splitOpenPdf?.classList.add('hidden');
  el.splitNewNb?.classList.add('hidden');

  const key = `${pair.pairId}::${partner.id}`;
  if (key !== loadedSplitKey) {
    loadedSplitKey = key;
    if (partner.path) {
      sendToSplit({
        type: 'split-open-pdf',
        path: partner.path,
        annotations: partner.annotations ? cloneAnnotations(partner.annotations) : undefined,
        pagePlan: Array.isArray(partner.pagePlan) ? JSON.parse(JSON.stringify(partner.pagePlan)) : undefined,
        zoom: partner.zoom,
        dirty: !!partner.dirty
      });
    } else if (partner.isNotebook) {
      sendToSplit({
        type: 'split-new-notebook',
        name: partner.name,
        template: partner.pagePlan?.[0]?.template || state.noteTemplate || 'lined',
        annotations: partner.annotations ? cloneAnnotations(partner.annotations) : undefined,
        pagePlan: Array.isArray(partner.pagePlan) && partner.pagePlan.length
          ? JSON.parse(JSON.stringify(partner.pagePlan))
          : undefined,
        zoom: partner.zoom,
        dirty: !!partner.dirty
      });
    }
  }
}

async function finishReturnSplitTab(data) {
  const active = getActiveTab();
  const pair = getSplitPair(active);

  if (pair?.right) {
    if (data && !data.empty) {
      if (typeof data.zoom === 'number') pair.right.zoom = data.zoom;
      if (data.annotations) pair.right.annotations = data.annotations;
      if (Array.isArray(data.pagePlan) && data.pagePlan.length) {
        pair.right.pagePlan = data.pagePlan;
        pair.right.numPages = data.pagePlan.length;
      }
      if (typeof data.dirty === 'boolean') pair.right.dirty = data.dirty;
    }
    const rightName = pair.right.name || 'PDF';
    unpairSplit(pair.pairId, { toast: `Separated "${rightName}" from Split Screen` });
    return;
  }

  loadedSplitKey = '';
  const st = el.splitPane?.querySelector('.split-title');
  if (st) st.textContent = 'Split View';
  document.getElementById('split-to-tabs')?.classList.add('hidden');
  el.splitOpenPdf?.classList.remove('hidden');
  el.splitNewNb?.classList.remove('hidden');
  el.splitPane.classList.add('hidden');
  el.splitResizer.classList.add('hidden');
  el.btnSplit.classList.remove('active');
  activeSplitSide = 'left';
  renderTabs();
  saveConfig();
}

function closeSplitScreen() {
  if (IS_SPLIT_MODE) return;
  const active = getActiveTab();
  const splitToTabsBtn = document.getElementById('split-to-tabs');
  // If a PDF is paired in the right split pane, snapshot & separate it cleanly!
  if (getSplitPair(active) || (splitToTabsBtn && !splitToTabsBtn.classList.contains('hidden'))) {
    requestMoveSplitBackToTabs();
    return;
  }
  el.splitPane.classList.add('hidden');
  el.splitResizer.classList.add('hidden');
  el.btnSplit.classList.remove('active');
  activeSplitSide = 'left';
}

async function moveTabIntoSplit(tab) {
  if (!tab || IS_SPLIT_MODE) return;
  // Choose the host (left) tab: active tab if different, otherwise first remaining tab
  let hostTab = getActiveTab();
  if (!hostTab || hostTab.id === tab.id) {
    hostTab = state.tabs.find((t) => t.id !== tab.id) || null;
  }
  if (!hostTab) return;
  await pairTabsInSplit(hostTab, tab);
}

function requestMoveSplitBackToTabs() {
  if (IS_SPLIT_MODE) return;
  if (splitFrameLoaded && el.splitFrame?.contentWindow) {
    el.splitFrame.contentWindow.postMessage({ type: 'split-request-return-tab' }, '*');
  } else {
    finishReturnSplitTab(null);
  }
}

if (!IS_SPLIT_MODE && el.btnSplit) {
  el.btnSplit.addEventListener('click', () => {
    if (el.splitPane.classList.contains('hidden')) {
      openSplitScreen();
    } else {
      closeSplitScreen();
    }
  });
  el.splitClose?.addEventListener('click', closeSplitScreen);

  const splitToTabsBtn = document.getElementById('split-to-tabs');
  splitToTabsBtn?.addEventListener('click', requestMoveSplitBackToTabs);

  const splitTitleDrag = document.getElementById('split-title-drag');
  if (splitTitleDrag) {
    splitTitleDrag.addEventListener('dragstart', (e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', 'split-return');
    });
    splitTitleDrag.addEventListener('dragend', (e) => {
      // Dropped up on the tab bar or left side of the window -> move back to top tabs!
      const sr = el.splitPane?.getBoundingClientRect();
      if (sr && (e.clientY < sr.top + 8 || e.clientX < sr.left)) {
        requestMoveSplitBackToTabs();
      }
    });
  }

  window.addEventListener('message', async (ev) => {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'split-active-title') {
      const hasDoc = !!msg.name;
      const st = el.splitPane?.querySelector('.split-title');
      if (st) st.textContent = msg.name || 'Split View';
      splitToTabsBtn?.classList.toggle('hidden', !hasDoc);
      el.splitOpenPdf?.classList.toggle('hidden', hasDoc);
      el.splitNewNb?.classList.toggle('hidden', hasDoc);
    } else if (msg.type === 'split-snapshot-reply') {
      const partnerTab = state.tabs.find((t) => t.id === msg.ownerTabId);
      if (partnerTab) {
        if (typeof msg.zoom === 'number') partnerTab.zoom = msg.zoom;
        if (msg.annotations) partnerTab.annotations = msg.annotations;
        if (Array.isArray(msg.pagePlan) && msg.pagePlan.length) {
          partnerTab.pagePlan = msg.pagePlan;
          partnerTab.numPages = msg.pagePlan.length;
        }
        partnerTab.dirty = !!msg.dirty;
      }
    } else if (msg.type === 'split-focused' || msg.type === 'split-zoom-changed') {
      if (msg.type === 'split-focused' && activeSplitSide !== 'right') {
        activeSplitSide = 'right';
        renderTabs();
      }
      if ((msg.type === 'split-focused' || activeSplitSide === 'right') && typeof msg.zoom === 'number') {
        const pct = `${Math.round(msg.zoom * 100)}%`;
        el.zoomInput.value = pct;
        el.fzVal.textContent = pct;
      }
    } else if (msg.type === 'split-return-tab') {
      await finishReturnSplitTab(msg);
    }
  });
  el.splitOpenPdf?.addEventListener('click', async () => {
    const files = await window.api.openFileDialog();
    if (files && files.length > 0) {
      const active = getActiveTab();
      const opened = await openPdfPath(files[0], { activate: false });
      if (active && opened) {
        await pairTabsInSplit(active, opened);
      } else {
        for (const f of files) sendToSplit({ type: 'split-open-pdf', path: f });
      }
    }
  });
  el.splitNewNb?.addEventListener('click', async () => {
    const active = getActiveTab();
    if (active) {
      const nb = await createNewNotebook(state.noteTemplate || 'lined');
      if (nb) {
        await pairTabsInSplit(active, nb);
        return;
      }
    }
    sendToSplit({ type: 'split-new-notebook', template: state.noteTemplate || 'lined' });
  });

  // Allow dragging a PDF file OR an in-app tab straight into the Split Screen pane!
  if (el.splitPane) {
    el.splitPane.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = draggedTabId ? 'move' : 'copy';
      el.splitPane.classList.add('split-drop-active');
    });
    el.splitPane.addEventListener('dragleave', (e) => {
      if (!el.splitPane.contains(e.relatedTarget)) {
        el.splitPane.classList.remove('split-drop-active');
      }
    });
    el.splitPane.addEventListener('drop', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      el.splitPane.classList.remove('split-drop-active');
      if (draggedTabId) {
        droppedOnTabBar = true;
        const dragTab = state.tabs.find((t) => t.id === draggedTabId);
        if (dragTab) await moveTabIntoSplit(dragTab);
        return;
      }
      const files = Array.from(e.dataTransfer?.files || []);
      const active = getActiveTab();
      for (const f of files) {
        const fp = window.api.getPathForFile?.(f) || f.path;
        if (fp) {
          if (active) {
            const opened = await openPdfPath(fp, { activate: false });
            if (opened) {
              await pairTabsInSplit(active, opened);
              break;
            }
          }
          sendToSplit({ type: 'split-open-pdf', path: fp });
        }
      }
    });
  }

  // Receive a tab dragged from another Exception PDF window and merge it in!
  window.api.onAttachTab?.(async (payload) => {
    if (!payload) return;
    if (payload.path) {
      const existing = state.tabs.find((t) => t.path && t.path.toLowerCase() === payload.path.toLowerCase());
      if (existing) {
        await switchTab(existing.id);
        showToast(`Switched to "${existing.name}"`);
        return;
      }
      const opened = await openPdfPath(payload.path, { zoom: payload.zoom || 1.15, activate: true });
      if (opened) {
        opened.annotations = payload.annotations || opened.annotations;
        opened.pagePlan = Array.isArray(payload.pagePlan) && payload.pagePlan.length ? payload.pagePlan : opened.pagePlan;
        opened.dirty = !!payload.dirty;
        renderTabs();
        await renderActiveTab();
        showToast(`Merged "${opened.name}"`);
      }
    } else if (payload.isNotebook) {
      const nb = {
        id: uid(),
        path: '',
        name: payload.name || 'Notebook',
        isNotebook: true,
        pdfDoc: null,
        numPages: (payload.pagePlan || []).length || 1,
        pagePlan: Array.isArray(payload.pagePlan) && payload.pagePlan.length
          ? payload.pagePlan
          : [{ type: 'blank', key: `note:${uid()}`, template: 'blank', width: 612, height: 792, collapsed: false, images: [] }],
        zoom: payload.zoom || 1.0,
        scrollTop: 0,
        scrollLeft: 0,
        groupId: null,
        annotations: payload.annotations || {},
        dirty: !!payload.dirty,
        undoStack: [],
        redoStack: []
      };
      state.tabs.push(nb);
      state.activeTabId = nb.id;
      renderTabs();
      await renderActiveTab();
      showToast(`Merged "${nb.name}"`);
    } else if (payload.isNewTab) {
      await createNewTab();
    }
  });

  // Smooth draggable resizer between left & right panes
  let resizing = false;
  el.splitResizer?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    resizing = true;
    el.splitResizer.classList.add('is-resizing');
    el.splitFrame.style.pointerEvents = 'none';
    el.splitResizer.setPointerCapture(e.pointerId);
  });
  el.splitResizer?.addEventListener('pointermove', (e) => {
    if (!resizing) return;
    const ws = document.getElementById('main-workspace');
    const rect = ws.getBoundingClientRect();
    const rightPct = Math.max(25, Math.min(75, ((rect.right - e.clientX) / Math.max(1, rect.width)) * 100));
    el.splitPane.style.flex = `0 0 ${rightPct.toFixed(1)}%`;
  });
  const stopResize = () => {
    if (!resizing) return;
    resizing = false;
    el.splitResizer.classList.remove('is-resizing');
    el.splitFrame.style.pointerEvents = '';
  };
  el.splitResizer?.addEventListener('pointerup', stopResize);
  el.splitResizer?.addEventListener('pointercancel', stopResize);
}

// ===== Study / Pomodoro Timer (0 KB Web Audio chime) =====
let timerDurationSec = 25 * 60;
let timerRemainingSec = 25 * 60;
let timerIntervalId = null;

function formatTimer(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function playSoftChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + i * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + i * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.16 + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.16);
      osc.stop(ctx.currentTime + i * 0.16 + 0.7);
    });
  } catch {}
}

function updateTimerUI() {
  const txt = formatTimer(timerRemainingSec);
  if (el.tmDisplay) el.tmDisplay.textContent = txt;
  if (el.timerBadge) {
    el.timerBadge.textContent = txt;
    el.timerBadge.classList.toggle('hidden', !timerIntervalId && timerRemainingSec === timerDurationSec);
  }
  if (el.btnTimer) el.btnTimer.classList.toggle('is-running', !!timerIntervalId);
  if (el.tmToggleBtn) el.tmToggleBtn.textContent = timerIntervalId ? 'Pause' : 'Start';
}

function stopTimer() {
  if (timerIntervalId) {
    clearInterval(timerIntervalId);
    timerIntervalId = null;
  }
  updateTimerUI();
}

function setTimerMinutes(min) {
  const safe = Math.max(1, Math.min(240, Math.round(min) || 25));
  stopTimer();
  timerDurationSec = safe * 60;
  timerRemainingSec = timerDurationSec;
  if (el.tmCustomMin) el.tmCustomMin.value = String(safe);
  el.popoverTimer?.querySelectorAll('.tm-preset').forEach((b) => {
    b.classList.toggle('active', parseInt(b.dataset.min, 10) === safe);
  });
  updateTimerUI();
}

el.popoverTimer?.addEventListener('pointerdown', (e) => e.stopPropagation());
el.btnTimer?.addEventListener('click', (e) => {
  e.stopPropagation();
  const wasOpen = !el.popoverTimer.classList.contains('hidden');
  closePopovers();
  if (wasOpen) return;
  const r = el.btnTimer.getBoundingClientRect();
  el.popoverTimer.style.top = `${r.bottom + 8}px`;
  el.popoverTimer.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
  updateTimerUI();
  el.popoverTimer.classList.remove('hidden');
});
el.tmClose?.addEventListener('click', () => el.popoverTimer.classList.add('hidden'));
el.popoverTimer?.querySelectorAll('.tm-preset').forEach((b) => {
  b.addEventListener('click', () => setTimerMinutes(parseInt(b.dataset.min, 10)));
});
el.tmSetBtn?.addEventListener('click', () => setTimerMinutes(parseInt(el.tmCustomMin.value, 10)));
el.tmCustomMin?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') setTimerMinutes(parseInt(el.tmCustomMin.value, 10));
});
el.tmResetBtn?.addEventListener('click', () => {
  stopTimer();
  timerRemainingSec = timerDurationSec;
  updateTimerUI();
});
el.tmToggleBtn?.addEventListener('click', () => {
  if (timerIntervalId) {
    stopTimer();
    return;
  }
  if (timerRemainingSec <= 0) timerRemainingSec = timerDurationSec;
  timerIntervalId = setInterval(() => {
    timerRemainingSec -= 1;
    if (timerRemainingSec <= 0) {
      timerRemainingSec = 0;
      stopTimer();
      playSoftChime();
      showToast("⏰ Time's up!", 4500);
      return;
    }
    updateTimerUI();
  }, 1000);
  updateTimerUI();
});

// ===== Customizable Periodic Reminder (e.g. اذكر الله) =====
let reminderIntervalId = null;
let reminderHideTimer = null;

function playReminderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const playTone = (freq, start, dur, peak) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    };
    playTone(587.33, now, 0.28, 0.14);        // D5
    playTone(880.0, now + 0.14, 0.42, 0.12);  // A5
    setTimeout(() => ctx.close().catch(() => {}), 900);
  } catch {}
}

function showReminderBanner(msg, playSoundOverride) {
  if (!el.reminderBanner) return;
  el.reminderBannerText.textContent = msg || state.reminder.message || 'صلي على النبي';
  el.reminderBanner.classList.remove('hidden');
  const shouldPlay = typeof playSoundOverride === 'boolean' ? playSoundOverride : (state.reminder?.sound !== false);
  if (shouldPlay) playReminderChime();
  clearTimeout(reminderHideTimer);
  reminderHideTimer = setTimeout(() => el.reminderBanner.classList.add('hidden'), 7000);
}

function applyReminderSchedule() {
  // Reminder timer is managed centrally in the main process so it fires ONLY ONCE
  // across all open windows and split-screen panes (delivered to the focused window).
  if (reminderIntervalId) {
    clearInterval(reminderIntervalId);
    reminderIntervalId = null;
  }
}

if (!IS_SPLIT_MODE && window.api?.onReminderTick) {
  window.api.onReminderTick((rem) => {
    const msg = rem?.message || state.reminder.message;
    const playSound = typeof rem?.sound === 'boolean' ? rem.sound : undefined;
    showReminderBanner(msg, playSound);
  });
}

// ===== Lightweight Prayer Times Popover & Gentle Notification =====
const PRAYER_ROWS = [
  { key: 'Fajr', label: 'الفجر' },
  { key: 'Sunrise', label: 'الشروق', isSunrise: true },
  { key: 'Dhuhr', label: 'الظهر' },
  { key: 'Asr', label: 'العصر' },
  { key: 'Maghrib', label: 'المغرب' },
  { key: 'Isha', label: 'العشاء' }
];
let cachedPrayerPayload = null;
let prayerCountdownTimer = null;

function stopPrayerCountdown() {
  if (prayerCountdownTimer) {
    clearInterval(prayerCountdownTimer);
    prayerCountdownTimer = null;
  }
}

function playPrayerChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const softTone = (freq, start, dur, peak) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };
    // Subtle, gentle notification sound (softer than reminder alarm)
    softTone(659.25, now, 0.16, 0.06);        // E5
    softTone(880.0, now + 0.11, 0.24, 0.055); // A5
    setTimeout(() => ctx.close().catch(() => {}), 600);
  } catch {}
}

function showPrayerNotification(payload) {
  if (!el.reminderBanner) return;
  const msg = payload?.message || `حان الآن موعد صلاة "${payload?.nameAr || 'المغرب'}"`;
  el.reminderBannerText.textContent = msg;
  el.reminderBanner.classList.remove('hidden');
  playPrayerChime();
  clearTimeout(reminderHideTimer);
  reminderHideTimer = setTimeout(() => el.reminderBanner.classList.add('hidden'), 9000);
}

if (!IS_SPLIT_MODE && window.api?.onPrayerNotify) {
  window.api.onPrayerNotify((payload) => showPrayerNotification(payload));
}

function formatTime12Ar(hm) {
  if (!hm || !hm.includes(':')) return '--:--';
  const [hStr, mStr] = hm.split(':');
  let h = parseInt(hStr, 10);
  const suffix = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr} ${suffix}`;
}

function getNextPrayerInfo(timings) {
  if (!timings) return null;
  const now = new Date();
  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const mainPrayers = PRAYER_ROWS.filter((r) => !r.isSunrise);
  for (const p of mainPrayers) {
    const t = timings[p.key];
    if (!t) continue;
    const [hh, mm] = t.split(':').map((n) => parseInt(n, 10) || 0);
    const pSec = hh * 3600 + mm * 60;
    if (pSec > nowSec) {
      return { key: p.key, label: p.label, diffSec: pSec - nowSec };
    }
  }
  const fajr = timings.Fajr;
  if (fajr) {
    const [hh, mm] = fajr.split(':').map((n) => parseInt(n, 10) || 0);
    const fSec = hh * 3600 + mm * 60 + 86400;
    return { key: 'Fajr', label: 'الفجر', diffSec: fSec - nowSec };
  }
  return null;
}

function formatDiffHMS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function renderPrayerTimesUI(data) {
  if (!el.prTimesList) return;
  if (el.prLocation) el.prLocation.textContent = data?.locationLabel || 'القاهرة، مصر (افتراضي)';
  if (el.prHijri) el.prHijri.textContent = data?.hijriDate || '';

  if (!data?.timings) {
    el.prCountdown.textContent = data?.error ? 'تعذر الاتصال — اضغط تحديث ↻' : 'جاري التحميل...';
    el.prTimesList.innerHTML = '';
    return;
  }

  const nextInfo = getNextPrayerInfo(data.timings);
  if (el.prCountdown) {
    el.prCountdown.textContent = nextInfo
      ? `الصلاة القادمة: ${nextInfo.label} بعد ${formatDiffHMS(nextInfo.diffSec)}`
      : 'مواعيد اليوم';
  }

  el.prTimesList.innerHTML = '';
  for (const row of PRAYER_ROWS) {
    const div = document.createElement('div');
    const isNext = nextInfo && nextInfo.key === row.key;
    div.className = `pr-row${isNext ? ' is-next' : ''}${row.isSunrise ? ' is-sunrise' : ''}`;
    div.innerHTML = `<span class="pr-name">${row.label}</span><span class="pr-time">${formatTime12Ar(data.timings[row.key])}</span>`;
    el.prTimesList.appendChild(div);
  }
}

function startPrayerCountdown() {
  stopPrayerCountdown();
  prayerCountdownTimer = setInterval(() => {
    if (!el.popoverPrayer || el.popoverPrayer.classList.contains('hidden')) {
      stopPrayerCountdown();
      return;
    }
    if (cachedPrayerPayload?.timings) {
      const nextInfo = getNextPrayerInfo(cachedPrayerPayload.timings);
      if (el.prCountdown && nextInfo) {
        el.prCountdown.textContent = `الصلاة القادمة: ${nextInfo.label} بعد ${formatDiffHMS(nextInfo.diffSec)}`;
      }
    }
  }, 1000);
}

async function loadAndRenderPrayerTimes({ forceRefresh = false } = {}) {
  if (!window.api?.getPrayerTimes) return;
  if (!cachedPrayerPayload || forceRefresh) {
    el.prCountdown.textContent = 'جاري جلب المواعيد...';
  } else {
    renderPrayerTimesUI(cachedPrayerPayload);
  }
  const data = await window.api.getPrayerTimes({ forceRefresh });
  cachedPrayerPayload = data;
  renderPrayerTimesUI(data);
  startPrayerCountdown();
}

el.popoverPrayer?.addEventListener('pointerdown', (e) => e.stopPropagation());
el.btnPrayer?.addEventListener('click', (e) => {
  e.stopPropagation();
  closePopovers();
  if (el.prEnabled) el.prEnabled.checked = state.prayer?.enabled !== false;
  el.popoverPrayer.style.top = '82px';
  el.popoverPrayer.style.right = '12px';
  el.popoverPrayer.classList.remove('hidden');
  loadAndRenderPrayerTimes({ forceRefresh: false });
});
el.prClose?.addEventListener('click', () => {
  el.popoverPrayer?.classList.add('hidden');
  stopPrayerCountdown();
});
el.prRefresh?.addEventListener('click', () => loadAndRenderPrayerTimes({ forceRefresh: true }));
el.prEnabled?.addEventListener('change', () => {
  state.prayer = { enabled: !!el.prEnabled.checked };
  saveConfig();
  showToast(state.prayer.enabled ? 'Prayer alerts enabled' : 'Prayer alerts disabled');
});

el.reminderBanner?.addEventListener('click', () => {
  clearTimeout(reminderHideTimer);
  el.reminderBanner.classList.add('hidden');
});
el.popoverReminder?.addEventListener('pointerdown', (e) => e.stopPropagation());
el.btnReminder?.addEventListener('click', (e) => {
  e.stopPropagation();
  closePopovers();
  el.rmEnabled.checked = !!state.reminder.enabled;
  if (el.rmSound) el.rmSound.checked = state.reminder.sound !== false;
  el.rmInterval.value = String(state.reminder.intervalMin || 5);
  el.rmMessage.value = state.reminder.message || 'صلي على النبي';
  el.popoverReminder.style.top = '82px';
  el.popoverReminder.style.right = '12px';
  el.popoverReminder.classList.remove('hidden');
});
el.rmClose?.addEventListener('click', () => el.popoverReminder.classList.add('hidden'));
el.rmTestBtn?.addEventListener('click', () => {
  const testSound = el.rmSound ? !!el.rmSound.checked : (state.reminder?.sound !== false);
  showReminderBanner(el.rmMessage.value.trim() || 'صلي على النبي', testSound);
});
el.rmSaveBtn?.addEventListener('click', () => {
  state.reminder = {
    enabled: !!el.rmEnabled.checked,
    sound: el.rmSound ? !!el.rmSound.checked : true,
    intervalMin: Math.max(1, parseInt(el.rmInterval.value, 10) || 5),
    message: el.rmMessage.value.trim() || 'صلي على النبي'
  };
  applyReminderSchedule();
  saveConfig();
  el.popoverReminder.classList.add('hidden');
  showToast(state.reminder.enabled ? `Reminder set: every ${state.reminder.intervalMin} min` : 'Reminder turned off');
});

// ===== Lightweight In-App One-Click Updater (GitHub Releases, zero extra deps) =====
let pendingUpdateInfo = null;

async function checkForAppUpdates({ manual = false } = {}) {
  if (IS_SPLIT_MODE) return;
  if (manual) showToast('Checking for updates…', 1500);
  const info = await window.api.checkForUpdates();
  if (!info?.ok) {
    if (manual) showToast('Could not check for updates (offline?)', 2400);
    return;
  }
  if (info.hasUpdate) {
    pendingUpdateInfo = info;
    el.updateBannerText.textContent = `New update available: v${info.latestVersion}`;
    el.updateNowBtn.disabled = false;
    el.updateNowBtn.textContent = 'Update Now';
    el.updateBanner.classList.remove('hidden');
  } else if (manual) {
    showToast(`You're up to date (v${info.currentVersion})`, 2200);
  }
}

el.btnCheckUpdate?.addEventListener('click', () => checkForAppUpdates({ manual: true }));
document.getElementById('btn-about')?.addEventListener('click', async () => {
  const modal = document.getElementById('about-modal');
  const verEl = document.getElementById('about-version');
  if (!modal) return;
  try {
    const v = await window.api.getAppVersion?.();
    if (v && verEl) verEl.textContent = `v${v}`;
  } catch {}
  modal.classList.remove('hidden');
});
document.getElementById('about-close')?.addEventListener('click', () => {
  document.getElementById('about-modal')?.classList.add('hidden');
});
document.getElementById('about-modal')?.addEventListener('click', (e) => {
  if (e.target?.id === 'about-modal') e.target.classList.add('hidden');
});
document.getElementById('about-github-btn')?.addEventListener('click', () => {
  window.api.openExternalUrl('https://github.com/AhmedUsama29');
});
document.getElementById('about-linkedin-btn')?.addEventListener('click', () => {
  window.api.openExternalUrl('https://www.linkedin.com/in/ahmedosama29/');
});
const REPO_URL = 'https://github.com/AhmedUsama29/Exception-PDF';
const FEEDBACK_URL = 'https://github.com/AhmedUsama29/Exception-PDF/issues/new';
document.getElementById('about-star-btn')?.addEventListener('click', () => window.api.openExternalUrl(REPO_URL));
document.getElementById('about-feedback-btn')?.addEventListener('click', () => window.api.openExternalUrl(FEEDBACK_URL));
document.getElementById('empty-star-btn')?.addEventListener('click', () => window.api.openExternalUrl(REPO_URL));
document.getElementById('empty-feedback-btn')?.addEventListener('click', () => window.api.openExternalUrl(FEEDBACK_URL));

// Gentle, non-blocking GitHub Star & Share prompt (at most once every 90 days, never on first launch)
(function initGentleSupportPrompt() {
  if (IS_SPLIT_MODE) return;
  const KEY = 'ex_support_prompt_v1';
  const COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000; // 90 days (~3 months)
  const MIN_LAUNCHES = 5;
  let data;
  try {
    data = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    data = {};
  }
  if (data.dismissedForever) return;
  data.launches = (Number(data.launches) || 0) + 1;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}

  const now = Date.now();
  if (data.launches < MIN_LAUNCHES) return;
  if (data.lastShownAt && (now - data.lastShownAt) < COOLDOWN_MS) return;

  const saveState = (patch) => {
    Object.assign(data, patch);
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
  };

  setTimeout(() => {
    if (document.getElementById('support-nudge')) return;
    if (document.fullscreenElement) return;
    saveState({ lastShownAt: Date.now() });

    const card = document.createElement('div');
    card.id = 'support-nudge';
    card.className = 'support-nudge';
    card.innerHTML = `
      <button type="button" class="support-nudge-close" aria-label="Close" title="Remind me later">×</button>
      <div class="support-nudge-title">Enjoying Exception PDF?</div>
      <div class="support-nudge-text">It's free &amp; open-source. A quick star on GitHub or sharing it with a friend helps a lot.</div>
      <div class="support-nudge-actions">
        <button type="button" class="primary-btn support-nudge-star">★ Star on GitHub</button>
        <button type="button" class="secondary-btn support-nudge-share">Share link</button>
      </div>
      <button type="button" class="support-nudge-never">Don't show again</button>
    `;
    const dismiss = () => {
      card.classList.remove('is-visible');
      setTimeout(() => card.remove(), 220);
    };
    card.querySelector('.support-nudge-close').onclick = dismiss;
    card.querySelector('.support-nudge-never').onclick = () => {
      saveState({ dismissedForever: true });
      dismiss();
    };
    card.querySelector('.support-nudge-star').onclick = () => {
      window.api.openExternalUrl(REPO_URL);
      saveState({ dismissedForever: true });
      dismiss();
    };
    card.querySelector('.support-nudge-share').onclick = () => {
      window.api.copyText?.(REPO_URL);
      showToast('Link copied — thanks for sharing!', 2400);
      dismiss();
    };
    document.body.appendChild(card);
    requestAnimationFrame(() => card.classList.add('is-visible'));
  }, 25000);
})();
el.updateDismissBtn?.addEventListener('click', () => el.updateBanner?.classList.add('hidden'));
el.updateNowBtn?.addEventListener('click', async () => {
  if (!pendingUpdateInfo?.zipballUrl) {
    if (pendingUpdateInfo?.releaseUrl) window.api.openExternalUrl(pendingUpdateInfo.releaseUrl);
    return;
  }
  el.updateNowBtn.disabled = true;
  el.updateNowBtn.textContent = 'Updating…';
  el.updateBannerText.textContent = `Downloading v${pendingUpdateInfo.latestVersion}…`;
  try {
    localStorage.setItem('pending_whats_new', JSON.stringify({
      version: pendingUpdateInfo.latestVersion,
      notes: pendingUpdateInfo.notes || ''
    }));
  } catch {}
  const res = await window.api.applyUpdate(pendingUpdateInfo.zipballUrl);
  if (!res?.ok) {
    try { localStorage.removeItem('pending_whats_new'); } catch {}
    el.updateNowBtn.disabled = false;
    el.updateNowBtn.textContent = 'Open GitHub';
    el.updateBannerText.textContent = `Auto-update failed: ${res?.error || 'error'}`;
    pendingUpdateInfo.zipballUrl = '';
  } else {
    el.updateBannerText.textContent = 'Updated! Restarting…';
  }
});

// ===== Close Warning Modal (Save / Keep in Session / Discard) =====
let pendingCloseTabId = null;

function hideCloseModal() {
  pendingCloseTabId = null;
  el.closeDiscardBtn.textContent = 'Discard Changes';
  el.closeKeepBtn.textContent = 'Keep in Session';
  el.closeSaveBtn.textContent = 'Save & Close';
  el.closeModal.classList.add('hidden');
}

el.closeModalX.onclick = hideCloseModal;

el.closeSaveBtn.onclick = async () => {
  if (pendingCloseTabId) {
    const tabId = pendingCloseTabId;
    const tab = state.tabs.find((t) => t.id === tabId);
    hideCloseModal();
    if (!tab) return;
    const exportAnn = await prepareAnnotationsForExport(tab);
    const res = await window.api.savePdfFile({
      filePath: tab.path,
      sourcePath: tab.sourcePath || null,
      saveAs: !tab.path,
      defaultName: tab.suggestedSavePath || `${tab.name}.pdf`,
      annotations: exportAnn,
      pagePlan: tab.pagePlan,
      bookmarks: getTabBookmarks(tab)
    });
    if (res?.ok) {
      tab.dirty = false;
      if (tab.path) await window.api.clearDraft(tab.path);
      finalizeCloseTab(tabId);
    }
    return;
  }
  try {
    const dirtyTabs = state.tabs.filter((t) => t.dirty);
    for (const tab of dirtyTabs) {
      const exportAnn = await prepareAnnotationsForExport(tab);
      const res = await window.api.savePdfFile({
        filePath: tab.path,
        sourcePath: tab.sourcePath || null,
        saveAs: false,
        defaultName: tab.suggestedSavePath || `${tab.name}.pdf`,
        annotations: exportAnn,
        pagePlan: tab.pagePlan,
        bookmarks: getTabBookmarks(tab)
      });
      if (res.ok) {
        tab.dirty = false;
        await window.api.clearDraft(tab.path);
      }
    }
    await saveConfig({ restoreSession: true });
  } finally {
    window.api.forceClose();
  }
};

el.closeKeepBtn.onclick = async () => {
  if (pendingCloseTabId) {
    hideCloseModal();
    return;
  }
  try {
    const dirtyTabs = state.tabs.filter((t) => t.dirty);
    for (const tab of dirtyTabs) {
      await window.api.saveDraft({
        filePath: tab.path,
        annotations: tab.annotations,
        pagePlan: tab.pagePlan
      });
    }
    await saveConfig({ restoreSession: true });
  } finally {
    window.api.forceClose();
  }
};

el.closeDiscardBtn.onclick = async () => {
  if (pendingCloseTabId) {
    const tabId = pendingCloseTabId;
    const tab = state.tabs.find((t) => t.id === tabId);
    hideCloseModal();
    if (tab?.path) await window.api.clearDraft(tab.path);
    finalizeCloseTab(tabId);
    return;
  }
  try {
    for (const tab of state.tabs) {
      if (tab.path) await window.api.clearDraft(tab.path);
    }
    await saveConfig({ restoreSession: true });
  } finally {
    window.api.forceClose();
  }
};

window.api.onRequestCloseCheck(async () => {
  if (IS_SPLIT_MODE) return;
  pendingCloseTabId = null;
  el.closeDiscardBtn.textContent = 'Discard Changes';
  el.closeKeepBtn.classList.add('hidden');
  el.closeSaveBtn.textContent = 'Save & Close';
  const dirtyTabs = state.tabs.filter((t) => t.dirty);
  if (dirtyTabs.length === 0) {
    await saveConfig({ restoreSession: true });
    window.api.forceClose();
    return;
  }
  const names = dirtyTabs.map((t) => `"${t.name}"`).join(', ');
  el.closeModalMsg.textContent = `You have unsaved changes in ${dirtyTabs.length} file(s): ${names}. Save changes or discard before closing? (Your open tabs will be restored next time.)`;
  el.closeModal.classList.remove('hidden');
});

function renderSimpleNotesMarkdown(md) {
  const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = esc(md).split(/\r?\n/);
  const out = [];
  let inUl = false;
  for (const line of lines) {
    const t = line.trim();
    if (/^###\s+/.test(t)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      out.push(`<h4 style="margin:10px 0 4px;font-size:13px;color:var(--accent);">${t.replace(/^###\s+/, '')}</h4>`);
    } else if (/^##\s+/.test(t)) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      out.push(`<h3 style="margin:6px 0 8px;font-size:14.5px;">${t.replace(/^##\s+/, '')}</h3>`);
    } else if (/^[-*]\s+/.test(t)) {
      if (!inUl) { out.push('<ul style="margin:4px 0 6px 18px;">'); inUl = true; }
      const item = t.replace(/^[-*]\s+/, '')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code style="background:var(--bg-input);padding:1px 4px;border-radius:4px;">$1</code>');
      out.push(`<li style="margin-bottom:3px;">${item}</li>`);
    } else if (t) {
      if (inUl) { out.push('</ul>'); inUl = false; }
      const p = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code style="background:var(--bg-input);padding:1px 4px;border-radius:4px;">$1</code>');
      out.push(`<p style="margin:4px 0;">${p}</p>`);
    }
  }
  if (inUl) out.push('</ul>');
  return out.join('\n');
}

function maybeShowWhatsNewModal() {
  if (IS_SPLIT_MODE) return;
  try {
    const raw = localStorage.getItem('pending_whats_new');
    if (!raw) return;
    localStorage.removeItem('pending_whats_new');
    const data = JSON.parse(raw);
    const modal = document.getElementById('whats-new-modal');
    const title = document.getElementById('whats-new-title');
    const body = document.getElementById('whats-new-body');
    if (!modal || !title || !body) return;
    title.textContent = `What's New in v${data?.version || ''}`;
    body.innerHTML = data?.notes
      ? renderSimpleNotesMarkdown(data.notes)
      : '<p>Exception PDF has been updated to the latest version!</p>';
    const close = () => modal.classList.add('hidden');
    document.getElementById('whats-new-close').onclick = close;
    document.getElementById('whats-new-ok').onclick = close;
    modal.classList.remove('hidden');
  } catch {}
}

// ===== Bootstrap =====
async function init() {
  const cfg = await window.api.loadConfig();
  if (cfg) {
    if (cfg.theme) state.theme = cfg.theme;
    if (typeof cfg.invertPdf === 'boolean') state.invertPdf = cfg.invertPdf;
    if (cfg.tabLayout === 'vertical' || cfg.tabLayout === 'horizontal') state.tabLayout = cfg.tabLayout;
    if (['top', 'left', 'right'].includes(cfg.fsToolbarPos)) state.fsToolbarPos = cfg.fsToolbarPos;
    if (typeof cfg.verticalTabsWidth === 'number' && cfg.verticalTabsWidth >= 160 && cfg.verticalTabsWidth <= 400) {
      state.verticalTabsWidth = cfg.verticalTabsWidth;
    }
    if (cfg.penColor) state.penColor = cfg.penColor;
    if (cfg.penWidth) state.penWidth = cfg.penWidth;
    if (cfg.hlColor) state.hlColor = cfg.hlColor;
    if (cfg.hlWidth) state.hlWidth = cfg.hlWidth;
    if (typeof cfg.hlOpacity === 'number' && cfg.hlOpacity >= 0.15 && cfg.hlOpacity <= 0.85) {
      state.hlOpacity = cfg.hlOpacity;
    }
    if (cfg.eraserColor) state.eraserColor = cfg.eraserColor;
    if (cfg.eraserSize) state.eraserSize = cfg.eraserSize;
    if (typeof cfg.laserSize === 'number' && cfg.laserSize >= 6 && cfg.laserSize <= 36) {
      state.laserSize = cfg.laserSize;
    }
    if (cfg.textColor) state.textColor = cfg.textColor;
    if (cfg.textSize) state.textSize = cfg.textSize;
    if (cfg.shortcuts) state.shortcuts = { ...getDefaultShortcuts(), ...cfg.shortcuts };
    if (Array.isArray(cfg.groups)) state.groups = cfg.groups;
    if (cfg.readingPositions && typeof cfg.readingPositions === 'object') {
      state.readingPositions = { ...cfg.readingPositions };
    }
    if (cfg.bookmarks && typeof cfg.bookmarks === 'object') {
      state.bookmarks = { ...cfg.bookmarks };
    }
    if (cfg.reminder && typeof cfg.reminder === 'object') {
      state.reminder = {
        enabled: !!cfg.reminder.enabled,
        sound: typeof cfg.reminder.sound === 'boolean' ? cfg.reminder.sound : true,
        intervalMin: Math.max(1, parseInt(cfg.reminder.intervalMin, 10) || 5),
        message: String(cfg.reminder.message || 'صلي على النبي')
      };
    }
    if (cfg.prayer && typeof cfg.prayer === 'object') {
      state.prayer = {
        enabled: typeof cfg.prayer.enabled === 'boolean' ? cfg.prayer.enabled : true
      };
    }
  }

  applyTheme();
  applyTabLayout();
  renderPalettes();
  applyReminderSchedule();
  setTool('scroll', { silent: true });
  maybeShowWhatsNewModal();
  setTimeout(() => checkForAppUpdates({ manual: false }), 2500);

  if (IS_SPLIT_MODE) {
    // Tell main window when the user focuses or zooms inside the right split pane
    document.addEventListener('pointerdown', () => {
      if (window.parent !== window) {
        const t = getActiveTab();
        window.parent.postMessage({ type: 'split-focused', zoom: t?.zoom || 1.0 }, '*');
      }
    }, true);

    // Embedded split-screen pane: listen for commands from the main window instead of restoring all tabs!
    window.addEventListener('message', async (ev) => {
      const msg = ev.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'split-zoom-cmd') {
        const t = getActiveTab();
        if (!t) return;
        if (msg.action === 'in') await setZoom(t.zoom + 0.15);
        else if (msg.action === 'out') await setZoom(t.zoom - 0.15);
        else if (msg.action === 'reset') await setZoom(1.0);
        else if (msg.action === 'set' && typeof msg.val === 'number') await setZoom(msg.val);
        else if (msg.action === 'fit-width') await fitWidth();
        else if (msg.action === 'fit-page') await fitPage();
        if (window.parent !== window) {
          window.parent.postMessage({ type: 'split-zoom-changed', zoom: t.zoom }, '*');
        }
        return;
      }
      if (msg.type === 'split-snapshot-state') {
        const cur = getActiveTab();
        if (cur) {
          window.parent.postMessage({
            type: 'split-snapshot-reply',
            ownerTabId: msg.ownerTabId,
            zoom: cur.zoom,
            annotations: cloneAnnotations(cur.annotations),
            pagePlan: JSON.parse(JSON.stringify(cur.pagePlan || [])),
            dirty: !!cur.dirty
          }, '*');
        }
        return;
      }
      if (msg.type === 'split-clear') {
        const oldTabs = state.tabs.slice();
        state.tabs = [];
        state.activeTabId = null;
        for (const t of oldTabs) releaseTabPdfResources(t);
        await renderActiveTab();
        return;
      }
      if (msg.type === 'split-open-pdf' && msg.path) {
        const oldTabs = state.tabs.slice();
        state.tabs = [];
        state.activeTabId = null;
        for (const t of oldTabs) releaseTabPdfResources(t);
        const opened = await openPdfPath(msg.path, { zoom: msg.zoom || 1.15, activate: true });
        if (opened && msg.annotations) {
          opened.annotations = msg.annotations;
          if (Array.isArray(msg.pagePlan) && msg.pagePlan.length) {
            opened.pagePlan = msg.pagePlan;
            opened.numPages = msg.pagePlan.length;
          }
          opened.dirty = !!msg.dirty;
          await renderActiveTab();
        }
      } else if (msg.type === 'split-request-return-tab') {
        const cur = getActiveTab();
        if (cur) {
          window.parent.postMessage({
            type: 'split-return-tab',
            path: cur.path,
            name: cur.name,
            isNotebook: !!cur.isNotebook,
            zoom: cur.zoom,
            annotations: cloneAnnotations(cur.annotations),
            pagePlan: JSON.parse(JSON.stringify(cur.pagePlan || [])),
            dirty: !!cur.dirty
          }, '*');
          const oldTabs = state.tabs.slice();
          state.tabs = [];
          state.activeTabId = null;
          for (const t of oldTabs) releaseTabPdfResources(t);
          await renderActiveTab();
        } else {
          window.parent.postMessage({ type: 'split-return-tab', empty: true }, '*');
        }
      } else if (msg.type === 'split-new-notebook') {
        const oldTabs = state.tabs.slice();
        state.tabs = [];
        state.activeTabId = null;
        for (const t of oldTabs) releaseTabPdfResources(t);
        const nb = await createNewNotebook(msg.template || 'blank');
        if (nb) {
          if (msg.name) nb.name = msg.name;
          if (Array.isArray(msg.pagePlan) && msg.pagePlan.length) {
            nb.pagePlan = msg.pagePlan;
            nb.numPages = msg.pagePlan.length;
          }
          if (msg.annotations) nb.annotations = msg.annotations;
          if (typeof msg.zoom === 'number') nb.zoom = msg.zoom;
          nb.dirty = !!msg.dirty;
          renderTabs();
          await renderActiveTab();
        }
      } else if (msg.type === 'split-set-theme') {
        if (msg.theme) state.theme = msg.theme;
        if (typeof msg.invertPdf === 'boolean') state.invertPdf = msg.invertPdf;
        applyTheme();
      } else if (msg.type === 'split-sync-tool') {
        if (msg.penColor) state.penColor = msg.penColor;
        if (typeof msg.penWidth === 'number') state.penWidth = msg.penWidth;
        if (msg.hlColor) state.hlColor = msg.hlColor;
        if (typeof msg.hlWidth === 'number') state.hlWidth = msg.hlWidth;
        if (typeof msg.hlOpacity === 'number') state.hlOpacity = msg.hlOpacity;
        if (typeof msg.eraserSize === 'number') state.eraserSize = msg.eraserSize;
        if (typeof msg.laserSize === 'number') state.laserSize = msg.laserSize;
        if (msg.textColor) state.textColor = msg.textColor;
        if (typeof msg.textSize === 'number') state.textSize = msg.textSize;
        if (msg.tool) setTool(msg.tool, { silent: true });
        updatePenCursor();
        updateHlCursor();
        updateEraserCursorStyle();
      }
    });
    return;
  }

  // If this window was spawned by tearing out a tab, load ONLY that detached tab!
  const detached = await window.api.getDetachedTab();
  if (detached) {
    if (detached.path) {
      const opened = await openPdfPath(detached.path, { zoom: detached.zoom || 1.15, activate: true });
      if (opened) {
        opened.annotations = detached.annotations || opened.annotations;
        opened.pagePlan = detached.pagePlan || opened.pagePlan;
        opened.dirty = !!detached.dirty;
        renderTabs();
        await renderActiveTab();
      }
    } else {
      const nb = {
        id: uid(),
        path: '',
        name: detached.name || 'Notebook',
        isNotebook: true,
        pdfDoc: null,
        numPages: (detached.pagePlan || []).length || 1,
        pagePlan: detached.pagePlan || [{ type: 'blank', key: `note:${uid()}`, template: 'blank', width: 612, height: 792, collapsed: false, images: [] }],
        zoom: detached.zoom || 1.0,
        scrollTop: 0,
        scrollLeft: 0,
        groupId: null,
        annotations: detached.annotations || {},
        dirty: !!detached.dirty,
        undoStack: [],
        redoStack: []
      };
      state.tabs.push(nb);
      state.activeTabId = nb.id;
      renderTabs();
      await renderActiveTab();
    }
    return;
  }

  const initialFiles = await window.api.getInitialFiles();
  const hasInitialFiles = Array.isArray(initialFiles) && initialFiles.length > 0;
  const shouldRestore = !!(cfg?.restoreSession && cfg?.openTabs?.length);
  if (!shouldRestore) {
    state.groups = [];
  }

  if (shouldRestore) {
    for (const t of cfg.openTabs) {
      await openPdfPath(t.path, {
        groupId: t.groupId || null,
        zoom: t.zoom || 1.15,
        activate: !hasInitialFiles && t.path === cfg.activePath
      });
    }
  }

  if (hasInitialFiles) {
    for (let i = 0; i < initialFiles.length; i++) {
      await openPdfPath(initialFiles[i], { activate: i === 0 });
    }
  }

  if (!state.activeTabId && state.tabs.length) {
    state.activeTabId = state.tabs[0].id;
  }
  renderTabs();
  await renderActiveTab();
}

init();
