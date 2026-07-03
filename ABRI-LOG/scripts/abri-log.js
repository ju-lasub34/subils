const STORAGE_KEY = 'abri_log_v4';
const USER_STORAGE_KEY = 'abri_log_current_user';
const UNDO_STORAGE_KEY = 'abri_log_undo_v1';
const BACKUP_STORAGE_KEY = 'abri_log_backups_v1';
const ITEM_TYPES = ['Fut', 'Casier', 'Caisson', 'Big-Bag', 'Manurack', 'Support'];
const EXIT_REASONS = ['Evacuation', 'Retour installation', 'Correction inventaire'];
const ACCESS_LANE_WIDTH = 0.8;
const PLACEMENT_CLEARANCE = 0.3;
const CANONICAL_SHELTERS = [
  { id: 'co1', name: 'Abri CO n°1', length: 8.5, width: 9.5, doorSide: 'bottom' },
  { id: 'co2', name: 'Abri CO n°2', length: 12, width: 4.5, doorSide: 'bottom' },
];

let db = normalizeDb(window.ABRI_LOG_DATA || {});
let selectedShelterId = 'co1';
let currentModelId = '';
let dragState = null;
let editingPackageId = '';
let currentUserId = detectSessionUser();

const dom = {};

document.addEventListener('DOMContentLoaded', init);

function init() {
  loadDb();
  [
    'entryBtn', 'exitBtn', 'exportBtn', 'importBtn', 'importFile', 'kpiGrid',
    'sideEntryBtn', 'sideExitBtn', 'sideImportBtn',
    'planTitle', 'planSubtitle', 'storagePlan', 'stockList', 'historyBody',
    'recentMovements', 'stockTitle', 'modelsBody', 'newModelBtn', 'entryDialog', 'entryShelter',
    'entryWaste', 'entryDate', 'entryComment', 'entryLines', 'addEntryLineBtn',
    'entryModelPreview', 'saveEntryBtn', 'exitDialog', 'exitShelter', 'exitList',
    'exitDate', 'exitReason', 'exitComment', 'exitSummary', 'saveExitBtn',
    'planSearch', 'undoBtn', 'exitSearch', 'selectExitStackBtn',
    'historySearch', 'historyKindFilter', 'historyExportBtn',
    'editEntryDialog', 'editEntryModel', 'editEntryReference', 'editEntryWaste',
    'editEntryDate', 'editEntryPlacement', 'editEntryComment', 'saveEditEntryBtn',
    'planContextMenu', 'contextPackageSelect', 'contextEditBtn', 'contextExitBtn',
    'modelName', 'modelType', 'modelLength', 'modelWidth', 'modelHeight', 'modelFootprint',
    'modelVolume', 'modelPayload', 'modelMaxStack', 'modelNotes', 'modelCode', 'modelActive',
    'modelIllustration', 'footprintBox', 'footprintWidthLabel', 'footprintLengthLabel',
    'stackableYesBtn', 'stackableNoBtn', 'saveModelBtn', 'deleteModelBtn', 'cancelModelBtn',
    'modelsCount', 'autoPlaceBtn', 'currentUserBadge',
  ].forEach((id) => {
    dom[id] = document.getElementById(id);
  });

  
  ensureSessionUi();
  ensureEnhancementUi();
  if (dom.currentUserBadge) dom.currentUserBadge.textContent = `Session : ${currentUserId}`;
  if (currentUserId === 'Non identifie') promptSessionUser();
  bindEvents();
  fillStaticOptions();
  renderAll();
}

function ensureSessionUi() {
  if (!dom.currentUserBadge) {
    const topbarButton = document.querySelector('.topbar-btn');
    if (topbarButton) {
      const badge = document.createElement('span');
      badge.id = 'currentUserBadge';
      badge.title = 'Changer de session';
      badge.style.cursor = 'pointer';
      badge.addEventListener('click', () => {
        const input = document.getElementById('loginMatricule');
        if (input) input.value = currentUserId !== 'Non identifie' ? currentUserId : '';
        promptSessionUser();
      });
      topbarButton.before(badge);
      dom.currentUserBadge = badge;
    }
  }

  const historyHeader = document.querySelector('#historyView thead tr');
  if (historyHeader && !historyHeader.querySelector('[data-user-column="true"]')) {
    const userHeader = document.createElement('th');
    userHeader.dataset.userColumn = 'true';
    userHeader.textContent = 'Operateur';
    historyHeader.insertBefore(userHeader, historyHeader.lastElementChild);
  }
}

function ensureEnhancementUi() {
  const planTools = document.querySelector('.plan-tools');
  if (planTools && !document.getElementById('planSearch')) {
    const search = document.createElement('input');
    search.id = 'planSearch';
    search.className = 'tool-search';
    search.type = 'search';
    search.placeholder = 'Rechercher un colis...';
    planTools.prepend(search);
  }
  if (planTools && !document.getElementById('undoBtn')) {
    const undo = document.createElement('button');
    undo.id = 'undoBtn';
    undo.className = 'tool-btn';
    undo.type = 'button';
    undo.disabled = true;
    undo.textContent = 'Annuler derniere operation';
    const autoPlace = document.getElementById('autoPlaceBtn');
    planTools.insertBefore(undo, autoPlace || planTools.firstChild);
  }

  const historyCard = document.querySelector('#historyView .card');
  if (historyCard && !document.getElementById('historySearch')) {
    const title = historyCard.querySelector('h2');
    const toolbar = document.createElement('div');
    toolbar.className = 'history-toolbar';
    toolbar.innerHTML = `
      <h2>${title ? escapeHtml(title.textContent) : 'Historique des mouvements'}</h2>
      <div class="history-filters">
        <input id="historySearch" type="search" placeholder="Reference, modele, dechet...">
        <select id="historyKindFilter"><option value="">Tous les mouvements</option></select>
        <button id="historyExportBtn" class="ghost" type="button">Exporter CSV</button>
      </div>
    `;
    if (title) title.replaceWith(toolbar);
    else historyCard.prepend(toolbar);
  }

  if (dom.exitList && !document.getElementById('exitSearch')) {
    const toolbar = document.createElement('div');
    toolbar.className = 'exit-toolbar';
    toolbar.innerHTML = `
      <input id="exitSearch" type="search" placeholder="Filtrer reference, modele, dechet...">
      <button id="selectExitStackBtn" type="button" class="secondary">Selectionner la pile</button>
    `;
    dom.exitList.before(toolbar);
  }

  ['planSearch', 'undoBtn', 'exitSearch', 'selectExitStackBtn', 'historySearch', 'historyKindFilter', 'historyExportBtn'].forEach((id) => {
    dom[id] = document.getElementById(id);
  });
}
function bindEvents() {
  document.querySelectorAll('.tab').forEach((tab) => {
    tab.addEventListener('click', () => switchView(tab.dataset.view));
  });

  document.querySelectorAll('.side-link[data-view]').forEach((link) => {
    link.addEventListener('click', () => switchView(link.dataset.view));
  });

  document.querySelectorAll('.shelter-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      selectedShelterId = tab.dataset.shelterId;
      document.querySelectorAll('.shelter-tab').forEach((node) => node.classList.toggle('active', node === tab));
      renderStockView();
    });
  });

  dom.entryBtn.addEventListener('click', openEntryDialog);
  dom.exitBtn.addEventListener('click', openExitDialog);
  dom.sideEntryBtn.addEventListener('click', openEntryDialog);
  dom.sideExitBtn.addEventListener('click', openExitDialog);
  dom.sideImportBtn.addEventListener('click', () => dom.importFile.click());
  dom.newModelBtn.addEventListener('click', () => selectModelForEdit());
  dom.saveEntryBtn.addEventListener('click', saveEntry);
  dom.saveExitBtn.addEventListener('click', saveExit);
  dom.saveEditEntryBtn.addEventListener('click', saveEditedEntry);
  dom.contextEditBtn.addEventListener('click', openEditEntryFromContext);
  dom.contextExitBtn.addEventListener('click', openExitFromContext);
  dom.saveModelBtn.addEventListener('click', saveModel);
  dom.deleteModelBtn.addEventListener('click', deleteModel);
  dom.cancelModelBtn.addEventListener('click', () => selectModelForEdit(currentModelId || db.models[0]?.id || ''));
  dom.stackableYesBtn.addEventListener('click', () => setStackable(true));
  dom.stackableNoBtn.addEventListener('click', () => setStackable(false));
  [dom.modelLength, dom.modelWidth, dom.modelHeight, dom.modelType].forEach((input) => input.addEventListener('input', renderModelPreview));
  dom.exportBtn.addEventListener('click', exportData);
  dom.importBtn.addEventListener('click', () => dom.importFile.click());
  dom.importFile.addEventListener('change', importData);
  dom.addEntryLineBtn.addEventListener('click', () => addEntryLine());
  dom.entryShelter.addEventListener('change', refreshEntryStackTargets);
  dom.entryLines.addEventListener('change', onEntryLineChange);
  dom.entryLines.addEventListener('input', onEntryLineInput);
  dom.entryLines.addEventListener('click', onEntryLineClick);
  dom.exitShelter.addEventListener('change', renderExitList);
  dom.exitList.addEventListener('change', renderExitSummary);
  dom.planSearch?.addEventListener('input', renderStockView);
  dom.undoBtn?.addEventListener('click', undoLastOperation);
  dom.exitSearch?.addEventListener('input', renderExitList);
  dom.selectExitStackBtn?.addEventListener('click', selectCurrentExitStack);
  dom.historySearch?.addEventListener('input', renderHistory);
  dom.historyKindFilter?.addEventListener('change', renderHistory);
  dom.historyExportBtn?.addEventListener('click', exportHistoryCsv);
  dom.autoPlaceBtn.addEventListener('click', autoPlaceCurrentShelter);
  window.addEventListener('mousemove', onDragMove);
  window.addEventListener('mouseup', stopDrag);
  document.addEventListener('click', hidePlanContextMenu);
  window.addEventListener('blur', hidePlanContextMenu);
  window.addEventListener('resize', hidePlanContextMenu);
}

