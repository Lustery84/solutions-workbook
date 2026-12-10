/* Solutions Pre-Intermediate 3rd Ed — Interactive Workbook Engine
   Persistence: IndexedDB (primary) + localStorage (meta/last page) + JSON Backup/Restore + PDF Export */

const TOTAL_PAGES = 130;
const DB_NAME = 'SolutionsWorkbookDB_v1';
const DB_VERSION = 1;
const STORE_PAGES = 'pages';
const META_KEY = 'solutions_wb_meta_v1';

const UNITS = [
  { code: 'CV', title: 'Bìa & Mục lục', startPdf: 1, endPdf: 4, bookLabel: 'Cover' },
  { code: 'I',  title: 'Introduction', startPdf: 5, endPdf: 8, bookLabel: 'p.4–7' },
  { code: 'U1', title: 'Unit 1: Feelings', startPdf: 9, endPdf: 16, bookLabel: 'p.8–15' },
  { code: 'R1', title: 'Review 1 & Exam Skills 1', startPdf: 17, endPdf: 20, bookLabel: 'p.16–19' },
  { code: 'U2', title: 'Unit 2: Adventure', startPdf: 21, endPdf: 28, bookLabel: 'p.20–27' },
  { code: 'R2', title: 'Review 2', startPdf: 29, endPdf: 30, bookLabel: 'p.28–29' },
  { code: 'U3', title: 'Unit 3: On Screen', startPdf: 31, endPdf: 38, bookLabel: 'p.30–37' },
  { code: 'R3', title: 'Review 3 & Exam Skills 2', startPdf: 39, endPdf: 42, bookLabel: 'p.38–41' },
  { code: 'U4', title: 'Unit 4: Our planet', startPdf: 43, endPdf: 50, bookLabel: 'p.42–49' },
  { code: 'R4', title: 'Review 4', startPdf: 51, endPdf: 52, bookLabel: 'p.50–51' },
  { code: 'U5', title: 'Unit 5: Ambition', startPdf: 53, endPdf: 60, bookLabel: 'p.52–59' },
  { code: 'R5', title: 'Review 5 & Exam Skills 3', startPdf: 61, endPdf: 64, bookLabel: 'p.60–63' },
  { code: 'U6', title: 'Unit 6: Tourism', startPdf: 65, endPdf: 72, bookLabel: 'p.64–71' },
  { code: 'R6', title: 'Review 6', startPdf: 73, endPdf: 74, bookLabel: 'p.72–73' },
  { code: 'U7', title: 'Unit 7: Money', startPdf: 75, endPdf: 82, bookLabel: 'p.74–81' },
  { code: 'R7', title: 'Review 7 & Exam Skills 4', startPdf: 83, endPdf: 86, bookLabel: 'p.82–85' },
  { code: 'U8', title: 'Unit 8: Crime', startPdf: 87, endPdf: 94, bookLabel: 'p.86–93' },
  { code: 'R8', title: 'Review 8', startPdf: 95, endPdf: 96, bookLabel: 'p.94–95' },
  { code: 'U9', title: 'Unit 9: Science', startPdf: 97, endPdf: 104, bookLabel: 'p.96–103' },
  { code: 'R9', title: 'Review 9 & Exam Skills 5', startPdf: 105, endPdf: 108, bookLabel: 'p.104–107' },
  { code: 'CR', title: 'Cumulative Reviews 1–5', startPdf: 109, endPdf: 118, bookLabel: 'p.108–117' },
  { code: 'BK', title: 'Writing, Functions & Wordlist', startPdf: 119, endPdf: 130, bookLabel: 'p.118–129' },
];

const TOOL_HINTS = {
  text: 'Click chỗ trống để gõ → Enter để chốt. Giữ nút "Kéo" hoặc Alt + mũi tên (↑↓←→) để căn khớp dòng kẻ.',
  pen: 'Giữ chuột và kéo để khoanh tròn đáp án, nối cột hoặc viết tay trực tiếp lên trang.',
  highlighter: 'Kéo chuột để tô sáng từ khóa hoặc đoạn văn đọc hiểu.',
  check: 'Click vào ô vuông hoặc đáp án đúng để đóng dấu tích ✓.',
  select: 'Kéo thả các ô chữ hoặc dấu tích để căn chỉnh lại vị trí.',
  eraser: 'Click hoặc kéo qua nét vẽ, ô chữ hay dấu tích để xóa.',
};

// State
const state = {
  db: null,
  currentPage: 5, // Start at Introduction p.4 by default for first-time users
  tool: 'text',
  color: '#1D4ED8',
  fontSize: 16,
  penWidth: 3,
  highlightWidth: 16,
  zoom: 1.0,
  pageData: { texts: [], strokes: [], stamps: [] },
  completedPages: new Set(),
  history: [],
  historyIndex: -1,
  isDrawing: false,
  currentStroke: null,
  activeTab: 'units',
  saveTimer: null,
};

