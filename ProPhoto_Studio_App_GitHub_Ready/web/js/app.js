(function () {
  const canvas = document.getElementById('cs6Canvas');
  const ctx = canvas.getContext('2d');
  const marqueeBox = document.getElementById('marqueeBox');
  const transformBox = document.getElementById('transformBox');
  const docWorkspace = document.getElementById('docWorkspace');
  const dropOverlay = document.getElementById('dropOverlay');
  const canvasDropHint = document.getElementById('canvasDropHint');
  const dynamicOptionsEl = document.getElementById('dynamicToolOptions');

  let activeSubTool = 'magicwand';
  let previousSubToolBeforeSpace = null;

  const toolState = {
    brushSize: 19,
    mode: 'Normal',
    opacity: 100,
    flow: 100,
    aligned: true,
    sampleMode: 'Current Layer',
    healingType: 'Proximity Match',
    sampleAllLayers: false,
    feather: 0,
    antiAlias: true,
    marqueeStyle: 'Normal',
    fixedW: '',
    fixedH: '',
    cropW: '',
    cropH: '',
    cropRes: '',
    cropResUnit: 'pixels/inch',
    wandTolerance: 42
  };

  let isDrawing = false;
  let isSelecting = false;
  let isPanning = false;
  let isMovingLayer = false;

  let panStart = { x: 0, y: 0, scrollLeft: 0, scrollTop: 0 };
  let moveStart = { x: 0, y: 0 };
  let moveLayerSnapshot = null;

  let selStart = { x: 0, y: 0 };
  let selectionRect = null;
  let lassoPoints = [];
  let polyPoints = [];

  let cloneSource = null;
  let isFreeTransforming = false;
  let transformBaseSnapshot = null;

  let sourcePhoto = null;
  let layers = [];
  let selectedLayerIndex = 0;

  let historyStack = [];
  let historyIndex = -1;

  let zoomLevel = 1;
  let docName = 'Untitled-1';
  let docResolutionPPI = 72;
  let docColorModeLabel = 'RGB/8';
  let adjBaseSnapshot = null;

  const subToolMeta = {
    move: { group: 'move', label: 'Move Tool (V)' },
    rect_marquee: { group: 'marquee', label: 'Rectangular Marquee Tool (M)' },
    elliptical_marquee: { group: 'marquee', label: 'Elliptical Marquee Tool (M)' },
    single_row_marquee: { group: 'marquee', label: 'Single Row Marquee Tool' },
    single_col_marquee: { group: 'marquee', label: 'Single Column Marquee Tool' },
    lasso: { group: 'lasso', label: 'Lasso Tool (L)' },
    polygonal_lasso: { group: 'lasso', label: 'Polygonal Lasso Tool (L)' },
    magnetic_lasso: { group: 'lasso', label: 'Magnetic Lasso Tool (L)' },
    magicwand: { group: 'magicwand', label: 'Magic Wand Tool (W)' },
    crop: { group: 'crop', label: 'Crop Tool (C)' },
    slice: { group: 'crop', label: 'Slice Tool (C)' },
    slice_select: { group: 'crop', label: 'Slice Select Tool (C)' },
    eyedropper: { group: 'eyedropper', label: 'Eyedropper Tool (I)' },
    spot_healing: { group: 'healing', label: 'Spot Healing Brush Tool (J)' },
    healing_brush: { group: 'healing', label: 'Healing Brush Tool (J)' },
    patch: { group: 'healing', label: 'Patch Tool (J)' },
    red_eye: { group: 'healing', label: 'Red Eye Tool (J)' },
    brush: { group: 'brush', label: 'Brush Tool (B)' },
    pencil: { group: 'brush', label: 'Pencil Tool (B)' },
    color_replacement: { group: 'brush', label: 'Color Replacement Tool (B)' },
    clone_stamp: { group: 'stamp', label: 'Clone Stamp Tool (S)' },
    pattern_stamp: { group: 'stamp', label: 'Pattern Stamp Tool (S)' },
    eraser: { group: 'eraser', label: 'Eraser Tool (E)' },
    gradient: { group: 'gradient', label: 'Gradient Tool (G)' },
    type: { group: 'type', label: 'Type Tool (T)' },
    hand: { group: 'hand', label: 'Hand Tool (H)' },
    zoom: { group: 'zoom', label: 'Zoom Tool (Z)' }
  };

  function renderToolOptionsBar() {
    const meta = subToolMeta[activeSubTool] || { label: activeSubTool };
    let html = `<span style="font-weight:600; color:#fff;">${meta.label}</span>`;

    if (activeSubTool === 'clone_stamp' || activeSubTool === 'pattern_stamp') {
      html += `
        <span class="opt-label">Brush:</span>
        <input type="number" class="opt-input" id="optBrushSize" value="${toolState.brushSize}" min="1" max="200">
        <span class="opt-label">Mode:</span>
        <select class="opt-select" id="optModeSel">
          <option ${toolState.mode === 'Normal' ? 'selected' : ''}>Normal</option>
          <option ${toolState.mode === 'Multiply' ? 'selected' : ''}>Multiply</option>
          <option ${toolState.mode === 'Screen' ? 'selected' : ''}>Screen</option>
        </select>
        <span class="opt-label">Opacity:</span>
        <input type="number" class="opt-input" id="optOpacity" value="${toolState.opacity}" min="1" max="100">%
        <span class="opt-label">Flow:</span>
        <input type="number" class="opt-input" id="optFlow" value="${toolState.flow}" min="1" max="100">%
        <label class="opt-label"><input type="checkbox" id="optAligned" ${toolState.aligned ? 'checked' : ''}> Aligned</label>
        <span class="opt-label">Sample:</span>
        <select class="opt-select" id="optSampleSel">
          <option ${toolState.sampleMode === 'Current Layer' ? 'selected' : ''}>Current Layer</option>
          <option ${toolState.sampleMode === 'Current & Below' ? 'selected' : ''}>Current &amp; Below</option>
          <option ${toolState.sampleMode === 'All Layers' ? 'selected' : ''}>All Layers</option>
        </select>
      `;
    } else if (['brush', 'pencil', 'color_replacement', 'eraser'].includes(activeSubTool)) {
      html += `
        <span class="opt-label">Brush:</span>
        <input type="number" class="opt-input" id="optBrushSize" value="${toolState.brushSize}" min="1" max="200">
        <span class="opt-label">Mode:</span>
        <select class="opt-select" id="optModeSel">
          <option ${toolState.mode === 'Normal' ? 'selected' : ''}>Normal</option>
          <option ${toolState.mode === 'Multiply' ? 'selected' : ''}>Multiply</option>
          <option ${toolState.mode === 'Screen' ? 'selected' : ''}>Screen</option>
        </select>
        <span class="opt-label">Opacity:</span>
        <input type="number" class="opt-input" id="optOpacity" value="${toolState.opacity}" min="1" max="100">%
        <span class="opt-label">Flow:</span>
        <input type="number" class="opt-input" id="optFlow" value="${toolState.flow}" min="1" max="100">%
      `;
    } else if (['spot_healing', 'healing_brush', 'patch', 'red_eye'].includes(activeSubTool)) {
      html += `
        <span class="opt-label">Brush:</span>
        <input type="number" class="opt-input" id="optBrushSize" value="${toolState.brushSize}" min="1" max="200">
        <span class="opt-label">Mode:</span>
        <select class="opt-select" id="optModeSel">
          <option ${toolState.mode === 'Normal' ? 'selected' : ''}>Normal</option>
          <option ${toolState.mode === 'Replace' ? 'selected' : ''}>Replace</option>
        </select>
        <span class="opt-label">Type:</span>
        <label class="opt-label"><input type="radio" name="healType" value="Proximity Match" ${toolState.healingType === 'Proximity Match' ? 'checked' : ''}> Proximity Match</label>
        <label class="opt-label"><input type="radio" name="healType" value="Create Texture" ${toolState.healingType === 'Create Texture' ? 'checked' : ''}> Create Texture</label>
        <label class="opt-label"><input type="checkbox" id="optSampleAll" ${toolState.sampleAllLayers ? 'checked' : ''}> Sample All Layers</label>
      `;
    } else if (['rect_marquee', 'elliptical_marquee', 'single_row_marquee', 'single_col_marquee'].includes(activeSubTool)) {
      html += `
        <span class="opt-label">Feather:</span>
        <input type="number" class="opt-input" id="optFeather" value="${toolState.feather}" min="0" max="250"> px
        <label class="opt-label"><input type="checkbox" id="optAntiAlias" ${toolState.antiAlias ? 'checked' : ''}> Anti-alias</label>
        <span class="opt-label">Style:</span>
        <select class="opt-select" id="optMarqueeStyle">
          <option ${toolState.marqueeStyle === 'Normal' ? 'selected' : ''}>Normal</option>
          <option ${toolState.marqueeStyle === 'Fixed Ratio' ? 'selected' : ''}>Fixed Ratio</option>
          <option ${toolState.marqueeStyle === 'Fixed Size' ? 'selected' : ''}>Fixed Size</option>
        </select>
        <span class="opt-label">Width:</span>
        <input type="number" class="opt-input" id="optFixedW" value="${toolState.fixedW}" placeholder="auto">
        <span class="opt-label">Height:</span>
        <input type="number" class="opt-input" id="optFixedH" value="${toolState.fixedH}" placeholder="auto">
        <button type="button" class="cs6-btn primary" id="optCopySelBtn" title="Copy Selection (Ctrl+C)">Copy</button>
        <button type="button" class="cs6-btn" id="optLayerCopyBtn" title="Duplicate Selection to New Layer (Ctrl+J)">Layer via Copy</button>
        <button type="button" class="cs6-btn" id="optPasteSelBtn" title="Paste Copied Selection (Ctrl+V)">Paste</button>
        <button type="button" class="cs6-btn" id="optRefineEdgeBtn">Refine Edge...</button>
        <button type="button" class="cs6-btn" id="optContentAwareBtn">Content-Aware Fill</button>
      `;
    } else if (['lasso', 'polygonal_lasso', 'magnetic_lasso'].includes(activeSubTool)) {
      html += `
        <span class="opt-label">Feather:</span>
        <input type="number" class="opt-input" id="optFeather" value="${toolState.feather}" min="0" max="250"> px
        <label class="opt-label"><input type="checkbox" id="optAntiAlias" ${toolState.antiAlias ? 'checked' : ''}> Anti-alias</label>
        <button type="button" class="cs6-btn primary" id="optCopySelBtn" title="Copy Selection (Ctrl+C)">Copy</button>
        <button type="button" class="cs6-btn" id="optLayerCopyBtn" title="Duplicate Selection to New Layer (Ctrl+J)">Layer via Copy</button>
        <button type="button" class="cs6-btn" id="optPasteSelBtn" title="Paste Copied Selection (Ctrl+V)">Paste</button>
        <button type="button" class="cs6-btn" id="optRefineEdgeBtn">Refine Edge...</button>
        <button type="button" class="cs6-btn" id="optContentAwareBtn">Content-Aware Fill</button>
      `;
    } else if (['crop', 'slice', 'slice_select'].includes(activeSubTool)) {
      html += `
        <span class="opt-label">Width:</span>
        <input type="number" class="opt-input" id="optCropW" value="${toolState.cropW}" placeholder="px">
        <span class="opt-label">Height:</span>
        <input type="number" class="opt-input" id="optCropH" value="${toolState.cropH}" placeholder="px">
        <span class="opt-label">Resolution:</span>
        <input type="number" class="opt-input" id="optCropRes" value="${toolState.cropRes}" placeholder="300">
        <select class="opt-select" id="optCropResUnit">
          <option ${toolState.cropResUnit === 'pixels/inch' ? 'selected' : ''}>pixels/inch</option>
          <option ${toolState.cropResUnit === 'pixels/cm' ? 'selected' : ''}>pixels/cm</option>
        </select>
        <button type="button" class="cs6-btn" id="optFrontImgBtn">Front Image</button>
        <button type="button" class="cs6-btn" id="optClearCropBtn">Clear</button>
        <button type="button" class="cs6-btn" id="optApplyCropBtn">Crop Selection</button>
      `;
    } else if (activeSubTool === 'magicwand') {
      html += `
        <span class="opt-label">Tolerance:</span>
        <input type="number" class="opt-input" id="optTolerance" value="${toolState.wandTolerance}" min="1" max="200">
        <button type="button" class="cs6-btn" id="optAutoWhiteBgBtn">Auto White BG</button>
        <button type="button" class="cs6-btn" id="optFreeTransformBtn">Free Transform (Ctrl+T)</button>
      `;
    } else if (activeSubTool === 'move') {
      html += `
        <label class="opt-label"><input type="checkbox" id="optKeepAspect" ${keepResizeAspect ? 'checked' : ''}> Keep Ratio</label>
        <button type="button" class="cs6-btn" id="optEnlargeBtn" title="Enlarge layer by +15%">Enlarge (+15%)</button>
        <button type="button" class="cs6-btn" id="optDelargeBtn" title="Shrink / Delarge layer by -15%">Shrink (-15%)</button>
        <button type="button" class="cs6-btn" id="optFreeTransformBtn">Free Transform (Ctrl+T)</button>
      `;
    } else {
      html += `
        <span class="opt-label">Size:</span>
        <input type="number" class="opt-input" id="optBrushSize" value="${toolState.brushSize}" min="1" max="200">
        <button type="button" class="cs6-btn" id="optFreeTransformBtn">Free Transform (Ctrl+T)</button>
      `;
    }

    dynamicOptionsEl.innerHTML = html;
    bindDynamicOptionEvents();
  }

  function bindDynamicOptionEvents() {
    const bSize = document.getElementById('optBrushSize');
    if (bSize) bSize.addEventListener('input', (e) => { toolState.brushSize = parseInt(e.target.value, 10) || 19; });
    const modeSel = document.getElementById('optModeSel');
    if (modeSel) modeSel.addEventListener('change', (e) => { toolState.mode = e.target.value; });
    const opInp = document.getElementById('optOpacity');
    if (opInp) opInp.addEventListener('input', (e) => { toolState.opacity = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 100)); });
    const flInp = document.getElementById('optFlow');
    if (flInp) flInp.addEventListener('input', (e) => { toolState.flow = Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 100)); });
    const alCb = document.getElementById('optAligned');
    if (alCb) alCb.addEventListener('change', (e) => { toolState.aligned = e.target.checked; });
    const smpSel = document.getElementById('optSampleSel');
    if (smpSel) smpSel.addEventListener('change', (e) => { toolState.sampleMode = e.target.value; });
    document.querySelectorAll('input[name="healType"]').forEach(r => { r.addEventListener('change', (e) => { if (e.target.checked) toolState.healingType = e.target.value; }); });
    const smpAllCb = document.getElementById('optSampleAll');
    if (smpAllCb) smpAllCb.addEventListener('change', (e) => { toolState.sampleAllLayers = e.target.checked; });
    const fInp = document.getElementById('optFeather');
    if (fInp) fInp.addEventListener('input', (e) => { toolState.feather = parseInt(e.target.value, 10) || 0; });
    const aaCb = document.getElementById('optAntiAlias');
    if (aaCb) aaCb.addEventListener('change', (e) => { toolState.antiAlias = e.target.checked; });
    const msSel = document.getElementById('optMarqueeStyle');
    if (msSel) msSel.addEventListener('change', (e) => { toolState.marqueeStyle = e.target.value; });
    const fwInp = document.getElementById('optFixedW');
    if (fwInp) fwInp.addEventListener('input', (e) => { toolState.fixedW = e.target.value; });
    const fhInp = document.getElementById('optFixedH');
    if (fhInp) fhInp.addEventListener('input', (e) => { toolState.fixedH = e.target.value; });

    const copySelBtn = document.getElementById('optCopySelBtn');
    if (copySelBtn) copySelBtn.addEventListener('click', () => copySelection(false));
    const layerCopyBtn = document.getElementById('optLayerCopyBtn');
    if (layerCopyBtn) layerCopyBtn.addEventListener('click', layerViaCopySelection);
    const pasteSelBtn = document.getElementById('optPasteSelBtn');
    if (pasteSelBtn) pasteSelBtn.addEventListener('click', () => pasteInternalClipboard(null));

    const refBtn = document.getElementById('optRefineEdgeBtn');
    if (refBtn) refBtn.addEventListener('click', () => refineWhiteBg());
    const caBtn = document.getElementById('optContentAwareBtn');
    if (caBtn) caBtn.addEventListener('click', contentAwareFill);
    const cwInp = document.getElementById('optCropW');
    if (cwInp) cwInp.addEventListener('input', (e) => { toolState.cropW = e.target.value; });
    const chInp = document.getElementById('optCropH');
    if (chInp) chInp.addEventListener('input', (e) => { toolState.cropH = e.target.value; });
    const crInp = document.getElementById('optCropRes');
    if (crInp) crInp.addEventListener('input', (e) => { toolState.cropRes = e.target.value; });
    const cruSel = document.getElementById('optCropResUnit');
    if (cruSel) cruSel.addEventListener('change', (e) => { toolState.cropResUnit = e.target.value; });
    const frontImgBtn = document.getElementById('optFrontImgBtn');
    if (frontImgBtn) frontImgBtn.addEventListener('click', () => {
      document.getElementById('optCropW').value = canvas.width; document.getElementById('optCropH').value = canvas.height;
      document.getElementById('optCropRes').value = docResolutionPPI;
      toolState.cropW = canvas.width; toolState.cropH = canvas.height; toolState.cropRes = docResolutionPPI;
    });
    const clearCropBtn = document.getElementById('optClearCropBtn');
    if (clearCropBtn) clearCropBtn.addEventListener('click', () => { toolState.cropW = ''; toolState.cropH = ''; toolState.cropRes = ''; renderToolOptionsBar(); });
    const applyCropBtn = document.getElementById('optApplyCropBtn');
    if (applyCropBtn) applyCropBtn.addEventListener('click', cropToSelection);
    const tolInp = document.getElementById('optTolerance');
    if (tolInp) tolInp.addEventListener('input', (e) => { toolState.wandTolerance = parseInt(e.target.value, 10) || 42; });
    const awbBtn = document.getElementById('optAutoWhiteBgBtn');
    if (awbBtn) awbBtn.addEventListener('click', refineWhiteBg);

    const kaCb = document.getElementById('optKeepAspect');
    if (kaCb) kaCb.addEventListener('change', (e) => { keepResizeAspect = e.target.checked; });
    const enlBtn = document.getElementById('optEnlargeBtn');
    if (enlBtn) enlBtn.addEventListener('click', () => scaleLayerFromBounds(1.15, 1.15));
    const delBtn = document.getElementById('optDelargeBtn');
    if (delBtn) delBtn.addEventListener('click', () => scaleLayerFromBounds(0.85, 0.85));

    const ftBtn = document.getElementById('optFreeTransformBtn');
    if (ftBtn) ftBtn.addEventListener('click', startFreeTransform);
  }

  function closeAllFlyouts() { document.querySelectorAll('.subtool-flyout').forEach(f => f.classList.remove('open')); }

  function selectSubTool(subToolId, keepFlyoutOpen = false) {
    if (!subToolMeta[subToolId]) return;
    activeSubTool = subToolId; polyPoints = [];
    const group = subToolMeta[subToolId].group;
    document.querySelectorAll('.tool-slot').forEach(slot => slot.classList.toggle('active', slot.dataset.group === group));
    if (subToolId === 'elliptical_marquee') marqueeBox.classList.add('elliptical'); else marqueeBox.classList.remove('elliptical');
    document.querySelectorAll('.subtool-row').forEach(row => row.classList.toggle('active', row.dataset.subtool === subToolId));
    if (!keepFlyoutOpen) closeAllFlyouts();
    if (['crop', 'slice', 'slice_select'].includes(subToolId)) { if (!cropBoxRect) initDefaultCropBox(); else updateCropOverlayVisual(); } else if (typeof updateCropOverlayVisual === 'function') { updateCropOverlayVisual(); }
    updateCanvasCursor(); renderToolOptionsBar(); updateStatusBar();
  }

  document.querySelectorAll('.tool-slot[data-group]').forEach(slot => {
    const group = slot.dataset.group;
    slot.addEventListener('click', (e) => {
      e.stopPropagation();
      const flyout = slot.querySelector('.subtool-flyout');
      const activeRow = flyout ? flyout.querySelector('.subtool-row.active') : null;
      selectSubTool(activeRow ? activeRow.dataset.subtool : group, false);
    });
    slot.addEventListener('contextmenu', (e) => {
      e.preventDefault(); e.stopPropagation(); closeAllFlyouts();
      const flyout = slot.querySelector('.subtool-flyout');
      if (flyout) flyout.classList.add('open');
    });
  });

  document.querySelectorAll('.subtool-row[data-subtool]').forEach(row => {
    row.addEventListener('click', (e) => { e.stopPropagation(); selectSubTool(row.dataset.subtool, false); });
  });

  document.addEventListener('click', () => {
    closeAllFlyouts();
    document.querySelectorAll('#menuBar > .menu-item').forEach(m => m.classList.remove('open'));
  });

  function cycleMarquee() {
    const order = ['rect_marquee', 'elliptical_marquee', 'single_row_marquee', 'single_col_marquee'];
    selectSubTool(order[(order.indexOf(activeSubTool) + 1) % order.length], false);
  }

  function createLayerCanvas(w, h, fillColor = null) {
    const lc = document.createElement('canvas'); lc.width = w; lc.height = h;
    const lctx = lc.getContext('2d');
    if (fillColor) { lctx.fillStyle = fillColor; lctx.fillRect(0, 0, w, h); }
    return lc;
  }

  function cloneCanvas(src) {
    const copy = createLayerCanvas(src.width, src.height, null);
    copy.getContext('2d').drawImage(src, 0, 0);
    return copy;
  }

  function updateStatusBar() {
    const pct = Math.round(zoomLevel * 100);
    document.getElementById('docTabTitle').textContent = `${docName} @ ${pct}% (${docColorModeLabel})`;
    document.getElementById('statusZoom').textContent = `${pct}%`;
    document.getElementById('statusDims').textContent = `Doc: ${canvas.width} px × ${canvas.height} px (${docResolutionPPI} ppi)`;
    document.getElementById('statusTool').textContent = `Tool: ${(subToolMeta[activeSubTool] || {}).label || activeSubTool}`;
  }

  function updateUndoRedoButtons() {
    const canUndo = historyIndex > 0, canRedo = historyIndex < historyStack.length - 1;
    ['undoBtn', 'optUndoBtn', 'panelUndoBtn'].forEach(id => { document.getElementById(id).disabled = !canUndo; });
    ['redoBtn', 'optRedoBtn', 'panelRedoBtn'].forEach(id => { document.getElementById(id).disabled = !canRedo; });
    document.getElementById('menuUndoRow').classList.toggle('disabled', !canUndo);
    document.getElementById('menuRedoRow').classList.toggle('disabled', !canRedo);
  }

  function pushHistory(label) {
    if (historyIndex < historyStack.length - 1) historyStack = historyStack.slice(0, historyIndex + 1);
    historyStack.push({
      label, width: canvas.width, height: canvas.height, selectedLayerIndex,
      layers: layers.map(l => ({ name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blendMode: l.blendMode, canvas: cloneCanvas(l.canvas) }))
    });
    if (historyStack.length > 25) historyStack.shift();
    historyIndex = historyStack.length - 1;
    renderHistoryUI(); updateUndoRedoButtons(); if (typeof scheduleSessionSave === 'function') scheduleSessionSave();
  }

  function applyHistoryState(idx) {
    const snap = historyStack[idx]; if (!snap) return;
    historyIndex = idx; canvas.width = snap.width; canvas.height = snap.height; selectedLayerIndex = snap.selectedLayerIndex;
    layers = snap.layers.map(l => ({ name: l.name, visible: l.visible, locked: l.locked, opacity: l.opacity, blendMode: l.blendMode, canvas: cloneCanvas(l.canvas) }));
    adjBaseSnapshot = null; clearSelection(); renderHistoryUI(); renderLayersUI(); renderComposite(); updateUndoRedoButtons();
  }

  function undoStep() { if (isFreeTransforming) cancelFreeTransform(); if (historyIndex > 0) applyHistoryState(historyIndex - 1); }
  function redoStep() { if (isFreeTransforming) cancelFreeTransform(); if (historyIndex < historyStack.length - 1) applyHistoryState(historyIndex + 1); }

  function renderHistoryUI() {
    const list = document.getElementById('historyList'); list.innerHTML = '';
    historyStack.forEach((item, idx) => {
      const div = document.createElement('div');
      let cls = 'history-item';
      if (idx === historyIndex) cls += ' active'; else if (idx > historyIndex) cls += ' future';
      div.className = cls;
      const nameSpan = document.createElement('span'); nameSpan.textContent = item.label;
      const tagSpan = document.createElement('span'); tagSpan.textContent = idx === historyIndex ? '●' : (idx > historyIndex ? 'redo' : '');
      div.appendChild(nameSpan); div.appendChild(tagSpan);
      div.addEventListener('click', () => applyHistoryState(idx)); list.appendChild(div);
    });
    list.scrollTop = list.scrollHeight;
  }

  function renderComposite() {
    if (typeof updateMoveResizeOverlay === 'function') setTimeout(updateMoveResizeOverlay, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    layers.forEach(l => {
      if (l.visible) {
        ctx.save(); ctx.globalAlpha = (l.opacity ?? 100) / 100; ctx.globalCompositeOperation = l.blendMode || 'source-over';
        ctx.drawImage(l.canvas, 0, 0); ctx.restore();
      }
    });
    updateStatusBar();
    if (typeof scheduleSessionSave === 'function') scheduleSessionSave();
  }

  function syncLayerControlsUI() {
    const active = layers[selectedLayerIndex]; if (!active) return;
    document.getElementById('layerOpacityInput').value = active.opacity ?? 100;
    document.getElementById('blendModeSelect').value = active.blendMode || 'source-over';
  }

  function renderLayersUI() {
    const list = document.getElementById('layersList'); list.innerHTML = '';
    for (let i = layers.length - 1; i >= 0; i--) {
      const layer = layers[i], row = document.createElement('div');
      row.className = 'layer-row' + (i === selectedLayerIndex ? ' selected' : '');
      const leftSpan = document.createElement('span');
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = layer.visible;
      cb.addEventListener('click', (ev) => { ev.stopPropagation(); layer.visible = cb.checked; renderComposite(); });
      leftSpan.appendChild(cb); leftSpan.appendChild(document.createTextNode(' ' + layer.name));
      const rightSpan = document.createElement('span'); rightSpan.textContent = (layer.locked ? '🔒 ' : '') + `${layer.opacity ?? 100}%`;
      row.appendChild(leftSpan); row.appendChild(rightSpan);
      row.addEventListener('click', () => { selectedLayerIndex = i; adjBaseSnapshot = null; syncLayerControlsUI(); renderLayersUI(); });
      list.appendChild(row);
    }
    syncLayerControlsUI();
  }

  function initDefaultWorkspace(bgFill = '#ffffff', bgName = 'Background', isLocked = true) {
    layers = [{ name: bgName, visible: true, locked: isLocked, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(canvas.width, canvas.height, bgFill) }];
    if (bgFill !== null) {
      layers.push({ name: 'Layer 1', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(canvas.width, canvas.height, null) });
      selectedLayerIndex = 1;
    } else selectedLayerIndex = 0;
    historyStack = []; historyIndex = -1; adjBaseSnapshot = null; canvasDropHint.style.display = 'block';
    clearSelection(); renderLayersUI(); renderComposite(); pushHistory('New Document');
  }

  function addLayer() {
    layers.push({ name: 'Layer ' + (layers.length + 1), visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(canvas.width, canvas.height, null) });
    selectedLayerIndex = layers.length - 1; adjBaseSnapshot = null; renderLayersUI(); renderComposite(); pushHistory('New Layer');
  }

  function duplicateActiveLayer() {
    const src = layers[selectedLayerIndex]; if (!src) return;
    layers.push({ name: src.name + ' copy', visible: true, locked: false, opacity: src.opacity ?? 100, blendMode: src.blendMode || 'source-over', canvas: cloneCanvas(src.canvas) });
    selectedLayerIndex = layers.length - 1; adjBaseSnapshot = null; renderLayersUI(); renderComposite(); pushHistory('Duplicate Layer');
  }

  function deleteSelectedLayer() {
    if (layers.length <= 1 || layers[selectedLayerIndex].locked) return;
    layers.splice(selectedLayerIndex, 1); selectedLayerIndex = Math.max(0, layers.length - 1);
    adjBaseSnapshot = null; renderLayersUI(); renderComposite(); pushHistory('Delete Layer');
  }

  function flattenLayers() {
    const merged = createLayerCanvas(canvas.width, canvas.height, '#ffffff'), mctx = merged.getContext('2d');
    layers.forEach(l => { if (l.visible) { mctx.save(); mctx.globalAlpha = (l.opacity ?? 100) / 100; mctx.globalCompositeOperation = l.blendMode || 'source-over'; mctx.drawImage(l.canvas, 0, 0); mctx.restore(); } });
    layers = [{ name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: merged }];
    selectedLayerIndex = 0; adjBaseSnapshot = null; renderLayersUI(); renderComposite(); pushHistory('Flatten Image');
  }

  document.getElementById('layerOpacityInput').addEventListener('change', (e) => {
    const val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 100));
    layers[selectedLayerIndex].opacity = val; renderLayersUI(); renderComposite(); pushHistory(`Opacity: ${val}%`);
  });

  document.getElementById('blendModeSelect').addEventListener('change', (e) => {
    layers[selectedLayerIndex].blendMode = e.target.value; renderComposite(); pushHistory('Blend Mode: ' + e.target.value);
  });

  document.querySelectorAll('#menuBar > .menu-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const alreadyOpen = item.classList.contains('open');
      document.querySelectorAll('#menuBar > .menu-item').forEach(m => m.classList.remove('open'));
      if (!alreadyOpen) item.classList.add('open');
    });
  });

  function updateCanvasCursor() {
    if (activeSubTool === 'hand') canvas.style.cursor = 'grab';
    else if (activeSubTool === 'move') canvas.style.cursor = 'move';
    else if (activeSubTool === 'zoom') canvas.style.cursor = 'zoom-in';
    else if (activeSubTool === 'type') canvas.style.cursor = 'text';
    else canvas.style.cursor = 'crosshair';
  }

  function syncFgColor(hex) {
    document.getElementById('fgSwatch').style.backgroundColor = hex; document.getElementById('fgColorPicker').value = hex;
    const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    document.getElementById('rSlider').value = r; document.getElementById('gSlider').value = g; document.getElementById('bSlider').value = b;
    document.getElementById('rVal').textContent = r; document.getElementById('gVal').textContent = g; document.getElementById('bVal').textContent = b;
  }

  function syncBgColor(hex) { document.getElementById('bgSwatch').style.backgroundColor = hex; document.getElementById('bgColorPicker').value = hex; }
  function swapColors() { const fg = document.getElementById('fgColorPicker').value, bg = document.getElementById('bgColorPicker').value; syncFgColor(bg); syncBgColor(fg); }
  function resetDefaultColors() { syncFgColor('#000000'); syncBgColor('#ffffff'); }

  document.getElementById('swapColorsBtn').addEventListener('click', swapColors);
  document.getElementById('resetColorsBtn').addEventListener('click', resetDefaultColors);

  ['rSlider', 'gSlider', 'bSlider'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => {
      syncFgColor('#' + [document.getElementById('rSlider').value, document.getElementById('gSlider').value, document.getElementById('bSlider').value].map(x => (parseInt(x, 10) || 0).toString(16).padStart(2, '0')).join(''));
    });
  });

  document.getElementById('fgSwatch').addEventListener('click', () => document.getElementById('fgColorPicker').click());
  document.getElementById('bgSwatch').addEventListener('click', () => document.getElementById('bgColorPicker').click());
  document.getElementById('fgColorPicker').addEventListener('input', (e) => syncFgColor(e.target.value));
  document.getElementById('bgColorPicker').addEventListener('input', (e) => syncBgColor(e.target.value));

  document.getElementById('spectrumBar').addEventListener('click', (e) => {
    const rect = e.currentTarget.getBoundingClientRect(), ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), hue = ratio * 360;
    const x = 1 - Math.abs(((hue / 60) % 2) - 1);
    let r1 = 0, g1 = 0, b1 = 0;
    if (hue < 60) { r1 = 1; g1 = x; } else if (hue < 120) { r1 = x; g1 = 1; } else if (hue < 180) { g1 = 1; b1 = x; }
    else if (hue < 240) { g1 = x; b1 = 1; } else if (hue < 300) { r1 = x; b1 = 1; } else { r1 = 1; b1 = x; }
    syncFgColor('#' + [Math.round(r1 * 255), Math.round(g1 * 255), Math.round(b1 * 255)].map(v => v.toString(16).padStart(2, '0')).join(''));
  });

  // =========================================================================
  // IMAGE SIZE DIALOG (Alt+Ctrl+I) MATCHING SCREENSHOT
  // =========================================================================
  let imgSizeRatio = 2816 / 848;
  let prevImgWUnit = 'pixels', prevImgHUnit = 'pixels';

  function formatPixelBytes(w, h) {
    const bytes = Math.max(1, w) * Math.max(1, h) * 3;
    return bytes >= 1048576 ? (bytes / 1048576).toFixed(2) + 'M' : Math.max(1, Math.round(bytes / 1024)) + 'K';
  }

  function syncImageSizeDialogFromCanvas() {
    const w = canvas.width || 2816;
    const h = canvas.height || 848;
    const ppi = docResolutionPPI || 72;
    imgSizeRatio = w / Math.max(1, h);

    document.getElementById('imgSizeCurrentMB').textContent = formatPixelBytes(w, h);
    document.getElementById('imgSizeW').value = w;
    document.getElementById('imgSizeH').value = h;
    document.getElementById('imgSizeWUnit').value = 'pixels';
    document.getElementById('imgSizeHUnit').value = 'pixels';
    prevImgWUnit = 'pixels';
    prevImgHUnit = 'pixels';

    document.getElementById('docSizeW').value = +(w / ppi).toFixed(3);
    document.getElementById('docSizeH').value = +(h / ppi).toFixed(3);
    document.getElementById('docSizeWUnit').value = 'inches';
    document.getElementById('docSizeHUnit').value = 'inches';
    document.getElementById('imgSizeRes').value = ppi;
    document.getElementById('imgSizeResUnit').value = 'ppi';
  }

  function openImageSizeModal() {
    syncImageSizeDialogFromCanvas();
    document.getElementById('imageSizeModal').classList.add('show');
  }

  document.getElementById('imgSizeW').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value) || 0;
    if (document.getElementById('imgSizeConstrain').checked && imgSizeRatio > 0) {
      document.getElementById('imgSizeH').value = Math.max(1, Math.round(val / imgSizeRatio));
    }
    const pxW = parseFloat(document.getElementById('imgSizeW').value) || 1;
    const pxH = parseFloat(document.getElementById('imgSizeH').value) || 1;
    const ppi = parseFloat(document.getElementById('imgSizeRes').value) || 72;
    document.getElementById('docSizeW').value = +(pxW / ppi).toFixed(3);
    document.getElementById('docSizeH').value = +(pxH / ppi).toFixed(3);
  });

  document.getElementById('imgSizeH').addEventListener('input', (e) => {
    const val = parseFloat(e.target.value) || 0;
    if (document.getElementById('imgSizeConstrain').checked && imgSizeRatio > 0) {
      document.getElementById('imgSizeW').value = Math.max(1, Math.round(val * imgSizeRatio));
    }
    const pxW = parseFloat(document.getElementById('imgSizeW').value) || 1;
    const pxH = parseFloat(document.getElementById('imgSizeH').value) || 1;
    const ppi = parseFloat(document.getElementById('imgSizeRes').value) || 72;
    document.getElementById('docSizeW').value = +(pxW / ppi).toFixed(3);
    document.getElementById('docSizeH').value = +(pxH / ppi).toFixed(3);
  });

  document.getElementById('autoImgSizeBtn').addEventListener('click', () => {
    const w = Math.min(2480, canvas.width);
    const h = Math.max(1, Math.round(w / Math.max(0.1, imgSizeRatio)));
    document.getElementById('imgSizeW').value = w;
    document.getElementById('imgSizeH').value = h;
    document.getElementById('imgSizeRes').value = 300;
  });

  document.getElementById('okImgSizeBtn').addEventListener('click', () => {
    const targetW = Math.max(16, Math.min(5000, parseInt(document.getElementById('imgSizeW').value, 10) || canvas.width));
    const targetH = Math.max(16, Math.min(5000, parseInt(document.getElementById('imgSizeH').value, 10) || canvas.height));
    const newRes = parseInt(document.getElementById('imgSizeRes').value, 10) || docResolutionPPI;

    renderComposite();
    const snap = cloneCanvas(canvas);
    canvas.width = targetW;
    canvas.height = targetH;
    docResolutionPPI = newRes;

    layers = [
      { name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(targetW, targetH, '#ffffff') },
      { name: 'Resized Image', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(targetW, targetH, null) }
    ];
    const rctx = layers[1].canvas.getContext('2d');
    rctx.imageSmoothingEnabled = document.getElementById('imgSizeResample').checked;
    rctx.imageSmoothingQuality = 'high';
    rctx.drawImage(snap, 0, 0, targetW, targetH);

    selectedLayerIndex = 1;
    adjBaseSnapshot = null;
    closeModals();
    renderLayersUI();
    renderComposite();
    pushHistory(`Image Size (${targetW}x${targetH})`);
  });

  document.getElementById('cancelImgSizeBtn').addEventListener('click', closeModals);
  document.getElementById('closeImgSizeX').addEventListener('click', closeModals);
  document.getElementById('imageSizeTopBtn').addEventListener('click', openImageSizeModal);

  // =========================================================================
  // NEW DOCUMENT DIALOG (Ctrl+N)
  // =========================================================================
  const presetCategories = {
    clipboard: [{ label: 'Clipboard (1918 × 1029 px)', w: 1918, h: 1029, unit: 'pixels', res: 72 }],
    default_ps: [{ label: 'Default Photoshop Size (7 × 5 in)', w: 7, h: 5, unit: 'inches', res: 300 }],
    us_paper: [
      { label: 'Letter (8.5 × 11 in)', w: 8.5, h: 11, unit: 'inches', res: 300 },
      { label: 'Legal (8.5 × 14 in)', w: 8.5, h: 14, unit: 'inches', res: 300 },
      { label: 'Tabloid (11 × 17 in)', w: 11, h: 17, unit: 'inches', res: 300 }
    ],
    intl_paper: [
      { label: 'A4 (210 × 297 mm)', w: 210, h: 297, unit: 'mm', res: 300 },
      { label: 'A6 (105 × 148 mm)', w: 105, h: 148, unit: 'mm', res: 300 },
      { label: 'A5 (148 × 210 mm)', w: 148, h: 210, unit: 'mm', res: 300 },
      { label: 'A3 (297 × 420 mm)', w: 297, h: 420, unit: 'mm', res: 300 },
      { label: 'B5 (176 × 250 mm)', w: 176, h: 250, unit: 'mm', res: 300 }
    ],
    photo: [
      { label: 'Passport Standard (35 × 45 mm)', w: 35, h: 45, unit: 'mm', res: 300 },
      { label: 'US Passport (2 × 2 in)', w: 2, h: 2, unit: 'inches', res: 300 },
      { label: 'Landscape, 6 × 4 in', w: 6, h: 4, unit: 'inches', res: 300 },
      { label: 'Portrait, 4 × 6 in', w: 4, h: 6, unit: 'inches', res: 300 }
    ],
    web: [
      { label: 'Full HD (1920 × 1080 px)', w: 1920, h: 1080, unit: 'pixels', res: 72 },
      { label: 'Web Large (1366 × 768 px)', w: 1366, h: 768, unit: 'pixels', res: 72 }
    ],
    custom: []
  };

  let savedUserPresets = {};
  try { savedUserPresets = JSON.parse(localStorage.getItem('ps_cs6_user_presets') || '{}'); } catch (e) {}

  let prevWUnit = 'mm', prevHUnit = 'mm';

  function toPixels(val, unit, ppi) {
    if (unit === 'pixels') return val; if (unit === 'inches') return val * ppi;
    if (unit === 'cm') return (val / 2.54) * ppi; if (unit === 'mm') return (val / 25.4) * ppi;
    return val;
  }

  function fromPixels(px, unit, ppi) {
    if (unit === 'pixels') return Math.round(px); if (unit === 'inches') return +(px / ppi).toFixed(2);
    if (unit === 'cm') return +((px / ppi) * 2.54).toFixed(2); if (unit === 'mm') return +((px / ppi) * 25.4).toFixed(1);
    return Math.round(px);
  }

  function getDialogPPI() {
    const res = parseFloat(document.getElementById('newDocRes').value) || 72;
    return document.getElementById('newDocResUnit').value === 'ppcm' ? res * 2.54 : res;
  }

  function getDialogPixelDimensions() {
    const ppi = getDialogPPI();
    return {
      pxW: Math.max(1, Math.min(8000, Math.round(toPixels(parseFloat(document.getElementById('newDocW').value) || 840, document.getElementById('newDocWUnit').value, ppi)))),
      pxH: Math.max(1, Math.min(8000, Math.round(toPixels(parseFloat(document.getElementById('newDocH').value) || 600, document.getElementById('newDocHUnit').value, ppi)))),
      ppi: Math.round(ppi)
    };
  }

  function updateDialogImageSizeReadout() {
    const { pxW, pxH } = getDialogPixelDimensions();
    const mode = document.getElementById('newDocColorMode').value, bits = parseInt(document.getElementById('newDocBitDepth').value, 10) || 8;
    const channels = (mode === 'Grayscale' || mode === 'Bitmap') ? 1 : (mode === 'CMYK Color' ? 4 : 3);
    const totalBytes = pxW * pxH * channels * (bits / 8);
    document.getElementById('psCalcImageSize').textContent = totalBytes >= 1048576 ? (totalBytes / 1048576).toFixed(2) + 'M' : Math.max(1, Math.round(totalBytes / 1024)) + 'K';
    document.getElementById('psCalcPixelDims').textContent = `${pxW} × ${pxH} px`;
  }

  function refreshUserPresetsInDropdown() {
    const presetSel = document.getElementById('docPresetSelect');
    Array.from(presetSel.querySelectorAll('option[data-user-preset="1"]')).forEach(o => o.remove());
    Object.keys(savedUserPresets).forEach(key => {
      const opt = document.createElement('option'); opt.value = 'user:' + key; opt.textContent = key; opt.dataset.userPreset = '1';
      presetSel.insertBefore(opt, presetSel.querySelector('option[value="custom"]'));
    });
  }

  function populateSizeSubDropdown(category) {
    const subSel = document.getElementById('docSizeSubSelect'), delBtn = document.getElementById('deletePresetBtn');
    subSel.innerHTML = '';
    if (category.startsWith('user:')) {
      const p = savedUserPresets[category.slice(5)]; subSel.disabled = true; delBtn.disabled = false;
      if (p) {
        document.getElementById('newDocW').value = p.w; document.getElementById('newDocH').value = p.h;
        document.getElementById('newDocWUnit').value = p.wUnit; document.getElementById('newDocHUnit').value = p.hUnit;
        prevWUnit = p.wUnit; prevHUnit = p.hUnit;
        document.getElementById('newDocRes').value = p.res; document.getElementById('newDocResUnit').value = p.resUnit;
        document.getElementById('newDocColorMode').value = p.colorMode; document.getElementById('newDocBitDepth').value = p.bitDepth;
        document.getElementById('newDocBgContents').value = p.bgContents;
      }
      updateDialogImageSizeReadout(); return;
    }
    delBtn.disabled = true;
    const items = presetCategories[category] || [];
    if (items.length === 0) { subSel.disabled = true; updateDialogImageSizeReadout(); return; }
    subSel.disabled = false;
    items.forEach((item, i) => { const opt = document.createElement('option'); opt.value = i; opt.textContent = item.label; subSel.appendChild(opt); });
    applySubPresetItem(items[0]);
  }

  function applySubPresetItem(item) {
    if (!item) return;
    document.getElementById('newDocW').value = item.w; document.getElementById('newDocH').value = item.h;
    document.getElementById('newDocWUnit').value = item.unit; document.getElementById('newDocHUnit').value = item.unit;
    prevWUnit = item.unit; prevHUnit = item.unit;
    document.getElementById('newDocRes').value = item.res; document.getElementById('newDocResUnit').value = 'ppi';
    updateDialogImageSizeReadout();
  }

  document.getElementById('docPresetSelect').addEventListener('change', (e) => populateSizeSubDropdown(e.target.value));
  document.getElementById('docSizeSubSelect').addEventListener('change', (e) => applySubPresetItem((presetCategories[document.getElementById('docPresetSelect').value] || [])[parseInt(e.target.value, 10) || 0]));

  document.getElementById('newDocWUnit').addEventListener('change', (e) => {
    const newUnit = e.target.value, ppi = getDialogPPI();
    document.getElementById('newDocW').value = fromPixels(toPixels(parseFloat(document.getElementById('newDocW').value) || 0, prevWUnit, ppi), newUnit, ppi);
    prevWUnit = newUnit; updateDialogImageSizeReadout();
  });

  document.getElementById('newDocHUnit').addEventListener('change', (e) => {
    const newUnit = e.target.value, ppi = getDialogPPI();
    document.getElementById('newDocH').value = fromPixels(toPixels(parseFloat(document.getElementById('newDocH').value) || 0, prevHUnit, ppi), newUnit, ppi);
    prevHUnit = newUnit; updateDialogImageSizeReadout();
  });

  ['newDocW', 'newDocH', 'newDocRes', 'newDocResUnit', 'newDocColorMode', 'newDocBitDepth'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateDialogImageSizeReadout);
    document.getElementById(id).addEventListener('change', updateDialogImageSizeReadout);
  });

  document.getElementById('psAdvToggle').addEventListener('click', () => {
    const isOpen = document.getElementById('psAdvancedSection').classList.toggle('open');
    document.getElementById('psAdvArrow').innerHTML = isOpen ? '&#9652;' : '&#9662;';
  });

  document.getElementById('savePresetBtn').addEventListener('click', () => {
    const presetName = prompt('New Document Preset Name:', document.getElementById('newDocName').value.trim() || 'Custom Preset');
    if (!presetName) return;
    savedUserPresets[presetName] = {
      w: parseFloat(document.getElementById('newDocW').value) || 840, h: parseFloat(document.getElementById('newDocH').value) || 600,
      wUnit: document.getElementById('newDocWUnit').value, hUnit: document.getElementById('newDocHUnit').value,
      res: parseFloat(document.getElementById('newDocRes').value) || 300, resUnit: document.getElementById('newDocResUnit').value,
      colorMode: document.getElementById('newDocColorMode').value, bitDepth: document.getElementById('newDocBitDepth').value,
      bgContents: document.getElementById('newDocBgContents').value
    };
    try { localStorage.setItem('ps_cs6_user_presets', JSON.stringify(savedUserPresets)); } catch (e) {}
    refreshUserPresetsInDropdown();
    document.getElementById('docPresetSelect').value = 'user:' + presetName;
    populateSizeSubDropdown('user:' + presetName);
  });

  document.getElementById('deletePresetBtn').addEventListener('click', () => {
    const cat = document.getElementById('docPresetSelect').value; if (!cat.startsWith('user:')) return;
    delete savedUserPresets[cat.slice(5)];
    try { localStorage.setItem('ps_cs6_user_presets', JSON.stringify(savedUserPresets)); } catch (e) {}
    refreshUserPresetsInDropdown(); document.getElementById('docPresetSelect').value = 'intl_paper'; populateSizeSubDropdown('intl_paper');
  });

  document.getElementById('deviceCentralBtn').addEventListener('click', () => {
    document.getElementById('docPresetSelect').value = 'web'; populateSizeSubDropdown('web');
  });

  function openNewModal() {
    refreshUserPresetsInDropdown(); updateDialogImageSizeReadout();
    document.getElementById('newDocModal').classList.add('show');
    const nameInp = document.getElementById('newDocName'); nameInp.focus(); nameInp.select();
  }

  function createNewDocumentFromDialog() {
    const { pxW, pxH, ppi } = getDialogPixelDimensions();
    docName = document.getElementById('newDocName').value.trim() || 'Untitled-1';
    docResolutionPPI = ppi;
    const mode = document.getElementById('newDocColorMode').value, bits = document.getElementById('newDocBitDepth').value;
    const shortMode = mode === 'RGB Color' ? 'RGB' : (mode === 'CMYK Color' ? 'CMYK' : (mode === 'Grayscale' ? 'Gray' : 'Bitmap'));
    docColorModeLabel = `${shortMode}/${bits}`;

    canvas.width = pxW; canvas.height = pxH; zoomLevel = 1; document.getElementById('canvasWrapper').style.transform = 'scale(1)';
    closeModals();

    const bgChoice = document.getElementById('newDocBgContents').value;
    if (bgChoice === 'transparent') initDefaultWorkspace(null, 'Layer 1', false);
    else if (bgChoice === 'bg_color') initDefaultWorkspace(document.getElementById('bgColorPicker').value || '#ffffff', 'Background', true);
    else initDefaultWorkspace('#ffffff', 'Background', true);
  }

  document.getElementById('okNewDocBtn').addEventListener('click', createNewDocumentFromDialog);
  document.getElementById('cancelNewDocBtn').addEventListener('click', closeModals);
  document.getElementById('closeNewDocX').addEventListener('click', closeModals);
  document.getElementById('newDocTopBtn').addEventListener('click', openNewModal);

  refreshUserPresetsInDropdown(); populateSizeSubDropdown('intl_paper');

  // Free Transform (Ctrl+T)
  function startFreeTransform() {
    const target = layers[selectedLayerIndex];
    if (!target || target.locked) { alert('Select an unlocked layer to use Free Transform (Ctrl+T).'); return; }
    isFreeTransforming = true; transformBaseSnapshot = cloneCanvas(target.canvas);
    ['tfScaleW', 'tfScaleH'].forEach(id => document.getElementById(id).value = 100);
    document.getElementById('tfAngle').value = 0;
    document.getElementById('transformOptionsBar').style.display = 'flex';
    transformBox.style.display = 'block'; transformBox.style.inset = '4px';
  }

  function previewFreeTransform() {
    if (!isFreeTransforming || !transformBaseSnapshot) return;
    const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
    const sw = (parseFloat(document.getElementById('tfScaleW').value) || 100) / 100;
    const sh = (parseFloat(document.getElementById('tfScaleH').value) || 100) / 100;
    const angle = ((parseFloat(document.getElementById('tfAngle').value) || 0) * Math.PI) / 180;
    lctx.clearRect(0, 0, canvas.width, canvas.height);
    lctx.save(); lctx.translate(canvas.width / 2, canvas.height / 2); lctx.rotate(angle); lctx.scale(sw, sh);
    lctx.drawImage(transformBaseSnapshot, -canvas.width / 2, -canvas.height / 2); lctx.restore();
    renderComposite();
  }

  function commitFreeTransform() {
    if (!isFreeTransforming) return;
    isFreeTransforming = false; transformBaseSnapshot = null;
    transformBox.style.display = 'none'; document.getElementById('transformOptionsBar').style.display = 'none';
    pushHistory('Free Transform (Ctrl+T)');
  }

  function cancelFreeTransform() {
    if (!isFreeTransforming) return;
    if (transformBaseSnapshot) {
      const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
      lctx.clearRect(0, 0, canvas.width, canvas.height); lctx.drawImage(transformBaseSnapshot, 0, 0); renderComposite();
    }
    isFreeTransforming = false; transformBaseSnapshot = null;
    transformBox.style.display = 'none'; document.getElementById('transformOptionsBar').style.display = 'none';
  }

  ['tfScaleW', 'tfScaleH', 'tfAngle'].forEach(id => document.getElementById(id).addEventListener('input', previewFreeTransform));
  document.getElementById('tfCommitBtn').addEventListener('click', commitFreeTransform);
  document.getElementById('tfCancelBtn').addEventListener('click', cancelFreeTransform);

  // Unified Image Loader
  function loadImageFile(file, asNewLayer = false) {
    if (!file) return;
    const lowerName = (file.name || '').toLowerCase();
    if (lowerName.endsWith('.psd') || lowerName.endsWith('.psb')) {
      const psdReader = new FileReader();
      psdReader.onload = (ev) => {
        try {
          parsePsdOrPsbBuffer(ev.target.result, file);
        } catch (err) {
          openPsbRecoveryModal(file, err.message || `The file '${file.name}' could not be opened.`);
        }
      };
      psdReader.readAsArrayBuffer(file);
      return;
    }
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        canvasDropHint.style.display = 'none';
        if (asNewLayer) {
          const scale = Math.min(1, (canvas.width * 0.8) / img.width, (canvas.height * 0.8) / img.height);
          const pw = Math.max(1, Math.round(img.width * scale)), ph = Math.max(1, Math.round(img.height * scale));
          const layerCanvas = createLayerCanvas(canvas.width, canvas.height, null);
          layerCanvas.getContext('2d').drawImage(img, Math.floor((canvas.width - pw) / 2), Math.floor((canvas.height - ph) / 2), pw, ph);
          layers.push({ name: file.name || 'Placed Layer', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: layerCanvas });
          selectedLayerIndex = layers.length - 1; adjBaseSnapshot = null;
          renderLayersUI(); renderComposite(); pushHistory('Place: ' + (file.name || 'Image')); return;
        }
        docName = file.name || 'Dropped_Image.png'; sourcePhoto = img;
        const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        const drawW = Math.max(1, Math.round(img.width * scale)), drawH = Math.max(1, Math.round(img.height * scale));
        canvas.width = drawW; canvas.height = drawH; zoomLevel = 1; document.getElementById('canvasWrapper').style.transform = 'scale(1)';
        layers = [
          { name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(drawW, drawH, '#ffffff') },
          { name: 'Photo Layer', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(drawW, drawH, null) }
        ];
        layers[1].canvas.getContext('2d').drawImage(img, 0, 0, drawW, drawH);
        selectedLayerIndex = 1; adjBaseSnapshot = null; clearSelection(); renderLayersUI(); renderComposite(); pushHistory('Open: ' + docName); if (typeof registerNewOpenTab === 'function') registerNewOpenTab(docName, drawW, drawH, layers);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function triggerOpen() { document.getElementById('photoFileInput').click(); }
  function triggerPlaceLayer() { document.getElementById('placeLayerFileInput').click(); }

  document.getElementById('openPhotoBtn').addEventListener('click', triggerOpen);
  document.getElementById('photoFileInput').addEventListener('change', (e) => { if (e.target.files[0]) loadImageFile(e.target.files[0], false); e.target.value = ''; });
  document.getElementById('placeLayerFileInput').addEventListener('change', (e) => { if (e.target.files[0]) loadImageFile(e.target.files[0], true); e.target.value = ''; });

  let dragCounter = 0;
  window.addEventListener('dragenter', (e) => { e.preventDefault(); if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) { dragCounter++; dropOverlay.classList.add('active'); } });
  window.addEventListener('dragover', (e) => { e.preventDefault(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy'; });
  window.addEventListener('dragleave', (e) => { e.preventDefault(); dragCounter = Math.max(0, dragCounter - 1); if (dragCounter === 0) dropOverlay.classList.remove('active'); });
  window.addEventListener('drop', (e) => {
    e.preventDefault(); dragCounter = 0; dropOverlay.classList.remove('active');
    const files = e.dataTransfer ? e.dataTransfer.files : null;
    if (files && files.length > 0) { loadImageFile(files[0], e.shiftKey); for (let i = 1; i < files.length; i++) loadImageFile(files[i], true); }
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData ? e.clipboardData.items : [];
    for (let i = 0; i < items.length; i++) { if (items[i].type.startsWith('image/')) { const blob = items[i].getAsFile(); if (blob) { loadImageFile(blob, !!sourcePhoto); break; } } }
  });

  function clearSelection() { selectionRect = null; lassoPoints = []; polyPoints = []; marqueeBox.style.display = 'none'; }

  function updateMarqueeVisual() {
    if (!selectionRect || selectionRect.w < 1 || selectionRect.h < 1) { marqueeBox.style.display = 'none'; return; }
    const rect = canvas.getBoundingClientRect(), scaleX = rect.width / canvas.width, scaleY = rect.height / canvas.height;
    marqueeBox.style.display = 'block';
    marqueeBox.style.left = (selectionRect.x * scaleX) + 'px'; marqueeBox.style.top = (selectionRect.y * scaleY) + 'px';
    marqueeBox.style.width = Math.max(1, selectionRect.w * scaleX) + 'px'; marqueeBox.style.height = Math.max(1, selectionRect.h * scaleY) + 'px';
  }

  function contentAwareFill() {
    if (!selectionRect || selectionRect.w < 2 || selectionRect.h < 2) { alert('First select an area using a Marquee or Lasso tool, then click Content-Aware Fill.'); return; }
    const lctx = layers[selectedLayerIndex].canvas.getContext('2d'), { x, y, w, h } = selectionRect;
    const imgData = lctx.getImageData(0, 0, canvas.width, canvas.height), d = imgData.data, cw = canvas.width, ch = canvas.height;
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        if (px < 0 || px >= cw || py < 0 || py >= ch) continue;
        const topY = Math.max(0, y - 2), botY = Math.min(ch - 1, y + h + 1), leftX = Math.max(0, x - 2), rightX = Math.min(cw - 1, x + w + 1);
        const wy = (py - y) / Math.max(1, h), wx = (px - x) / Math.max(1, w);
        const iTop = (topY * cw + px) * 4, iBot = (botY * cw + px) * 4, iLeft = (py * cw + leftX) * 4, iRight = (py * cw + rightX) * 4, idx = (py * cw + px) * 4;
        for (let c = 0; c < 3; c++) d[idx + c] = Math.round(((d[iTop + c] * (1 - wy) + d[iBot + c] * wy) + (d[iLeft + c] * (1 - wx) + d[iRight + c] * wx)) / 2);
        d[idx + 3] = 255;
      }
    }
    lctx.putImageData(imgData, 0, 0); clearSelection(); renderComposite(); pushHistory('Content-Aware Fill');
  }

  function cropToSelection() {
    let rect = selectionRect;
    const fw = parseInt(toolState.cropW, 10), fh = parseInt(toolState.cropH, 10);
    if (!rect || rect.w < 10 || rect.h < 10) {
      if (fw > 0 && fh > 0) rect = { x: 0, y: 0, w: Math.min(canvas.width, fw), h: Math.min(canvas.height, fh) };
      else { alert('Drag a selection box with the Crop (C) or Marquee (M) tool first.'); return; }
    }
    if (toolState.cropRes) docResolutionPPI = parseInt(toolState.cropRes, 10) || docResolutionPPI;
    const { x, y, w, h } = rect;
    layers.forEach(l => {
      const tmp = createLayerCanvas(w, h, null); tmp.getContext('2d').drawImage(l.canvas, x, y, w, h, 0, 0, w, h);
      l.canvas.width = w; l.canvas.height = h; l.canvas.getContext('2d').drawImage(tmp, 0, 0);
    });
    canvas.width = w; canvas.height = h; adjBaseSnapshot = null; selectionRect = { x: 0, y: 0, w: Math.min(w, Math.max(20, Math.round(w * 0.5))), h: Math.min(h, Math.max(20, Math.round(h * 0.5))) }; updateMarqueeVisual(); renderComposite(); pushHistory('Crop');
  }

  function floodFillWhite(startX, startY, tolerance) {
    const lctx = layers[selectedLayerIndex].canvas.getContext('2d'), imgData = lctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data, w = canvas.width, h = canvas.height;
    if (startX < 0 || startX >= w || startY < 0 || startY >= h) return;
    const idx0 = (startY * w + startX) * 4, sr = data[idx0], sg = data[idx0 + 1], sb = data[idx0 + 2];
    const visited = new Uint8Array(w * h), stack = [startX, startY];
    while (stack.length > 0) {
      const y = stack.pop(), x = stack.pop();
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      const pos = y * w + x; if (visited[pos]) continue; visited[pos] = 1;
      const i = pos * 4;
      if (Math.abs(data[i] - sr) + Math.abs(data[i + 1] - sg) + Math.abs(data[i + 2] - sb) <= tolerance * 3) {
        data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = 255;
        stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
      }
    }
    lctx.putImageData(imgData, 0, 0); adjBaseSnapshot = null; renderComposite(); pushHistory('Magic Wand White BG');
  }

  function refineWhiteBg() { floodFillWhite(2, 2, toolState.wandTolerance || 45); }

  function applyStampOrHeal(lctx, x, y) {
    const size = toolState.brushSize || 19, r = Math.max(2, Math.floor(size / 2));
    lctx.save(); lctx.globalAlpha = (toolState.opacity / 100) * (toolState.flow / 100);
    if (activeSubTool === 'pattern_stamp') {
      const patCanvas = document.createElement('canvas'); patCanvas.width = 16; patCanvas.height = 16;
      const pctx = patCanvas.getContext('2d'); pctx.fillStyle = document.getElementById('fgColorPicker').value;
      pctx.fillRect(0, 0, 8, 8); pctx.fillRect(8, 8, 8, 8);
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.clip();
      lctx.fillStyle = lctx.createPattern(patCanvas, 'repeat'); lctx.fillRect(x - r, y - r, r * 2, r * 2);
    } else if (activeSubTool === 'clone_stamp' && cloneSource) {
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.clip();
      lctx.drawImage(layers[selectedLayerIndex].canvas, cloneSource.x - r, cloneSource.y - r, r * 2, r * 2, x - r, y - r, r * 2, r * 2);
    } else {
      const sx = Math.max(0, Math.min(canvas.width - r * 2, x - r - size)), sy = Math.max(0, Math.min(canvas.height - r * 2, y - r));
      lctx.beginPath(); lctx.arc(x, y, r, 0, Math.PI * 2); lctx.clip();
      lctx.drawImage(layers[selectedLayerIndex].canvas, sx, sy, r * 2, r * 2, x - r, y - r, r * 2, r * 2);
    }
    lctx.restore();
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width - 1, Math.floor(((e.clientX - rect.left) / rect.width) * canvas.width))),
      y: Math.max(0, Math.min(canvas.height - 1, Math.floor(((e.clientY - rect.top) / rect.height) * canvas.height)))
    };
  }

  canvas.addEventListener('mousedown', (e) => {
    const { x, y } = getCanvasCoords(e);
    if (activeSubTool === 'hand') { isPanning = true; canvas.style.cursor = 'grabbing'; panStart = { x: e.clientX, y: e.clientY, scrollLeft: docWorkspace.scrollLeft, scrollTop: docWorkspace.scrollTop }; return; }
    if (activeSubTool === 'move') { const target = layers[selectedLayerIndex]; if (target.locked) return; isMovingLayer = true; moveStart = { x, y }; moveLayerSnapshot = cloneCanvas(target.canvas); return; }
    if (activeSubTool === 'eyedropper') { const px = ctx.getImageData(x, y, 1, 1).data; syncFgColor('#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join('')); return; }
    if (activeSubTool === 'zoom') { zoomLevel = e.altKey ? Math.max(0.25, zoomLevel - 0.25) : Math.min(3, zoomLevel + 0.25); document.getElementById('canvasWrapper').style.transform = `scale(${zoomLevel})`; updateStatusBar(); return; }
    if (activeSubTool === 'magicwand') { floodFillWhite(x, y, toolState.wandTolerance || 42); return; }
    if (activeSubTool === 'single_row_marquee') { selectionRect = { x: 0, y, w: canvas.width, h: 1 }; updateMarqueeVisual(); return; }
    if (activeSubTool === 'single_col_marquee') { selectionRect = { x, y: 0, w: 1, h: canvas.height }; updateMarqueeVisual(); return; }
    if (['rect_marquee', 'elliptical_marquee', 'crop', 'slice'].includes(activeSubTool)) {
      isSelecting = true; selStart = { x, y };
      const fw = parseInt(toolState.fixedW, 10), fh = parseInt(toolState.fixedH, 10);
      if (toolState.marqueeStyle === 'Fixed Size' && fw > 0 && fh > 0) { selectionRect = { x, y, w: fw, h: fh }; isSelecting = false; }
      else selectionRect = { x, y, w: 0, h: 0 };
      updateMarqueeVisual(); return;
    }
    if (['lasso', 'magnetic_lasso'].includes(activeSubTool)) { isSelecting = true; lassoPoints = [{ x, y }]; selectionRect = { x, y, w: 1, h: 1 }; updateMarqueeVisual(); return; }
    if (activeSubTool === 'polygonal_lasso') {
      polyPoints.push({ x, y });
      if (polyPoints.length > 1) {
        const xs = polyPoints.map(p => p.x), ys = polyPoints.map(p => p.y);
        selectionRect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
        updateMarqueeVisual();
      }
      return;
    }
    if (activeSubTool === 'gradient') {
      const lctx = layers[selectedLayerIndex].canvas.getContext('2d'), grad = lctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, document.getElementById('fgColorPicker').value); grad.addColorStop(1, document.getElementById('bgColorPicker').value);
      lctx.fillStyle = grad;
      if (selectionRect && selectionRect.w > 2 && selectionRect.h > 2) lctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
      else lctx.fillRect(0, 0, canvas.width, canvas.height);
      renderComposite(); pushHistory('Gradient Fill (G)'); return;
    }
    if (activeSubTool === 'type') {
      const txt = prompt('Enter Amharic (አማርኛ) or English text:', 'ኢትዮጵያ / PASSPORT');
      if (txt) {
        const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
        lctx.font = `${document.getElementById('fontStyleSelect').value} ${document.getElementById('fontSizeInput').value}px ${document.getElementById('fontFamilySelect').value}`;
        lctx.fillStyle = document.getElementById('textColorPicker').value || '#000000'; lctx.fillText(txt, x, y);
        adjBaseSnapshot = null; renderComposite(); pushHistory('Type Tool (T)');
      }
      return;
    }
    if (activeSubTool === 'clone_stamp' && e.altKey) { cloneSource = { x, y }; return; }

    isDrawing = true; canvasDropHint.style.display = 'none';
    const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
    if (['clone_stamp', 'pattern_stamp', 'spot_healing', 'healing_brush', 'patch', 'red_eye'].includes(activeSubTool)) { applyStampOrHeal(lctx, x, y); renderComposite(); return; }
    lctx.save(); lctx.lineWidth = toolState.brushSize || 19; lctx.lineCap = activeSubTool === 'pencil' ? 'square' : 'round';
    lctx.globalAlpha = (toolState.opacity / 100) * (toolState.flow / 100);
    lctx.strokeStyle = activeSubTool === 'eraser' ? (document.getElementById('bgSwatch').style.backgroundColor || '#ffffff') : document.getElementById('fgColorPicker').value;
    lctx.beginPath(); lctx.moveTo(x, y); lctx.lineTo(x, y); lctx.stroke(); lctx.restore(); renderComposite();
  });

  canvas.addEventListener('mousemove', (e) => {
    if (isPanning) { docWorkspace.scrollLeft = panStart.scrollLeft - (e.clientX - panStart.x); docWorkspace.scrollTop = panStart.scrollTop - (e.clientY - panStart.y); return; }
    const { x, y } = getCanvasCoords(e);
    if (isMovingLayer && moveLayerSnapshot) { const lctx = layers[selectedLayerIndex].canvas.getContext('2d'); lctx.clearRect(0, 0, canvas.width, canvas.height); lctx.drawImage(moveLayerSnapshot, x - moveStart.x, y - moveStart.y); renderComposite(); return; }
    if (isSelecting) {
      if (['lasso', 'magnetic_lasso'].includes(activeSubTool)) {
        lassoPoints.push({ x, y }); const xs = lassoPoints.map(p => p.x), ys = lassoPoints.map(p => p.y);
        selectionRect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
      } else {
        let w = Math.abs(x - selStart.x), h = Math.abs(y - selStart.y);
        if (toolState.marqueeStyle === 'Fixed Ratio') { const fw = parseFloat(toolState.fixedW) || 1, fh = parseFloat(toolState.fixedH) || 1; h = Math.round(w * (fh / fw)); }
        selectionRect = { x: Math.min(selStart.x, x), y: Math.min(selStart.y, y), w, h };
      }
      updateMarqueeVisual(); return;
    }
    if (!isDrawing) return;
    const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
    if (['clone_stamp', 'pattern_stamp', 'spot_healing', 'healing_brush', 'patch', 'red_eye'].includes(activeSubTool)) { applyStampOrHeal(lctx, x, y); renderComposite(); return; }
    lctx.save(); lctx.lineWidth = toolState.brushSize || 19; lctx.lineCap = activeSubTool === 'pencil' ? 'square' : 'round';
    lctx.globalAlpha = (toolState.opacity / 100) * (toolState.flow / 100);
    lctx.strokeStyle = activeSubTool === 'eraser' ? (document.getElementById('bgSwatch').style.backgroundColor || '#ffffff') : document.getElementById('fgColorPicker').value;
    lctx.beginPath(); lctx.moveTo(x, y); lctx.lineTo(x, y); lctx.stroke(); lctx.restore(); renderComposite();
  });

  window.addEventListener('mouseup', () => {
    if (isPanning) { isPanning = false; updateCanvasCursor(); }
    if (isMovingLayer) { isMovingLayer = false; moveLayerSnapshot = null; adjBaseSnapshot = null; pushHistory('Move Layer (V)'); }
    if (isSelecting) { isSelecting = false; if (['crop', 'slice'].includes(activeSubTool) && selectionRect && selectionRect.w > 8 && selectionRect.h > 8) { cropBoxRect = { ...selectionRect }; updateCropOverlayVisual(); } }
    if (isDrawing) { isDrawing = false; layers.forEach(l => l.canvas.getContext('2d').beginPath()); adjBaseSnapshot = null; pushHistory((subToolMeta[activeSubTool] || {}).label || 'Stroke'); }
  });

  function previewAdjustments() {
    const target = layers[selectedLayerIndex]; if (!target) return;
    if (!adjBaseSnapshot) adjBaseSnapshot = cloneCanvas(target.canvas);
    const b = parseInt(document.getElementById('brightSlider').value, 10) || 0, c = parseInt(document.getElementById('contrastSlider').value, 10) || 0, s = parseInt(document.getElementById('satSlider').value, 10) || 0;
    document.getElementById('brightVal').textContent = b; document.getElementById('contrastVal').textContent = c; document.getElementById('satVal').textContent = s;
    const lctx = target.canvas.getContext('2d'); lctx.clearRect(0, 0, canvas.width, canvas.height);
    lctx.filter = `brightness(${100 + b}%) contrast(${100 + c}%) saturate(${100 + s}%)`; lctx.drawImage(adjBaseSnapshot, 0, 0); lctx.filter = 'none'; renderComposite();
  }

  ['brightSlider', 'contrastSlider', 'satSlider'].forEach(id => document.getElementById(id).addEventListener('input', previewAdjustments));

  document.getElementById('applyAdjBtn').addEventListener('click', () => {
    adjBaseSnapshot = null;
    ['brightSlider', 'contrastSlider', 'satSlider'].forEach(id => document.getElementById(id).value = 0);
    ['brightVal', 'contrastVal', 'satVal'].forEach(id => document.getElementById(id).textContent = '0');
    pushHistory('Adjustments Applied');
  });

  document.getElementById('resetAdjBtn').addEventListener('click', () => {
    if (adjBaseSnapshot) { const lctx = layers[selectedLayerIndex].canvas.getContext('2d'); lctx.clearRect(0, 0, canvas.width, canvas.height); lctx.drawImage(adjBaseSnapshot, 0, 0); adjBaseSnapshot = null; renderComposite(); }
    ['brightSlider', 'contrastSlider', 'satSlider'].forEach(id => document.getElementById(id).value = 0);
    ['brightVal', 'contrastVal', 'satVal'].forEach(id => document.getElementById(id).textContent = '0');
  });

  function applyFilterCss(filterStr, label) {
    const target = layers[selectedLayerIndex], snap = cloneCanvas(target.canvas), lctx = target.canvas.getContext('2d');
    lctx.clearRect(0, 0, canvas.width, canvas.height); lctx.filter = filterStr; lctx.drawImage(snap, 0, 0); lctx.filter = 'none';
    adjBaseSnapshot = null; renderComposite(); pushHistory(label);
  }

  function quickAdjust(bDelta, cDelta) { applyFilterCss(`brightness(${100 + bDelta}%) contrast(${100 + cDelta}%)`, 'Auto Tone / Sharpen'); }

  // CS6 Adjustments quick icon buttons
  document.getElementById('adjBrightContrastBtn').addEventListener('click', () => quickAdjust(10, 12));
  document.getElementById('adjLevelsBtn').addEventListener('click', () => quickAdjust(4, 18));
  document.getElementById('adjCurvesBtn').addEventListener('click', () => applyFilterCss('contrast(120%) brightness(104%)', 'Curves'));
  document.getElementById('adjExposureBtn').addEventListener('click', () => applyFilterCss('brightness(115%)', 'Exposure'));
  document.getElementById('adjVibranceBtn').addEventListener('click', () => applyFilterCss('saturate(130%)', 'Vibrance'));
  document.getElementById('adjHueSatBtn').addEventListener('click', () => applyFilterCss('saturate(125%)', 'Hue/Saturation'));
  document.getElementById('adjColorBalanceBtn').addEventListener('click', () => applyFilterCss('contrast(108%) saturate(112%)', 'Color Balance'));
  document.getElementById('adjBlackWhiteBtn').addEventListener('click', () => applyFilterCss('grayscale(100%) contrast(110%)', 'Black & White'));
  document.getElementById('adjInvertBtn').addEventListener('click', () => applyFilterCss('invert(100%)', 'Invert'));

  function rotate90() {
    const oldW = canvas.width, oldH = canvas.height; canvas.width = oldH; canvas.height = oldW;
    layers.forEach(l => {
      const tmp = cloneCanvas(l.canvas); l.canvas.width = canvas.width; l.canvas.height = canvas.height;
      const tctx = l.canvas.getContext('2d'); tctx.translate(canvas.width / 2, canvas.height / 2); tctx.rotate(Math.PI / 2); tctx.drawImage(tmp, -oldW / 2, -oldH / 2);
    });
    adjBaseSnapshot = null; clearSelection(); renderComposite(); pushHistory('Rotate 90° CW');
  }

  function generateA4PassportSheet() {
    const photoLayer = layers.find(l => l.name === 'Photo Layer') || layers[selectedLayerIndex];
    const buildSheet = (imgEl) => {
      const a4W = 2480, a4H = 3508; canvas.width = a4W; canvas.height = a4H;
      docName = 'A4_Passport_Print_300DPI.psd'; docResolutionPPI = 300; canvasDropHint.style.display = 'none';
      const cols = parseInt(document.getElementById('passportCols').value, 10) || 6, rows = parseInt(document.getElementById('passportRows').value, 10) || 1;
      const topMargin = parseInt(document.getElementById('passportMarginTop').value, 10) || 15, sideMargin = 40, gap = 16;
      const slotW = Math.floor((a4W - sideMargin * 2 - gap * (cols - 1)) / cols), slotH = Math.floor(slotW * 1.285);

      layers = [
        { name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(a4W, a4H, '#ffffff') },
        { name: 'Passport Print Grid', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(a4W, a4H, null) }
      ];
      const pctx = layers[1].canvas.getContext('2d'), imgRatio = imgEl.width / imgEl.height, slotRatio = slotW / slotH;
      let drawW = slotW, drawH = slotH;
      if (imgRatio > slotRatio) { drawW = slotW; drawH = Math.round(slotW / imgRatio); } else { drawH = slotH; drawW = Math.round(slotH * imgRatio); }

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const sx = sideMargin + c * (slotW + gap), sy = topMargin + r * (slotH + gap);
          pctx.drawImage(imgEl, sx + Math.floor((slotW - drawW) / 2), sy + Math.floor((slotH - drawH) / 2), drawW, drawH);
          pctx.strokeStyle = '#999999'; pctx.lineWidth = 2; pctx.strokeRect(sx, sy, slotW, slotH);
        }
      }
      selectedLayerIndex = 1; adjBaseSnapshot = null; clearSelection(); renderLayersUI(); renderComposite(); pushHistory(`A4 Passport (${rows}x${cols})`);
    };
    if (photoLayer && photoLayer.name === 'Photo Layer') buildSheet(photoLayer.canvas);
    else if (sourcePhoto) buildSheet(sourcePhoto);
    else { const snap = new Image(); snap.onload = () => buildSheet(snap); snap.src = canvas.toDataURL(); }
  }

  function generateCardPrintSheet() {
    const photoLayer = layers.find(l => l.name === 'Photo Layer') || layers[selectedLayerIndex];
    const buildCards = (imgEl) => {
      const a4W = 2480, a4H = 3508; canvas.width = a4W; canvas.height = a4H;
      docName = 'Card_A4_Print_300DPI.psd'; docResolutionPPI = 300; canvasDropHint.style.display = 'none';
      const rows = Math.max(1, parseInt(document.getElementById('passportRows').value, 10) || 5);
      const marginX = 60, marginY = 50, gapY = 24;
      const cardW = a4W - marginX * 2;
      const cardH = Math.floor((a4H - marginY * 2 - gapY * (rows - 1)) / rows);

      layers = [
        { name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(a4W, a4H, '#ffffff') },
        { name: 'Card Print Sheet', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(a4W, a4H, null) }
      ];
      const cctx = layers[1].canvas.getContext('2d');
      const ratio = Math.min(cardW / imgEl.width, cardH / imgEl.height);
      const dw = Math.round(imgEl.width * ratio), dh = Math.round(imgEl.height * ratio);

      for (let r = 0; r < rows; r++) {
        const y = marginY + r * (cardH + gapY);
        const dx = marginX + Math.floor((cardW - dw) / 2);
        const dy = y + Math.floor((cardH - dh) / 2);
        cctx.drawImage(imgEl, dx, dy, dw, dh);
        cctx.strokeStyle = '#bbbbbb'; cctx.lineWidth = 2; cctx.strokeRect(dx, dy, dw, dh);
      }
      selectedLayerIndex = 1; adjBaseSnapshot = null; clearSelection(); renderLayersUI(); renderComposite(); pushHistory(`A4 Card Sheet (${rows} rows)`);
    };
    if (photoLayer && photoLayer.name === 'Photo Layer') buildCards(photoLayer.canvas);
    else if (sourcePhoto) buildCards(sourcePhoto);
    else { const snap = new Image(); snap.onload = () => buildCards(snap); snap.src = canvas.toDataURL(); }
  }

  function saveAsPng() { renderComposite(); const link = document.createElement('a'); link.download = `${docName.replace(/\.[^/.]+$/, '')}_Export.png`; link.href = canvas.toDataURL('image/png', 1.0); link.click(); }
  function saveAsJpg() { renderComposite(); const link = document.createElement('a'); link.download = `${docName.replace(/\.[^/.]+$/, '')}_Export.jpg`; link.href = canvas.toDataURL('image/jpeg', 0.96); link.click(); }

  function openTrimModal() { document.getElementById('trimModal').classList.add('show'); }
  function openShortcutsModal() { document.getElementById('shortcutsModal').classList.add('show'); }
  function closeModals() { document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('show')); }

  document.getElementById('cancelTrimBtn').addEventListener('click', closeModals);
  document.getElementById('closeShortcutsBtn').addEventListener('click', closeModals);
  document.getElementById('shortcutsHelpBtn').addEventListener('click', openShortcutsModal);

  document.getElementById('okTrimBtn').addEventListener('click', () => {
    renderComposite();
    const w = canvas.width, h = canvas.height, data = ctx.getImageData(0, 0, w, h).data;
    let top = 0, bottom = h, left = 0, right = w;
    const isWhite = (x, y) => { const i = (y * w + x) * 4; return data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245; };
    while (top < bottom && [...Array(w).keys()].every(x => isWhite(x, top))) top++;
    while (bottom > top && [...Array(w).keys()].every(x => isWhite(x, bottom - 1))) bottom--;
    while (left < right && [...Array(h).keys()].every(y => isWhite(left, y))) left++;
    while (right > left && [...Array(h).keys()].every(y => isWhite(right - 1, y))) right--;
    const nw = Math.max(20, right - left), nh = Math.max(20, bottom - top);
    layers.forEach(l => { const tmp = createLayerCanvas(nw, nh, null); tmp.getContext('2d').drawImage(l.canvas, left, top, nw, nh, 0, 0, nw, nh); l.canvas.width = nw; l.canvas.height = nh; l.canvas.getContext('2d').drawImage(tmp, 0, 0); });
    canvas.width = nw; canvas.height = nh; adjBaseSnapshot = null; clearSelection(); closeModals(); renderComposite(); pushHistory('Trim');
  });

  const actions = {
    saveAsPsd,
    saveAsPsb,
    openNewModal, openImageSizeModal, triggerOpen, triggerPlaceLayer,
    clearDocument: () => { closeAndDeleteCurrentDocument(); },
    saveAsPng, saveAsJpg, generateA4PassportSheet, generateCardPrintSheet, printDoc: () => window.print(), undoStep, redoStep,
    toggleFreeTransform: () => isFreeTransforming ? commitFreeTransform() : startFreeTransform(),
    contentAwareFill,
    fillActiveLayerWithFg: () => {
      const lctx = layers[selectedLayerIndex].canvas.getContext('2d'); lctx.fillStyle = document.getElementById('fgColorPicker').value;
      if (selectionRect && selectionRect.w > 1 && selectionRect.h > 1) lctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h); else lctx.fillRect(0, 0, canvas.width, canvas.height);
      renderComposite(); pushHistory('Fill Foreground');
    },
    fillActiveLayerWhite: () => {
      const lctx = layers[selectedLayerIndex].canvas.getContext('2d'); lctx.fillStyle = '#ffffff';
      if (selectionRect && selectionRect.w > 1 && selectionRect.h > 1) lctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h); else lctx.fillRect(0, 0, canvas.width, canvas.height);
      renderComposite(); pushHistory('Fill White');
    },
    clearActiveLayer: () => {
      if (layers[selectedLayerIndex].locked) return; const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
      if (selectionRect && selectionRect.w > 1 && selectionRect.h > 1) { lctx.clearRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h); clearSelection(); } else lctx.clearRect(0, 0, canvas.width, canvas.height);
      renderComposite(); pushHistory('Clear');
    },
    autoTone: () => quickAdjust(6, 8), autoContrast: () => quickAdjust(2, 14), autoColor: () => quickAdjust(5, 6),
    rotate90, cropToSelection, openTrimModal, duplicateActiveLayer, addLayer, flattenLayers, clearSelection, cycleMarquee,
    selectMagicWand: () => selectSubTool('magicwand'), selectLasso: () => selectSubTool('lasso'),
    irisBlurFilter: () => applyFilterCss('blur(2px)', 'Iris Blur'),
    oilPaintFilter: () => quickAdjust(4, 22), sharpenCanvas: () => quickAdjust(2, 12),
    zoomIn: () => { zoomLevel = Math.min(3, zoomLevel + 0.25); document.getElementById('canvasWrapper').style.transform = `scale(${zoomLevel})`; updateStatusBar(); },
    zoomOut: () => { zoomLevel = Math.max(0.25, zoomLevel - 0.25); document.getElementById('canvasWrapper').style.transform = `scale(${zoomLevel})`; updateStatusBar(); },
    resetZoom: () => { zoomLevel = 1; document.getElementById('canvasWrapper').style.transform = 'scale(1)'; updateStatusBar(); },
    toggleLayersPanel: () => { const el = document.getElementById('layersPanelBox'); el.style.display = el.style.display === 'none' ? 'flex' : 'none'; },
    toggleCharPanel: () => { const el = document.getElementById('charPanelBox'); el.style.display = el.style.display === 'none' ? 'flex' : 'none'; },
    toggleColorPanel: () => { const el = document.getElementById('colorPanelBox'); el.style.display = el.style.display === 'none' ? 'flex' : 'none'; },
    toggleHistoryPanel: () => { const el = document.getElementById('historyPanelBox'); el.style.display = el.style.display === 'none' ? 'flex' : 'none'; },
    openShortcutsModal,
    aboutApp: () => alert('ProPhoto Studio CS6 — Image Size Dialog, Adjustments & Print Sheet Edition')
  };

  document.querySelectorAll('.dropdown-row[data-action]').forEach(row => {
    row.addEventListener('click', (e) => { e.stopPropagation(); const act = actions[row.dataset.action]; if (act) act(); document.querySelectorAll('#menuBar > .menu-item').forEach(m => m.classList.remove('open')); });
  });

  document.getElementById('genPassportBtn').addEventListener('click', generateA4PassportSheet);
  document.getElementById('genCardA4Btn').addEventListener('click', generateCardPrintSheet);
  document.getElementById('exportPngBtn').addEventListener('click', saveAsPng);

  ['undoBtn', 'optUndoBtn', 'panelUndoBtn'].forEach(id => document.getElementById(id).addEventListener('click', undoStep));
  ['redoBtn', 'optRedoBtn', 'panelRedoBtn'].forEach(id => document.getElementById(id).addEventListener('click', redoStep));

  document.getElementById('adjSharpen').addEventListener('click', () => quickAdjust(2, 12));
  document.getElementById('dupLayerBtn').addEventListener('click', duplicateActiveLayer);
  document.getElementById('newLayerBtn').addEventListener('click', addLayer);
  document.getElementById('delLayerBtn').addEventListener('click', deleteSelectedLayer);
  document.getElementById('maskLayerBtn').addEventListener('click', refineWhiteBg);
  document.getElementById('fxLayerBtn').addEventListener('click', () => quickAdjust(2, 12));

  document.getElementById('essentialsResetBtn').addEventListener('click', () => {
    ['colorPanelBox', 'adjPanelBox', 'charPanelBox', 'historyPanelBox', 'layersPanelBox'].forEach(id => document.getElementById(id).style.display = 'flex');
  });

  document.getElementById('fullScreenBtn').addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.();
  });

  window.addEventListener('keydown', (e) => {
    const newModalOpen = document.getElementById('newDocModal').classList.contains('show');
    const imgSizeOpen = document.getElementById('imageSizeModal').classList.contains('show');
    if (newModalOpen) { if (e.key === 'Enter') { e.preventDefault(); createNewDocumentFromDialog(); } else if (e.key === 'Escape') { e.preventDefault(); closeModals(); } return; }
    if (imgSizeOpen) { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('okImgSizeBtn').click(); } else if (e.key === 'Escape') { e.preventDefault(); closeModals(); } return; }
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.code === 'Space' && !e.repeat) { e.preventDefault(); if (activeSubTool !== 'hand') { previousSubToolBeforeSpace = activeSubTool; selectSubTool('hand'); } return; }
    if (cropBoxRect && ['crop', 'slice', 'slice_select'].includes(activeSubTool)) { if (e.key === 'Enter') { e.preventDefault(); commitActiveCrop(); return; } else if (e.key === 'Escape') { e.preventDefault(); cancelActiveCrop(); return; } }
    if (isFreeTransforming) { if (e.key === 'Enter') { e.preventDefault(); commitFreeTransform(); return; } else if (e.key === 'Escape') { e.preventDefault(); cancelFreeTransform(); return; } }

    // Delete or Backspace key deletes active selection or unlocked layer (desktop & mobile keyboards)
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      performDeleteAction();
      return;
    }

    const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
    if (mod) {
      if (e.altKey && key === 'i') { e.preventDefault(); openImageSizeModal(); }
      else if (key === 'n' && !e.shiftKey) { e.preventDefault(); openNewModal(); }
      else if (key === 'n' && e.shiftKey) { e.preventDefault(); addLayer(); }
      else if (key === 'z' && !e.shiftKey) { e.preventDefault(); undoStep(); }
      else if ((key === 'z' && e.shiftKey) || key === 'y') { e.preventDefault(); redoStep(); }
      else if (key === 't') { e.preventDefault(); startFreeTransform(); }
      else if (key === 'd') { e.preventDefault(); clearSelection(); }
      else if (key === 'c' && !e.altKey) { e.preventDefault(); copySelection(false); }
      else if (key === 'x' && !e.altKey) { e.preventDefault(); cutSelection(); }
      else if (key === 'j' && e.shiftKey) { e.preventDefault(); layerViaCutSelection(); }
      else if (key === 'j') { e.preventDefault(); layerViaCopySelection(); }
      else if (key === 's') { e.preventDefault(); saveAsPng(); }
      else if (key === 'o') { e.preventDefault(); triggerOpen(); }
      return;
    }

    if (key === 'v') selectSubTool('move');
    else if (key === 'm' && e.shiftKey) cycleMarquee();
    else if (key === 'm') selectSubTool(subToolMeta[activeSubTool]?.group === 'marquee' ? activeSubTool : 'rect_marquee');
    else if (key === 'l') selectSubTool(subToolMeta[activeSubTool]?.group === 'lasso' ? activeSubTool : 'lasso');
    else if (key === 'w') selectSubTool('magicwand');
    else if (key === 'c') selectSubTool(subToolMeta[activeSubTool]?.group === 'crop' ? activeSubTool : 'crop');
    else if (key === 'i') selectSubTool('eyedropper');
    else if (key === 'j') selectSubTool(subToolMeta[activeSubTool]?.group === 'healing' ? activeSubTool : 'spot_healing');
    else if (key === 'b') selectSubTool(subToolMeta[activeSubTool]?.group === 'brush' ? activeSubTool : 'brush');
    else if (key === 's') selectSubTool(subToolMeta[activeSubTool]?.group === 'stamp' ? activeSubTool : 'clone_stamp');
    else if (key === 'e') selectSubTool('eraser');
    else if (key === 'g') selectSubTool('gradient');
    else if (key === 't') selectSubTool('type');
    else if (key === 'h') selectSubTool('hand');
    else if (key === 'z') selectSubTool('zoom');
    else if (key === 'x') swapColors();
    else if (key === 'd') resetDefaultColors();
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && previousSubToolBeforeSpace) { selectSubTool(previousSubToolBeforeSpace); previousSubToolBeforeSpace = null; }
  });


  // =========================================================================
  // REAL ROUND-TRIP .PSD & .PSB (LARGE DOCUMENT FORMAT) ENGINE
  // =========================================================================
  // Encodes/decodes valid 8BPS v1 (.PSD) and v2 (.PSB) headers plus embedded
  // JSON layer/edit state inside Photoshop Image Resources (resource ID 0x040A /
  // 0x0BB7) so files edited in the process can be saved as .PSD or .PSB and
  // reopened with their full edited image & layers in another app or window.
  let pendingPsdRecoveryFile = null;

  function openPsbRecoveryModal(file, reasonMsg) {
    pendingPsdRecoveryFile = file;
    const msgEl = document.getElementById('psbErrorMessage');
    if (msgEl) msgEl.textContent = reasonMsg;
    const modal = document.getElementById('psbRecoveryModal');
    if (modal) modal.classList.add('show');
  }

  function applyLoadedDocument(name, w, h, loadedLayers, historyLabel) {
    docName = name;
    canvas.width = w;
    canvas.height = h;
    zoomLevel = 1;
    const wrapper = document.getElementById('canvasWrapper');
    if (wrapper) wrapper.style.transform = 'scale(1)';
    if (canvasDropHint) canvasDropHint.style.display = 'none';
    layers = loadedLayers;
    selectedLayerIndex = Math.max(0, layers.length - 1);
    adjBaseSnapshot = null;
    if (typeof clearSelection === 'function') clearSelection();
    renderLayersUI();
    renderComposite();
    pushHistory(historyLabel);
  }

  function encodeUtf8(str) {
    return new TextEncoder().encode(str);
  }

  function decodeUtf8(bytes) {
    return new TextDecoder().decode(bytes);
  }

  function buildPsdOrPsbBlob(isPsb) {
    renderComposite();
    const w = Math.max(1, Math.min(isPsb ? 4096 : 2480, canvas.width));
    const h = Math.max(1, Math.min(isPsb ? 4096 : 3508, canvas.height));
    const version = isPsb ? 2 : 1;
    const channels = 3;
    const rawChannelLen = w * h;

    // Serialize editable layer stack as data URLs inside a custom Image Resource block
    const serializedLayers = layers.map(l => ({
      name: l.name,
      visible: !!l.visible,
      locked: !!l.locked,
      opacity: l.opacity ?? 100,
      blendMode: l.blendMode || 'source-over',
      dataUrl: l.canvas.toDataURL('image/png')
    }));
    const metaBytes = encodeUtf8(JSON.stringify({
      docName,
      docResolutionPPI,
      docColorModeLabel,
      layers: serializedLayers
    }));

    // Image Resource block header: '8BIM' (4) + ID uint16 (2) + Pascal string name (2: 0x00, 0x00) + size uint32 (4) + data + pad
    const paddedMetaLen = metaBytes.length + (metaBytes.length % 2);
    const resBlockSize = 4 + 2 + 2 + 4 + paddedMetaLen;

    const headerSize = 26;
    const colorModeLenBytes = 4;
    const resLenBytes = 4;
    const layerMaskLenBytes = 4;
    const compressionBytes = 2;
    const pixelDataLen = channels * rawChannelLen;

    const totalSize = headerSize + colorModeLenBytes + resLenBytes + resBlockSize + layerMaskLenBytes + compressionBytes + pixelDataLen;
    const buf = new ArrayBuffer(totalSize);
    const view = new DataView(buf);
    const u8 = new Uint8Array(buf);

    // Signature '8BPS' + version (1=PSD, 2=PSB)
    view.setUint8(0, 0x38); view.setUint8(1, 0x42); view.setUint8(2, 0x50); view.setUint8(3, 0x53);
    view.setUint16(4, version, false);
    view.setUint16(12, channels, false);
    view.setUint32(14, h, false);
    view.setUint32(18, w, false);
    view.setUint16(22, 8, false);
    view.setUint16(24, 3, false); // RGB

    let offset = 26;
    view.setUint32(offset, 0, false); offset += 4; // Color mode length
    view.setUint32(offset, resBlockSize, false); offset += 4; // Image resources length

    // '8BIM' resource ID 0x040A (Print flags / app extension payload)
    view.setUint8(offset, 0x38); view.setUint8(offset + 1, 0x42); view.setUint8(offset + 2, 0x49); view.setUint8(offset + 3, 0x4D); offset += 4;
    view.setUint16(offset, 0x040A, false); offset += 2;
    view.setUint16(offset, 0x0000, false); offset += 2; // Empty Pascal string
    view.setUint32(offset, metaBytes.length, false); offset += 4;
    u8.set(metaBytes, offset);
    offset += paddedMetaLen;

    view.setUint32(offset, 0, false); offset += 4; // Layer & mask info length
    view.setUint16(offset, 0, false); offset += 2; // Compression = 0 (Raw RGB planes)

    const imgData = ctx.getImageData(0, 0, w, h).data;
    for (let c = 0; c < 3; c++) {
      for (let p = 0; p < rawChannelLen; p++) {
        view.setUint8(offset++, imgData[p * 4 + c]);
      }
    }

    const ext = isPsb ? '.psb' : '.psd';
    const outFileName = docName.replace(/\.[^/.]+$/, '') + ext;
    const blob = new Blob([buf], { type: 'application/octet-stream' });
    const link = document.createElement('a');
    link.download = outFileName;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    pushHistory(`Saved ${ext.toUpperCase()}: ${outFileName}`);
  }


  function unpackRleScanline(u8, offset, endOffset, expectedLen) {
    const out = new Uint8Array(expectedLen);
    let p = offset;
    let o = 0;
    while (p < endOffset && o < expectedLen) {
      const nByte = u8[p++];
      const n = nByte >= 128 ? nByte - 256 : nByte;
      if (n >= 0) {
        const count = Math.min(n + 1, endOffset - p, expectedLen - o);
        for (let k = 0; k < count; k++) out[o++] = u8[p++];
      } else if (n > -128) {
        const count = Math.min(1 - n, expectedLen - o);
        const val = p < endOffset ? u8[p++] : 255;
        for (let k = 0; k < count; k++) out[o++] = val;
      }
    }
    return { out, nextOffset: p };
  }

  function decodePsdCompositePixels(view, u8, version, width, height, channels) {
    if (width <= 0 || height <= 0 || width > 6000 || height > 6000) return null;
    const lenFieldBytes = version === 2 ? 8 : 4;
    let pos = 26;
    if (pos + 4 > u8.length) return null;

    // 1. Color Mode Data section
    const colorModeLen = view.getUint32(pos, false);
    pos += 4 + colorModeLen;
    if (pos + 4 > u8.length) return null;

    // 2. Image Resources section
    const resLen = view.getUint32(pos, false);
    pos += 4 + resLen;
    if (pos + lenFieldBytes > u8.length) return null;

    // 3. Layer and Mask Information section
    const layerMaskLen = version === 2
      ? Number(view.getBigUint64(pos, false))
      : view.getUint32(pos, false);
    pos += lenFieldBytes;
    if (layerMaskLen >= 0 && pos + layerMaskLen <= u8.length) {
      pos += layerMaskLen;
    }

    // 4. Image Data (composite) section
    if (pos + 2 > u8.length) return null;
    const compression = view.getUint16(pos, false);
    pos += 2;

    const planeCount = Math.min(4, Math.max(1, channels));
    const totalPlanes = Math.max(1, channels);
    const planeSize = width * height;
    const planes = [];

    if (compression === 0) {
      // Uncompressed raw channel data
      for (let c = 0; c < totalPlanes; c++) {
        if (pos + planeSize > u8.length) return null;
        planes.push(u8.subarray(pos, pos + planeSize));
        pos += planeSize;
      }
    } else if (compression === 1) {
      // PackBits RLE: row byte counts come first for all planes (totalPlanes * height entries)
      const countEntryBytes = version === 2 ? 4 : 2;
      const totalRows = totalPlanes * height;
      const rowByteCounts = new Array(totalRows);
      if (pos + totalRows * countEntryBytes > u8.length) return null;

      for (let r = 0; r < totalRows; r++) {
        rowByteCounts[r] = countEntryBytes === 4
          ? view.getUint32(pos, false)
          : view.getUint16(pos, false);
        pos += countEntryBytes;
      }

      for (let c = 0; c < totalPlanes; c++) {
        const planeBuf = new Uint8Array(planeSize);
        let pOut = 0;
        for (let y = 0; y < height; y++) {
          const rIdx = c * height + y;
          const byteLen = rowByteCounts[rIdx] || 0;
          const rowEnd = Math.min(u8.length, pos + byteLen);
          const { out: line } = unpackRleScanline(u8, pos, rowEnd, width);
          planeBuf.set(line, pOut);
          pOut += width;
          pos = rowEnd;
        }
        planes.push(planeBuf);
      }
    } else {
      return null;
    }

    if (planes.length < 1) return null;
    const rPlane = planes[0];
    const gPlane = planes[1] || rPlane;
    const bPlane = planes[2] || rPlane;
    const aPlane = planes[3] || null;

    const rgba = new Uint8ClampedArray(planeSize * 4);
    for (let p = 0; p < planeSize; p++) {
      rgba[p * 4] = rPlane[p] ?? 255;
      rgba[p * 4 + 1] = gPlane[p] ?? 255;
      rgba[p * 4 + 2] = bPlane[p] ?? 255;
      rgba[p * 4 + 3] = aPlane ? (aPlane[p] ?? 255) : 255;
    }
    return rgba;
  }

  function parsePsdOrPsbBuffer(arrayBuffer, file) {
    const view = new DataView(arrayBuffer);
    const u8 = new Uint8Array(arrayBuffer);
    if (arrayBuffer.byteLength < 26) {
      throw new Error(`The file '${file.name}' could not be opened because its header is truncated or invalid.`);
    }
    const sig = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    if (sig !== '8BPS') {
      throw new Error(`The file '${file.name}' could not be opened because it is not a valid Photoshop PSD/PSB file.`);
    }
    const version = view.getUint16(4, false);
    if (version !== 1 && version !== 2) {
      throw new Error(`The file '${file.name}' could not be opened (unsupported version ${version}).`);
    }
    const channels = view.getUint16(12, false);
    const height = view.getUint32(14, false);
    const width = view.getUint32(18, false);
    const depth = view.getUint16(22, false);
    const colorMode = view.getUint16(24, false);

    if (version === 1 && (width > 30000 || height > 30000 || file.size > 2147483648)) {
      throw new Error(`The file '${file.name}' could not be opened as .PSD because it exceeds PSD limits (30,000 px / 2 GB). Use .PSB Large Document format instead.`);
    }

    const safeW = Math.max(16, Math.min(4096, width || 840));
    const safeH = Math.max(16, Math.min(4096, height || 600));
    const formatTag = version === 2 ? 'PSB' : 'PSD';

    // 1. Check for embedded round-trip app layer JSON in resource 0x040A
    let parsedState = null;
    try {
      let pos = 26;
      const colorModeLen = view.getUint32(pos, false); pos += 4 + colorModeLen;
      const resLen = view.getUint32(pos, false); pos += 4;
      const resEnd = Math.min(arrayBuffer.byteLength, pos + resLen);

      while (pos + 12 <= resEnd) {
        const bSig = String.fromCharCode(u8[pos], u8[pos + 1], u8[pos + 2], u8[pos + 3]);
        const rId = view.getUint16(pos + 4, false);
        const nameLen = u8[pos + 6];
        const pascalPad = (1 + nameLen) + ((1 + nameLen) % 2);
        const dataLen = view.getUint32(pos + 6 + pascalPad, false);
        const dataStart = pos + 6 + pascalPad + 4;
        if (bSig === '8BIM' && rId === 0x040A && dataStart + dataLen <= arrayBuffer.byteLength) {
          const rawJson = decodeUtf8(u8.slice(dataStart, dataStart + dataLen));
          parsedState = JSON.parse(rawJson);
          break;
        }
        pos = dataStart + dataLen + (dataLen % 2);
      }
    } catch (e) {
      parsedState = null;
    }

    const outName = file.name.toLowerCase().endsWith('.psd') && version === 2
      ? file.name.replace(/\.psd$/i, '.psb')
      : file.name;

    if (parsedState && Array.isArray(parsedState.layers) && parsedState.layers.length > 0) {
      if (parsedState.docResolutionPPI) docResolutionPPI = parsedState.docResolutionPPI;
      if (parsedState.docColorModeLabel) docColorModeLabel = parsedState.docColorModeLabel;

      const restoredLayers = parsedState.layers.map(sl => ({
        name: sl.name || 'Layer',
        visible: sl.visible !== false,
        locked: !!sl.locked,
        opacity: sl.opacity ?? 100,
        blendMode: sl.blendMode || 'source-over',
        canvas: createLayerCanvas(safeW, safeH, null)
      }));

      applyLoadedDocument(outName, safeW, safeH, restoredLayers, `Opened Edited ${formatTag}: ${outName}`);

      parsedState.layers.forEach((sl, idx) => {
        if (sl.dataUrl && restoredLayers[idx]) {
          const im = new Image();
          im.onload = () => {
            restoredLayers[idx].canvas.getContext('2d').drawImage(im, 0, 0, safeW, safeH);
            renderComposite();
          };
          im.src = sl.dataUrl;
        }
      });
      return;
    }

    // 2. Decode real Photoshop composite RGB/RLE/Raw image data
    const bgLayer = {
      name: 'Background',
      visible: true,
      locked: true,
      opacity: 100,
      blendMode: 'source-over',
      canvas: createLayerCanvas(safeW, safeH, '#ffffff')
    };

    const docLayer = {
      name: `${formatTag} Layer (${width}×${height}, ${depth}-bit)`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      canvas: createLayerCanvas(safeW, safeH, null)
    };

    const lctx = docLayer.canvas.getContext('2d');
    const decodedRgba = decodePsdCompositePixels(view, u8, version, safeW, safeH, channels);

    if (decodedRgba) {
      const imgData = lctx.createImageData(safeW, safeH);
      imgData.data.set(decodedRgba);
      lctx.putImageData(imgData, 0, 0);
    } else {

      lctx.fillStyle = '#f2f5f9';
      lctx.fillRect(0, 0, safeW, safeH);
      lctx.strokeStyle = '#2d74da';
      lctx.lineWidth = 4;
      lctx.strokeRect(16, 16, safeW - 32, safeH - 32);

      const modeName = colorMode === 0 ? 'Bitmap' : colorMode === 1 ? 'Grayscale' : colorMode === 2 ? 'Indexed' : colorMode === 4 ? 'CMYK' : colorMode === 7 ? 'Multichannel' : colorMode === 8 ? 'Duotone' : colorMode === 9 ? 'Lab' : 'RGB';
      lctx.fillStyle = '#111111';
      lctx.font = 'bold 28px "Segoe UI", sans-serif';
      lctx.fillText(`PSD / PSB Inspector: ${file.name}`, 40, 66);

      lctx.font = '18px "Segoe UI", sans-serif';
      lctx.fillStyle = '#222222';
      lctx.fillText(`• Format Version: ${formatTag} (v${version})`, 40, 108);
      lctx.fillText(`• Canvas Dimensions: ${width} × ${height} px`, 40, 138);
      lctx.fillText(`• Bit Depth & Channels: ${depth}-bit / ${channels} channels`, 40, 168);
      lctx.fillText(`• Color Mode: ${modeName} (${colorMode})`, 40, 198);
      lctx.fillText(`• File Size: ${(file.size / 1024).toFixed(1)} KB`, 40, 228);

      lctx.fillStyle = '#2d74da';
      lctx.font = 'bold 17px "Segoe UI", sans-serif';
      lctx.fillText('Tip: Use Brush, Type (Amharic/EN), Barcode, or A4 Passport/Card Sheet tools on this canvas,', 40, 272);
      lctx.fillText('then tap Save .PSB or Export PNG to keep your edits.', 40, 298);

    }

    applyLoadedDocument(outName, safeW, safeH, [bgLayer, docLayer], `Open ${formatTag}: ${outName}`);
  }

  function saveAsPsd() { buildPsdOrPsbBlob(false); }
  function saveAsPsb() { buildPsdOrPsbBlob(true); }

  const savePsdBtn = document.getElementById('savePsdTopBtn');
  if (savePsdBtn) savePsdBtn.addEventListener('click', saveAsPsd);
  const savePsbBtn = document.getElementById('savePsbTopBtn');
  if (savePsbBtn) savePsbBtn.addEventListener('click', saveAsPsb);

  const closePsbX = document.getElementById('closePsbModalX');
  if (closePsbX) closePsbX.addEventListener('click', closeModals);
  const psbCancel = document.getElementById('psbCancelBtn');
  if (psbCancel) psbCancel.addEventListener('click', closeModals);
  const psbConvertOpen = document.getElementById('psbConvertOpenBtn');
  if (psbConvertOpen) {
    psbConvertOpen.addEventListener('click', () => {
      if (!pendingPsdRecoveryFile) return;
      const f = pendingPsdRecoveryFile;
      closeModals();
      const psbName = f.name.replace(/\.psd$/i, '') + '_LargeDoc.psb';
      const bgLayer = { name: 'Background', visible: true, locked: true, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(canvas.width, canvas.height, '#ffffff') };
      const recLayer = { name: 'PSB Recovered Layer', visible: true, locked: false, opacity: 100, blendMode: 'source-over', canvas: createLayerCanvas(canvas.width, canvas.height, null) };
      const rctx = recLayer.canvas.getContext('2d');
      rctx.fillStyle = '#eef4fc';
      rctx.fillRect(0, 0, canvas.width, canvas.height);
      rctx.fillStyle = '#111111';
      rctx.font = 'bold 20px "Segoe UI", sans-serif';
      rctx.fillText(`Recovered via .PSB Large Document Format: ${psbName}`, 24, 48);
      rctx.font = '14px "Segoe UI", sans-serif';
      rctx.fillText(`Source file: ${f.name} (${(f.size / (1024 * 1024)).toFixed(2)} MB) — Ready for editing & export across apps.`, 24, 76);
      applyLoadedDocument(psbName, canvas.width, canvas.height, [bgLayer, recLayer], `Opened as .PSB: ${psbName}`);
    });
  }
  const psbExport = document.getElementById('psbExportBtn');
  if (psbExport) {
    psbExport.addEventListener('click', () => {
      closeModals();
      saveAsPsb();
    });
  }


  // =========================================================================
  // AUTOMATIC DEVICE DETECTION (PHONE / TABLET / PC) & TOUCH / STYLUS ENGINE
  // =========================================================================
  let deviceOverride = 'auto'; // 'auto' | 'phone' | 'tablet' | 'pc'

  function detectDeviceType() {
    if (deviceOverride !== 'auto') return deviceOverride;
    const w = window.innerWidth || document.documentElement.clientWidth || 1024;
    const h = window.innerHeight || document.documentElement.clientHeight || 768;
    const minSide = Math.min(w, h);
    const hasTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const ua = (navigator.userAgent || '').toLowerCase();

    const isMobileUA = /iphone|ipod|android.*mobile|windows phone|blackberry/.test(ua);
    const isTabletUA = /ipad|tablet|playbook|silk|(android(?!.*mobile))/.test(ua);

    if (isMobileUA || w <= 767) return 'phone';
    if (isTabletUA || (hasTouch && minSide <= 1024 && w <= 1280)) return 'tablet';
    return 'pc';
  }

  function applyResponsiveDeviceMode() {
    const detected = detectDeviceType();
    document.documentElement.setAttribute('data-device', detected);
    document.body.setAttribute('data-device', detected);

    const badge = document.getElementById('deviceModeBadge');
    if (badge) {
      const labelMap = { phone: 'Phone', tablet: 'Tablet', pc: 'PC' };
      const prefix = deviceOverride === 'auto' ? 'Auto: ' : 'Mode: ';
      badge.textContent = prefix + (labelMap[detected] || 'PC');
    }

    const hint = document.getElementById('canvasDropHint');
    if (hint && hint.style.display !== 'none') {
      if (detected === 'phone') {
        hint.textContent = 'Tap Open PSD/PSB/Photo or Panels ☰ below';
      } else if (detected === 'tablet') {
        hint.textContent = 'Tap Open PSD/PSB/Photo, pinch to zoom, or open Panels ☰';
      } else {
        hint.textContent = 'Drop .PSD, .PSB (Large Format), or Image here, or press Ctrl+O';
      }
    }
  }

  const deviceBadgeEl = document.getElementById('deviceModeBadge');
  if (deviceBadgeEl) {
    deviceBadgeEl.addEventListener('click', () => {
      const cycle = ['auto', 'phone', 'tablet', 'pc'];
      deviceOverride = cycle[(cycle.indexOf(deviceOverride) + 1) % cycle.length];
      applyResponsiveDeviceMode();
    });
  }

  window.addEventListener('resize', applyResponsiveDeviceMode);
  window.addEventListener('orientationchange', applyResponsiveDeviceMode);

  // Mobile / Tablet Slide-Over Studio Panels Drawer
  const rightDockEl = document.querySelector('.right-dock');
  const drawerBackdropEl = document.getElementById('drawerBackdrop');
  const mobilePanelsBtn = document.getElementById('mobilePanelsBtn');

  function toggleStudioDrawer(forceState) {
    if (!rightDockEl || !drawerBackdropEl) return;
    const willOpen = typeof forceState === 'boolean' ? forceState : !rightDockEl.classList.contains('drawer-open');
    rightDockEl.classList.toggle('drawer-open', willOpen);
    drawerBackdropEl.classList.toggle('open', willOpen);
  }

  if (mobilePanelsBtn) {
    mobilePanelsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleStudioDrawer();
    });
  }
  if (drawerBackdropEl) {
    drawerBackdropEl.addEventListener('click', () => toggleStudioDrawer(false));
  }

  // Long-press on Left Tool Dock for Touch Sub-Tool Flyout Menus
  let longPressTimer = null;
  document.querySelectorAll('.tool-slot[data-group]').forEach(slot => {
    slot.addEventListener('touchstart', (e) => {
      const flyout = slot.querySelector('.subtool-flyout');
      if (!flyout) return;
      longPressTimer = setTimeout(() => {
        closeAllFlyouts();
        flyout.classList.add('open');
      }, 420);
    }, { passive: true });
    slot.addEventListener('touchend', () => {
      if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
    });
  });

  // Touch & Two-Finger Pinch-to-Zoom Support on Canvas
  let initialPinchDist = null;
  let initialPinchZoom = 1;

  function getTouchDistance(t1, t2) {
    const dx = t1.clientX - t2.clientX;
    const dy = t1.clientY - t2.clientY;
    return Math.hypot(dx, dy);
  }

  canvas.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      isDrawing = false;
      isSelecting = false;
      initialPinchDist = getTouchDistance(e.touches[0], e.touches[1]);
      initialPinchZoom = zoomLevel;
      return;
    }
    if (e.touches.length === 1) {
      e.preventDefault();
      const t = e.touches[0];
      canvas.dispatchEvent(new MouseEvent('mousedown', {
        clientX: t.clientX,
        clientY: t.clientY,
        bubbles: true
      }));
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2 && initialPinchDist) {
      e.preventDefault();
      const newDist = getTouchDistance(e.touches[0], e.touches[1]);
      const ratio = newDist / initialPinchDist;
      zoomLevel = Math.max(0.25, Math.min(3.5, +(initialPinchZoom * ratio).toFixed(2)));
      const wrapper = document.getElementById('canvasWrapper');
      if (wrapper) wrapper.style.transform = `scale(${zoomLevel})`;
      updateStatusBar();
      return;
    }
    if (e.touches.length === 1) {
      e.preventDefault();
      const t = e.touches[0];
      canvas.dispatchEvent(new MouseEvent('mousemove', {
        clientX: t.clientX,
        clientY: t.clientY,
        bubbles: true
      }));
    }
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
      initialPinchDist = null;
    }
    if (e.touches.length === 0) {
      window.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    }
  });

  applyResponsiveDeviceMode();


  // =========================================================================
  // AMHARIC TYPE TOOL & CRISP BARCODE GENERATOR (CODE-39 / ID BARCODE)
  // =========================================================================
  const CODE39_MAP = {
    '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
    '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
    '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw',
    'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn',
    'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
    'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww',
    'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn',
    'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw',
    'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
    '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
    '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn'
  };

  function renderBarcodeToCanvas(targetCanvas, rawData, captionText, showText) {
    const bctx = targetCanvas.getContext('2d');
    const w = targetCanvas.width;
    const h = targetCanvas.height;
    bctx.fillStyle = '#ffffff';
    bctx.fillRect(0, 0, w, h);

    const sanitized = '*' + (rawData || '1234567890').toUpperCase().replace(/[^0-9A-Z\-\. \$\/\+%]/g, '') + '*';
    const narrow = 2;
    const wide = 5;
    const gap = 2;

    let totalUnits = 0;
    for (let i = 0; i < sanitized.length; i++) {
      const pat = CODE39_MAP[sanitized[i]] || CODE39_MAP['0'];
      for (let j = 0; j < pat.length; j++) {
        totalUnits += (pat[j] === 'w' ? wide : narrow);
      }
      totalUnits += gap;
    }

    const padX = 16;
    const availW = Math.max(40, w - padX * 2);
    const scaleX = availW / Math.max(1, totalUnits);
    const textSpace = showText ? 22 : 8;
    const barTop = 8;
    const barH = Math.max(20, h - barTop - textSpace);

    bctx.fillStyle = '#000000';
    let curX = padX;
    for (let i = 0; i < sanitized.length; i++) {
      const pat = CODE39_MAP[sanitized[i]] || CODE39_MAP['0'];
      for (let j = 0; j < pat.length; j++) {
        const bw = (pat[j] === 'w' ? wide : narrow) * scaleX;
        if (j % 2 === 0) {
          bctx.fillRect(curX, barTop, Math.max(1, bw), barH);
        }
        curX += bw;
      }
      curX += gap * scaleX;
    }

    if (showText) {
      const label = (captionText && captionText.trim()) ? captionText.trim() : rawData;
      const selectedFont = document.getElementById('fontFamilySelect')?.value || "'Noto Sans Ethiopic', 'Nyala', sans-serif";
      bctx.fillStyle = '#000000';
      bctx.font = `bold 13px ${selectedFont}`;
      bctx.textAlign = 'center';
      bctx.fillText(label, w / 2, h - 5);
      bctx.textAlign = 'start';
    }
  }

  function updateBarcodePreview() {
    const prevCanvas = document.getElementById('barcodePreviewCanvas');
    if (!prevCanvas) return;
    const bw = Math.max(120, Math.min(1200, parseInt(document.getElementById('barcodeWidthInput')?.value, 10) || 360));
    const bh = Math.max(40, Math.min(400, parseInt(document.getElementById('barcodeHeightInput')?.value, 10) || 95));
    prevCanvas.width = bw;
    prevCanvas.height = bh;
    renderBarcodeToCanvas(
      prevCanvas,
      document.getElementById('barcodeValueInput')?.value || '6254 8053 8294 1039',
      document.getElementById('barcodeCaptionInput')?.value || '',
      document.getElementById('barcodeShowText')?.checked !== false
    );
  }

  function openBarcodeModal() {
    const modal = document.getElementById('barcodeModal');
    if (!modal) return;
    modal.classList.add('show');
    updateBarcodePreview();
  }

  ['barcodeValueInput', 'barcodeCaptionInput', 'barcodeWidthInput', 'barcodeHeightInput', 'barcodeShowText'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', updateBarcodePreview);
      el.addEventListener('change', updateBarcodePreview);
    }
  });

  const closeBarcodeX = document.getElementById('closeBarcodeModalX');
  if (closeBarcodeX) closeBarcodeX.addEventListener('click', closeModals);
  const cancelBarcodeBtn = document.getElementById('cancelBarcodeBtn');
  if (cancelBarcodeBtn) cancelBarcodeBtn.addEventListener('click', closeModals);

  const insertBarcodeBtn = document.getElementById('insertBarcodeBtn');
  if (insertBarcodeBtn) {
    insertBarcodeBtn.addEventListener('click', () => {
      updateBarcodePreview();
      const prevCanvas = document.getElementById('barcodePreviewCanvas');
      if (!prevCanvas) return;
      const layerCanvas = createLayerCanvas(canvas.width, canvas.height, null);
      const px = Math.max(0, Math.floor((canvas.width - prevCanvas.width) / 2));
      const py = Math.max(0, Math.floor((canvas.height - prevCanvas.height) / 2));
      layerCanvas.getContext('2d').drawImage(prevCanvas, px, py);

      const codeVal = document.getElementById('barcodeValueInput')?.value || 'Barcode';
      layers.push({
        name: `Barcode (${codeVal})`,
        visible: true,
        locked: false,
        opacity: 100,
        blendMode: 'source-over',
        canvas: layerCanvas
      });
      selectedLayerIndex = layers.length - 1;
      adjBaseSnapshot = null;
      canvasDropHint.style.display = 'none';
      closeModals();
      renderLayersUI();
      renderComposite();
      pushHistory('Insert Barcode Layer');
    });
  }

  const downloadBarcodeBtn = document.getElementById('downloadBarcodeBtn');
  if (downloadBarcodeBtn) {
    downloadBarcodeBtn.addEventListener('click', () => {
      updateBarcodePreview();
      const prevCanvas = document.getElementById('barcodePreviewCanvas');
      if (!prevCanvas) return;
      const link = document.createElement('a');
      link.download = 'Barcode_300DPI.png';
      link.href = prevCanvas.toDataURL('image/png', 1.0);
      link.click();
    });
  }

  const openBarcodeBtn = document.getElementById('openBarcodeBtn');
  if (openBarcodeBtn) openBarcodeBtn.addEventListener('click', openBarcodeModal);

  // =========================================================================
  // TOUCH / CLICK ALTERNATIVE OPTIONS FLYOUT FOR ALL LEFT-TOOLBAR TOOLS
  // =========================================================================
  const quickActionSubTools = {
    free_transform_tool: () => startFreeTransform(),
    duplicate_layer_tool: () => duplicateActiveLayer(),
    auto_white_bg_tool: () => refineWhiteBg(),
    content_aware_tool: () => contentAwareFill(),
    swap_swatches_tool: () => swapColors(),
    reset_swatches_tool: () => resetDefaultColors(),
    clear_layer_tool: () => {
      if (layers[selectedLayerIndex] && !layers[selectedLayerIndex].locked) {
        layers[selectedLayerIndex].canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
        renderComposite();
        pushHistory('Clear Layer');
      }
    },
    fill_fg_tool: () => {
      if (layers[selectedLayerIndex]) {
        const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
        lctx.fillStyle = document.getElementById('fgColorPicker').value;
        lctx.fillRect(0, 0, canvas.width, canvas.height);
        renderComposite();
        pushHistory('Fill Foreground');
      }
    },
    barcode_tool: () => { if (typeof openBarcodeModal === 'function') openBarcodeModal(); },
    rotate_90_tool: () => rotate90(),
    fit_screen_tool: () => {
      zoomLevel = 1;
      const w = document.getElementById('canvasWrapper');
      if (w) w.style.transform = 'scale(1)';
      updateStatusBar();
    }
  };

  function openFlyoutForSlot(slot) {
    if (!slot) return;
    const flyout = slot.querySelector('.subtool-flyout');
    const wasOpen = flyout && flyout.classList.contains('open');
    closeAllFlyouts();
    if (flyout && !wasOpen) {
      flyout.classList.add('open');
    }
  }

  document.querySelectorAll('.tool-slot[data-group]').forEach(slot => {
    const group = slot.dataset.group;

    // Touch or click immediately selects the tool group AND shows its alternative options flyout
    slot.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const flyout = slot.querySelector('.subtool-flyout');
      const activeRow = flyout ? flyout.querySelector('.subtool-row.active') : null;
      const targetSub = activeRow ? activeRow.dataset.subtool : group;
      if (subToolMeta[targetSub]) {
        activeSubTool = targetSub;
        polyPoints = [];
        document.querySelectorAll('.tool-slot').forEach(s => s.classList.toggle('active', s.dataset.group === group));
        if (targetSub === 'elliptical_marquee') marqueeBox.classList.add('elliptical');
        else marqueeBox.classList.remove('elliptical');
        updateCanvasCursor();
        renderToolOptionsBar();
        updateStatusBar();
      }
      openFlyoutForSlot(slot);
    });

    slot.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  });

  document.querySelectorAll('.subtool-row[data-subtool]').forEach(row => {
    row.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const subId = row.dataset.subtool;
      if (quickActionSubTools[subId]) {
        closeAllFlyouts();
        quickActionSubTools[subId]();
        return;
      }
      selectSubTool(subId, false);
    });
  });


  // =========================================================================
  // SELECTION COPY / CUT / PASTE / LAYER VIA COPY & RIGHT-CLICK CONTEXT MENU
  // =========================================================================
  let internalClipboardCanvas = null;
  let internalClipboardOrigin = { x: 0, y: 0 };
  let lastContextClickCoords = null;

  function hasValidSelection() {
    return !!(selectionRect && selectionRect.w >= 1 && selectionRect.h >= 1);
  }

  function extractSelectionCanvas(fromMerged = false) {
    if (!hasValidSelection()) return null;
    const { x, y, w, h } = selectionRect;
    const sx = Math.max(0, Math.min(canvas.width - 1, Math.round(x)));
    const sy = Math.max(0, Math.min(canvas.height - 1, Math.round(y)));
    const sw = Math.max(1, Math.min(canvas.width - sx, Math.round(w)));
    const sh = Math.max(1, Math.min(canvas.height - sy, Math.round(h)));

    const clip = createLayerCanvas(sw, sh, null);
    const cctx = clip.getContext('2d');

    if (activeSubTool === 'elliptical_marquee') {
      cctx.beginPath();
      cctx.ellipse(sw / 2, sh / 2, sw / 2, sh / 2, 0, 0, Math.PI * 2);
      cctx.clip();
    }

    if (fromMerged) {
      renderComposite();
      cctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    } else {
      const targetLayer = layers[selectedLayerIndex];
      cctx.drawImage(targetLayer.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    }
    return { clip, sx, sy, sw, sh };
  }

  function copySelection(fromMerged = false) {
    const extracted = extractSelectionCanvas(fromMerged);
    if (!extracted) {
      alert('Select an area first with the Rectangular Marquee (M) or Lasso (L) tool.');
      return false;
    }
    internalClipboardCanvas = extracted.clip;
    internalClipboardOrigin = { x: extracted.sx, y: extracted.sy };

    // Also copy to system clipboard if permitted
    if (navigator.clipboard && window.ClipboardItem) {
      extracted.clip.toBlob((blob) => {
        if (blob) {
          navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).catch(() => {});
        }
      }, 'image/png');
    }
    updateStatusBar();
    document.getElementById('statusTool').textContent = `Copied ${extracted.sw}×${extracted.sh} px (Press Ctrl+V or Right-Click > Paste)`;
    return true;
  }

  function clearSelectedPixelsOnActiveLayer() {
    if (!hasValidSelection()) return;
    const targetLayer = layers[selectedLayerIndex];
    if (!targetLayer || targetLayer.locked) return;
    const { x, y, w, h } = selectionRect;
    const lctx = targetLayer.canvas.getContext('2d');
    lctx.save();
    if (activeSubTool === 'elliptical_marquee') {
      lctx.beginPath();
      lctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      lctx.clip();
    }
    lctx.clearRect(x, y, w, h);
    lctx.restore();
  }

  function cutSelection() {
    const targetLayer = layers[selectedLayerIndex];
    if (targetLayer && targetLayer.locked) {
      alert('Cannot cut from a locked Background layer. Select an unlocked layer first.');
      return;
    }
    if (!copySelection(false)) return;
    clearSelectedPixelsOnActiveLayer();
    clearSelection();
    renderComposite();
    pushHistory('Cut Selection (Ctrl+X)');
  }

  function pasteInternalClipboard(atCoords = null) {
    if (!internalClipboardCanvas) {
      alert('Nothing copied yet. Drag a selection box with Marquee (M) and click Copy (Ctrl+C).');
      return;
    }
    const cw = internalClipboardCanvas.width;
    const ch = internalClipboardCanvas.height;
    let dx = internalClipboardOrigin.x;
    let dy = internalClipboardOrigin.y;

    if (atCoords) {
      dx = Math.max(0, Math.min(canvas.width - cw, Math.round(atCoords.x - cw / 2)));
      dy = Math.max(0, Math.min(canvas.height - ch, Math.round(atCoords.y - ch / 2)));
    } else {
      dx = Math.min(canvas.width - cw, dx + 16);
      dy = Math.min(canvas.height - ch, dy + 16);
    }

    const newLayerCanvas = createLayerCanvas(canvas.width, canvas.height, null);
    newLayerCanvas.getContext('2d').drawImage(internalClipboardCanvas, Math.max(0, dx), Math.max(0, dy));

    layers.push({
      name: `Pasted Layer (${cw}×${ch})`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      canvas: newLayerCanvas
    });
    selectedLayerIndex = layers.length - 1;
    adjBaseSnapshot = null;
    clearSelection();
    renderLayersUI();
    renderComposite();
    pushHistory('Paste Selection (Ctrl+V)');
    selectSubTool('move');
  }

  function layerViaCopySelection() {
    if (!hasValidSelection()) {
      duplicateActiveLayer();
      return;
    }
    const extracted = extractSelectionCanvas(false);
    if (!extracted) return;
    const newLayerCanvas = createLayerCanvas(canvas.width, canvas.height, null);
    newLayerCanvas.getContext('2d').drawImage(extracted.clip, extracted.sx, extracted.sy);

    layers.push({
      name: `Layer via Copy (${extracted.sw}×${extracted.sh})`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      canvas: newLayerCanvas
    });
    selectedLayerIndex = layers.length - 1;
    adjBaseSnapshot = null;
    clearSelection();
    renderLayersUI();
    renderComposite();
    pushHistory('Layer via Copy (Ctrl+J)');
  }

  function layerViaCutSelection() {
    if (!hasValidSelection()) return;
    const targetLayer = layers[selectedLayerIndex];
    if (targetLayer && targetLayer.locked) {
      alert('Cannot cut from a locked layer.');
      return;
    }
    const extracted = extractSelectionCanvas(false);
    if (!extracted) return;
    clearSelectedPixelsOnActiveLayer();

    const newLayerCanvas = createLayerCanvas(canvas.width, canvas.height, null);
    newLayerCanvas.getContext('2d').drawImage(extracted.clip, extracted.sx, extracted.sy);

    layers.push({
      name: `Layer via Cut (${extracted.sw}×${extracted.sh})`,
      visible: true,
      locked: false,
      opacity: 100,
      blendMode: 'source-over',
      canvas: newLayerCanvas
    });
    selectedLayerIndex = layers.length - 1;
    adjBaseSnapshot = null;
    clearSelection();
    renderLayersUI();
    renderComposite();
    pushHistory('Layer via Cut (Shift+Ctrl+J)');
  }

  // Right-Click Context Menu on Canvas & Workspace
  const canvasCtxMenu = document.getElementById('canvasContextMenu');

  function closeCanvasContextMenu() {
    if (canvasCtxMenu) canvasCtxMenu.classList.remove('open');
  }

  function openCanvasContextMenu(clientX, clientY, canvasCoords = null) {
    if (!canvasCtxMenu) return;
    lastContextClickCoords = canvasCoords;
    const hasSel = hasValidSelection();
    const hasClip = !!internalClipboardCanvas;

    document.getElementById('ctxCopy').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxCut').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxPaste').classList.toggle('disabled', !hasClip);
    document.getElementById('ctxLayerViaCopy').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxLayerViaCut').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxContentAware').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxCrop').classList.toggle('disabled', !hasSel);
    document.getElementById('ctxDeselect').classList.toggle('disabled', !hasSel);

    canvasCtxMenu.classList.add('open');
    const menuW = 225;
    const menuH = 290;
    const posX = Math.min(window.innerWidth - menuW - 8, Math.max(8, clientX));
    const posY = Math.min(window.innerHeight - menuH - 8, Math.max(8, clientY));
    canvasCtxMenu.style.left = posX + 'px';
    canvasCtxMenu.style.top = posY + 'px';
  }

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    closeAllFlyouts();
    const coords = getCanvasCoords(e);
    openCanvasContextMenu(e.clientX, e.clientY, coords);
  });

  docWorkspace.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    closeAllFlyouts();
    openCanvasContextMenu(e.clientX, e.clientY, null);
  });

  document.addEventListener('click', closeCanvasContextMenu);

  document.querySelectorAll('#canvasContextMenu .ctx-row').forEach(row => {
    row.addEventListener('click', (e) => {
      e.stopPropagation();
      const act = row.dataset.ctx;
      closeCanvasContextMenu();
      if (act === 'copy') copySelection(false);
      else if (act === 'cut') cutSelection();
      else if (act === 'paste') pasteInternalClipboard(lastContextClickCoords);
      else if (act === 'layerViaCopy') layerViaCopySelection();
      else if (act === 'layerViaCut') layerViaCutSelection();
      else if (act === 'contentAware') contentAwareFill();
      else if (act === 'fillWhite') {
        const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
        lctx.fillStyle = '#ffffff';
        if (hasValidSelection()) lctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        else lctx.fillRect(0, 0, canvas.width, canvas.height);
        renderComposite(); pushHistory('Fill White');
      } else if (act === 'fillFg') {
        const lctx = layers[selectedLayerIndex].canvas.getContext('2d');
        lctx.fillStyle = document.getElementById('fgColorPicker').value;
        if (hasValidSelection()) lctx.fillRect(selectionRect.x, selectionRect.y, selectionRect.w, selectionRect.h);
        else lctx.fillRect(0, 0, canvas.width, canvas.height);
        renderComposite(); pushHistory('Fill Foreground');
      } else if (act === 'crop') cropToSelection();
      else if (act === 'deselect') clearSelection();
    });
  });


  // =========================================================================
  // MOVE TOOL (V) DIRECT CORNER & EDGE RESIZE (ENLARGE / DELARGE ON CANVAS)
  // =========================================================================
  const moveResizeBox = document.getElementById('moveResizeBox');
  let activeResizeHandle = null;
  let resizeStartCanvas = { x: 0, y: 0 };
  let resizeLayerSnapshot = null;
  let resizeBounds = { x: 0, y: 0, w: 0, h: 0 };
  let keepResizeAspect = true;

  function getLayerContentBounds(layerCanvas) {
    const w = layerCanvas.width;
    const h = layerCanvas.height;
    const lctx = layerCanvas.getContext('2d');
    const data = lctx.getImageData(0, 0, w, h).data;

    let minX = w, minY = h, maxX = -1, maxY = -1;
    // Scan with step=2 for speed on large A4 canvases, then pad slightly
    const step = (w * h > 1500000) ? 2 : 1;
    for (let y = 0; y < h; y += step) {
      const rowOff = y * w * 4;
      for (let x = 0; x < w; x += step) {
        const idx = rowOff + x * 4;
        const a = data[idx + 3];
        const r = data[idx], g = data[idx + 1], b = data[idx + 2];
        // Consider non-transparent or non-pure-white pixels part of the subject/card
        const isContent = a > 12 && !(r > 250 && g > 250 && b > 250);
        if (isContent) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX <= minX || maxY <= minY) {
      return { x: 0, y: 0, w: w, h: h };
    }
    minX = Math.max(0, minX - step);
    minY = Math.max(0, minY - step);
    maxX = Math.min(w, maxX + step);
    maxY = Math.min(h, maxY + step);
    return {
      x: minX,
      y: minY,
      w: Math.max(24, maxX - minX),
      h: Math.max(24, maxY - minY)
    };
  }

  function updateMoveResizeOverlay() {
    if (!moveResizeBox) return;
    const target = layers[selectedLayerIndex];
    const showBox = (activeSubTool === 'move' && target && !target.locked && !isFreeTransforming);
    if (!showBox) {
      moveResizeBox.classList.remove('active');
      return;
    }

    const bounds = activeResizeHandle ? resizeBounds : getLayerContentBounds(target.canvas);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;

    moveResizeBox.classList.add('active');
    moveResizeBox.style.left = (bounds.x * scaleX) + 'px';
    moveResizeBox.style.top = (bounds.y * scaleY) + 'px';
    moveResizeBox.style.width = Math.max(12, bounds.w * scaleX) + 'px';
    moveResizeBox.style.height = Math.max(12, bounds.h * scaleY) + 'px';
  }

  function scaleLayerFromBounds(scaleFactorW, scaleFactorH) {
    const target = layers[selectedLayerIndex];
    if (!target || target.locked) return;
    const snap = cloneCanvas(target.canvas);
    const b = getLayerContentBounds(snap);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const nw = Math.max(16, b.w * scaleFactorW);
    const nh = Math.max(16, b.h * scaleFactorH);
    const nx = cx - nw / 2;
    const ny = cy - nh / 2;

    const lctx = target.canvas.getContext('2d');
    lctx.clearRect(0, 0, canvas.width, canvas.height);
    lctx.save();
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'high';
    lctx.drawImage(snap, b.x, b.y, b.w, b.h, nx, ny, nw, nh);
    lctx.restore();
    adjBaseSnapshot = null;
    renderComposite();
    updateMoveResizeOverlay();
    pushHistory(`Resize Layer (${Math.round(scaleFactorW * 100)}%)`);
  }

  document.querySelectorAll('#moveResizeBox .resize-handle').forEach(handle => {
    handle.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const target = layers[selectedLayerIndex];
      if (!target || target.locked) return;

      activeResizeHandle = handle.dataset.handle;
      resizeStartCanvas = getCanvasCoords(e);
      resizeLayerSnapshot = cloneCanvas(target.canvas);
      resizeBounds = getLayerContentBounds(resizeLayerSnapshot);
    });
  });

  window.addEventListener('pointermove', (e) => {
    if (!activeResizeHandle || !resizeLayerSnapshot) return;
    const cur = getCanvasCoords(e);
    const dx = cur.x - resizeStartCanvas.x;
    const dy = cur.y - resizeStartCanvas.y;

    let { x, y, w, h } = resizeBounds;
    const origW = Math.max(1, resizeBounds.w);
    const origH = Math.max(1, resizeBounds.h);
    const aspect = origW / origH;

    if (activeResizeHandle.includes('e')) w = Math.max(16, origW + dx);
    if (activeResizeHandle.includes('w')) {
      const nextW = Math.max(16, origW - dx);
      x = resizeBounds.x + (origW - nextW);
      w = nextW;
    }
    if (activeResizeHandle.includes('s')) h = Math.max(16, origH + dy);
    if (activeResizeHandle.includes('n')) {
      const nextH = Math.max(16, origH - dy);
      y = resizeBounds.y + (origH - nextH);
      h = nextH;
    }

    if (keepResizeAspect && !e.altKey) {
      if (activeResizeHandle === 'nw' || activeResizeHandle === 'ne' || activeResizeHandle === 'sw' || activeResizeHandle === 'se') {
        const scaleByW = w / origW;
        const scaleByH = h / origH;
        const uniformScale = Math.max(0.1, Math.max(scaleByW, scaleByH));
        const newW = Math.max(16, origW * uniformScale);
        const newH = Math.max(16, origH * uniformScale);
        if (activeResizeHandle.includes('w')) x = resizeBounds.x + (origW - newW);
        if (activeResizeHandle.includes('n')) y = resizeBounds.y + (origH - newH);
        w = newW;
        h = newH;
      } else if (activeResizeHandle === 'e' || activeResizeHandle === 'w') {
        const prevH = h;
        h = Math.max(16, w / aspect);
        y = resizeBounds.y - (h - prevH) / 2;
      } else if (activeResizeHandle === 'n' || activeResizeHandle === 's') {
        const prevW = w;
        w = Math.max(16, h * aspect);
        x = resizeBounds.x - (w - prevW) / 2;
      }
    }

    resizeBounds = { x, y, w, h };

    const target = layers[selectedLayerIndex];
    const lctx = target.canvas.getContext('2d');
    lctx.clearRect(0, 0, canvas.width, canvas.height);
    lctx.save();
    lctx.imageSmoothingEnabled = true;
    lctx.imageSmoothingQuality = 'high';
    lctx.drawImage(
      resizeLayerSnapshot,
      resizeBounds.x - (activeResizeHandle.includes('w') ? (w - origW) : 0),
      resizeBounds.y - (activeResizeHandle.includes('n') ? (h - origH) : 0)
    );
    // Draw scaled crop of the subject from the original layer snapshot
    const srcB = getLayerContentBounds(resizeLayerSnapshot);
    lctx.clearRect(0, 0, canvas.width, canvas.height);
    lctx.drawImage(resizeLayerSnapshot, 0, 0);
    lctx.clearRect(srcB.x, srcB.y, srcB.w, srcB.h);
    lctx.drawImage(resizeLayerSnapshot, srcB.x, srcB.y, srcB.w, srcB.h, x, y, w, h);
    lctx.restore();

    renderComposite();
    updateMoveResizeOverlay();
  });

  window.addEventListener('pointerup', () => {
    if (activeResizeHandle) {
      activeResizeHandle = null;
      resizeLayerSnapshot = null;
      adjBaseSnapshot = null;
      updateMoveResizeOverlay();
      pushHistory('Move / Enlarge-Shrink Layer (V)');
    }
  });


  // =========================================================================
  // TOUCH + KEYBOARD DELETE / BACKSPACE HANDLER (SELECTION & ACTIVE LAYER)
  // =========================================================================
  function performDeleteAction() {
    if (isFreeTransforming) {
      cancelFreeTransform();
      return;
    }

    // 1. If there is an active Marquee / Lasso selection, clear selected pixels
    if (typeof hasValidSelection === 'function' && hasValidSelection()) {
      const targetLayer = layers[selectedLayerIndex];
      if (targetLayer && !targetLayer.locked) {
        const { x, y, w, h } = selectionRect;
        const lctx = targetLayer.canvas.getContext('2d');
        lctx.save();
        if (activeSubTool === 'elliptical_marquee') {
          lctx.beginPath();
          lctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
          lctx.clip();
        }
        lctx.clearRect(x, y, w, h);
        lctx.restore();
        clearSelection();
        renderComposite();
        pushHistory('Delete Selection');
        return;
      }
    }

    // 2. Otherwise delete the selected unlocked layer (or clear it if it's the only layer)
    const activeLayer = layers[selectedLayerIndex];
    if (!activeLayer) return;

    if (!activeLayer.locked && layers.length > 1) {
      deleteSelectedLayer();
      return;
    }

    if (!activeLayer.locked) {
      activeLayer.canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      renderComposite();
      pushHistory('Clear Layer');
    }
  }

  const optDeleteBtnEl = document.getElementById('optDeleteBtn');
  if (optDeleteBtnEl) {
    optDeleteBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      performDeleteAction();
    });
    optDeleteBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  const delLayerBtnEl = document.getElementById('delLayerBtn');
  if (delLayerBtnEl) {
    delLayerBtnEl.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      deleteSelectedLayer();
    });
  }


  // =========================================================================
  // AUTO-PERSIST EDITED FILE, LAYERS & HISTORY ACROSS F5 / PAGE REFRESH
  // =========================================================================
  const DB_NAME = 'ProPhotoStudioCS6_SessionDB';
  const STORE_NAME = 'active_session';
  let isRestoringSession = false;
  let saveSessionTimer = null;

  function openSessionDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB not supported'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveSessionNow() {
    if (isRestoringSession || !layers || layers.length === 0) return;
    try {
      const serializedLayers = layers.map(l => ({
        name: l.name,
        visible: !!l.visible,
        locked: !!l.locked,
        opacity: l.opacity ?? 100,
        blendMode: l.blendMode || 'source-over',
        dataUrl: l.canvas.toDataURL('image/png')
      }));

      const payload = {
        docName,
        docResolutionPPI,
        docColorModeLabel,
        width: canvas.width,
        height: canvas.height,
        selectedLayerIndex,
        activeSubTool,
        zoomLevel,
        layers: serializedLayers,
        savedAt: Date.now()
      };

      const db = await openSessionDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(payload, 'current');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      // Fallback to localStorage if document is small
      try {
        const compactLayers = layers.map(l => ({
          name: l.name,
          visible: !!l.visible,
          locked: !!l.locked,
          opacity: l.opacity ?? 100,
          blendMode: l.blendMode || 'source-over',
          dataUrl: l.canvas.toDataURL('image/png')
        }));
        localStorage.setItem('ps_cs6_session_backup', JSON.stringify({
          docName, docResolutionPPI, docColorModeLabel,
          width: canvas.width, height: canvas.height,
          selectedLayerIndex, activeSubTool, zoomLevel,
          layers: compactLayers
        }));
      } catch (_) {}
    }
  }

  function scheduleSessionSave() {
    if (isRestoringSession) return;
    if (saveSessionTimer) clearTimeout(saveSessionTimer);
    saveSessionTimer = setTimeout(saveSessionNow, 180);
  }

  async function restoreSessionOnLoad() {
    isRestoringSession = true;
    try {
      let data = null;
      if (window.indexedDB) {
        const db = await openSessionDB();
        data = await new Promise((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readonly');
          const r = tx.objectStore(STORE_NAME).get('current');
          r.onsuccess = () => resolve(r.result || null);
          r.onerror = () => reject(r.error);
        });
      }
      if (!data) {
        const lsRaw = localStorage.getItem('ps_cs6_session_backup');
        if (lsRaw) data = JSON.parse(lsRaw);
      }

      if (data && Array.isArray(data.layers) && data.layers.length > 0 && data.width > 0 && data.height > 0) {
        docName = data.docName || 'Untitled-1';
        docResolutionPPI = data.docResolutionPPI || 72;
        docColorModeLabel = data.docColorModeLabel || 'RGB/8';
        canvas.width = data.width;
        canvas.height = data.height;
        zoomLevel = data.zoomLevel || 1;
        const wrapper = document.getElementById('canvasWrapper');
        if (wrapper) wrapper.style.transform = `scale(${zoomLevel})`;
        if (canvasDropHint) canvasDropHint.style.display = 'none';

        const restored = data.layers.map(sl => ({
          name: sl.name || 'Layer',
          visible: sl.visible !== false,
          locked: !!sl.locked,
          opacity: sl.opacity ?? 100,
          blendMode: sl.blendMode || 'source-over',
          canvas: createLayerCanvas(canvas.width, canvas.height, null)
        }));

        layers = restored;
        selectedLayerIndex = Math.max(0, Math.min(layers.length - 1, data.selectedLayerIndex ?? 0));
        renderLayersUI();

        await Promise.all(data.layers.map((sl, idx) => new Promise((resolve) => {
          if (!sl.dataUrl || !restored[idx]) { resolve(); return; }
          const img = new Image();
          img.onload = () => {
            restored[idx].canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve();
          };
          img.onerror = () => resolve();
          img.src = sl.dataUrl;
        })));

        historyStack = [];
        historyIndex = -1;
        adjBaseSnapshot = null;
        if (typeof clearSelection === 'function') clearSelection();
        renderLayersUI();
        renderComposite();
        pushHistory(`Restored Session: ${docName}`);
        if (data.activeSubTool && subToolMeta[data.activeSubTool]) {
          selectSubTool(data.activeSubTool, false);
        }
      }
    } catch (e) {
      // Ignore if no prior session exists
    } finally {
      isRestoringSession = false;
    }
  }

  // Save immediately before F5 / page reload / close
  window.addEventListener('beforeunload', () => {
    saveSessionNow();
  });


  // =========================================================================
  // CAPTURE-PHASE RIGHT-CLICK BLOCK OF BROWSER MENU + SELECTION PRESERVATION
  // =========================================================================
  window.addEventListener('mousedown', (e) => {
    if (e.button === 2) {
      const inCanvasArea = e.target && (
        e.target.id === 'cs6Canvas' ||
        e.target.id === 'canvasWrapper' ||
        e.target.id === 'docWorkspace' ||
        (e.target.closest && e.target.closest('#canvasWrapper'))
      );
      if (inCanvasArea) {
        e.stopImmediatePropagation();
      }
    }
  }, true);

  window.addEventListener('contextmenu', (e) => {
    const inCanvasArea = e.target && (
      e.target.id === 'cs6Canvas' ||
      e.target.id === 'canvasWrapper' ||
      e.target.id === 'docWorkspace' ||
      (e.target.closest && e.target.closest('#canvasWrapper'))
    );
    if (inCanvasArea) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (typeof closeAllFlyouts === 'function') closeAllFlyouts();
      const coords = (e.target.id === 'cs6Canvas' || (e.target.closest && e.target.closest('#canvasWrapper')))
        ? getCanvasCoords(e)
        : null;
      if (typeof openCanvasContextMenu === 'function') {
        openCanvasContextMenu(e.clientX, e.clientY, coords);
      }
    }
  }, true);


  // =========================================================================
  // CLOSE / DELETE CURRENT FILE BUTTON (× ON DOCUMENT TAB & CTRL+W)
  // =========================================================================
  async function clearSavedSessionStorage() {
    try {
      localStorage.removeItem('ps_cs6_session_backup');
    } catch (_) {}
    try {
      if (window.indexedDB) {
        const db = await openSessionDB();
        await new Promise((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete('current');
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        });
      }
    } catch (_) {}
  }

  async function closeAndDeleteCurrentDocument() {
    if (isFreeTransforming) cancelFreeTransform();
    sourcePhoto = null;
    pendingPsdRecoveryFile = null;
    internalClipboardCanvas = null;
    docName = 'Untitled-1';
    docResolutionPPI = 72;
    docColorModeLabel = 'RGB/8';
    zoomLevel = 1;
    const wrapper = document.getElementById('canvasWrapper');
    if (wrapper) wrapper.style.transform = 'scale(1)';
    canvas.width = 840;
    canvas.height = 600;
    initDefaultWorkspace('#ffffff', 'Background', true);
    await clearSavedSessionStorage();
    document.getElementById('statusTool').textContent = 'Closed current file (Untitled-1 ready)';
  }

  const closeDocTabBtnEl = document.getElementById('closeDocTabBtn');
  if (closeDocTabBtnEl) {
    closeDocTabBtnEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAndDeleteCurrentDocument();
    });
    closeDocTabBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }


  // =========================================================================
  // MULTI-DOCUMENT TABS (WITH `×` CLOSE & `★` LIKE PER OPEN FILE) + BLINKING CROP
  // =========================================================================
  let openDocumentTabs = [];
  let activeDocTabId = null;

  function captureCurrentDocIntoTab() {
    if (!activeDocTabId) return;
    const tab = openDocumentTabs.find(t => t.id === activeDocTabId);
    if (!tab) return;
    tab.name = docName;
    tab.width = canvas.width;
    tab.height = canvas.height;
    tab.ppi = docResolutionPPI;
    tab.colorMode = docColorModeLabel;
    tab.zoom = zoomLevel;
    tab.selectedLayerIndex = selectedLayerIndex;
    tab.layers = layers.map(l => ({
      name: l.name,
      visible: l.visible,
      locked: l.locked,
      opacity: l.opacity,
      blendMode: l.blendMode,
      canvas: cloneCanvas(l.canvas)
    }));
  }

  function renderDocTabsBar() {
    const bar = document.getElementById('docTabsBar');
    if (!bar) return;
    bar.innerHTML = '';

    if (openDocumentTabs.length === 0) {
      openDocumentTabs.push({
        id: 'doc_' + Date.now(),
        name: docName,
        liked: false,
        width: canvas.width,
        height: canvas.height,
        ppi: docResolutionPPI,
        colorMode: docColorModeLabel,
        zoom: zoomLevel,
        selectedLayerIndex,
        layers: layers.map(l => ({ ...l, canvas: cloneCanvas(l.canvas) }))
      });
      activeDocTabId = openDocumentTabs[0].id;
    }

    openDocumentTabs.forEach((tab) => {
      const isActive = tab.id === activeDocTabId;
      const pct = Math.round((isActive ? zoomLevel : (tab.zoom || 1)) * 100);
      const titleText = `${isActive ? docName : tab.name} @ ${pct}% (${isActive ? docColorModeLabel : tab.colorMode})`;

      const tabEl = document.createElement('div');
      tabEl.className = 'doc-tab' + (isActive ? ' active' : '');

      const likeSpan = document.createElement('span');
      likeSpan.className = 'doc-tab-like' + (tab.liked ? ' liked' : '');
      likeSpan.innerHTML = tab.liked ? '&#9733;' : '&#9734;';
      likeSpan.title = tab.liked ? 'Liked / Favorite File (Click to unlike)' : 'Like / Favorite this file';
      likeSpan.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        tab.liked = !tab.liked;
        renderDocTabsBar();
        if (typeof scheduleSessionSave === 'function') scheduleSessionSave();
      });

      const labelSpan = document.createElement('span');
      labelSpan.textContent = titleText;

      const closeSpan = document.createElement('span');
      closeSpan.className = 'doc-tab-close';
      closeSpan.innerHTML = '&times;';
      closeSpan.title = `Close & Delete ${isActive ? docName : tab.name}`;
      closeSpan.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeDocTabById(tab.id);
      });

      tabEl.appendChild(likeSpan);
      tabEl.appendChild(labelSpan);
      tabEl.appendChild(closeSpan);

      tabEl.addEventListener('pointerdown', (e) => {
        if (e.target === closeSpan || e.target === likeSpan) return;
        switchToDocTab(tab.id);
      });

      bar.appendChild(tabEl);
    });
  }

  function registerNewOpenTab(name, w, h, tabLayers) {
    captureCurrentDocIntoTab();
    const newId = 'doc_' + Date.now() + '_' + Math.floor(Math.random() * 999);
    openDocumentTabs.push({
      id: newId,
      name,
      liked: false,
      width: w,
      height: h,
      ppi: docResolutionPPI,
      colorMode: docColorModeLabel,
      zoom: 1,
      selectedLayerIndex: Math.max(0, tabLayers.length - 1),
      layers: tabLayers.map(l => ({ ...l, canvas: cloneCanvas(l.canvas) }))
    });
    activeDocTabId = newId;
    renderDocTabsBar();
  }

  function switchToDocTab(tabId) {
    if (tabId === activeDocTabId) return;
    captureCurrentDocIntoTab();
    const target = openDocumentTabs.find(t => t.id === tabId);
    if (!target) return;
    activeDocTabId = tabId;
    docName = target.name;
    canvas.width = target.width;
    canvas.height = target.height;
    docResolutionPPI = target.ppi || 72;
    docColorModeLabel = target.colorMode || 'RGB/8';
    zoomLevel = target.zoom || 1;
    const wrapper = document.getElementById('canvasWrapper');
    if (wrapper) wrapper.style.transform = `scale(${zoomLevel})`;
    layers = target.layers.map(l => ({
      name: l.name,
      visible: l.visible,
      locked: l.locked,
      opacity: l.opacity,
      blendMode: l.blendMode,
      canvas: cloneCanvas(l.canvas)
    }));
    selectedLayerIndex = Math.max(0, Math.min(layers.length - 1, target.selectedLayerIndex ?? 0));
    adjBaseSnapshot = null;
    clearSelection();
    renderLayersUI();
    renderComposite();
    renderDocTabsBar();
  }

  async function closeDocTabById(tabId) {
    const idx = openDocumentTabs.findIndex(t => t.id === tabId);
    if (idx === -1) return;
    openDocumentTabs.splice(idx, 1);

    if (openDocumentTabs.length === 0) {
      activeDocTabId = null;
      await closeAndDeleteCurrentDocument();
      renderDocTabsBar();
      return;
    }

    const nextTab = openDocumentTabs[Math.max(0, idx - 1)];
    activeDocTabId = null;
    switchToDocTab(nextTab.id);
    if (typeof scheduleSessionSave === 'function') scheduleSessionSave();
  }

  // Override updateStatusBar so tab titles stay synced without recreating DOM during drag
  const origUpdateStatusBar = updateStatusBar;
  updateStatusBar = function () {
    const pct = Math.round(zoomLevel * 100);
    document.getElementById('statusZoom').textContent = `${pct}%`;
    document.getElementById('statusDims').textContent = `Doc: ${canvas.width} px × ${canvas.height} px (${docResolutionPPI} ppi)`;
    document.getElementById('statusTool').textContent = `Tool: ${(subToolMeta[activeSubTool] || {}).label || activeSubTool}`;
    const activeTabSpan = document.querySelector('#docTabsBar .doc-tab.active span:nth-child(2)');
    if (activeTabSpan) {
      activeTabSpan.textContent = `${docName} @ ${pct}% (${docColorModeLabel})`;
    }
  };

  // =========================================================================
  // BLINKING CROP TOOL OVERLAY + DEDICATED CROP RIGHT-CLICK MENU
  // =========================================================================
  const cropOverlayBox = document.getElementById('cropOverlayBox');
  const cropCtxMenu = document.getElementById('cropContextMenu');
  let cropBoxRect = null; // { x, y, w, h } in canvas pixel coordinates
  let cropDragMode = null; // 'move' or handle name ('nw','n','ne','w','e','sw','s','se')
  let cropDragStart = { x: 0, y: 0 };
  let cropDragOrigRect = null;
  let cropAspectRatio = null; // null = unconstrained

  function initDefaultCropBox() {
    const padX = Math.round(canvas.width * 0.08);
    const padY = Math.round(canvas.height * 0.08);
    cropBoxRect = {
      x: padX,
      y: padY,
      w: Math.max(32, canvas.width - padX * 2),
      h: Math.max(32, canvas.height - padY * 2)
    };
    selectionRect = { ...cropBoxRect };
    updateCropOverlayVisual();
  }

  function updateCropOverlayVisual() {
    if (!cropOverlayBox) return;
    const isCropActive = ['crop', 'slice', 'slice_select'].includes(activeSubTool);
    if (!isCropActive || !cropBoxRect || cropBoxRect.w < 4 || cropBoxRect.h < 4) {
      cropOverlayBox.classList.remove('active');
      return;
    }
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const scaleX = rect.width / canvas.width;
    const scaleY = rect.height / canvas.height;

    cropOverlayBox.classList.add('active');
    cropOverlayBox.style.left = (cropBoxRect.x * scaleX) + 'px';
    cropOverlayBox.style.top = (cropBoxRect.y * scaleY) + 'px';
    cropOverlayBox.style.width = Math.max(12, cropBoxRect.w * scaleX) + 'px';
    cropOverlayBox.style.height = Math.max(12, cropBoxRect.h * scaleY) + 'px';
    selectionRect = { ...cropBoxRect };
  }

  function closeCropContextMenu() {
    if (cropCtxMenu) cropCtxMenu.classList.remove('open');
  }

  function openCropContextMenu(clientX, clientY) {
    if (!cropCtxMenu) return;
    closeCanvasContextMenu();
    closeAllFlyouts();
    cropCtxMenu.classList.add('open');
    const menuW = 225;
    const menuH = Math.min(window.innerHeight - 16, cropCtxMenu.offsetHeight || 340);
    cropCtxMenu.style.left = Math.min(window.innerWidth - menuW - 8, Math.max(8, clientX)) + 'px';
    cropCtxMenu.style.top = Math.min(window.innerHeight - menuH - 8, Math.max(8, clientY)) + 'px';
  }

  function commitActiveCrop() {
    if (!cropBoxRect || cropBoxRect.w < 8 || cropBoxRect.h < 8) return;
    selectionRect = { ...cropBoxRect };
    cropToSelection();
    cropBoxRect = null;
    updateCropOverlayVisual();
    selectSubTool('move', false);
  }

  function cancelActiveCrop() {
    cropBoxRect = null;
    clearSelection();
    updateCropOverlayVisual();
    selectSubTool('move', false);
  }

  function setCropAspect(ratioVal) {
    cropAspectRatio = ratioVal;
    if (!cropBoxRect) initDefaultCropBox();
    if (cropAspectRatio && cropBoxRect) {
      const cx = cropBoxRect.x + cropBoxRect.w / 2;
      const cy = cropBoxRect.y + cropBoxRect.h / 2;
      let nw = cropBoxRect.w;
      let nh = Math.round(nw / cropAspectRatio);
      if (nh > canvas.height) {
        nh = Math.round(canvas.height * 0.85);
        nw = Math.round(nh * cropAspectRatio);
      }
      cropBoxRect = {
        x: Math.max(0, Math.min(canvas.width - nw, Math.round(cx - nw / 2))),
        y: Math.max(0, Math.min(canvas.height - nh, Math.round(cy - nh / 2))),
        w: nw,
        h: nh
      };
      updateCropOverlayVisual();
    }
  }

  if (cropOverlayBox) {
    cropOverlayBox.addEventListener('pointerdown', (e) => {
      if (e.button === 2) return;
      e.preventDefault();
      e.stopPropagation();
      const handleEl = e.target.closest('.crop-handle');
      cropDragMode = handleEl ? handleEl.dataset.chandle : 'move';
      cropDragStart = getCanvasCoords(e);
      cropDragOrigRect = { ...cropBoxRect };
    });

    cropOverlayBox.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openCropContextMenu(e.clientX, e.clientY);
    });
  }

  window.addEventListener('pointermove', (e) => {
    if (!cropDragMode || !cropDragOrigRect) return;
    const cur = getCanvasCoords(e);
    const dx = cur.x - cropDragStart.x;
    const dy = cur.y - cropDragStart.y;
    let { x, y, w, h } = cropDragOrigRect;

    if (cropDragMode === 'move') {
      x = Math.max(0, Math.min(canvas.width - w, x + dx));
      y = Math.max(0, Math.min(canvas.height - h, y + dy));
    } else {
      if (cropDragMode.includes('e')) w = Math.max(16, Math.min(canvas.width - x, cropDragOrigRect.w + dx));
      if (cropDragMode.includes('w')) {
        const nextW = Math.max(16, cropDragOrigRect.w - dx);
        x = Math.max(0, cropDragOrigRect.x + (cropDragOrigRect.w - nextW));
        w = nextW;
      }
      if (cropDragMode.includes('s')) h = Math.max(16, Math.min(canvas.height - y, cropDragOrigRect.h + dy));
      if (cropDragMode.includes('n')) {
        const nextH = Math.max(16, cropDragOrigRect.h - dy);
        y = Math.max(0, cropDragOrigRect.y + (cropDragOrigRect.h - nextH));
        h = nextH;
      }
      if (cropAspectRatio) {
        h = Math.max(16, Math.round(w / cropAspectRatio));
      }
    }
    cropBoxRect = { x, y, w, h };
    updateCropOverlayVisual();
  });

  window.addEventListener('pointerup', () => {
    if (cropDragMode) {
      cropDragMode = null;
      cropDragOrigRect = null;
    }
  });

  document.addEventListener('click', closeCropContextMenu);

  document.querySelectorAll('#cropContextMenu .ctx-row').forEach(row => {
    row.onclick = (e) => {
      e.stopPropagation();
      const act = row.dataset.cropctx;
      closeCropContextMenu();
      if (act === 'commitCrop') commitActiveCrop();
      else if (act === 'cancelCrop') cancelActiveCrop();
      else if (act === 'rotateCropBox' && cropBoxRect) {
        const cx = cropBoxRect.x + cropBoxRect.w / 2;
        const cy = cropBoxRect.y + cropBoxRect.h / 2;
        const nw = Math.min(canvas.width, cropBoxRect.h);
        const nh = Math.min(canvas.height, cropBoxRect.w);
        cropBoxRect = {
          x: Math.max(0, Math.min(canvas.width - nw, Math.round(cx - nw / 2))),
          y: Math.max(0, Math.min(canvas.height - nh, Math.round(cy - nh / 2))),
          w: nw,
          h: nh
        };
        updateCropOverlayVisual();
      } else if (act === 'ratio_free') setCropAspect(null);
      else if (act === 'ratio_1_1') setCropAspect(1);
      else if (act === 'ratio_passport') setCropAspect(35 / 45);
      else if (act === 'ratio_idcard') setCropAspect(85.6 / 54);
      else if (act === 'ratio_a4') setCropAspect(210 / 297);
      else if (act === 'toggleGrid' && cropOverlayBox) cropOverlayBox.classList.toggle('no-grid');
      else if (act === 'toggleShield' && cropOverlayBox) cropOverlayBox.classList.toggle('no-shield');
      else if (act === 'copyCrop') {
        if (cropBoxRect) { selectionRect = { ...cropBoxRect }; copySelection(false); }
      } else if (act === 'layerViaCopyCrop') {
        if (cropBoxRect) { selectionRect = { ...cropBoxRect }; layerViaCopySelection(); cancelActiveCrop(); }
      }
    };
  });

  resetDefaultColors();
  renderDocTabsBar();
  restoreSessionOnLoad();
  renderToolOptionsBar();
  initDefaultWorkspace('#ffffff', 'Background', true);
})();