function fillStaticOptions() {
  fillSelect(dom.entryShelter, db.shelters.map((shelter) => [shelter.id, shelter.name]));
  fillSelect(dom.exitShelter, db.shelters.map((shelter) => [shelter.id, shelter.name]));
  fillSelect(dom.modelType, ITEM_TYPES.map((type) => [type, type]));
  fillSelect(dom.exitReason, EXIT_REASONS.map((reason) => [reason, reason]));
  refreshHistoryKindOptions();
  refreshModelOptions();
}

function switchView(viewId) {
  document.querySelectorAll('.tab').forEach((tab) => tab.classList.toggle('active', tab.dataset.view === viewId));
  document.querySelectorAll('.side-link[data-view]').forEach((link) => link.classList.toggle('active', link.dataset.view === viewId));
  document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active', view.id === viewId));
}

function renderAll() {
  refreshHistoryKindOptions();
  updateUndoButton();
  refreshModelOptions();
  renderStockView();
  renderHistory();
  renderModels();
  if (!currentModelId && db.models.length) {
    selectModelForEdit(db.models[0].id);
  } else if (currentModelId) {
    selectModelForEdit(currentModelId);
  }
}

function renderStockView() {
  const shelter = getShelter(selectedShelterId);
  const present = getPresentPackages(selectedShelterId);
  const groups = groupPackages(present);
  const totalSurface = shelter.length * shelter.width;
  const occupiedSurface = groups.reduce((sum, group) => sum + group.model.length * group.model.width, 0);
  const availableSurface = Math.max(0, totalSurface - occupiedSurface);
  const percent = totalSurface ? Math.round((occupiedSurface / totalSurface) * 100) : 0;

  dom.planTitle.textContent = `Plan de ${shelter.name}`;
  dom.planSubtitle.textContent = `${formatNumber(shelter.length)} m x ${formatNumber(shelter.width)} m - porte en bas cote ${formatNumber(shelter.length)} m`;

  dom.kpiGrid.innerHTML = [
    ['Surface totale', `${formatNumber(totalSurface)} m2`, `${formatNumber(shelter.length)} m x ${formatNumber(shelter.width)} m`, 'expand', null],
    ['Surface occupee', `${formatNumber(occupiedSurface)} m2`, `${percent} %`, 'occupied', percent],
    ['Surface disponible', `${formatNumber(availableSurface)} m2`, `${100 - percent} %`, 'available', 100 - percent],
    ["Nombre d'elements", present.length, `dont ${countStackedPackages(groups)} gerbes`, 'items', null],
    ['Alerte capacite', percent >= 80 ? 'ALERTE' : 'OK', '< 80 %', percent >= 80 ? 'alert' : 'ok', percent],
  ].map(([label, value, detail, type, gauge]) => `
    <div class="kpi ${escapeHtml(type)}">
      <div>
        <span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(value)}</strong>
        <em>${escapeHtml(detail)}</em>
        ${gauge === null ? '' : renderGauge(gauge)}
      </div>
      <i aria-hidden="true">${getKpiIcon(type)}</i>
    </div>
  `).join('');

  renderPlan(shelter, groups);
  renderStockList(groups);
  renderRecentMovements(selectedShelterId);
}

function renderPlan(shelter, groups) {
  const ratio = shelter.length / shelter.width;
  const search = normalizeSearch(dom.planSearch?.value || '');
  dom.storagePlan.style.aspectRatio = `${ratio} / 1`;
  dom.storagePlan.innerHTML = `
    <div class="dimension dimension-x">${formatNumber(shelter.length)} m</div>
    <div class="dimension dimension-y">${formatNumber(shelter.width)} m</div>
    <div class="floor"></div>
    <div class="access-lane" style="height:${(ACCESS_LANE_WIDTH / shelter.width) * 100}%"></div>
    <div class="lane-label">ZONE D'ACCES / CIRCULATION<br>A conserver degagee</div>
    <div class="door">Porte</div>
  `;

  groups.forEach((group) => {
    const model = group.model;
    const node = document.createElement('button');
    const isRound = model.type === 'Fut';
    const stackText = getStackText(group);
    const badgeClass = model.stackable ? (group.packages.length > 1 ? 'stacked' : 'stackable') : 'blocked';
    const searchable = normalizeSearch([
      group.main.reference,
      group.main.waste,
      model.name,
      model.type,
      ...group.packages.map((pack) => pack.reference),
    ].join(' '));
    const matchesSearch = !search || searchable.includes(search);
    node.type = 'button';
    node.className = `plan-item ${isRound ? 'round' : ''} ${model.stackable ? 'stackable' : 'not-stackable'} ${search && matchesSearch ? 'search-match' : ''} ${search && !matchesSearch ? 'search-muted' : ''}`;
    node.dataset.stackId = group.stackId;
    node.style.left = `${(group.x / shelter.length) * 100}%`;
    node.style.top = `${(group.y / shelter.width) * 100}%`;
    node.style.width = `${(model.length / shelter.length) * 100}%`;
    node.style.height = `${(model.width / shelter.width) * 100}%`;
    node.innerHTML = `
      <span>${escapeHtml(group.main.reference)}</span>
      <small>${escapeHtml(group.main.waste || model.name)}</small>
      <small>Entree ${escapeHtml(formatIsoDate(group.main.entryDate))}</small>
      <b class="${badgeClass}">${escapeHtml(stackText)}</b>
    `;
    node.title = `${group.packages.map((pack) => pack.reference).join(', ')} - ${model.name}`;
    node.addEventListener('mousedown', (event) => startDrag(event, group.stackId));
    node.addEventListener('contextmenu', (event) => showPlanContextMenu(event, group));
    dom.storagePlan.appendChild(node);
  });
}