// DOM refs
const els = {
  sidebar: document.getElementById('sidebar'),
  btnToggleSidebar: document.getElementById('btnToggleSidebar'),
  sidebarUnits: document.getElementById('sidebarUnits'),
  sidebarDone: document.getElementById('sidebarDone'),
  progressCount: document.getElementById('progressCount'),
  progressBarFill: document.getElementById('progressBarFill'),
  doneTabCount: document.getElementById('doneTabCount'),
  jumpPageInput: document.getElementById('jumpPageInput'),
  btnJumpPage: document.getElementById('btnJumpPage'),

  viewport: document.getElementById('viewport'),
  pageSheet: document.getElementById('pageSheet'),
  pageSkeleton: document.getElementById('pageSkeleton'),
  pageImage: document.getElementById('pageImage'),
  drawCanvas: document.getElementById('drawCanvas'),
  annotationLayer: document.getElementById('annotationLayer'),

  toolHint: document.getElementById('toolHint'),
  toolHintText: document.getElementById('toolHintText'),
  btnDismissHint: document.getElementById('btnDismissHint'),

  sizeLabel: document.getElementById('sizeLabel'),
  btnSizeDown: document.getElementById('btnSizeDown'),
  btnSizeUp: document.getElementById('btnSizeUp'),
  btnUndo: document.getElementById('btnUndo'),
  btnRedo: document.getElementById('btnRedo'),
  btnClearPage: document.getElementById('btnClearPage'),

  saveStatus: document.getElementById('saveStatus'),
  saveStatusText: document.getElementById('saveStatusText'),

  btnPrevPage: document.getElementById('btnPrevPage'),
  btnNextPage: document.getElementById('btnNextPage'),
  bookPageLabel: document.getElementById('bookPageLabel'),
  pdfPageLabel: document.getElementById('pdfPageLabel'),
  btnZoomOut: document.getElementById('btnZoomOut'),
  btnZoomIn: document.getElementById('btnZoomIn'),
  btnZoomFit: document.getElementById('btnZoomFit'),

  btnDataMenu: document.getElementById('btnDataMenu'),
  dataMenu: document.getElementById('dataMenu'),
  btnExportPagePdf: document.getElementById('btnExportPagePdf'),
  btnExportAllPdf: document.getElementById('btnExportAllPdf'),
  exportAllSub: document.getElementById('exportAllSub'),
  btnBackupJson: document.getElementById('btnBackupJson'),
  btnRestoreJson: document.getElementById('btnRestoreJson'),
  restoreFileInput: document.getElementById('restoreFileInput'),

  btnHelpModal: document.getElementById('btnHelpModal'),
  helpModal: document.getElementById('helpModal'),
  btnCloseHelp: document.getElementById('btnCloseHelp'),

  toast: document.getElementById('toast'),
  exportModal: document.getElementById('exportModal'),
  exportModalSub: document.getElementById('exportModalSub'),
  exportProgressFill: document.getElementById('exportProgressFill'),
};

const ctx = els.drawCanvas.getContext('2d');

