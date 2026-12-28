import type { CollectionMeta, GalleryItem } from '@/src/types/gallery';

async function inlineLocalAssetSrc(src: string): Promise<string> {
  if (!src || src.startsWith('data:')) return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return src;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => resolve(src);
      reader.readAsDataURL(blob);
    });
  } catch {
    return src;
  }
}

function escapeJsonForScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

export async function exportStandaloneHtmlApp(
  items: GalleryItem[],
  customCollections: CollectionMeta[],
  theme: 'light' | 'dark'
): Promise<void> {
  const inlinedItems = await Promise.all(
    items.map(async (item) => {
      if (item.src && item.src.startsWith('/')) {
        return { ...item, src: await inlineLocalAssetSrc(item.src) };
      }
      return item;
    })
  );

  const initialPayload = escapeJsonForScript({
    items: inlinedItems,
    collections: customCollections,
    theme,
  });

  const htmlContent = `<!doctype html>
<html lang="zh-CN"${theme === 'dark' ? ' class="dark"' : ''}>
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Picollect · 离线单文件版</title>
<style>
  :root {
    --bg: #f6f7f9; --surface: #ffffff; --stage: #f1f3f6; --text: #111827;
    --muted: #6b7280; --border: rgba(15,23,42,0.08); --accent: #111827; --accent-fg: #ffffff;
  }
  html.dark {
    --bg: #0b0c0e; --surface: #14161a; --stage: #1b1e24; --text: #f4f5f7;
    --muted: #9ca3af; --border: rgba(255,255,255,0.08); --accent: #f4f5f7; --accent-fg: #0b0c0e;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    background: var(--bg); color: var(--text); transition: background .2s, color .2s;
  }
  header {
    position: sticky; top: 0; z-index: 20; backdrop-filter: blur(10px);
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    border-bottom: 1px solid var(--border);
  }
  .wrap { max-width: 1400px; margin: 0 auto; padding: 14px 24px; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
  .brand { font-size: 18px; font-weight: 700; letter-spacing: -0.02em; }
  .nav { display: flex; gap: 18px; flex-wrap: wrap; }
  .nav button {
    background: none; border: none; color: var(--muted); font-size: 14px; font-weight: 500;
    cursor: pointer; padding: 6px 2px; border-bottom: 2px solid transparent;
  }
  .nav button.active { color: var(--text); border-bottom-color: var(--text); }
  .btn {
    border: 1px solid var(--border); background: var(--surface); color: var(--text);
    padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 500; cursor: pointer;
    transition: transform .15s;
  }
  .btn:active { transform: scale(0.97); }
  .btn-primary { background: var(--accent); color: var(--accent-fg); border-color: transparent; }
  .btn-verified { border-color: rgba(16,185,129,0.45); color: #059669; }
  html.dark .btn-verified { border-color: rgba(52,211,153,0.4); color: #34d399; }
  .btn-pending { border-color: rgba(245,158,11,0.55); color: #d97706; }
  html.dark .btn-pending { border-color: rgba(251,191,36,0.45); color: #fbbf24; }
  .toolbar {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px;
    padding: 20px 24px 12px; max-width: 1400px; margin: 0 auto;
  }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
  input[type="search"], input[type="text"] {
    background: var(--surface); color: var(--text); border: 1px solid var(--border);
    border-radius: 10px; padding: 8px 12px; font-size: 13px; outline: none;
  }
  .slider-box {
    display: flex; align-items: center; gap: 12px; background: var(--surface);
    border: 1px solid var(--border); border-radius: 12px; padding: 7px 14px; font-size: 12px; color: var(--muted);
  }
  input[type="range"] { width: 96px; accent-color: var(--text); cursor: pointer; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 24px 16px; max-width: 1400px; margin: 0 auto; }
  .chip {
    border: none; background: transparent; color: var(--muted); padding: 6px 12px; border-radius: 8px;
    font-size: 12px; font-weight: 500; cursor: pointer;
  }
  .chip.active { background: var(--accent); color: var(--accent-fg); }
  .grid {
    display: grid; max-width: 1400px; margin: 0 auto; padding: 8px 24px 48px;
  }
  .card {
    background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 10px;
    transition: transform .22s cubic-bezier(.16,1,.3,1), box-shadow .22s;
    display: flex; flex-direction: column;
  }
  .card:hover { transform: translateY(-4px) scale(1.03); box-shadow: 0 18px 36px -14px rgba(0,0,0,0.18); }
  .card:active { transform: scale(0.985); }
  .stage {
    aspect-ratio: 4/3; border-radius: 12px; overflow: hidden; background: var(--stage);
    display: flex; align-items: center; justify-content: center; cursor: pointer; position: relative;
  }
  .stage img { width: 100%; height: 100%; object-fit: cover; transition: transform .35s cubic-bezier(.16,1,.3,1); }
  .card:hover .stage img { transform: scale(1.06); }
  .stage svg { width: 56px; height: 56px; transition: transform .25s cubic-bezier(.16,1,.3,1); }
  .card:hover .stage svg { transform: scale(1.1); }
  .meta { padding: 10px 4px 2px; }
  .name {
    font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    cursor: text;
  }
  .sub { font-size: 12px; color: var(--muted); margin-top: 4px; display: flex; gap: 6px; align-items: center; }
  .card-actions {
    position: absolute; top: 8px; right: 8px; display: flex; gap: 6px; opacity: 0; transition: opacity .15s;
  }
  .card:hover .card-actions { opacity: 1; }
  .card.selected { border-color: #2563EB; box-shadow: 0 0 0 2px rgba(37,99,235,0.45); }
  .check-btn {
    position: absolute; top: 8px; left: 8px; z-index: 4; width: 26px; height: 26px;
    border-radius: 8px; border: 1px solid rgba(15,23,42,0.2); background: rgba(255,255,255,0.92);
    color: transparent; font-size: 13px; font-weight: 700; cursor: pointer; opacity: 0; transition: opacity .15s;
  }
  .card:hover .check-btn, .card.selected .check-btn, body.selecting .check-btn { opacity: 1; }
  .card.selected .check-btn { background: #2563EB; border-color: #2563EB; color: #ffffff; }
  .batch-bar {
    position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); z-index: 45;
    background: var(--surface); border: 1px solid var(--border); border-radius: 16px;
    padding: 10px 14px; display: none; align-items: center; gap: 10px; flex-wrap: wrap;
    box-shadow: 0 18px 40px -12px rgba(0,0,0,0.25); max-width: 94vw;
  }
  .batch-bar.open { display: flex; }
  select {
    background: var(--surface); color: var(--text); border: 1px solid var(--border);
    border-radius: 10px; padding: 7px 10px; font-size: 12px; outline: none;
  }
  .mini-btn {
    border: none; border-radius: 8px; background: rgba(255,255,255,0.92); color: #111827;
    width: 28px; height: 28px; cursor: pointer; font-size: 12px;
  }
  .modal-bg {
    position: fixed; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(4px);
    display: none; align-items: center; justify-content: center; z-index: 50; padding: 20px;
  }
  .modal-bg.open { display: flex; }
  .modal {
    background: var(--surface); border-radius: 20px; max-width: 900px; width: 100%; overflow: hidden;
    display: grid; grid-template-columns: 1.4fr 1fr; border: 1px solid var(--border);
  }
  @media (max-width: 768px) { .modal { grid-template-columns: 1fr; } }
  .modal-stage {
    min-height: 320px; background: var(--stage); display: flex; align-items: center; justify-content: center; padding: 24px;
  }
  .modal-stage img { max-width: 100%; max-height: 65vh; border-radius: 12px; }
  .modal-stage svg { width: 180px; height: 180px; }
  .modal-info { padding: 24px; display: flex; flex-direction: column; justify-content: space-between; gap: 16px; }
  .toast {
    position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%); background: var(--accent);
    color: var(--accent-fg); padding: 10px 18px; border-radius: 12px; font-size: 12px; display: none; z-index: 60;
  }
</style>
</head>
<body>
<header>
  <div class="wrap topbar">
    <div class="brand">Picollect · 离线版</div>
    <nav class="nav" id="nav"></nav>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <input type="file" id="fileInput" multiple accept="image/*,.svg" hidden />
      <button class="btn" id="saveConfirmBtn" title="写入本地 IndexedDB 并校验全部藏品">保存确认</button>
      <button class="btn" id="themeBtn">明暗切换</button>
      <button class="btn btn-primary" id="uploadBtn">+ 导入图片/SVG</button>
    </div>
  </div>
</header>

<div class="toolbar">
  <div>
    <h1 style="margin:0;font-size:28px;font-weight:700;">图库</h1>
    <div id="stats" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>
  </div>
  <div class="controls">
    <button class="btn" id="selectModeBtn">勾选入合集</button>
    <button class="btn" id="dedupBtn" title="扫描并合并图库中重复的照片，保留全部所属合集">查重合并</button>
    <input type="search" id="searchInput" placeholder="搜索名称或合集..." />
    <div class="slider-box">
      <span>大小 <strong id="sizeVal">260px</strong></span>
      <input type="range" id="sizeRange" min="160" max="420" step="4" value="260" />
      <span>间距 <strong id="gapVal">24px</strong></span>
      <input type="range" id="gapRange" min="8" max="40" step="2" value="24" />
    </div>
  </div>
</div>

<div class="chips" style="align-items:center;">
  <div id="collectionChips" style="display:flex;flex-wrap:wrap;gap:6px;"></div>
  <div style="display:flex;align-items:center;gap:6px;margin-left:auto;flex-wrap:wrap;">
    <input type="text" id="newColInput" placeholder="输入新合集名称..." style="width:140px;padding:6px 10px;font-size:12px;" />
    <button class="btn" id="newColBtn" style="padding:6px 12px;font-size:12px;">+ 新建合集</button>
    <button class="btn" id="delColBtn" style="padding:6px 12px;font-size:12px;display:none;color:#dc2626;border-color:rgba(220,38,38,0.3);">删除合集</button>
  </div>
</div>
<main class="grid" id="grid"></main>

<div class="batch-bar" id="batchBar">
  <span id="batchCount" style="font-size:12px;font-weight:600;">已勾选 0 件</span>
  <button class="btn" id="batchSelectAll" style="padding:6px 10px;font-size:12px;">全选当前</button>
  <select id="batchSelect"></select>
  <input type="text" id="batchNewName" placeholder="新合集名..." style="width:120px;padding:6px 10px;font-size:12px;display:none;" />
  <button class="btn btn-primary" id="batchApplyBtn" style="padding:6px 12px;font-size:12px;">加入合集</button>
  <button class="btn" id="batchCancelBtn" style="padding:6px 10px;font-size:12px;">退出</button>
</div>

<div class="modal-bg" id="delColBg">
  <div style="background:var(--surface);border:1px solid var(--border);border-radius:20px;max-width:400px;width:100%;padding:24px;display:flex;flex-direction:column;gap:12px;">
    <div style="font-size:17px;font-weight:700;" id="delColTitle">删除合集</div>
    <div style="font-size:12px;color:var(--muted);line-height:1.6;" id="delColDesc"></div>
    <button class="btn btn-primary" id="delColKeepBtn" style="width:100%;padding:10px 14px;">仅删除合集（保留藏品）</button>
    <button class="btn" id="delColAllBtn" style="width:100%;padding:10px 14px;color:#dc2626;border-color:rgba(220,38,38,0.35);">连同合集内藏品一并删除</button>
    <button class="btn" id="delColCancelBtn" style="width:100%;padding:9px 14px;">取消</button>
  </div>
</div>

<div class="modal-bg" id="modalBg">
  <div class="modal" id="modalCard">
    <div class="modal-stage" id="modalStage"></div>
    <div class="modal-info">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span id="modalMeta" style="font-size:12px;color:var(--muted);"></span>
          <button class="btn" id="modalClose">关闭</button>
        </div>
        <div style="margin-top:16px;">
          <label style="font-size:12px;color:var(--muted);">卡片名称</label>
          <input type="text" id="modalName" style="width:100%;margin-top:6px;" />
        </div>
        <div style="margin-top:14px;">
          <label style="font-size:12px;color:var(--muted);">所属合集（可多选，同一照片可归入多个合集）</label>
          <div id="modalColChips" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"></div>
          <div style="display:flex;gap:6px;margin-top:8px;">
            <input type="text" id="modalNewColInput" placeholder="新建并加入合集..." style="flex:1;padding:6px 10px;font-size:12px;" />
            <button class="btn" id="modalNewColBtn" style="padding:6px 10px;font-size:12px;">+ 添加</button>
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn btn-primary" id="modalCopy" style="flex:1;">复制内容</button>
        <button class="btn" id="modalDelete">删除</button>
      </div>
    </div>
  </div>
</div>

<div class="toast" id="toast"></div>

<script id="seed-data" type="application/json">${initialPayload}</script>
<script>
(function(){
  const DB_NAME = 'picollect_portable_db';
  const STORE_NAME = 'gallery_state';
  const RECORD_KEY = 'singleton';
  const LEGACY_STORAGE_KEY = 'atelier_folio_portable_v1';
  const FALLBACK_KEY = 'picollect_portable_fallback_v1';
  const seed = JSON.parse(document.getElementById('seed-data').textContent);

  function dedupeColNames(list) {
    const out = [];
    const seen = new Set();
    (list || []).forEach(v => {
      const t = (v || '').trim();
      if (!t || t === '全部' || seen.has(t)) return;
      seen.add(t); out.push(t);
    });
    return out;
  }

  function getCols(item) {
    if (!item) return [];
    if (Array.isArray(item.collections)) return dedupeColNames(item.collections);
    return dedupeColNames([item.collection]);
  }

  function setCols(item, cols) {
    const clean = dedupeColNames(cols);
    item.collections = clean;
    item.collection = clean[0] || '';
    return item;
  }

  function addColToItem(item, col) {
    return setCols(item, [...getCols(item), col]);
  }

  function normalizeItem(item) {
    return setCols(item, getCols(item));
  }

  let state = {
    items: (seed.items || []).map(normalizeItem),
    collections: seed.collections || [],
    category: 'all',
    col: '全部',
    q: '',
    size: 260,
    gap: 24,
    lastVerifiedAt: null
  };
  let pendingCount = 0;
  let isSaving = false;

  function formatTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  function updateSaveButton() {
    const btn = document.getElementById('saveConfirmBtn');
    if (!btn) return;
    btn.classList.remove('btn-verified', 'btn-pending');
    if (isSaving) {
      btn.textContent = '保存核验中...';
      btn.classList.add('btn-pending');
    } else if (pendingCount > 0) {
      btn.textContent = '保存确认 (' + pendingCount + ')';
      btn.classList.add('btn-pending');
    } else if (state.lastVerifiedAt) {
      btn.textContent = '已确认 · ' + formatTime(state.lastVerifiedAt);
      btn.classList.add('btn-verified');
    } else {
      btn.textContent = '保存确认';
    }
  }

  function notify(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(t._timer); t._timer = setTimeout(() => t.style.display = 'none', 2600);
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('No IndexedDB'));
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('DB open failed'));
    });
  }

  async function idbRead() {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbWrite(payload) {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Write failed'));
      tx.onabort = () => reject(tx.error || new Error('Write aborted'));
    });
  }

  function buildPayload(verifiedTs) {
    return {
      items: state.items,
      collections: state.collections,
      size: state.size,
      gap: state.gap,
      lastVerifiedAt: verifiedTs !== undefined ? verifiedTs : state.lastVerifiedAt
    };
  }

  async function save(markPending) {
    if (markPending !== false) pendingCount += 1;
    updateSaveButton();
    const payload = buildPayload();
    try {
      await idbWrite(payload);
    } catch {
      try {
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(payload));
      } catch {}
    }
  }

  async function confirmSave() {
    if (isSaving) return;
    isSaving = true;
    updateSaveButton();
    try {
      if (navigator.storage && navigator.storage.persist) {
        await navigator.storage.persist().catch(() => false);
      }
      const now = Date.now();
      const payload = buildPayload(now);
      await idbWrite(payload);
      const readBack = await idbRead();
      if (!readBack || !Array.isArray(readBack.items) || readBack.items.length !== state.items.length) {
        throw new Error('数量核验不一致');
      }
      state.lastVerifiedAt = now;
      pendingCount = 0;
      notify('已保存并核验 ' + readBack.items.length + ' 件藏品');
    } catch (err) {
      try {
        const now = Date.now();
        localStorage.setItem(FALLBACK_KEY, JSON.stringify(buildPayload(now)));
        state.lastVerifiedAt = now;
        pendingCount = 0;
        notify('已保存至兼容存储（建议同时定期备份）');
      } catch {
        notify('保存失败：浏览器存储空间不足，请清理后重试');
      }
    } finally {
      isSaving = false;
      updateSaveButton();
    }
  }

  window.addEventListener('beforeunload', (e) => {
    if (isSaving || pendingCount > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  async function hydrateFromStorage() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        navigator.storage.persist().catch(() => {});
      }
      const saved = await idbRead();
      if (saved && Array.isArray(saved.items)) {
        state.items = saved.items.map(normalizeItem);
        if (Array.isArray(saved.collections)) state.collections = saved.collections;
        if (saved.size) state.size = saved.size;
        if (saved.gap) state.gap = saved.gap;
        if (saved.lastVerifiedAt) state.lastVerifiedAt = saved.lastVerifiedAt;
      } else {
        const raw = localStorage.getItem(FALLBACK_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.items)) {
            state.items = parsed.items.map(normalizeItem);
            if (parsed.size) state.size = parsed.size;
            if (parsed.gap) state.gap = parsed.gap;
            await idbWrite(buildPayload());
          }
        } else {
          await idbWrite(buildPayload());
        }
      }
    } catch {
      try {
        const raw = localStorage.getItem(FALLBACK_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.items)) state.items = parsed.items.map(normalizeItem);
          if (parsed && parsed.size) state.size = parsed.size;
          if (parsed && parsed.gap) state.gap = parsed.gap;
        }
      } catch {}
    }
    document.getElementById('sizeRange').value = String(state.size);
    document.getElementById('sizeVal').textContent = state.size + 'px';
    document.getElementById('gapRange').value = String(state.gap);
    document.getElementById('gapVal').textContent = state.gap + 'px';
    updateSaveButton();
    render();
  }

  const navEl = document.getElementById('nav');
  const cats = [['all','全部藏品'],['icon','图标'],['image','视觉图片'],['starred','收藏']];
  let activeId = null;
  let selectionMode = false;
  let selectedIds = [];

  function getAllCols() {
    const set = new Set();
    state.items.forEach(i => getCols(i).forEach(c => set.add(c)));
    (state.collections || []).forEach(c => { if (c && c.name) set.add(c.name); });
    return Array.from(set);
  }

  function ensureCol(name) {
    const trimmed = (name || '').trim();
    if (!trimmed || trimmed === '全部') return;
    if (!Array.isArray(state.collections)) state.collections = [];
    if (!state.collections.some(c => c && c.name === trimmed)) {
      state.collections.unshift({ name: trimmed, createdAt: Date.now() });
    }
  }

  function getFiltered() {
    return state.items.filter(item => {
      const cols = getCols(item);
      if (state.category==='icon' && item.kind!=='icon') return false;
      if (state.category==='image' && item.kind!=='image') return false;
      if (state.category==='starred' && !item.starred) return false;
      if (state.col!=='全部' && !cols.includes(state.col)) return false;
      if (state.q) {
        const hay = (item.name+' '+cols.join(' ')+' '+item.format).toLowerCase();
        if (!hay.includes(state.q.toLowerCase())) return false;
      }
      return true;
    });
  }

  function updateBatchUi() {
    const active = selectionMode || selectedIds.length > 0;
    document.body.classList.toggle('selecting', active);
    const modeBtn = document.getElementById('selectModeBtn');
    if (modeBtn) {
      modeBtn.classList.toggle('btn-primary', active);
      modeBtn.textContent = selectedIds.length > 0 ? ('已选 ' + selectedIds.length + ' 项') : (selectionMode ? '退出勾选' : '勾选入合集');
    }
    const bar = document.getElementById('batchBar');
    if (!bar) return;
    bar.classList.toggle('open', active);
    document.getElementById('batchCount').textContent = '已勾选 ' + selectedIds.length + ' 件';
    const sel = document.getElementById('batchSelect');
    const prevVal = sel.value;
    const cols = getAllCols();
    sel.innerHTML = cols.map(c => '<option value="'+c.replace(/"/g,'&quot;')+'">导入：'+c+'</option>').join('') + '<option value="__new__">+ 新建自定义合集</option>';
    if (prevVal && (cols.includes(prevVal) || prevVal === '__new__')) sel.value = prevVal;
    else sel.value = cols[0] || '__new__';
    document.getElementById('batchNewName').style.display = sel.value === '__new__' ? 'inline-block' : 'none';
  }

  function toggleSelect(id) {
    if (selectedIds.includes(id)) selectedIds = selectedIds.filter(x => x !== id);
    else selectedIds.push(id);
    render();
  }

  function render() {
    navEl.innerHTML = cats.map(([id,label]) => '<button class="'+(state.category===id?'active':'')+'" data-cat="'+id+'">'+label+'</button>').join('');
    navEl.querySelectorAll('button').forEach(b => b.onclick = () => { state.category = b.dataset.cat; render(); });

    const cols = ['全部', ...getAllCols()];
    if (state.col !== '全部' && !cols.includes(state.col)) state.col = '全部';
    const chipsEl = document.getElementById('collectionChips');
    chipsEl.innerHTML = cols.map(c => '<button class="chip '+(state.col===c?'active':'')+'" data-col="'+c.replace(/"/g,'&quot;')+'">'+c+'</button>').join('');
    chipsEl.querySelectorAll('button').forEach(b => b.onclick = () => { state.col = b.dataset.col; render(); });
    const delColBtn = document.getElementById('delColBtn');
    if (delColBtn) delColBtn.style.display = state.col !== '全部' ? 'inline-block' : 'none';

    const filtered = getFiltered();

    document.getElementById('stats').textContent = '共 ' + state.items.length + ' 件藏品 · 已启用 IndexedDB 大容量持久存储，支持勾选导入合集与「保存确认」核验';
    const grid = document.getElementById('grid');
    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(min(100%, ' + state.size + 'px), 1fr))';
    grid.style.gap = state.gap + 'px';
    grid.innerHTML = '';

    filtered.forEach(item => {
      const isSelected = selectedIds.includes(item.id);
      const card = document.createElement('article');
      card.className = 'card' + (isSelected ? ' selected' : '');
      const stage = document.createElement('div');
      stage.className = 'stage';
      if (item.kind === 'icon' && item.svgCode) {
        stage.innerHTML = item.svgCode;
      } else if (item.src) {
        const img = document.createElement('img');
        img.src = item.src; img.alt = item.name;
        stage.appendChild(img);
      }
      stage.onclick = () => {
        if (selectionMode || selectedIds.length > 0) toggleSelect(item.id);
        else openModal(item.id);
      };

      const checkBtn = document.createElement('button');
      checkBtn.className = 'check-btn';
      checkBtn.textContent = '✓';
      checkBtn.title = isSelected ? '取消勾选' : '勾选此藏品';
      checkBtn.onclick = (e) => { e.stopPropagation(); toggleSelect(item.id); };
      stage.appendChild(checkBtn);

      const actions = document.createElement('div');
      actions.className = 'card-actions';
      const starBtn = document.createElement('button');
      starBtn.className = 'mini-btn'; starBtn.textContent = item.starred ? '★' : '☆';
      starBtn.onclick = (e) => { e.stopPropagation(); item.starred = !item.starred; save(); render(); };
      const delBtn = document.createElement('button');
      delBtn.className = 'mini-btn'; delBtn.textContent = '✕';
      delBtn.onclick = (e) => { e.stopPropagation(); state.items = state.items.filter(x => x.id !== item.id); selectedIds = selectedIds.filter(x => x !== item.id); save(); render(); };
      actions.append(starBtn, delBtn);
      stage.appendChild(actions);

      const meta = document.createElement('div');
      meta.className = 'meta';
      const nameEl = document.createElement('div');
      nameEl.className = 'name'; nameEl.textContent = item.name; nameEl.title = '点击重命名';
      nameEl.onclick = () => {
        const inp = document.createElement('input');
        inp.type = 'text'; inp.value = item.name; inp.style.width = '100%';
        const commit = () => { const v = inp.value.trim(); if (v) { item.name = v; save(); } render(); };
        inp.onblur = commit;
        inp.onkeydown = (ev) => { if (ev.key==='Enter') commit(); if (ev.key==='Escape') render(); };
        nameEl.replaceWith(inp); inp.focus(); inp.select();
      };
      const sub = document.createElement('div');
      sub.className = 'sub';
      const itemCols = getCols(item);
      const colLabel = itemCols.length === 0 ? '未归类' : itemCols.length === 1 ? itemCols[0] : itemCols[0] + ' +' + (itemCols.length - 1);
      sub.textContent = [item.format, item.dimensions, colLabel].filter(Boolean).join(' · ');
      meta.append(nameEl, sub);
      card.append(stage, meta);
      grid.appendChild(card);
    });
    updateBatchUi();
  }

  function renderModalCollections(item) {
    const wrap = document.getElementById('modalColChips');
    if (!wrap || !item) return;
    const itemCols = getCols(item);
    const allCols = dedupeColNames([...getAllCols(), ...itemCols]);
    wrap.innerHTML = '';
    if (allCols.length === 0) {
      wrap.innerHTML = '<span style="font-size:12px;color:var(--muted);">暂无合集，请在下方新建</span>';
      return;
    }
    allCols.forEach(c => {
      const active = itemCols.includes(c);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip' + (active ? ' active' : '');
      btn.style.border = '1px solid var(--border)';
      btn.textContent = (active ? '✓ ' : '') + c;
      btn.onclick = () => {
        const cur = getCols(item);
        const next = cur.includes(c) ? cur.filter(x => x !== c) : [...cur, c];
        setCols(item, next);
        save(); render(); renderModalCollections(item);
      };
      wrap.appendChild(btn);
    });
  }

  function openModal(id) {
    activeId = id;
    const item = state.items.find(x => x.id === id);
    if (!item) return;
    const stage = document.getElementById('modalStage');
    stage.innerHTML = '';
    if (item.kind === 'icon' && item.svgCode) stage.innerHTML = item.svgCode;
    else if (item.src) { const img = document.createElement('img'); img.src = item.src; stage.appendChild(img); }
    document.getElementById('modalMeta').textContent = item.format + ' · ' + (item.dimensions || '');
    document.getElementById('modalName').value = item.name;
    renderModalCollections(item);
    document.getElementById('modalBg').classList.add('open');
  }

  document.getElementById('modalClose').onclick = () => document.getElementById('modalBg').classList.remove('open');
  document.getElementById('modalBg').onclick = (e) => { if (e.target.id === 'modalBg') e.target.classList.remove('open'); };
  document.getElementById('modalName').onchange = (e) => {
    const item = state.items.find(x => x.id === activeId);
    if (item && e.target.value.trim()) { item.name = e.target.value.trim(); save(); render(); }
  };
  document.getElementById('modalNewColBtn').onclick = () => {
    const item = state.items.find(x => x.id === activeId);
    const inp = document.getElementById('modalNewColInput');
    const col = (inp.value || '').trim();
    if (!item || !col) return;
    ensureCol(col);
    addColToItem(item, col);
    inp.value = '';
    save(); render(); renderModalCollections(item);
    notify('已将该照片同时加入合集「' + col + '」');
  };
  document.getElementById('modalNewColInput').onkeydown = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); document.getElementById('modalNewColBtn').click(); }
  };
  document.getElementById('modalDelete').onclick = () => {
    state.items = state.items.filter(x => x.id !== activeId);
    document.getElementById('modalBg').classList.remove('open'); save(); render();
  };
  document.getElementById('modalCopy').onclick = async () => {
    const item = state.items.find(x => x.id === activeId);
    if (!item) return;
    try { await navigator.clipboard.writeText(item.svgCode || item.src || ''); notify('已复制'); } catch {}
  };

  function fnvHash(text) {
    let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + (i & 255)), 0x85ebca6b);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }

  function computeContentHash(item) {
    if (item.svgCode) return 'svg:' + fnvHash(item.svgCode.replace(/\\s+/g, ' ').trim());
    if (item.src) return 'src:' + fnvHash(item.src.trim());
    return undefined;
  }

  function computeVisualHash(src) {
    if (!src) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const img = new Image();
      if (!src.startsWith('data:')) img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(undefined), 3000);
      img.onload = () => {
        clearTimeout(timer);
        try {
          const w = 9, h = 8, c = document.createElement('canvas');
          c.width = w; c.height = h;
          const ctx = c.getContext('2d');
          if (!ctx) return resolve(undefined);
          ctx.drawImage(img, 0, 0, w, h);
          const d = ctx.getImageData(0, 0, w, h).data;
          const lum = []; let minL = 255, maxL = 0;
          for (let i = 0; i < d.length; i += 4) {
            const a = d[i+3]/255;
            const y = 0.299*(d[i]*a+255*(1-a)) + 0.587*(d[i+1]*a+255*(1-a)) + 0.114*(d[i+2]*a+255*(1-a));
            lum.push(y); if (y < minL) minL = y; if (y > maxL) maxL = y;
          }
          if (maxL - minL < 3) return resolve(undefined);
          let hex = '', nib = 0, cnt = 0;
          for (let r = 0; r < h; r++) for (let col = 0; col < h; col++) {
            nib = (nib << 1) | (lum[r*w+col] > lum[r*w+col+1] ? 1 : 0);
            if (++cnt === 4) { hex += nib.toString(16); nib = 0; cnt = 0; }
          }
          resolve(hex);
        } catch { resolve(undefined); }
      };
      img.onerror = () => { clearTimeout(timer); resolve(undefined); };
      img.src = src;
    });
  }

  function hammingHex(a, b) {
    if (!a || !b || a.length !== b.length) return 64;
    let dist = 0;
    for (let i = 0; i < a.length; i++) {
      let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
      while (x > 0) { dist += x & 1; x >>= 1; }
    }
    return dist;
  }

  async function ensureFingerprints(item) {
    normalizeItem(item);
    if (!item.contentHash) item.contentHash = computeContentHash(item);
    if (item.kind === 'image' && !item.visualHash && item.src) item.visualHash = await computeVisualHash(item.src);
    return item;
  }

  function isDup(a, b) {
    if (a.id === b.id) return true;
    if (a.contentHash && b.contentHash && a.contentHash === b.contentHash) return true;
    if (a.svgCode && b.svgCode && a.svgCode.replace(/\\s+/g,' ').trim() === b.svgCode.replace(/\\s+/g,' ').trim()) return true;
    if (a.src && b.src && a.src.trim() === b.src.trim()) return true;
    if (a.kind === 'image' && b.kind === 'image' && a.visualHash && b.visualHash && hammingHex(a.visualHash, b.visualHash) <= 4) return true;
    return false;
  }

  async function ingestItemWithDedup(candidate) {
    await ensureFingerprints(candidate);
    for (let i = 0; i < state.items.length; i++) {
      await ensureFingerprints(state.items[i]);
      if (isDup(state.items[i], candidate)) {
        const existing = state.items[i];
        const incCols = getCols(candidate);
        const curCols = getCols(existing);
        const hasNew = incCols.some(c => !curCols.includes(c));
        if (hasNew) {
          incCols.forEach(c => { ensureCol(c); addColToItem(existing, c); });
          save(); render();
          notify('图库已有相同照片「' + existing.name + '」，已自动关联至对应合集');
        } else {
          notify('图库已有相同照片「' + existing.name + '」，已自动去重');
        }
        return;
      }
    }
    getCols(candidate).forEach(ensureCol);
    state.items.unshift(candidate);
    save(); render();
    notify('已收录「' + candidate.name + '」');
  }

  async function deduplicateExisting() {
    if (state.items.length < 2) { notify('当前图库暂无可合并的重复照片'); return; }
    const unique = []; let merged = 0;
    for (const item of state.items) {
      await ensureFingerprints(item);
      const match = unique.find(u => isDup(u, item));
      if (match) {
        getCols(item).forEach(c => addColToItem(match, c));
        if (item.starred) match.starred = true;
        merged++;
      } else {
        unique.push(item);
      }
    }
    if (!merged) { notify('检测完成，当前图库没有重复照片'); return; }
    state.items = unique;
    const validIds = new Set(unique.map(x => x.id));
    selectedIds = selectedIds.filter(id => validIds.has(id));
    save(); render();
    notify('已自动合并 ' + merged + ' 张重复照片，所有合集归属已保留');
  }

  function ingestFile(file) {
    const reader = new FileReader();
    const targetCol = state.col === '全部' ? undefined : state.col;
    if (file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml') {
      reader.onload = () => {
        const col = targetCol || '导入图标';
        void ingestItemWithDedup(normalizeItem({ id: 'id-'+Date.now()+Math.random(), name: file.name.replace(/\\.[^.]+$/,''), kind: 'icon', format: 'SVG', svgCode: String(reader.result), dimensions: '矢量', collection: col, collections: [col], starred: false, createdAt: Date.now() }));
      };
      reader.readAsText(file);
    } else if (file.type.startsWith('image/')) {
      reader.onload = () => {
        const col = targetCol || '视觉收集';
        void ingestItemWithDedup(normalizeItem({ id: 'id-'+Date.now()+Math.random(), name: file.name.replace(/\\.[^.]+$/,'') || '导入图片', kind: 'image', format: 'PNG', src: String(reader.result), dimensions: '图片', collection: col, collections: [col], starred: false, createdAt: Date.now() }));
      };
      reader.readAsDataURL(file);
    }
  }

  async function tryCacheUrlAsDataUrl(url) {
    if (!/^https?:\\/\\//i.test(url)) return url;
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (!res.ok) return url;
      const blob = await res.blob();
      if (!blob.type.startsWith('image/') || blob.size > 8 * 1024 * 1024) return url;
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => resolve(url);
        reader.readAsDataURL(blob);
      });
    } catch {
      return url;
    }
  }

  async function ingestPastedText(text) {
    const trimmed = (text || '').trim();
    if (!trimmed) return;
    const targetCol = state.col === '全部' ? undefined : state.col;
    const svgMatch = trimmed.match(/<svg[\\s\\S]*?<\\/svg>/i);
    if (svgMatch) {
      const col = targetCol || '导入图标';
      await ingestItemWithDedup(normalizeItem({ id: 'id-'+Date.now()+Math.random(), name: '粘贴矢量图标', kind: 'icon', format: 'SVG', svgCode: svgMatch[0], dimensions: '矢量', collection: col, collections: [col], starred: false, createdAt: Date.now() }));
      return;
    }
    const imgMatch = trimmed.match(/<img[^>]+src=["']([^"']+)["']/i);
    const rawUrl = imgMatch ? imgMatch[1] : trimmed;
    if (/^(https?:\\/\\/|data:image\\/)/i.test(rawUrl)) {
      const cachedSrc = await tryCacheUrlAsDataUrl(rawUrl);
      const col = targetCol || '视觉收集';
      await ingestItemWithDedup(normalizeItem({ id: 'id-'+Date.now()+Math.random(), name: '剪贴板图片', kind: 'image', format: 'IMG', src: cachedSrc, dimensions: '网络导入', collection: col, collections: [col], starred: false, createdAt: Date.now() }));
    }
  }

  document.getElementById('dedupBtn').onclick = () => void deduplicateExisting();
  document.getElementById('selectModeBtn').onclick = () => {
    if (selectionMode || selectedIds.length > 0) { selectionMode = false; selectedIds = []; }
    else selectionMode = true;
    render();
  };
  document.getElementById('newColBtn').onclick = () => {
    const inp = document.getElementById('newColInput');
    const name = inp.value.trim();
    if (!name) return;
    ensureCol(name);
    inp.value = '';
    save(); render(); notify('已新建合集「' + name + '」');
  };
  let pendingDeleteCol = null;
  document.getElementById('delColBtn').onclick = () => {
    if (state.col === '全部') return;
    pendingDeleteCol = state.col;
    const count = state.items.filter(i => getCols(i).includes(pendingDeleteCol)).length;
    document.getElementById('delColTitle').textContent = '删除合集「' + pendingDeleteCol + '」';
    document.getElementById('delColDesc').textContent = count > 0
      ? ('该合集当前包含 ' + count + ' 件藏品，请选择删除方式（仅删除合集时会保留其他合集归属）：')
      : '该合集当前为空，删除后不会影响图库中的其他藏品。';
    document.getElementById('delColAllBtn').style.display = count > 0 ? 'block' : 'none';
    document.getElementById('delColKeepBtn').textContent = count > 0 ? ('仅删除合集（保留 ' + count + ' 件藏品）') : '确认删除合集';
    document.getElementById('delColBg').classList.add('open');
  };
  function executeDeleteCol(deleteItems) {
    if (!pendingDeleteCol) return;
    const target = pendingDeleteCol;
    pendingDeleteCol = null;
    document.getElementById('delColBg').classList.remove('open');
    state.collections = (state.collections || []).filter(c => c && c.name !== target);
    if (deleteItems) {
      const removed = new Set(state.items.filter(i => getCols(i).includes(target)).map(i => i.id));
      state.items = state.items.filter(i => !getCols(i).includes(target));
      selectedIds = selectedIds.filter(id => !removed.has(id));
      notify('已删除合集「' + target + '」及其中的 ' + removed.size + ' 件藏品');
    } else {
      state.items.forEach(i => {
        const cols = getCols(i);
        if (cols.includes(target)) setCols(i, cols.filter(c => c !== target));
      });
      notify('已删除合集「' + target + '」，藏品已保留在图库中');
    }
    state.col = '全部';
    save(); render();
  }
  document.getElementById('delColKeepBtn').onclick = () => executeDeleteCol(false);
  document.getElementById('delColAllBtn').onclick = () => executeDeleteCol(true);
  document.getElementById('delColCancelBtn').onclick = () => { pendingDeleteCol = null; document.getElementById('delColBg').classList.remove('open'); };
  document.getElementById('delColBg').onclick = (e) => { if (e.target.id === 'delColBg') { pendingDeleteCol = null; e.target.classList.remove('open'); } };
  document.getElementById('batchSelect').onchange = (e) => {
    document.getElementById('batchNewName').style.display = e.target.value === '__new__' ? 'inline-block' : 'none';
  };
  document.getElementById('batchSelectAll').onclick = () => {
    const filtered = getFiltered();
    const allSel = filtered.length > 0 && filtered.every(i => selectedIds.includes(i.id));
    if (allSel) selectedIds = selectedIds.filter(id => !filtered.some(i => i.id === id));
    else filtered.forEach(i => { if (!selectedIds.includes(i.id)) selectedIds.push(i.id); });
    render();
  };
  document.getElementById('batchApplyBtn').onclick = () => {
    if (!selectedIds.length) return;
    const sel = document.getElementById('batchSelect').value;
    const target = sel === '__new__' ? document.getElementById('batchNewName').value.trim() : sel;
    if (!target) { notify('请输入合集名称'); return; }
    ensureCol(target);
    const count = selectedIds.length;
    state.items.forEach(i => { if (selectedIds.includes(i.id)) addColToItem(i, target); });
    selectedIds = []; selectionMode = false;
    document.getElementById('batchNewName').value = '';
    save(); render(); notify('已将 ' + count + ' 件藏品同时存入合集「' + target + '」');
  };
  document.getElementById('batchCancelBtn').onclick = () => { selectionMode = false; selectedIds = []; render(); };

  document.getElementById('saveConfirmBtn').onclick = confirmSave;
  document.getElementById('uploadBtn').onclick = () => document.getElementById('fileInput').click();
  document.getElementById('fileInput').onchange = (e) => { Array.from(e.target.files || []).forEach(ingestFile); e.target.value = ''; };
  document.getElementById('themeBtn').onclick = () => document.documentElement.classList.toggle('dark');
  document.getElementById('searchInput').oninput = (e) => { state.q = e.target.value; render(); };
  document.getElementById('sizeRange').oninput = (e) => { state.size = Number(e.target.value); document.getElementById('sizeVal').textContent = state.size+'px'; save(false); render(); };
  document.getElementById('gapRange').oninput = (e) => { state.gap = Number(e.target.value); document.getElementById('gapVal').textContent = state.gap+'px'; save(false); render(); };

  window.addEventListener('paste', async (e) => {
    const activeTag = document.activeElement && document.activeElement.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') return;
    const files = Array.from(e.clipboardData?.files || []);
    if (files.length) { files.forEach(ingestFile); return; }
    const html = e.clipboardData?.getData('text/html') || '';
    const txt = e.clipboardData?.getData('text/plain') || '';
    await ingestPastedText(html || txt);
  });
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => { e.preventDefault(); Array.from(e.dataTransfer?.files || []).forEach(ingestFile); });

  render();
  updateSaveButton();
  hydrateFromStorage();
})();
</script>
</body>
</html>`;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Picollect-离线单文件版-${new Date().toISOString().slice(0, 10)}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