function showPlanContextMenu(event, group) {
  event.preventDefault();
  event.stopPropagation();
  stopDrag();
  dom.contextPackageSelect.innerHTML = group.packages
    .map((pack) => `<option value="${escapeHtml(pack.id)}">${escapeHtml(pack.reference)}</option>`)
    .join('');
  dom.planContextMenu.hidden = false;
  const rect = dom.planContextMenu.getBoundingClientRect();
  dom.planContextMenu.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - rect.width - 8))}px`;
  dom.planContextMenu.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - rect.height - 8))}px`;
}

function hidePlanContextMenu(event) {
  if (event && dom.planContextMenu.contains(event.target)) return;
  dom.planContextMenu.hidden = true;
}

function getContextPackage() {
  return db.packages.find((pack) => pack.id === dom.contextPackageSelect.value && pack.status === 'present');
}

function openEditEntryFromContext() {
  const pack = getContextPackage();
  if (!pack) return;
  editingPackageId = pack.id;
  dom.planContextMenu.hidden = true;
  const model = getModel(pack.modelId);
  dom.editEntryReference.value = pack.reference;
  dom.editEntryWaste.value = pack.waste || '';
  dom.editEntryDate.value = pack.entryDate || today();
  dom.editEntryComment.value = pack.comment || '';
  dom.editEntryModel.innerHTML = `
    <strong>${escapeHtml(model?.name || 'Modele inconnu')}</strong>
    <span>${model?.stackable ? `Gerbable, max ${model.maxStack}` : 'Non gerbable'}</span>
  `;

  const currentGroupCount = getPresentPackages(pack.shelterId)
    .filter((entry) => entry.stackId === pack.stackId).length;
  const compatible = model?.stackable
    ? groupPackages(getPresentPackages(pack.shelterId).filter((entry) => entry.id !== pack.id))
      .filter((group) => group.model.id === model.id && group.packages.length < model.maxStack)
    : [];
  dom.editEntryPlacement.innerHTML = `
    <option value="separate">Placer separement au sol</option>
    ${compatible.map((group) => `<option value="${escapeHtml(group.stackId)}">Gerber sur ${escapeHtml(group.main.reference)} (${group.packages.length}/${model.maxStack})</option>`).join('')}
  `;
  if (currentGroupCount > 1 && compatible.some((group) => group.stackId === pack.stackId)) {
    dom.editEntryPlacement.value = pack.stackId;
  }
  dom.editEntryDialog.showModal();
}

function saveEditedEntry() {
  const pack = db.packages.find((entry) => entry.id === editingPackageId && entry.status === 'present');
  const model = pack && getModel(pack.modelId);
  if (!pack || !model) return;
  captureSnapshot('Modification entree');

  const targetStackId = dom.editEntryPlacement.value;
  let placement;
  if (targetStackId === 'separate') {
    const currentGroupCount = getPresentPackages(pack.shelterId)
      .filter((entry) => entry.stackId === pack.stackId).length;
    placement = currentGroupCount === 1
      ? { x: pack.x, y: pack.y, stackId: pack.stackId }
      : findPlacement(pack.shelterId, model, pack.id, false);
  } else {
    const targetGroup = groupPackages(getPresentPackages(pack.shelterId).filter((entry) => entry.id !== pack.id))
      .find((group) => group.stackId === targetStackId && group.model.id === model.id && group.packages.length < model.maxStack);
    placement = targetGroup
      ? { x: targetGroup.x, y: targetGroup.y, stackId: targetGroup.stackId }
      : null;
  }

  if (!placement) {
    alert('Modification impossible : la pile est pleine ou aucune place au sol n est disponible.');
    return;
  }

  pack.reference = dom.editEntryReference.value.trim() || pack.reference;
  pack.waste = dom.editEntryWaste.value.trim();
  pack.entryDate = dom.editEntryDate.value || pack.entryDate || today();
  pack.comment = dom.editEntryComment.value.trim();
  pack.x = placement.x;
  pack.y = placement.y;
  pack.stackId = placement.stackId;
  const entryMovement = db.movements.find((movement) => movement.packageId === pack.id && movement.kind === 'Entree');
  if (entryMovement) {
    entryMovement.reference = pack.reference;
    entryMovement.waste = pack.waste;
    entryMovement.date = pack.entryDate;
    entryMovement.comment = pack.comment;
  }
  
  db.movements.push(createMovement('Modification entree', pack, pack.comment, today()));
  persist();
  renderAll();
  dom.editEntryDialog.close();
}

function openExitFromContext() {
  const pack = getContextPackage();
  if (!pack) return;
  dom.planContextMenu.hidden = true;
  selectedShelterId = pack.shelterId;
  openExitDialog();
  const checkbox = [...dom.exitList.querySelectorAll('input[type="checkbox"]')]
    .find((input) => input.value === pack.id);
  if (checkbox) checkbox.checked = true;
  renderExitSummary();
}