// ============================================================
// IndexedDB Persistence Layer
// ============================================================
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_PAGES)) {
        db.createObjectStore(STORE_PAGES, { keyPath: 'page' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function dbGetPage(page) {
  return new Promise((resolve) => {
    if (!state.db) return resolve(emptyPageData());
    const tx = state.db.transaction(STORE_PAGES, 'readonly');
    const req = tx.objectStore(STORE_PAGES).get(page);
    req.onsuccess = () => {
      const res = req.result;
      resolve(res ? {
        texts: res.texts || [],
        strokes: res.strokes || [],
        stamps: res.stamps || [],
      } : emptyPageData());
    };
    req.onerror = () => resolve(emptyPageData());
  });
}

function dbSavePage(page, data) {
  return new Promise((resolve, reject) => {
    if (!state.db) return resolve();
    const hasContent = (data.texts.length + data.strokes.length + data.stamps.length) > 0;
    const tx = state.db.transaction(STORE_PAGES, 'readwrite');
    const store = tx.objectStore(STORE_PAGES);
    if (hasContent) {
      store.put({
        page,
        texts: data.texts,
        strokes: data.strokes,
        stamps: data.stamps,
        updatedAt: Date.now(),
      });
      state.completedPages.add(page);
    } else {
      store.delete(page);
      state.completedPages.delete(page);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function dbGetAllPages() {
  return new Promise((resolve) => {
    if (!state.db) return resolve([]);
    const tx = state.db.transaction(STORE_PAGES, 'readonly');
    const req = tx.objectStore(STORE_PAGES).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve([]);
  });
}

function emptyPageData() {
  return { texts: [], strokes: [], stamps: [] };
}

function cloneData(d) {
  return JSON.parse(JSON.stringify(d));
}

function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({
      lastPage: state.currentPage,
      zoom: state.zoom,
      color: state.color,
      fontSize: state.fontSize,
    }));
  } catch {}
}

function loadMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return;
    const m = JSON.parse(raw);
    if (m.lastPage >= 1 && m.lastPage <= TOTAL_PAGES) state.currentPage = m.lastPage;
    if (m.zoom >= 0.5 && m.zoom <= 2.0) state.zoom = m.zoom;
    if (m.color) state.color = m.color;
    if (m.fontSize) state.fontSize = m.fontSize;
  } catch {}
}

// ============================================================
// Save Indicator & History
// ============================================================
function scheduleSave(immediate = false) {
  setSaveStatus('saving');
  clearTimeout(state.saveTimer);
  const doSave = async () => {
    await dbSavePage(state.currentPage, state.pageData);
    saveMeta();
    updateProgressUI();
    setSaveStatus('saved');
  };
  if (immediate) {
    doSave();
  } else {
    state.saveTimer = setTimeout(doSave, 220);
  }
}

function setSaveStatus(mode) {
  if (mode === 'saving') {
    els.saveStatus.className = 'save-pill saving';
    els.saveStatus.querySelector('i').className = 'ph ph-circle-notch';
    els.saveStatusText.textContent = 'Đang lưu...';
  } else {
    els.saveStatus.className = 'save-pill saved';
    els.saveStatus.querySelector('i').className = 'ph-fill ph-check-circle';
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    els.saveStatusText.textContent = `Đã lưu ${hh}:${mm}`;
  }
}

function pushHistory() {
  state.history = state.history.slice(0, state.historyIndex + 1);
  state.history.push(cloneData(state.pageData));
  if (state.history.length > 40) state.history.shift();
  state.historyIndex = state.history.length - 1;
  updateUndoRedoButtons();
}

function undo() {
  if (state.historyIndex <= 0) return;
  state.historyIndex--;
  state.pageData = cloneData(state.history[state.historyIndex]);
  renderAllAnnotations();
  updateUndoRedoButtons();
  scheduleSave(true);
}

function redo() {
  if (state.historyIndex >= state.history.length - 1) return;
  state.historyIndex++;
  state.pageData = cloneData(state.history[state.historyIndex]);
  renderAllAnnotations();
  updateUndoRedoButtons();
  scheduleSave(true);
}

function updateUndoRedoButtons() {
  els.btnUndo.disabled = state.historyIndex <= 0;
  els.btnRedo.disabled = state.historyIndex >= state.history.length - 1;
}

// ============================================================
// Page Navigation & Rendering
// ============================================================
function getBookLabel(pdfPage) {
  if (pdfPage === 1) return 'Bìa sách';
  if (pdfPage === 2) return 'Trang tên sách';
  if (pdfPage === 3) return 'Bản quyền';
  if (pdfPage === 4) return 'Mục lục';
  return `Sách tr. ${pdfPage - 1}`;
}

function getPageImageUrl(pdfPage) {
  return `pages/p${String(pdfPage).padStart(3, '0')}.webp`;
}

async function goToPage(pdfPage) {
  const target = Math.max(1, Math.min(TOTAL_PAGES, pdfPage));
  // Flush any pending save on current page first
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    await dbSavePage(state.currentPage, state.pageData);
  }

  state.currentPage = target;
  saveMeta();

  // Update UI labels
  els.bookPageLabel.textContent = getBookLabel(target);
  els.pdfPageLabel.textContent = `${target} / ${TOTAL_PAGES}`;
  els.btnPrevPage.disabled = target <= 1;
  els.btnNextPage.disabled = target >= TOTAL_PAGES;

  // Load image with skeleton
  els.pageSkeleton.classList.remove('loaded');
  els.pageImage.onload = () => {
    els.pageSkeleton.classList.add('loaded');
    resizeCanvas();
    renderStrokes();
  };
  els.pageImage.src = getPageImageUrl(target);

  // Preload neighbor pages
  if (target + 1 <= TOTAL_PAGES) { const img = new Image(); img.src = getPageImageUrl(target + 1); }
  if (target - 1 >= 1) { const img = new Image(); img.src = getPageImageUrl(target - 1); }

  // Load saved annotations from IndexedDB
  state.pageData = await dbGetPage(target);
  state.history = [cloneData(state.pageData)];
  state.historyIndex = 0;
  updateUndoRedoButtons();
  renderAllAnnotations();
  renderSidebarUnits();
  renderSidebarDone();
  els.viewport.scrollTop = 0;
}

function applyZoom() {
  const baseWidth = Math.min(860, window.innerWidth - (els.sidebar.classList.contains('collapsed') ? 60 : 340));
  const finalWidth = Math.max(320, Math.round(Math.max(baseWidth, 680) * state.zoom));
  els.pageSheet.style.width = `${finalWidth}px`;
  els.btnZoomFit.textContent = `${Math.round(state.zoom * 100)}%`;
  requestAnimationFrame(() => {
    resizeCanvas();
    renderAllAnnotations();
  });
  saveMeta();
}

function resizeCanvas() {
  const rect = els.pageSheet.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  els.drawCanvas.width = Math.round(rect.width * dpr);
  els.drawCanvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// ============================================================
// Annotations Rendering (Canvas Strokes + DOM Texts & Stamps)
// ============================================================
function renderAllAnnotations() {
  renderStrokes();
  renderDomAnnotations();
}

function renderStrokes() {
  const rect = els.pageSheet.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  ctx.clearRect(0, 0, w, h);

  const allStrokes = state.currentStroke
    ? [...state.pageData.strokes, state.currentStroke]
    : state.pageData.strokes;

  for (const s of allStrokes) {
    if (!s.points || s.points.length === 0) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color;
    ctx.lineWidth = (s.width / 820) * w;
    if (s.type === 'highlighter') {
      ctx.globalAlpha = 0.36;
      ctx.globalCompositeOperation = 'multiply';
    } else {
      ctx.globalAlpha = 0.95;
      ctx.globalCompositeOperation = 'source-over';
    }

    ctx.beginPath();
    const p0 = s.points[0];
    ctx.moveTo(p0.x * w, p0.y * h);
    if (s.points.length === 1) {
      ctx.lineTo(p0.x * w + 0.5, p0.y * h + 0.5);
    } else {
      for (let i = 1; i < s.points.length - 1; i++) {
        const midX = ((s.points[i].x + s.points[i + 1].x) / 2) * w;
        const midY = ((s.points[i].y + s.points[i + 1].y) / 2) * h;
        ctx.quadraticCurveTo(s.points[i].x * w, s.points[i].y * h, midX, midY);
      }
      const last = s.points[s.points.length - 1];
      ctx.lineTo(last.x * w, last.y * h);
    }
    ctx.stroke();
    ctx.restore();
  }
}

// Measure helper for auto-sizing native textarea cleanly
const measureCanvas = document.createElement('canvas');
const measureCtx = measureCanvas.getContext('2d');

function autoSizeTextarea(textarea, fontPx) {
  const val = textarea.value || textarea.placeholder || '';
  const lines = val.split('\n');
  measureCtx.font = `600 ${fontPx}px "DM Sans", sans-serif`;
  let maxW = 70;
  for (const line of lines) {
    const w = measureCtx.measureText(line).width + 22;
    if (w > maxW) maxW = w;
  }
  const sheetW = els.pageSheet.getBoundingClientRect().width || 820;
  textarea.style.width = `${Math.min(sheetW * 0.72, Math.max(84, Math.ceil(maxW)))}px`;
  textarea.style.height = 'auto';
  textarea.style.height = `${Math.max(Math.ceil(fontPx * 1.45), textarea.scrollHeight)}px`;
}

function createTextElement(item, scaleFactor) {
  const wrap = document.createElement('div');
  wrap.className = 'text-ann';
  wrap.dataset.id = item.id;
  wrap.style.left = `${item.x * 100}%`;
  wrap.style.top = `${item.y * 100}%`;

  const controls = document.createElement('div');
  controls.className = 'text-ann-controls';

  const dragBtn = document.createElement('button');
  dragBtn.type = 'button';
  dragBtn.className = 'ann-ctrl-btn drag-handle';
  dragBtn.title = 'Giữ và kéo để đổi vị trí (hoặc bấm Alt + phím mũi tên khi đang gõ)';
  dragBtn.innerHTML = '<i class="ph ph-arrows-out-cardinal"></i><span>Kéo</span>';

  const decBtn = document.createElement('button');
  decBtn.type = 'button';
  decBtn.className = 'ann-ctrl-btn';
  decBtn.title = 'Giảm cỡ chữ ô này';
  decBtn.textContent = 'A-';

  const incBtn = document.createElement('button');
  incBtn.type = 'button';
  incBtn.className = 'ann-ctrl-btn';
  incBtn.title = 'Tăng cỡ chữ ô này';
  incBtn.textContent = 'A+';

  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'ann-ctrl-btn danger';
  delBtn.title = 'Xóa ô chữ';
  delBtn.innerHTML = '<i class="ph ph-x"></i>';

  controls.appendChild(dragBtn);
  controls.appendChild(decBtn);
  controls.appendChild(incBtn);
  controls.appendChild(delBtn);

  const textarea = document.createElement('textarea');
  textarea.className = 'text-ann-input';
  textarea.rows = 1;
  textarea.spellcheck = false;
  textarea.placeholder = 'Gõ rồi nhấn Enter...';
  textarea.value = item.text || '';
  textarea.style.color = item.color;
  const fontPx = Math.max(11, item.fontSize * scaleFactor);
  textarea.style.fontSize = `${fontPx}px`;

  // Prevent mini-bar buttons from stealing focus & triggering premature blur
  [decBtn, incBtn, delBtn].forEach((b) => {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  });

  decBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    item.fontSize = Math.max(11, item.fontSize - 1);
    const curScale = (els.pageSheet.getBoundingClientRect().width || 820) / 820;
    const nextPx = Math.max(11, item.fontSize * curScale);
    textarea.style.fontSize = `${nextPx}px`;
    autoSizeTextarea(textarea, nextPx);
    scheduleSave(true);
  });

  incBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    item.fontSize = Math.min(28, item.fontSize + 1);
    const curScale = (els.pageSheet.getBoundingClientRect().width || 820) / 820;
    const nextPx = Math.max(11, item.fontSize * curScale);
    textarea.style.fontSize = `${nextPx}px`;
    autoSizeTextarea(textarea, nextPx);
    scheduleSave(true);
  });

  delBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    state.pageData.texts = state.pageData.texts.filter((t) => t.id !== item.id);
    wrap.remove();
    pushHistory();
    scheduleSave(true);
  });

  textarea.addEventListener('focus', () => {
    wrap.classList.add('editing');
    const curScale = (els.pageSheet.getBoundingClientRect().width || 820) / 820;
    autoSizeTextarea(textarea, Math.max(11, item.fontSize * curScale));
  });

  textarea.addEventListener('input', () => {
    item.text = textarea.value;
    const curScale = (els.pageSheet.getBoundingClientRect().width || 820) / 820;
    autoSizeTextarea(textarea, Math.max(11, item.fontSize * curScale));
    scheduleSave(false);
  });

  textarea.addEventListener('blur', () => {
    wrap.classList.remove('editing');
    item.text = textarea.value;
    if (textarea.value.trim() === '') {
      state.pageData.texts = state.pageData.texts.filter((t) => t.id !== item.id);
      wrap.remove();
    }
    pushHistory();
    scheduleSave(true);
  });

  textarea.addEventListener('keydown', (e) => {
    e.stopPropagation(); // Keep keyboard shortcuts from firing while typing
    if (e.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
      const stepX = 0.0025;
      const stepY = 0.0018;
      if (e.key === 'ArrowLeft') item.x = Math.max(0.01, item.x - stepX);
      if (e.key === 'ArrowRight') item.x = Math.min(0.98, item.x + stepX);
      if (e.key === 'ArrowUp') item.y = Math.max(0.01, item.y - stepY);
      if (e.key === 'ArrowDown') item.y = Math.min(0.98, item.y + stepY);
      wrap.style.left = `${item.x * 100}%`;
      wrap.style.top = `${item.y * 100}%`;
      scheduleSave(false);
      return;
    }
    if (e.key === 'Escape') {
      textarea.blur();
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      textarea.blur();
    }
  });

  wrap.addEventListener('pointerdown', (e) => {
    if (state.tool === 'eraser') {
      e.preventDefault();
      e.stopPropagation();
      state.pageData.texts = state.pageData.texts.filter((t) => t.id !== item.id);
      wrap.remove();
      pushHistory();
      scheduleSave(true);
      return;
    }
    if (state.tool === 'select' || e.target.closest('.drag-handle')) {
      e.stopPropagation();
      startDragAnnotation(e, item, wrap);
    }
  });

  wrap.appendChild(controls);
  wrap.appendChild(textarea);

  // Initial sizing after DOM attach
  requestAnimationFrame(() => autoSizeTextarea(textarea, fontPx));
  return wrap;
}

