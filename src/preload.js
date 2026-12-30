const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getPathForFile: (file) => webUtils.getPathForFile(file),
  minimize: () => ipcRenderer.send('win-minimize'),
  maximize: () => ipcRenderer.send('win-maximize'),
  close: () => ipcRenderer.send('win-close'),
  forceClose: () => ipcRenderer.send('win-force-close'),
  detachTab: (payload) => ipcRenderer.invoke('detach-tab', payload),
  tryAttachTab: (payload) => ipcRenderer.invoke('try-attach-tab', payload),
  onAttachTab: (cb) => ipcRenderer.on('attach-tab', (_e, payload) => cb(payload)),
  getDetachedTab: () => ipcRenderer.invoke('get-detached-tab'),
  onRequestCloseCheck: (cb) => ipcRenderer.on('request-close-check', () => cb()),
  saveDraft: (payload) => ipcRenderer.invoke('save-draft', payload),
  clearDraft: (filePath) => ipcRenderer.invoke('clear-draft', filePath),
  isMaximized: () => ipcRenderer.invoke('win-is-maximized'),
  onMaximizedChanged: (cb) => ipcRenderer.on('window-maximized-changed', (_e, val) => cb(val)),
  setFullScreen: (flag) => ipcRenderer.send('win-set-fullscreen', flag),
  onFullScreenChanged: (cb) => ipcRenderer.on('window-fullscreen-changed', (_e, val) => cb(val)),

  getInitialFiles: () => ipcRenderer.invoke('get-initial-files'),
  onOpenExternalFiles: (cb) => ipcRenderer.on('open-external-files', (_e, files) => cb(files)),

  openFileDialog: () => ipcRenderer.invoke('open-file-dialog'),
  readPdfFile: (filePath) => ipcRenderer.invoke('read-pdf-file', filePath),
  convertWordToPdf: (filePath) => ipcRenderer.invoke('convert-word-to-pdf', filePath),
  savePdfFile: (payload) => ipcRenderer.invoke('save-pdf-file', payload),
  printPdf: (payload) => ipcRenderer.invoke('print-pdf', payload),
  revealInExplorer: (filePath) => ipcRenderer.send('reveal-in-explorer', filePath),
  copyText: (text) => ipcRenderer.send('copy-text', text),
  translateText: (text, target = 'ar', source = 'auto') => ipcRenderer.invoke('translate-text', { text, target, source }),
  copyImageDataUrl: (dataUrl) => ipcRenderer.invoke('copy-image-dataurl', dataUrl),
  readClipboardImage: () => ipcRenderer.invoke('read-clipboard-image'),
  audioListSessions: () => ipcRenderer.invoke('audio-list-sessions'),
  audioSetVolume: (pid, volume) => ipcRenderer.invoke('audio-set-volume', { pid, volume }),
  audioSetMute: (pid, muted) => ipcRenderer.invoke('audio-set-mute', { pid, muted }),
  audioMediaAction: (cmd, position) => ipcRenderer.invoke('audio-media-action', { cmd, position }),
  openWindowsMixer: () => ipcRenderer.send('open-windows-mixer'),

  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  onReminderTick: (cb) => ipcRenderer.on('reminder-tick', (_e, payload) => cb(payload)),

  getPrayerTimes: (opts) => ipcRenderer.invoke('get-prayer-times', opts),
  onPrayerNotify: (cb) => ipcRenderer.on('prayer-notify', (_e, payload) => cb(payload)),

  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  applyUpdate: (zipUrl) => ipcRenderer.invoke('apply-update', zipUrl),
  openExternalUrl: (url) => ipcRenderer.send('open-external-url', url)
});