function renderStockList(groups) {
  const shelter = getShelter(selectedShelterId);
  dom.stockTitle.textContent = `Stock actuel - ${shelter.name}`;
  if (!groups.length) {
    dom.stockList.innerHTML = '<div class="empty">Aucun colis present dans cet abri.</div>';
    return;
  }

  const totalPackages = groups.reduce((sum, group) => sum + group.packages.length, 0);
  dom.stockList.innerHTML = `
    <table class="stock-table">
      <thead>
        <tr>
          <th>Type</th>
          <th>Reference</th>
          <th>Dechet</th>
          <th>Entree</th>
          <th>Gerbabilite</th>
          <th>Qte</th>
        </tr>
      </thead>
      <tbody>
        ${groups.map((group) => {
          const pack = group.main;
          const model = group.model;
          const gerbage = model.stackable
            ? (group.packages.length > 1 ? `${group.packages.length}/${model.maxStack}` : 'G')
            : 'NG';
          return `
            <tr data-stack-id="${escapeHtml(group.stackId)}">
              <td><span class="color-dot ${escapeHtml(model.type.toLowerCase())}"></span></td>
              <td>${escapeHtml(pack.reference)}</td>
              <td>${escapeHtml(pack.waste || '-')}</td>
              <td>${escapeHtml(formatIsoDate(pack.entryDate))}</td>
              <td><strong class="${model.stackable ? 'ok-text' : 'danger-text'}">${escapeHtml(gerbage)}</strong></td>
              <td>${group.packages.length > 1 ? `x${group.packages.length}` : '1'}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
      <tfoot>
        <tr><td colspan="5">Total elements</td><td>${totalPackages}</td></tr>
      </tfoot>
    </table>
  `;
}

function renderRecentMovements(shelterId) {
  const rows = [...db.movements]
    .filter((movement) => movement.shelterId === shelterId)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 4);

  dom.recentMovements.innerHTML = rows.map((movement) => {
    const isExit = movement.kind !== 'Entree';
    return `
      <div class="movement-line ${isExit ? 'out' : 'in'}">
        <b>${isExit ? '↑' : '↓'}</b>
        <strong>${escapeHtml(movement.kind)}</strong>
        <span>${escapeHtml(movement.reference)} - ${escapeHtml(movement.waste || '')}</span>
        <em>${escapeHtml(formatIsoDate(movement.date))}</em>
      </div>
    `;
  }).join('') || '<div class="empty">Aucun mouvement recent.</div>';
}

function renderHistory() {
  const search = normalizeSearch(dom.historySearch?.value || '');
  const kindFilter = dom.historyKindFilter?.value || '';
  const rows = getFilteredHistoryRows(search, kindFilter);
  dom.historyBody.innerHTML = rows.map((movement) => {
    const model = getModel(movement.modelId);
    const shelter = getShelter(movement.shelterId);
    return `
      <tr>
        <td>${escapeHtml(formatIsoDate(movement.date))}</td>
        <td>${escapeHtml(movement.kind)}</td>
        <td>${escapeHtml(shelter?.name || '')}</td>
        <td>${escapeHtml(movement.reference || '')}</td>
        <td>${escapeHtml(model?.name || '')}</td>
        <td>${escapeHtml(movement.waste || '')}</td>
        <td>${escapeHtml(movement.userId || 'Non trace')}</td>
        <td>${escapeHtml(movement.comment || '')}</td>
      </tr>
    `;
  }).join('') || '<tr><td colspan="8">Aucun mouvement.</td></tr>';
}

function getFilteredHistoryRows(search = '', kindFilter = '') {
  return [...db.movements]
    .filter((movement) => !kindFilter || movement.kind === kindFilter)
    .filter((movement) => {
      if (!search) return true;
      const model = getModel(movement.modelId);
      const shelter = getShelter(movement.shelterId);
      return normalizeSearch([
        movement.kind,
        movement.reference,
        movement.waste,
        movement.comment,
        movement.userId,
        model?.name,
        model?.type,
        shelter?.name,
      ].join(' ')).includes(search);
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function refreshHistoryKindOptions() {
  if (!dom.historyKindFilter) return;
  const previous = dom.historyKindFilter.value;
  const kinds = [...new Set(db.movements.map((movement) => movement.kind).filter(Boolean))].sort();
  dom.historyKindFilter.innerHTML = `
    <option value="">Tous les mouvements</option>
    ${kinds.map((kind) => `<option value="${escapeHtml(kind)}">${escapeHtml(kind)}</option>`).join('')}
  `;
  if (kinds.includes(previous)) dom.historyKindFilter.value = previous;
}

function exportHistoryCsv() {
  const rows = getFilteredHistoryRows(normalizeSearch(dom.historySearch?.value || ''), dom.historyKindFilter?.value || '');
  const header = ['Date', 'Mouvement', 'Abri', 'Reference', 'Modele', 'Dechet', 'Operateur', 'Commentaire'];
  const lines = rows.map((movement) => {
    const model = getModel(movement.modelId);
    const shelter = getShelter(movement.shelterId);
    return [
      formatIsoDate(movement.date),
      movement.kind,
      shelter?.name || '',
      movement.reference || '',
      model?.name || '',
      movement.waste || '',
      movement.userId || 'Non trace',
      movement.comment || '',
    ];
  });
  downloadFile(toCsv([header, ...lines]), `abri-log-historique-${today()}.csv`, 'text/csv;charset=utf-8');
}

function renderModels() {
  dom.modelsBody.innerHTML = db.models.map((model) => `
    <tr data-model-id="${escapeHtml(model.id)}" class="${model.id === currentModelId ? 'selected' : ''}">
      <td>
        <div class="model-name-cell">
          <span class="model-icon ${escapeHtml(model.type.toLowerCase())}">
            <img src="${escapeHtml(getModelImageSrc(model))}" alt="" onerror="this.remove();">
            <em>${getModelIcon(model.type)}</em>
          </span>
          <strong>${escapeHtml(model.name)}</strong>
        </div>
      </td>
      <td><span class="type-pill">${escapeHtml(model.type)}</span></td>
      <td>${formatNumber(model.length)}</td>
      <td>${formatNumber(model.width)}</td>
      <td>${formatNumber(model.height)}</td>
      <td>${formatNumber(model.length * model.width)}</td>
      <td>${model.stackable ? '<span class="stack-pill yes">G</span>' : '<span class="stack-pill no">NG</span>'}</td>
      <td>${model.stackable ? `max ${escapeHtml(model.maxStack)}` : '-'}</td>
      <td>${escapeHtml(model.notes || model.payload || '')}</td>
    </tr>
  `).join('') || '<tr><td colspan="9">Aucun modele.</td></tr>';
  dom.modelsCount.textContent = `${db.models.length} modele(s)`;

  dom.modelsBody.querySelectorAll('[data-model-id]').forEach((row) => {
    row.addEventListener('click', () => selectModelForEdit(row.dataset.modelId));
  });
}

function openEntryDialog() {
  dom.entryShelter.value = selectedShelterId;
  dom.entryWaste.value = '';
  dom.entryDate.value = today();
  dom.entryComment.value = '';
  dom.entryLines.innerHTML = '';
  addEntryLine();
  renderEntryPreview();
  dom.entryDialog.showModal();
}

function addEntryLine() {
  const model = db.models[0];
  if (!model) return;
  const row = document.createElement('div');
  row.className = 'entry-lot-row';
  row.innerHTML = `
    <label>Modele
      <select class="entry-line-model">${db.models.map((entry) => `<option value="${escapeHtml(entry.id)}">${escapeHtml(entry.name)}</option>`).join('')}</select>
    </label>
    <label>References (une par ligne)
      <textarea class="entry-line-reference" rows="2" placeholder="CAS-001"></textarea>
    </label>
    <label>Quantite
      <input class="entry-line-quantity" type="number" min="1" step="1" value="1">
    </label>
    <label>Placement
      <select class="entry-line-stacking">
        <option value="separate">Separes au sol</option>
        <option value="stack">Gerber</option>
      </select>
      <select class="entry-line-stack-target" hidden></select>
    </label>
    <button type="button" class="entry-line-remove secondary" title="Supprimer cette ligne">Retirer</button>
  `;
  dom.entryLines.appendChild(row);
  updateEntryLineModel(row);
  renderEntryPreview();
}

function updateEntryLineModel(row) {
  const model = getModel(row.querySelector('.entry-line-model').value);
  const stacking = row.querySelector('.entry-line-stacking');
  stacking.disabled = !model?.stackable;
  if (!model?.stackable) stacking.value = 'separate';
  stacking.closest('label').classList.toggle('disabled-field', !model?.stackable);
  updateEntryStackTarget(row);
}

function updateEntryStackTarget(row) {
  const model = getModel(row.querySelector('.entry-line-model').value);
  const stacking = row.querySelector('.entry-line-stacking');
  const target = row.querySelector('.entry-line-stack-target');
  const previousValue = target.value;
  const canStack = Boolean(model?.stackable && stacking.value === 'stack');
  target.hidden = !canStack;
  if (!canStack) {
    target.innerHTML = '';
    return;
  }

  const references = splitEntryReferences(row.querySelector('.entry-line-reference').value);
  const requestedQuantity = references.length > 1
    ? references.length
    : Math.max(1, Number(row.querySelector('.entry-line-quantity').value || 1));
  const compatible = groupPackages(getPresentPackages(dom.entryShelter.value))
    .filter((group) => group.model.id === model.id && group.packages.length + requestedQuantity <= model.maxStack);
  target.innerHTML = `
    <option value="">${compatible.length ? 'Choisir la pile support...' : 'Aucune pile compatible disponible'}</option>
    ${compatible.map((group) => `
      <option value="${escapeHtml(group.stackId)}">
        Sur ${escapeHtml(group.main.reference)} (${group.packages.length}/${model.maxStack}, ${model.maxStack - group.packages.length} place(s) libre(s))
      </option>
    `).join('')}
  `;
  target.disabled = compatible.length === 0;
  if ([...target.options].some((option) => option.value === previousValue)) target.value = previousValue;
}

function refreshEntryStackTargets() {
  dom.entryLines.querySelectorAll('.entry-lot-row').forEach(updateEntryStackTarget);
  renderEntryPreview();
}

function onEntryLineChange(event) {
  const row = event.target.closest('.entry-lot-row');
  if (!row) return;
  if (event.target.classList.contains('entry-line-model')) updateEntryLineModel(row);
  if (event.target.classList.contains('entry-line-stacking')) updateEntryStackTarget(row);
  renderEntryPreview();
}

function onEntryLineInput(event) {
  const row = event.target.closest('.entry-lot-row');
  if (!row) return;
  if (event.target.classList.contains('entry-line-reference')) {
    const count = splitEntryReferences(event.target.value).length;
    if (count > 1) row.querySelector('.entry-line-quantity').value = count;
  }
  if (event.target.classList.contains('entry-line-reference') || event.target.classList.contains('entry-line-quantity')) {
    updateEntryStackTarget(row);
  }
  renderEntryPreview();
}

function onEntryLineClick(event) {
  const button = event.target.closest('.entry-line-remove');
  if (!button) return;
  button.closest('.entry-lot-row').remove();
  if (!dom.entryLines.children.length) addEntryLine();
  renderEntryPreview();
}

function getEntryLines() {
  return [...dom.entryLines.querySelectorAll('.entry-lot-row')].map((row) => {
    const references = splitEntryReferences(row.querySelector('.entry-line-reference').value);
    return {
      model: getModel(row.querySelector('.entry-line-model').value),
      references,
      quantity: references.length > 1
        ? references.length
        : Math.max(1, Number(row.querySelector('.entry-line-quantity').value || 1)),
      allowStacking: row.querySelector('.entry-line-stacking').value === 'stack',
      targetStackId: row.querySelector('.entry-line-stack-target').value,
    };
  }).filter((line) => line.model);
}

function splitEntryReferences(value) {
  return value.split(/\r?\n/).map((reference) => reference.trim()).filter(Boolean);
}

function renderEntryPreview() {
  const lines = getEntryLines();
  const total = lines.reduce((sum, line) => sum + line.quantity, 0);
  const floorSurface = lines.reduce((sum, line) => {
    const floorCount = line.allowStacking && line.targetStackId ? 0 : line.quantity;
    return sum + floorCount * line.model.length * line.model.width;
  }, 0);
  dom.entryModelPreview.innerHTML = `
    <strong>${total} colis dans ${lines.length} modele(s)</strong>
    <span>Emprise au sol estimee du lot : ${formatNumber(floorSurface)} m2</span>
    ${lines.map((line) => {
      const targetGroup = line.targetStackId
        ? groupPackages(getPresentPackages(dom.entryShelter.value)).find((group) => group.stackId === line.targetStackId)
        : null;
      const placementText = line.allowStacking && line.model.stackable
        ? (targetGroup ? `sur ${targetGroup.main.reference}` : 'pile support a choisir')
        : 'separes au sol';
      return `<span>${escapeHtml(line.model.name)} : ${line.quantity} - ${escapeHtml(placementText)}</span>`;
    }).join('')}
  `;
}

function saveEntry() {
  const shelter = getShelter(dom.entryShelter.value);
  const lines = getEntryLines();
  if (!shelter || !lines.length) return;
  const validationError = validateEntryLines(lines);
  if (validationError) {
    alert(validationError);
    return;
  }
  const lineWithoutTarget = lines.find((line) => line.allowStacking && !line.targetStackId);
  if (lineWithoutTarget) {
    alert(`Choisissez manuellement la pile support pour ${lineWithoutTarget.model.name}.`);
    return;
  }

  captureSnapshot('Entree lot');
  let placementFailed = false;
  const addedPackageIds = [];
  const batchTimestamp = Date.now();
  for (const [lineIndex, line] of lines.entries()) {
    const referenceBase = line.references[0] || `${line.model.type.toUpperCase()}-${batchTimestamp}-${lineIndex + 1}`;
    for (let index = 1; index <= line.quantity; index += 1) {
      const placement = line.allowStacking
        ? findPlacementOnStack(shelter.id, line.model, line.targetStackId)
        : findPlacement(shelter.id, line.model, '', false);
      if (!placement) {
        const reason = line.allowStacking
          ? 'la pile choisie est pleine ou incompatible'
          : 'plus assez de place exploitable';
        alert(`Placement impossible pour ${line.model.name} : ${reason}.`);
        placementFailed = true;
        break;
      }

      const pack = {
        id: createId('pack'),
        reference: line.references.length > 1
          ? line.references[index - 1]
          : (line.quantity > 1 ? `${referenceBase}-${index}` : referenceBase),
        shelterId: shelter.id,
        modelId: line.model.id,
        waste: dom.entryWaste.value.trim(),
        entryDate: dom.entryDate.value || today(),
        exitDate: '',
        status: 'present',
        x: placement.x,
        y: placement.y,
        stackId: placement.stackId,
        comment: dom.entryComment.value.trim(),
      };

      db.packages.push(pack);
      addedPackageIds.push(pack.id);
      db.movements.push(createMovement('Entree', pack, dom.entryComment.value.trim()));
    }
    if (placementFailed) break;
  }

  if (placementFailed) {
    db.packages = db.packages.filter((pack) => !addedPackageIds.includes(pack.id));
    db.movements = db.movements.filter((movement) => !addedPackageIds.includes(movement.packageId));
    updateUndoButton();
    return;
  }

  persist();
  selectedShelterId = shelter.id;
  syncShelterTabs();
  renderAll();
  dom.entryDialog.close();
}

function validateEntryLines(lines) {
  const references = lines.flatMap((line) => line.references.map((reference) => reference.trim()).filter(Boolean));
  const duplicatesInLot = findDuplicates(references);
  if (duplicatesInLot.length) {
    return `Reference en double dans le lot : ${duplicatesInLot.join(', ')}.`;
  }
  const presentReferences = new Set(getPresentPackages().map((pack) => normalizeSearch(pack.reference)));
  const existing = references.filter((reference) => presentReferences.has(normalizeSearch(reference)));
  if (existing.length) {
    return `Reference deja presente en stock : ${[...new Set(existing)].join(', ')}.`;
  }
  const overCapacity = lines.find((line) => line.allowStacking && line.targetStackId && !findPlacementOnStack(dom.entryShelter.value, line.model, line.targetStackId, line.quantity));
  if (overCapacity) {
    return `La pile choisie pour ${overCapacity.model.name} n a pas assez de capacite.`;
  }
  return '';
}

function openExitDialog() {
  dom.exitShelter.value = selectedShelterId;
  dom.exitDate.value = today();
  dom.exitComment.value = '';
  renderExitList();
  dom.exitDialog.showModal();
}

function renderExitList() {
  const search = normalizeSearch(dom.exitSearch?.value || '');
  const packages = getPresentPackages(dom.exitShelter.value).filter((pack) => {
    if (!search) return true;
    const model = getModel(pack.modelId);
    return normalizeSearch([pack.reference, pack.waste, model?.name, model?.type].join(' ')).includes(search);
  });
  dom.exitList.innerHTML = packages.map((pack) => {
    const model = getModel(pack.modelId);
    const stackCount = db.packages.filter((entry) => entry.status === 'present' && entry.stackId === pack.stackId).length;
    return `
      <label class="select-row" data-stack-id="${escapeHtml(pack.stackId)}">
        <input type="checkbox" value="${escapeHtml(pack.id)}">
        <span>
          <strong>${escapeHtml(pack.reference)}</strong>
          ${escapeHtml(model?.name || '')} - ${escapeHtml(pack.waste || 'dechet non renseigne')}
          <em>${model?.stackable ? `Gerbage ${stackCount}/${model.maxStack}` : 'NG'}</em>
        </span>
      </label>
    `;
  }).join('') || '<div class="empty">Aucun colis a sortir.</div>';
  renderExitSummary();
}

function selectCurrentExitStack() {
  const checked = dom.exitList.querySelector('input:checked');
  if (!checked) {
    alert('Selectionne d abord un colis de la pile.');
    return;
  }
  const pack = db.packages.find((entry) => entry.id === checked.value);
  if (!pack) return;
  dom.exitList.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    const rowPack = db.packages.find((entry) => entry.id === input.value);
    input.checked = rowPack?.stackId === pack.stackId;
  });
  renderExitSummary();
}

function renderExitSummary() {
  const selectedIds = getCheckedExitIds();
  const selected = db.packages.filter((pack) => selectedIds.includes(pack.id));
  const surface = selected.reduce((sum, pack) => {
    const stackMatesLeft = db.packages.filter((entry) => entry.status === 'present' && entry.stackId === pack.stackId && !selectedIds.includes(entry.id));
    const firstSelectedInStack = selected.find((entry) => entry.stackId === pack.stackId)?.id === pack.id;
    const model = getModel(pack.modelId);
    return sum + (firstSelectedInStack && stackMatesLeft.length === 0 && model ? model.length * model.width : 0);
  }, 0);

  dom.exitSummary.innerHTML = `
    <strong>${selected.length} colis selectionne(s)</strong>
    <span>Surface liberee estimee : ${formatNumber(surface)} m2</span>
  `;
}

function saveExit() {
  const selectedIds = getCheckedExitIds();
  if (!selectedIds.length) {
    alert('Selectionne au moins un colis a sortir.');
    return;
  }

  captureSnapshot('Sortie');
  selectedIds.forEach((id) => {
    const pack = db.packages.find((entry) => entry.id === id);
    if (!pack) return;
    pack.status = 'exited';
    pack.exitDate = dom.exitDate.value || today();
    db.movements.push(createMovement(dom.exitReason.value, pack, dom.exitComment.value.trim()));
  });

  persist();
  renderAll();
  dom.exitDialog.close();
}

function selectModelForEdit(modelId = '') {
  const model = getModel(modelId) || {
    id: '',
    name: '',
    type: ITEM_TYPES[0],
    length: 1,
    width: 1,
    height: 1,
    volume: 0,
    payload: '',
    stackable: false,
    maxStack: 1,
    notes: '',
  };

  currentModelId = model.id;
  dom.modelName.value = model.name;
  dom.modelType.value = model.type;
  dom.modelLength.value = model.length;
  dom.modelWidth.value = model.width;
  dom.modelHeight.value = model.height;
  dom.modelVolume.value = model.volume || '';
  dom.modelPayload.value = model.payload || '';
  dom.modelMaxStack.value = model.maxStack || 1;
  dom.modelNotes.value = model.notes || '';
  dom.modelCode.value = model.id || '';
  dom.modelActive.checked = model.active !== false;
  dom.deleteModelBtn.style.visibility = model.id ? 'visible' : 'hidden';
  setStackable(Boolean(model.stackable), false);
  renderModelPreview();
  renderModels();
}

function saveModel() {
  const name = dom.modelName.value.trim();
  if (!name) {
    alert('Le nom du modele est obligatoire.');
    return;
  }
  captureSnapshot('Referentiel modele');

  const model = normalizeModel({
    id: currentModelId || slugify(dom.modelCode.value.trim() || name) || createId('model'),
    name,
    type: dom.modelType.value,
    length: Number(dom.modelLength.value || 0),
    width: Number(dom.modelWidth.value || 0),
    height: Number(dom.modelHeight.value || 0),
    volume: Number(dom.modelVolume.value || 0),
    payload: dom.modelPayload.value.trim(),
    stackable: dom.stackableYesBtn.classList.contains('active'),
    maxStack: dom.stackableYesBtn.classList.contains('active')
      ? Math.max(2, Number(dom.modelMaxStack.value || 2))
      : 1,
    notes: dom.modelNotes.value.trim(),
    active: dom.modelActive.checked,
  });

  const index = db.models.findIndex((entry) => entry.id === model.id);
  if (index >= 0) db.models[index] = model;
  else db.models.push(model);

  persist();
  renderAll();
  selectModelForEdit(model.id);
}

function deleteModel() {
  if (!currentModelId) return;
  if (db.packages.some((pack) => pack.modelId === currentModelId)) {
    alert('Ce modele est utilise par des colis. Il ne peut pas etre supprime.');
    return;
  }
  captureSnapshot('Suppression modele');
  db.models = db.models.filter((model) => model.id !== currentModelId);
  currentModelId = db.models[0]?.id || '';
  persist();
  renderAll();
}

function setStackable(isStackable, updatePreview = true) {
  dom.stackableYesBtn.classList.toggle('active', isStackable);
  dom.stackableNoBtn.classList.toggle('active', !isStackable);
  dom.modelMaxStack.disabled = !isStackable;
  if (!isStackable) dom.modelMaxStack.value = 1;
  if (isStackable && Number(dom.modelMaxStack.value || 0) < 2) dom.modelMaxStack.value = 2;
  if (updatePreview) renderModelPreview();
}

function renderModelPreview() {
  const length = Number(dom.modelLength.value || 0);
  const width = Number(dom.modelWidth.value || 0);
  const height = Number(dom.modelHeight.value || 0);
  const footprint = length * width;
  dom.modelFootprint.value = `${formatNumber(footprint)} m2`;
  dom.footprintWidthLabel.textContent = `${formatNumber(width)} m`;
  dom.footprintLengthLabel.textContent = `${formatNumber(length)} m`;

  const ratio = length && width ? clamp(length / width, 0.55, 1.8) : 1;
  dom.footprintBox.style.aspectRatio = `${ratio} / 1`;
  dom.modelIllustration.innerHTML = `
    <img class="model-real-image" src="${escapeHtml(getModelImageSrc({ id: currentModelId }))}" alt="${escapeHtml(dom.modelName.value)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='grid';">
    <div class="crate-visual ${escapeHtml(dom.modelType.value.toLowerCase())}">
      <span>${escapeHtml(getModelIcon(dom.modelType.value))}</span>
    </div>
    <strong>${escapeHtml(dom.modelType.value || 'Modele')}</strong>
    <em>${formatNumber(length)} x ${formatNumber(width)} x ${formatNumber(height)} m</em>
  `;
}

function getModelIcon(type) {
  return {
    Fut: '●',
    Casier: '▦',
    Caisson: '▣',
    'Big-Bag': '◫',
    Manurack: '▤',
    Support: '▧',
  }[type] || '□';
}

function getModelImageSrc(model) {
  return `./assets/modeles/illustrations/${model.id || 'nouveau-modele'}.png`;
}

function autoPlaceCurrentShelter() {
  const packages = getPresentPackages(selectedShelterId);
  captureSnapshot('Placement automatique');
  packages.forEach((pack) => {
    pack.x = -1;
    pack.y = -1;
    pack.stackId = '';
  });

  packages.forEach((pack) => {
    const model = getModel(pack.modelId);
    const placement = model ? findPlacement(pack.shelterId, model, pack.id) : null;
    if (placement) {
      pack.x = placement.x;
      pack.y = placement.y;
      pack.stackId = placement.stackId;
    }
  });

  persist();
  renderStockView();
}

function findPlacement(shelterId, model, ignoredPackageId = '', allowStacking = true) {
  if (model.stackable && allowStacking) {
    const compatible = groupPackages(getPresentPackages(shelterId)
      .filter((pack) => pack.id !== ignoredPackageId && pack.stackId && pack.x >= 0 && pack.y >= 0))
      .find((group) => group.model.id === model.id && group.packages.length < model.maxStack);
    if (compatible) {
      return { x: compatible.x, y: compatible.y, stackId: compatible.stackId };
    }
  }

  const shelter = getShelter(shelterId);
  const step = 0.1;
  const maxX = shelter.length - model.length - PLACEMENT_CLEARANCE;
  const maxY = shelter.width - model.width - PLACEMENT_CLEARANCE;
  const occupied = groupPackages(getPresentPackages(shelterId)
    .filter((pack) => pack.id !== ignoredPackageId && pack.stackId && pack.x >= 0 && pack.y >= 0));

  if (maxX < PLACEMENT_CLEARANCE || maxY < PLACEMENT_CLEARANCE) return null;

  for (let y = PLACEMENT_CLEARANCE; y <= maxY + 0.001; y += step) {
    for (let x = PLACEMENT_CLEARANCE; x <= maxX + 0.001; x += step) {
      const candidate = { x: round2(x), y: round2(y), width: model.width, length: model.length };
      if (
        candidate.y + candidate.width > shelter.width - ACCESS_LANE_WIDTH - PLACEMENT_CLEARANCE
        && candidate.x > PLACEMENT_CLEARANCE
        && candidate.x + candidate.length < shelter.length - PLACEMENT_CLEARANCE
      ) {
        continue;
      }
      if (!occupied.some((group) => overlapsWithClearance(candidate, {
        x: group.x,
        y: group.y,
        length: group.model.length,
        width: group.model.width,
      }, PLACEMENT_CLEARANCE))) {
        return { x: candidate.x, y: candidate.y, stackId: createId('stack') };
      }
    }
  }
  return null;
}

function findPlacementOnStack(shelterId, model, stackId, quantity = 1) {
  const group = groupPackages(getPresentPackages(shelterId))
    .find((entry) => entry.stackId === stackId);
  if (!group || group.model.id !== model.id || group.packages.length + quantity > model.maxStack) return null;
  return { x: group.x, y: group.y, stackId: group.stackId };
}

function startDrag(event, stackId) {
  if (event.button !== 0) return;
  event.preventDefault();
  const shelter = getShelter(selectedShelterId);
  const rect = dom.storagePlan.getBoundingClientRect();
  const group = groupPackages(getPresentPackages(selectedShelterId)).find((entry) => entry.stackId === stackId);
  if (!group) return;

  captureSnapshot('Deplacement plan');
  dragState = {
    stackId,
    shelter,
    rect,
    offsetX: event.clientX - rect.left - (group.x / shelter.length) * rect.width,
    offsetY: event.clientY - rect.top - (group.y / shelter.width) * rect.height,
    original: group.packages.map((pack) => ({ id: pack.id, x: pack.x, y: pack.y })),
  };
}

function onDragMove(event) {
  if (!dragState) return;
  const group = groupPackages(getPresentPackages(selectedShelterId)).find((entry) => entry.stackId === dragState.stackId);
  if (!group) return;

  const xPx = event.clientX - dragState.rect.left - dragState.offsetX;
  const yPx = event.clientY - dragState.rect.top - dragState.offsetY;
  const maxX = dragState.shelter.length - group.model.length;
  const maxY = dragState.shelter.width - group.model.width;
  const x = clamp((xPx / dragState.rect.width) * dragState.shelter.length, 0, maxX);
  const y = clamp((yPx / dragState.rect.height) * dragState.shelter.width, 0, maxY);

  db.packages
    .filter((pack) => pack.stackId === dragState.stackId)
    .forEach((pack) => {
      pack.x = round2(x);
      pack.y = round2(y);
    });

  renderStockView();
}

function stopDrag() {
  if (!dragState) return;
  const group = groupPackages(getPresentPackages(selectedShelterId)).find((entry) => entry.stackId === dragState.stackId);
  if (group && !isGroupPlacementValid(group, selectedShelterId)) {
    dragState.original.forEach((original) => {
      const pack = db.packages.find((entry) => entry.id === original.id);
      if (pack) {
        pack.x = original.x;
        pack.y = original.y;
      }
    });
    alert('Deplacement annule : chevauchement ou zone de circulation non respectee.');
    renderStockView();
  }
  dragState = null;
  persist();
}

function isGroupPlacementValid(group, shelterId) {
  const shelter = getShelter(shelterId);
  if (!shelter) return false;
  const candidate = { x: group.x, y: group.y, length: group.model.length, width: group.model.width };
  if (candidate.x < 0 || candidate.y < 0 || candidate.x + candidate.length > shelter.length || candidate.y + candidate.width > shelter.width) return false;
  if (
    candidate.y + candidate.width > shelter.width - ACCESS_LANE_WIDTH - PLACEMENT_CLEARANCE
    && candidate.x > PLACEMENT_CLEARANCE
    && candidate.x + candidate.length < shelter.length - PLACEMENT_CLEARANCE
  ) {
    return false;
  }
  return !groupPackages(getPresentPackages(shelterId))
    .filter((entry) => entry.stackId !== group.stackId)
    .some((entry) => overlapsWithClearance(candidate, {
      x: entry.x,
      y: entry.y,
      length: entry.model.length,
      width: entry.model.width,
    }, PLACEMENT_CLEARANCE));
}

function groupPackages(packages) {
  const groups = new Map();
  packages.forEach((pack) => {
    const model = getModel(pack.modelId);
    if (!model) return;
    const stackId = pack.stackId || pack.id;
    if (!groups.has(stackId)) {
      groups.set(stackId, {
        stackId,
        model,
        packages: [],
        main: pack,
        x: Math.max(0, Number(pack.x || 0)),
        y: Math.max(0, Number(pack.y || 0)),
      });
    }
    groups.get(stackId).packages.push(pack);
  });
  return [...groups.values()];
}

function createMovement(kind, pack, comment, date = '') {
  return {
    id: createId('move'),
    kind,
    date: date || (kind === 'Entree' ? pack.entryDate : pack.exitDate || today()),
    shelterId: pack.shelterId,
    packageId: pack.id,
    reference: pack.reference,
    modelId: pack.modelId,
    waste: pack.waste,
    userId: currentUserId,
    comment,
  };
}

function getPresentPackages(shelterId = '') {
  return db.packages.filter((pack) => pack.status === 'present' && (!shelterId || pack.shelterId === shelterId));
}

function getCheckedExitIds() {
  return [...dom.exitList.querySelectorAll('input:checked')].map((input) => input.value);
}

function getShelter(id) {
  return db.shelters.find((shelter) => shelter.id === id);
}

function getModel(id) {
  return db.models.find((model) => model.id === id);
}

function refreshModelOptions() {
  if (!dom.entryModel) return;
  fillSelect(dom.entryModel, db.models.map((model) => [model.id, model.name]));
  renderEntryPreview();
}

function syncShelterTabs() {
  document.querySelectorAll('.shelter-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.shelterId === selectedShelterId);
  });
}

function countStackedPackages(groups) {
  return groups.reduce((sum, group) => sum + (group.packages.length > 1 ? group.packages.length : 0), 0);
}

function getKpiIcon(type) {
  return {
    expand: '□',
    occupied: '⬡',
    available: '◇',
    items: '⚇',
    ok: '✓',
    alert: '!',
  }[type] || '•';
}

function getStackText(group) {
  if (!group.model.stackable) return 'NG';
  if (group.packages.length > 1) return group.packages.length === group.model.maxStack ? `x${group.packages.length}` : `${group.packages.length}/${group.model.maxStack}`;
  return 'G';
}

function renderGauge(value) {
  const percent = clamp(Number(value || 0), 0, 100);
  const level = percent >= 80 ? 'high' : percent >= 60 ? 'medium' : 'low';
  return `
    <div class="fill-gauge ${level}" title="Taux ${percent}%">
      <span style="width:${percent}%"></span>
    </div>
  `;
}

function loadDb() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return;
  try {
    db = normalizeDb(JSON.parse(stored));
  } catch {
    console.warn('Base ABRI-LOG locale illisible.');
  }
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  updateUndoButton();
}

function exportData() {
  downloadFile(JSON.stringify(db, null, 2), 'abri-log-sauvegarde.json', 'application/json;charset=utf-8');
}

async function importData(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  try {
    captureSnapshot('Import');
    saveLocalBackup('Avant import');
    db = normalizeDb(JSON.parse(await file.text()));
    persist();
    renderAll();
  } catch {
    alert('Import impossible : fichier JSON invalide.');
  } finally {
    event.target.value = '';
  }
}

function captureSnapshot(label) {
  try {
    localStorage.setItem(UNDO_STORAGE_KEY, JSON.stringify({
      label,
      date: new Date().toISOString(),
      db,
    }));
    updateUndoButton();
  } catch {
    console.warn('Snapshot d annulation impossible.');
  }
}

function undoLastOperation() {
  const stored = localStorage.getItem(UNDO_STORAGE_KEY);
  if (!stored) return;
  try {
    const snapshot = JSON.parse(stored);
    saveLocalBackup('Avant annulation');
    db = normalizeDb(snapshot.db);
    localStorage.removeItem(UNDO_STORAGE_KEY);
    persist();
    renderAll();
    alert(`Operation annulee : ${snapshot.label || 'derniere operation'}.`);
  } catch {
    alert('Annulation impossible : sauvegarde locale illisible.');
  }
}

function updateUndoButton() {
  if (!dom.undoBtn) return;
  const stored = localStorage.getItem(UNDO_STORAGE_KEY);
  dom.undoBtn.disabled = !stored;
  if (!stored) {
    dom.undoBtn.title = 'Aucune operation a annuler';
    return;
  }
  try {
    const snapshot = JSON.parse(stored);
    dom.undoBtn.title = `Annuler : ${snapshot.label || 'derniere operation'}`;
  } catch {
    dom.undoBtn.title = 'Annuler la derniere operation';
  }
}

function saveLocalBackup(label) {
  try {
    const backups = JSON.parse(localStorage.getItem(BACKUP_STORAGE_KEY) || '[]');
    backups.unshift({
      label,
      date: new Date().toISOString(),
      db,
    });
    localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(backups.slice(0, 10)));
  } catch {
    console.warn('Sauvegarde locale impossible.');
  }
}

function normalizeDb(source) {
  const sourceShelters = Array.isArray(source.shelters) ? source.shelters : [];
  return {
    shelters: CANONICAL_SHELTERS.map((official) => ({
      ...(sourceShelters.find((shelter) => shelter.id === official.id) || {}),
      ...official,
    })),
    models: Array.isArray(source.models) ? source.models.map(normalizeModel) : [],
    packages: Array.isArray(source.packages) ? source.packages.map(normalizePackage) : [],
    movements: Array.isArray(source.movements) ? source.movements.map(normalizeMovement) : [],
  };
}

function normalizeModel(model) {
  return {
    id: model.id || createId('model'),
    name: model.name || 'Modele sans nom',
    type: model.type || ITEM_TYPES[0],
    length: Math.max(0.01, Number(model.length || 1)),
    width: Math.max(0.01, Number(model.width || 1)),
    height: Math.max(0, Number(model.height || 0)),
    volume: Math.max(0, Number(model.volume || 0)),
    payload: model.payload || '',
    stackable: Boolean(model.stackable),
    maxStack: model.stackable ? Math.max(2, Number(model.maxStack || 2)) : 1,
    notes: model.notes || '',
    active: model.active !== false,
  };
}

function normalizeMovement(movement) {
  return {
    ...movement,
    id: movement.id || createId('move'),
    userId: sanitizeSessionUser(movement.userId || movement.operator || movement.createdBy || '') || 'Non trace',
  };
}
function normalizePackage(pack) {
  return {
    ...pack,
    id: pack.id || createId('pack'),
    status: pack.status || 'present',
    x: Number(pack.x || 0),
    y: Number(pack.y || 0),
    stackId: pack.stackId || pack.id || createId('stack'),
  };
}

function fillSelect(select, pairs) {
  select.innerHTML = pairs.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join('');
}

function overlaps(a, b) {
  return a.x < b.x + b.length
    && a.x + a.length > b.x
    && a.y < b.y + b.width
    && a.y + a.width > b.y;
}

function overlapsWithClearance(a, b, clearance) {
  return a.x < b.x + b.length + clearance
    && a.x + a.length + clearance > b.x
    && a.y < b.y + b.width + clearance
    && a.y + a.width + clearance > b.y;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function formatNumber(value) {
  return Number(value || 0).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
}

function formatIsoDate(value) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function findDuplicates(values) {
  const seen = new Set();
  const duplicates = new Set();
  values.forEach((value) => {
    const key = normalizeSearch(value);
    if (!key) return;
    if (seen.has(key)) duplicates.add(value);
    seen.add(key);
  });
  return [...duplicates];
}

function toCsv(rows) {
  return rows.map((row) => row.map((cell) => {
    const value = String(cell ?? '');
    return /[;"\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(';')).join('\r\n');
}

function promptSessionUser() {
  const dialog = document.getElementById('loginDialog');
  const input = document.getElementById('loginMatricule');
  const btn = document.getElementById('loginConfirmBtn');
  if (!dialog) return;

  dialog.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
  dialog.showModal();
  input.focus();

  function confirm() {
    const value = sanitizeSessionUser(input.value);
    if (!value) { input.focus(); return; }
    currentUserId = value;
    localStorage.setItem(USER_STORAGE_KEY, value);
    if (dom.currentUserBadge) dom.currentUserBadge.textContent = `Session : ${currentUserId}`;
    dialog.close();
  }

  btn.addEventListener('click', confirm, { once: true });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') confirm(); }, { once: true });
}

function detectSessionUser() {
  const urlUser = getUserFromUrl();
  if (urlUser) {
    localStorage.setItem(USER_STORAGE_KEY, urlUser);
    return urlUser;
  }

  const storedUser = sanitizeSessionUser(localStorage.getItem(USER_STORAGE_KEY) || '');
  if (storedUser) return storedUser;

  const injectedUser = sanitizeSessionUser(window.ABRI_LOG_USER || '');
  if (injectedUser) {
    localStorage.setItem(USER_STORAGE_KEY, injectedUser);
    return injectedUser;
  }

  return 'Non identifie';
}

function getUserFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return sanitizeSessionUser(params.get('user') || params.get('matricule') || params.get('operator') || '');
}

function sanitizeSessionUser(value) {
  return String(value || '')
    .trim()
    .replace(/^.*[\\/]/, '')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(0, 40);
}
function today() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function createId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