function renderDomAnnotations() {
  els.annotationLayer.innerHTML = '';
  const sheetW = els.pageSheet.getBoundingClientRect().width || 820;
  const scaleFactor = sheetW / 820;

  // Render text boxes
  state.pageData.texts.forEach((item) => {
    els.annotationLayer.appendChild(createTextElement(item, scaleFactor));
  });

  // Render checkmark stamps
  state.pageData.stamps.forEach((st) => {
    const el = document.createElement('div');
    el.className = 'stamp-ann';
    el.textContent = st.symbol || '✓';
    el.style.left = `${st.x * 100}%`;
    el.style.top = `${st.y * 100}%`;
    el.style.color = st.color;
    el.style.fontSize = `${Math.max(14, (st.size || 22) * scaleFactor)}px`;

    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (state.tool === 'eraser') {
        state.pageData.stamps = state.pageData.stamps.filter((s) => s.id !== st.id);
        pushHistory();
        renderDomAnnotations();
        scheduleSave(true);
        return;
      }
      startDragAnnotation(e, st, el);
    });

    els.annotationLayer.appendChild(el);
  });
}

function startDragAnnotation(startEvent, item, domEl) {
  startEvent.preventDefault();
  const rect = els.pageSheet.getBoundingClientRect();
  const startX = startEvent.clientX;
  const startY = startEvent.clientY;
  const origX = item.x;
  const origY = item.y;
  let moved = false;

  const onMove = (e) => {
    const dx = (e.clientX - startX) / rect.width;
    const dy = (e.clientY - startY) / rect.height;
    if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) moved = true;
    item.x = Math.max(0.01, Math.min(0.98, origX + dx));
    item.y = Math.max(0.01, Math.min(0.98, origY + dy));
    domEl.style.left = `${item.x * 100}%`;
    domEl.style.top = `${item.y * 100}%`;
  };

  const onUp = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    if (moved) {
      pushHistory();
      scheduleSave(true);
    }
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
}

// ============================================================
// Page Sheet Pointer Interactions
// ============================================================
function getNormalizedPoint(e) {
  const rect = els.pageSheet.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
    y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
  };
}

els.pageSheet.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (e.target.closest('.text-ann') || e.target.closest('.stamp-ann')) return;

  const pt = getNormalizedPoint(e);

  if (state.tool === 'text') {
    e.preventDefault();
    // Commit any currently focused textarea cleanly first
    if (document.activeElement && document.activeElement.classList.contains('text-ann-input')) {
      document.activeElement.blur();
    }
    const newItem = {
      id: 't_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      x: pt.x,
      y: pt.y,
      text: '',
      color: state.color,
      fontSize: state.fontSize,
    };
    state.pageData.texts.push(newItem);
    const scaleFactor = (els.pageSheet.getBoundingClientRect().width || 820) / 820;
    const newWrap = createTextElement(newItem, scaleFactor);
    els.annotationLayer.appendChild(newWrap);
    const domInput = newWrap.querySelector('.text-ann-input');
    if (domInput) {
      domInput.focus();
    }
    return;
  }

  if (state.tool === 'check') {
    state.pageData.stamps.push({
      id: 's_' + Date.now(),
      x: pt.x,
      y: pt.y,
      symbol: '✓',
      color: state.color,
      size: Math.max(18, state.fontSize + 6),
    });
    pushHistory();
    renderDomAnnotations();
    scheduleSave(true);
    return;
  }

  if (state.tool === 'pen' || state.tool === 'highlighter') {
    els.pageSheet.setPointerCapture(e.pointerId);
    state.isDrawing = true;
    const strokeColor = state.tool === 'highlighter'
      ? (state.color === '#1D4ED8' ? '#FDE047' : state.color)
      : state.color;
    state.currentStroke = {
      id: 'k_' + Date.now(),
      type: state.tool,
      color: strokeColor,
      width: state.tool === 'highlighter' ? state.highlightWidth : state.penWidth,
      points: [pt],
    };
    renderStrokes();
    return;
  }

  if (state.tool === 'eraser') {
    els.pageSheet.setPointerCapture(e.pointerId);
    state.isDrawing = true;
    eraseAtPoint(pt);
  }
});

els.pageSheet.addEventListener('pointermove', (e) => {
  if (!state.isDrawing) return;
  const pt = getNormalizedPoint(e);

  if (state.tool === 'eraser') {
    eraseAtPoint(pt);
    return;
  }

  if (state.currentStroke) {
    const pts = state.currentStroke.points;
    const prev = pts[pts.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.002) {
      pts.push(pt);
      renderStrokes();
    }
  }
});

els.pageSheet.addEventListener('pointerup', () => {
  if (!state.isDrawing) return;
  state.isDrawing = false;

  if (state.currentStroke) {
    state.pageData.strokes.push(state.currentStroke);
    state.currentStroke = null;
    pushHistory();
    renderStrokes();
    scheduleSave(true);
  }
});

function eraseAtPoint(pt) {
  const threshold = 0.022;
  const before = state.pageData.strokes.length;
  state.pageData.strokes = state.pageData.strokes.filter((s) => {
    return !s.points.some((p) => Math.hypot(p.x - pt.x, p.y - pt.y) < threshold);
  });
  if (state.pageData.strokes.length !== before) {
    pushHistory();
    renderStrokes();
    scheduleSave(true);
  }
}

// ============================================================
// Toolbar & Tool Switching
// ============================================================
function setTool(toolName) {
  state.tool = toolName;
  document.querySelectorAll('.tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tool === toolName);
  });
  els.pageSheet.className = `page-sheet tool-${toolName}`;
  els.toolHintText.textContent = TOOL_HINTS[toolName] || '';
  updateSizeLabel();
}

function updateSizeLabel() {
  if (state.tool === 'pen') els.sizeLabel.textContent = state.penWidth;
  else if (state.tool === 'highlighter') els.sizeLabel.textContent = state.highlightWidth;
  else els.sizeLabel.textContent = state.fontSize;
}

document.querySelectorAll('.tool-btn').forEach((btn) => {
  btn.addEventListener('click', () => setTool(btn.dataset.tool));
});

document.querySelectorAll('.color-dot').forEach((dot) => {
  dot.addEventListener('click', () => {
    state.color = dot.dataset.color;
    document.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('active'));
    dot.classList.add('active');
    saveMeta();
  });
});

els.btnSizeDown.addEventListener('click', () => {
  if (state.tool === 'pen') state.penWidth = Math.max(1, state.penWidth - 1);
  else if (state.tool === 'highlighter') state.highlightWidth = Math.max(8, state.highlightWidth - 2);
  else state.fontSize = Math.max(11, state.fontSize - 1);
  updateSizeLabel();
  saveMeta();
});

els.btnSizeUp.addEventListener('click', () => {
  if (state.tool === 'pen') state.penWidth = Math.min(12, state.penWidth + 1);
  else if (state.tool === 'highlighter') state.highlightWidth = Math.min(32, state.highlightWidth + 2);
  else state.fontSize = Math.min(28, state.fontSize + 1);
  updateSizeLabel();
  saveMeta();
});

els.btnUndo.addEventListener('click', undo);
els.btnRedo.addEventListener('click', redo);

els.btnClearPage.addEventListener('click', () => {
  const count = state.pageData.texts.length + state.pageData.strokes.length + state.pageData.stamps.length;
  if (count === 0) {
    showToast('Trang này chưa có bài làm nào.');
    return;
  }
  if (!confirm(`Xóa toàn bộ bài làm trên ${getBookLabel(state.currentPage)}?`)) return;
  state.pageData = emptyPageData();
  pushHistory();
  renderAllAnnotations();
  scheduleSave(true);
  showToast('Đã xóa bài làm trên trang này.');
});

els.btnDismissHint.addEventListener('click', () => {
  els.toolHint.classList.add('hidden');
});

// ============================================================
// Sidebar Rendering
// ============================================================
function updateProgressUI() {
  const doneCount = state.completedPages.size;
  els.progressCount.textContent = `${doneCount} / ${TOTAL_PAGES}`;
  els.doneTabCount.textContent = doneCount;
  els.progressBarFill.style.width = `${Math.round((doneCount / TOTAL_PAGES) * 100)}%`;
  els.exportAllSub.textContent = doneCount > 0
    ? `Gộp ${doneCount} trang đã có bài làm`
    : 'Chưa có trang nào được làm';
  renderSidebarUnits();
  renderSidebarDone();
}

function renderSidebarUnits() {
  els.sidebarUnits.innerHTML = '';
  UNITS.forEach((u) => {
    const isCurrent = state.currentPage >= u.startPdf && state.currentPage <= u.endPdf;
    let hasDone = false;
    for (let p = u.startPdf; p <= u.endPdf; p++) {
      if (state.completedPages.has(p)) { hasDone = true; break; }
    }
    const btn = document.createElement('button');
    btn.className = `unit-item${isCurrent ? ' active' : ''}`;
    btn.innerHTML = `
      <div class="unit-item-left">
        <span class="unit-code">${u.code}</span>
        <span class="unit-name">${u.title}</span>
      </div>
      <div style="display:flex;align-items:center;gap:6px;">
        ${hasDone ? '<span class="done-dot" title="Có trang đã làm"></span>' : ''}
        <span class="unit-pages">${u.bookLabel}</span>
      </div>
    `;
    btn.addEventListener('click', () => goToPage(u.startPdf));
    els.sidebarUnits.appendChild(btn);
  });
}

function renderSidebarDone() {
  els.sidebarDone.innerHTML = '';
  const sorted = Array.from(state.completedPages).sort((a, b) => a - b);
  if (sorted.length === 0) {
    els.sidebarDone.innerHTML = `
      <div class="empty-done">
        <i class="ph ph-notebook"></i>
        Bạn chưa làm trang nào.<br/>Click vào chỗ trống trên trang sách để bắt đầu gõ đáp án!
      </div>
    `;
    return;
  }
  sorted.forEach((pdfPage) => {
    const btn = document.createElement('button');
    btn.className = `unit-item${state.currentPage === pdfPage ? ' active' : ''}`;
    btn.innerHTML = `
      <div class="unit-item-left">
        <span class="unit-code">${pdfPage > 4 ? pdfPage - 1 : 'CV'}</span>
        <span class="unit-name">${getBookLabel(pdfPage)}</span>
      </div>
      <span class="done-dot"></span>
    `;
    btn.addEventListener('click', () => goToPage(pdfPage));
    els.sidebarDone.appendChild(btn);
  });
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    els.sidebarUnits.classList.toggle('hidden', tab !== 'units');
    els.sidebarDone.classList.toggle('hidden', tab !== 'done');
  });
});

els.btnToggleSidebar.addEventListener('click', () => {
  els.sidebar.classList.toggle('collapsed');
  setTimeout(() => { resizeCanvas(); renderAllAnnotations(); }, 240);
});

els.btnJumpPage.addEventListener('click', () => {
  const bookNum = parseInt(els.jumpPageInput.value, 10);
  if (isNaN(bookNum) || bookNum < 1 || bookNum > 129) {
    showToast('Nhập số trang sách từ 1 đến 129.');
    return;
  }
  goToPage(bookNum + 1);
  els.jumpPageInput.value = '';
});

els.jumpPageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') els.btnJumpPage.click();
});

// ============================================================
// Bottom Dock Navigation & Zoom
// ============================================================
els.btnPrevPage.addEventListener('click', () => goToPage(state.currentPage - 1));
els.btnNextPage.addEventListener('click', () => goToPage(state.currentPage + 1));

els.btnZoomIn.addEventListener('click', () => {
  state.zoom = Math.min(2.0, +(state.zoom + 0.15).toFixed(2));
  applyZoom();
});

els.btnZoomOut.addEventListener('click', () => {
  state.zoom = Math.max(0.6, +(state.zoom - 0.15).toFixed(2));
  applyZoom();
});

els.btnZoomFit.addEventListener('click', () => {
  state.zoom = 1.0;
  applyZoom();
});

// ============================================================
// Backup / Restore JSON & PDF Export
// ============================================================
els.btnDataMenu.addEventListener('click', (e) => {
  e.stopPropagation();
  els.dataMenu.classList.toggle('hidden');
});

document.addEventListener('click', (e) => {
  if (!e.target.closest('.dropdown-wrap')) {
    els.dataMenu.classList.add('hidden');
  }
});

els.btnBackupJson.addEventListener('click', async () => {
  els.dataMenu.classList.add('hidden');
  const all = await dbGetAllPages();
  const payload = {
    app: 'SolutionsPreIntermediateWorkbook3ed',
    version: 1,
    exportedAt: new Date().toISOString(),
    pages: all,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `solutions-workbook-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Đã tải file sao lưu (${all.length} trang).`);
});

els.btnRestoreJson.addEventListener('click', () => {
  els.dataMenu.classList.add('hidden');
  els.restoreFileInput.click();
});

els.restoreFileInput.addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed.pages || !Array.isArray(parsed.pages)) throw new Error('Invalid format');
    for (const p of parsed.pages) {
      if (p.page >= 1 && p.page <= TOTAL_PAGES) {
        await dbSavePage(p.page, {
          texts: p.texts || [],
          strokes: p.strokes || [],
          stamps: p.stamps || [],
        });
      }
    }
    await goToPage(state.currentPage);
    updateProgressUI();
    showToast(`Đã khôi phục thành công ${parsed.pages.length} trang bài làm!`);
  } catch {
    showToast('File sao lưu không hợp lệ.');
  } finally {
    els.restoreFileInput.value = '';
  }
});

async function renderPageToCanvas(pdfPage, data) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const w = 1272;
      const h = 1800;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const c = canvas.getContext('2d');
      c.fillStyle = '#FFFFFF';
      c.fillRect(0, 0, w, h);
      c.drawImage(img, 0, 0, w, h);

      // Draw strokes
      for (const s of (data.strokes || [])) {
        if (!s.points || s.points.length === 0) continue;
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = s.color;
        c.lineWidth = (s.width / 820) * w;
        if (s.type === 'highlighter') {
          c.globalAlpha = 0.36;
          c.globalCompositeOperation = 'multiply';
        }
        c.beginPath();
        c.moveTo(s.points[0].x * w, s.points[0].y * h);
        for (let i = 1; i < s.points.length; i++) {
          c.lineTo(s.points[i].x * w, s.points[i].y * h);
        }
        c.stroke();
        c.restore();
      }

      // Draw texts
      const scale = w / 820;
      for (const t of (data.texts || [])) {
        if (!t.text) continue;
        c.save();
        const fontPx = Math.round(t.fontSize * scale);
        c.font = `600 ${fontPx}px "DM Sans", sans-serif`;
        c.fillStyle = t.color;
        c.textBaseline = 'middle';
        const lines = t.text.split('\n');
        lines.forEach((line, idx) => {
          c.fillText(line, t.x * w + 6, t.y * h + idx * (fontPx * 1.25));
        });
        c.restore();
      }

      // Draw stamps
      for (const st of (data.stamps || [])) {
        c.save();
        const sz = Math.round((st.size || 22) * scale);
        c.font = `800 ${sz}px "DM Sans", sans-serif`;
        c.fillStyle = st.color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(st.symbol || '✓', st.x * w, st.y * h);
        c.restore();
      }

      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = reject;
    img.src = getPageImageUrl(pdfPage);
  });
}

async function exportPagesToPdf(pageNums, filename) {
  if (!window.jspdf || !window.jspdf.jsPDF) {
    showToast('Thư viện xuất PDF đang tải, thử lại sau 2 giây.');
    return;
  }
  els.exportModal.classList.remove('hidden');
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  for (let i = 0; i < pageNums.length; i++) {
    const p = pageNums[i];
    els.exportModalSub.textContent = `Đang xử lý ${getBookLabel(p)} (${i + 1} / ${pageNums.length})`;
    els.exportProgressFill.style.width = `${Math.round(((i + 1) / pageNums.length) * 100)}%`;
    const data = p === state.currentPage ? state.pageData : await dbGetPage(p);
    const dataUrl = await renderPageToCanvas(p, data);
    if (i > 0) pdf.addPage();
    pdf.addImage(dataUrl, 'JPEG', 0, 0, pdfW, pdfH);
  }

  pdf.save(filename);
  els.exportModal.classList.add('hidden');
  showToast(`Đã xuất file ${filename}`);
}

els.btnExportPagePdf.addEventListener('click', () => {
  els.dataMenu.classList.add('hidden');
  exportPagesToPdf([state.currentPage], `solutions-wb-page-${state.currentPage}.pdf`);
});

els.btnExportAllPdf.addEventListener('click', () => {
  els.dataMenu.classList.add('hidden');
  const sorted = Array.from(state.completedPages).sort((a, b) => a - b);
  if (sorted.length === 0) {
    showToast('Chưa có trang nào có bài làm để xuất.');
    return;
  }
  exportPagesToPdf(sorted, `solutions-wb-completed-${sorted.length}pages.pdf`);
});

// ============================================================
// Keyboard Shortcuts & Toast
// ============================================================
document.addEventListener('keydown', (e) => {
  if (e.target.isContentEditable || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo(); else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
    return;
  }

  switch (e.key.toLowerCase()) {
    case 'arrowleft': goToPage(state.currentPage - 1); break;
    case 'arrowright': goToPage(state.currentPage + 1); break;
    case 't': setTool('text'); break;
    case 'p': setTool('pen'); break;
    case 'h': setTool('highlighter'); break;
    case 'c': setTool('check'); break;
    case 'v': setTool('select'); break;
    case 'e': setTool('eraser'); break;
    case 'm': els.btnToggleSidebar.click(); break;
    case '?': els.helpModal.classList.toggle('hidden'); break;
    case 'escape': els.helpModal.classList.add('hidden'); break;
    case '+': case '=': els.btnZoomIn.click(); break;
    case '-': els.btnZoomOut.click(); break;
  }
});

// Ctrl + Mouse Wheel / Trackpad Pinch Zoom
els.viewport.addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return;
  e.preventDefault();
  if (e.deltaY < 0) {
    state.zoom = Math.min(2.0, +(state.zoom + 0.1).toFixed(2));
  } else {
    state.zoom = Math.max(0.6, +(state.zoom - 0.1).toFixed(2));
  }
  applyZoom();
}, { passive: false });

// Help Modal Controls
els.btnHelpModal.addEventListener('click', () => els.helpModal.classList.remove('hidden'));
els.btnCloseHelp.addEventListener('click', () => els.helpModal.classList.add('hidden'));
els.helpModal.addEventListener('click', (e) => {
  if (e.target === els.helpModal) els.helpModal.classList.add('hidden');
});

// Flush save on page close
window.addEventListener('beforeunload', () => {
  if (state.saveTimer) {
    clearTimeout(state.saveTimer);
    dbSavePage(state.currentPage, state.pageData);
  }
});

let toastTimer = null;
function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2800);
}

window.addEventListener('resize', () => {
  resizeCanvas();
  renderAllAnnotations();
});

// ============================================================
// Boot
// ============================================================
async function init() {
  loadMeta();
  state.db = await openDB();
  const savedPages = await dbGetAllPages();
  savedPages.forEach((p) => {
    const count = (p.texts?.length || 0) + (p.strokes?.length || 0) + (p.stamps?.length || 0);
    if (count > 0) state.completedPages.add(p.page);
  });

  // Restore saved color swatch active state
  document.querySelectorAll('.color-dot').forEach((d) => {
    d.classList.toggle('active', d.dataset.color === state.color);
  });

  setTool('text');
  applyZoom();
  updateProgressUI();
  await goToPage(state.currentPage);
}

init();
