const STORAGE_KEY = 'outil_didt_database';
const VIEW_STORAGE_KEY = 'outil_didt_views';
const CONTACTS_STORAGE_KEY = 'outil_didt_contacts';
const COMPANIES_STORAGE_KEY = 'outil_didt_companies';
const THEME_STORAGE_KEY = 'outil_didt_theme';
const DROP_COLLAPSED_STORAGE_KEY = 'outil_didt_drop_collapsed';
const COMPACT_MODE_STORAGE_KEY = 'outil_didt_compact_mode';
const DIDT_INTRANET_URL = 'https://polenov.intra.cea.fr/ennov/DIDT';

const STATUSES = [
  'À qualifier',
  'À lancer',
  'En cours',
  'En attente',
  'À relancer',
  'En retard',
  'Réalisée à vérifier',
  'Clôturée',
  'Abandonnée / annulée',
];

const EDITOR_STATUSES = [
  'À lancer',
  'En cours',
  'À relancer',
  'En retard',
  'Réalisée à vérifier',
  'Clôturée',
];

const STAGES = [
  'Qualification / cadrage',
  'Contractualisation',
  'Préparation travaux',
  'Réalisation des travaux',
  'Essais et mise en service',
  'Rapport fin de travaux',
];

const EDITOR_STAGES = [
  'Qualification / cadrage',
  'Contractualisation',
  'Préparation travaux',
  'Réalisation des travaux',
];

const STAGE_STATES = ['À venir', 'En cours', 'Terminé', 'En attente', 'Bloqué', 'Sans objet'];
const CONTRACT_MECHANISMS = [
  'À définir',
  'Commande prévisionnelle',
  'OE contrat exploit',
  "Appel d'offre avec SMA",
  'Commande à moins de 40 k€',
  "Commande C'simple",
  'Commande PACHA',
  "Contrat d'ilotage électrique APM",
];
const PRIORITIES = ['Normale', 'Haute', 'Critique', 'Basse'];
const TRACKING_TYPES = ['Action directe', 'Suivi externe', 'Information'];
const CONTRACT_STATUSES = ['À faire', 'En cours', 'Validée', 'Bloquée', 'Sans objet'];

let items = [];
let currentId = '';
let contacts = loadContacts();
let companies = loadCompanies();
let currentSortField = '';
let currentSortDirection = 'asc';
let activeQuickFilter = '';

const dom = {};

document.addEventListener('DOMContentLoaded', init);

async function init() {
  items = await loadInitialItems();
  cleanupDuplicateContacts();

  [
    'dropZone', 'dropStatus', 'mailText', 'newDidtBtn', 'importHistoryBtn', 'importHistoryFile', 'exportBtn', 'importBtn', 'importFile',
    'analyzeBtn', 'clearMailBtn', 'viewAlerts', 'viewPreAlerts', 'viewTable', 'viewArchive', 'searchInput', 'clearFiltersBtn',
    'designationFilter', 'numberFilter', 'statusFilter', 'stageFilter', 'contractFilter', 'companyFilter', 'nextActionFilter', 'requesterFilter', 'actorFilter', 'desiredDateFilter', 'sortByDateFilter', 'kpiGrid', 'alertsView', 'alertsList',
    'preAlertsView', 'preAlertsList', 'archiveView', 'archiveList', 'tableView', 'tableBody', 'editorDialog', 'dialogTitle',
    'historyNote', 'addHistoryBtn', 'historyList', 'deleteBtn', 'saveBtn',
  ].forEach((id) => {
    dom[id] = document.getElementById(id);
  });

  [
    'fieldNumber', 'fieldRequester', 'fieldEquipment', 'fieldDesiredDate', 'fieldOrientation',
    'fieldProcessStep', 'fieldDescription', 'fieldLink', 'fieldInternalStatus', 'fieldCurrentStage',
    'fieldPriority', 'fieldTrackingType', 'fieldActor', 'fieldNextAction',
    'fieldReminderDate', 'fieldInternalDueDate', 'fieldArchived', 'fieldBlockedReason', 'fieldContractMechanism',
    'fieldCompanyExpected', 'fieldCompanySelected', 'fieldEstimatedAmount', 'fieldCommittedAmount',
    'fieldContractReference', 'fieldInternalReferent', 'fieldCompanyContact', 'fieldContractStatus',
    'fieldMilestoneDit', 'fieldMilestoneContract', 'fieldMilestonePlanning', 'fieldMilestoneExecution', 'fieldMilestoneCompletion',
  ].forEach((id) => {
    dom[id] = document.getElementById(id);
  });

  enhanceProcessmarLinkField();
  setupSettingsUi();
  setupDropZoneToggle();
  setupQuickFilters();
  setupReportingUi();
  fillOptions();
  updateContactsDatalist();
  updateCompaniesDatalist();
  extractExistingContacts();
  extractExistingCompanies();
  restoreViews();
  bindEvents();
  removeUnusedReminderColumn();
  initResizableColumns();
  initHeaderSorting();
  render();
}

function cleanupDuplicateContacts() {
  const contactFields = ['requester', 'actor', 'internalReferent', 'companyContact'];
  const sourceNames = [...contacts];
  let changed = false;

  items.forEach((item) => {
    contactFields.forEach((field) => {
      const value = String(item[field] || '').trim();
      if (value) sourceNames.push(value);
    });
  });

  const replacements = buildContactReplacements(sourceNames);

  items.forEach((item) => {
    contactFields.forEach((field) => {
      const current = String(item[field] || '').trim();
      const normalized = replacements[contactIdentityKey(current)] || canonicalContactName(current);
      if (current && normalized && normalized !== current) {
        item[field] = normalized;
        changed = true;
      }
    });
  });

  contacts = dedupeContacts(sourceNames, replacements);
  saveContacts();
  updateContactsDatalist();

  if (changed) persist();
}

function contactIdentityKey(value) {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .sort()
    .join(' ');
}

function buildContactReplacements(values) {
  const groups = {};
  values.forEach((value) => {
    const clean = String(value || '').replace(/\s+/g, ' ').trim();
    const key = contactIdentityKey(clean);
    if (!key) return;
    if (!groups[key]) groups[key] = [];
    groups[key].push(clean);
  });

  return Object.fromEntries(
    Object.entries(groups).map(([key, names]) => [key, chooseBestContactName(names)])
  );
}

function chooseBestContactName(names) {
  const uniqueNames = [...new Set(names.map(canonicalContactName).filter(Boolean))];
  const explicit = {
    'cucchi didier': 'CUCCHI Didier',
    'flanchec kenny le': 'LE FLANCHEC Kenny',
    'goguely guillaume': 'GOGUELY Guillaume',
  };
  const key = contactIdentityKey(uniqueNames[0] || '');
  if (explicit[key]) return explicit[key];

  return uniqueNames.sort((a, b) => contactNameScore(b) - contactNameScore(a) || a.localeCompare(b, 'fr', { sensitivity: 'base' }))[0] || '';
}

function contactNameScore(value) {
  const words = String(value || '').split(/\s+/).filter(Boolean);
  const hasLowercase = /[a-zà-ÿ]/.test(value);
  const startsWithUpperName = words[0] && words[0] === words[0].toUpperCase() && words.length > 1;
  const endsWithMixedCase = words.length > 1 && /[a-zà-ÿ]/.test(words[words.length - 1]);
  return (hasLowercase ? 10 : 0) + (startsWithUpperName ? 5 : 0) + (endsWithMixedCase ? 3 : 0);
}

function canonicalContactName(value) {
  const clean = String(value || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const explicit = {
    'didier cucchi': 'CUCCHI Didier',
    'cucchi didier': 'CUCCHI Didier',
    'kenny le flanchec': 'LE FLANCHEC Kenny',
    'le flanchec kenny': 'LE FLANCHEC Kenny',
    'goguely guillaume': 'GOGUELY Guillaume',
    'guillaume goguely': 'GOGUELY Guillaume',
  };
  const normalized = normalizeText(clean).replace(/[^a-z0-9]+/g, ' ').trim();
  if (explicit[normalized]) return explicit[normalized];
  if (clean !== clean.toUpperCase()) return clean;

  const words = clean.split(' ');
  if (words.length < 2) return clean;
  const firstName = toTitleCaseWord(words[words.length - 1]);
  const lastName = words.slice(0, -1).join(' ').toUpperCase();
  return `${lastName} ${firstName}`;
}

function toTitleCaseWord(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/(^|[-'])\p{L}/gu, (letter) => letter.toUpperCase());
}

function dedupeContacts(values, replacements = buildContactReplacements(values)) {
  return [...new Set(values
    .map((contact) => replacements[contactIdentityKey(contact)] || canonicalContactName(contact))
    .filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

function setupSettingsUi() {
  const actions = document.querySelector('.page-header .actions');
  if (!actions || document.getElementById('settingsBtn')) return;

  const button = document.createElement('button');
  button.id = 'settingsBtn';
  button.type = 'button';
  button.className = 'secondary icon-action';
  button.title = 'Réglages';
  button.setAttribute('aria-label', 'Réglages');
  button.textContent = '⚙';
  actions.appendChild(button);

  const dialog = document.createElement('dialog');
  dialog.id = 'settingsDialog';
  dialog.innerHTML = `
    <form method="dialog" class="settings-panel">
      <div class="dialog-header">
        <h2>Réglages</h2>
        <button value="cancel" class="secondary">Fermer</button>
      </div>
      <div class="settings-list">
        <label class="settings-row">
          <span>
            <strong>Thème sombre</strong>
            <small>Basculer entre clair et sombre.</small>
          </span>
          <input id="settingsThemeToggle" type="checkbox">
        </label>
        <label class="settings-row">
          <span>
            <strong>Mode compact</strong>
            <small>Réduire la hauteur des lignes et cartes.</small>
          </span>
          <input id="settingsDensityToggle" type="checkbox">
        </label>
      </div>
    </form>
  `;
  document.body.appendChild(dialog);

  dom.settingsDialog = dialog;
  dom.themeToggle = dialog.querySelector('#settingsThemeToggle');
  dom.densityToggle = dialog.querySelector('#settingsDensityToggle');

  const mode = getThemeMode();
  const compact = localStorage.getItem(COMPACT_MODE_STORAGE_KEY) === 'true';
  dom.themeToggle.checked = mode === 'dark';
  dom.densityToggle.checked = compact;
  applyTheme(mode);
  document.body.classList.toggle('compact-mode', compact);

  button.addEventListener('click', () => dom.settingsDialog.showModal());
  dom.themeToggle.addEventListener('change', () => {
    const nextMode = dom.themeToggle.checked ? 'dark' : 'light';
    localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    applyTheme(nextMode);
  });
  dom.densityToggle.addEventListener('change', () => {
    const nextCompact = dom.densityToggle.checked;
    localStorage.setItem(COMPACT_MODE_STORAGE_KEY, String(nextCompact));
    document.body.classList.toggle('compact-mode', nextCompact);
  });
}
function setupDensityToggle() {
  const actions = document.querySelector('.page-header .actions');
  if (!actions || document.getElementById('densityToggle')) return;

  const label = document.createElement('label');
  label.className = 'theme-toggle density-toggle';
  label.innerHTML = '<input id="densityToggle" type="checkbox"> <span>Mode compact</span>';
  actions.insertBefore(label, actions.firstChild);

  dom.densityToggle = label.querySelector('#densityToggle');
  const compact = localStorage.getItem(COMPACT_MODE_STORAGE_KEY) === 'true';
  dom.densityToggle.checked = compact;
  document.body.classList.toggle('compact-mode', compact);

  dom.densityToggle.addEventListener('change', () => {
    const nextCompact = dom.densityToggle.checked;
    localStorage.setItem(COMPACT_MODE_STORAGE_KEY, String(nextCompact));
    document.body.classList.toggle('compact-mode', nextCompact);
  });
}
function setupDropZoneToggle() {
  const actions = document.querySelector('.page-header .actions');
  if (!actions || document.getElementById('dropToggleBtn')) return;

  const button = document.createElement('button');
  button.id = 'dropToggleBtn';
  button.type = 'button';
  button.className = 'secondary compact-action';
  actions.insertBefore(button, actions.firstChild);

  const isCollapsed = localStorage.getItem(DROP_COLLAPSED_STORAGE_KEY) === 'true';
  document.body.classList.toggle('drop-collapsed', isCollapsed);
  updateDropToggleLabel(button, isCollapsed);

  button.addEventListener('click', () => {
    const nextCollapsed = !document.body.classList.contains('drop-collapsed');
    document.body.classList.toggle('drop-collapsed', nextCollapsed);
    localStorage.setItem(DROP_COLLAPSED_STORAGE_KEY, String(nextCollapsed));
    updateDropToggleLabel(button, nextCollapsed);
  });
}

function updateDropToggleLabel(button, isCollapsed) {
  button.textContent = isCollapsed ? 'Afficher dépôt mail' : 'Masquer dépôt mail';
}

function setupQuickFilters() {
  const filters = document.querySelector('.filters-top');
  if (!filters || document.getElementById('quickFilters')) return;

  const bar = document.createElement('div');
  bar.id = 'quickFilters';
  bar.className = 'quick-filters';
  const quickFilters = [
    ['urgent', 'Mes urgences'],
    ['late', 'En retard'],
    ['launch', 'À lancer'],
    ['noActor', 'Sans acteur'],
    ['blocked', 'Bloquées'],
    ['week', 'Cette semaine'],
  ];

  bar.innerHTML = quickFilters.map(([value, label]) => `
    <button type="button" class="quick-filter" data-quick-filter="${value}">${label}</button>
  `).join('');

  filters.parentNode.insertBefore(bar, filters.nextSibling);
  bar.querySelectorAll('[data-quick-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      activeQuickFilter = activeQuickFilter === button.dataset.quickFilter ? '' : button.dataset.quickFilter;
      updateQuickFilterButtons();
      render();
    });
  });
}

function updateQuickFilterButtons() {
  document.querySelectorAll('[data-quick-filter]').forEach((button) => {
    button.classList.toggle('active', button.dataset.quickFilter === activeQuickFilter);
  });
}

function clearAllFilters() {
  [
    dom.searchInput,
    dom.designationFilter,
    dom.numberFilter,
    dom.statusFilter,
    dom.stageFilter,
    dom.contractFilter,
    dom.companyFilter,
    dom.nextActionFilter,
    dom.requesterFilter,
    dom.actorFilter,
    dom.desiredDateFilter,
    dom.sortByDateFilter,
  ].forEach((input) => {
    if (input) input.value = '';
  });
  activeQuickFilter = '';
  currentSortField = '';
  currentSortDirection = 'asc';
  updateQuickFilterButtons();
  render();
}

function matchesQuickFilter(item) {
  if (!activeQuickFilter) return true;
  const today = new Date().toISOString().slice(0, 10);
  const dueDate = getDueDate(item);

  switch (activeQuickFilter) {
    case 'urgent': {
      const limit = new Date();
      limit.setDate(limit.getDate() + 7);
      const threshold = limit.toISOString().slice(0, 10);
      return !isClosed(item) && (
        Boolean(dueDate && dueDate < today) ||
        Boolean(item.reminderDate && item.reminderDate <= today) ||
        Boolean(item.blockedReason) ||
        !item.actor ||
        Boolean(dueDate && dueDate >= today && dueDate <= threshold)
      );
    }
    case 'late': return Boolean(dueDate && dueDate < today && !isClosed(item));
    case 'launch': return item.internalStatus === 'À lancer' || item.internalStatus === 'Ã€ lancer';
    case 'noActor': return !item.actor;
    case 'blocked': return Boolean(item.blockedReason || item.internalStatus === 'En retard');
    case 'week': {
      if (!dueDate || isClosed(item)) return false;
      const limit = new Date();
      limit.setDate(limit.getDate() + 7);
      return dueDate >= today && dueDate <= limit.toISOString().slice(0, 10);
    }
    default: return true;
  }
}
function setupThemeToggle() {
  const actions = document.querySelector('.page-header .actions');
  if (!actions || document.getElementById('themeToggle')) return;

  const label = document.createElement('label');
  label.className = 'theme-toggle';
  label.innerHTML = '<input id="themeToggle" type="checkbox"> <span>Thème sombre</span>';
  actions.insertBefore(label, actions.firstChild);

  dom.themeToggle = label.querySelector('#themeToggle');
  const mode = getThemeMode();
  dom.themeToggle.checked = mode === 'dark';
  applyTheme(mode);

  dom.themeToggle.addEventListener('change', () => {
    const nextMode = dom.themeToggle.checked ? 'dark' : 'light';
    localStorage.setItem(THEME_STORAGE_KEY, nextMode);
    applyTheme(nextMode);
  });
}

function getThemeMode() {
  return localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
}

function applyTheme(mode) {
  document.body.classList.toggle('theme-dark', mode === 'dark');
}
function enhanceProcessmarLinkField() {
  const input = dom.fieldLink;
  if (!input || input.closest('.link-input-row')) return;

  const wrapper = document.createElement('div');
  wrapper.className = 'link-input-row';
  input.parentNode.insertBefore(wrapper, input);
  wrapper.appendChild(input);

  const link = document.createElement('a');
  link.className = 'processmar-open-link is-disabled';
  link.textContent = 'Ouvrir';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.setAttribute('aria-disabled', 'true');
  wrapper.appendChild(link);

  const updateLink = () => {
    const url = getProcessmarUrl(input.value);
    if (url) {
      link.href = url;
      link.classList.remove('is-disabled');
      link.removeAttribute('aria-disabled');
    } else {
      link.removeAttribute('href');
      link.classList.add('is-disabled');
      link.setAttribute('aria-disabled', 'true');
    }
  };

  input.addEventListener('input', updateLink);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      const url = getProcessmarUrl(input.value);
      if (url) {
        event.preventDefault();
        window.open(url, '_blank', 'noopener');
      }
    }
  });
  updateLink();
}

function getProcessmarUrl(value) {
  const url = (value || '').trim();
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
}
function setupReportingUi() {
  const actions = document.querySelector('.page-header .actions');
  if (!actions || document.getElementById('reportingBtn')) return;

  const button = document.createElement('button');
  button.id = 'reportingBtn';
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Reporting';
  actions.insertBefore(button, dom.exportBtn || actions.firstChild);

  const dialog = document.createElement('dialog');
  dialog.id = 'reportingDialog';
  dialog.innerHTML = `
    <form method="dialog" class="editor reporting-editor">
      <div class="dialog-header">
        <h2>Reporting DI/DT</h2>
        <button value="cancel" class="secondary">Fermer</button>
      </div>
      <section id="reportingVisual" class="reporting-visual"></section>
      <fieldset>
        <legend>Email automatique</legend>
        <label>Objet<input id="reportingSubject"></label>
        <label class="wide">Corps du mail<textarea id="reportingBody" rows="18"></textarea></label>
        <div class="reporting-actions">
          <button id="refreshReportingBtn" type="button" class="secondary">Rafraîchir</button>
          <button id="copyReportingBtn" type="button" class="secondary">Copier le texte</button>
          <button id="openReportingEmailBtn" type="button">Ouvrir email</button>
        </div>
        <div id="reportingStatus" class="status"></div>
      </fieldset>
    </form>
  `;
  document.body.appendChild(dialog);

  dom.reportingDialog = dialog;
  dom.reportingSubject = dialog.querySelector('#reportingSubject');
  dom.reportingBody = dialog.querySelector('#reportingBody');
  dom.reportingStatus = dialog.querySelector('#reportingStatus');
  dom.reportingVisual = dialog.querySelector('#reportingVisual');

  button.addEventListener('click', openReportingDialog);
  dialog.querySelector('#refreshReportingBtn').addEventListener('click', refreshReportingText);
  dialog.querySelector('#copyReportingBtn').addEventListener('click', copyReportingText);
  dialog.querySelector('#openReportingEmailBtn').addEventListener('click', openReportingEmail);
}

function openReportingDialog() {
  openReportingDashboard();
}

function refreshReportingText() {
  const report = buildReportingEmail();
  dom.reportingSubject.value = report.subject;
  dom.reportingBody.value = report.body;
  renderReportingVisual(report);
  setReportingStatus(`Reporting prêt : ${report.count} DI/DT suivie${report.count > 1 ? 's' : ''}.`, 'ok');
}

async function copyReportingText() {
  const text = dom.reportingBody.value;
  try {
    await navigator.clipboard.writeText(text);
    setReportingStatus('Texte copié dans le presse-papiers.', 'ok');
  } catch {
    dom.reportingBody.focus();
    dom.reportingBody.select();
    setReportingStatus('Copie automatique impossible : le texte est sélectionné.', 'error');
  }
}

function openReportingEmail() {
  const subject = dom.reportingSubject.value.trim() || 'Reporting DI/DT';
  const body = dom.reportingBody.value.trim();
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  window.location.href = mailto;
}

function buildReportingEmail() {
  const activeItems = items.filter((item) => !item.archived);
  const today = new Date().toISOString().slice(0, 10);
  const todayLabel = new Date().toLocaleDateString('fr-FR');
  const lateItems = activeItems
    .filter((item) => getDueDate(item) && getDueDate(item) < today && !isClosed(item))
    .sort((a, b) => getDueDate(a).localeCompare(getDueDate(b)));
  const reminderItems = activeItems
    .filter((item) => item.reminderDate && item.reminderDate <= today && !isClosed(item))
    .sort((a, b) => (a.reminderDate || '').localeCompare(b.reminderDate || ''));
  const blockedItems = activeItems.filter((item) => (item.blockedReason || '').trim());
  const upcomingItems = activeItems
    .filter((item) => getDueDate(item) && getDueDate(item) >= today && !isClosed(item))
    .sort((a, b) => getDueDate(a).localeCompare(getDueDate(b)))
    .slice(0, 8);
  const alertItems = buildAlerts(activeItems).map((alert) => alert.item);
  const preAlertItems = buildPreAlerts(activeItems).map((alert) => alert.item);
  const alertReminderTotal = getReminderEmailTotal(alertItems, 'alert');
  const preAlertReminderTotal = getReminderEmailTotal(preAlertItems, 'prealert');
  const companyAssignedItems = activeItems.filter((item) => hasAssignedCompany(item));
  const companyUnassignedItems = activeItems.filter((item) => !hasAssignedCompany(item));
  const budgetReport = buildBudgetReport(activeItems);
  const advancedReport = buildAdvancedReport(activeItems, lateItems, reminderItems, budgetReport);

  const subject = `Reporting DI/DT - ${todayLabel}`;
  const lines = [
    'Bonjour,',
    '',
    `Voici le point DI/DT au ${todayLabel}.`,
    '',
    'Indicateurs',
    `- DI/DT suivies : ${activeItems.length}`,
    `- En cours : ${countByStatus(activeItems, 'en cours')}`,
    `- À lancer : ${countByStatus(activeItems, 'a lancer')}`,
    `- À qualifier : ${countByStatus(activeItems, 'a qualifier')}`,
    `- À relancer : ${reminderItems.length}`,
    `- En retard : ${lateItems.length}`,
    `- Bloquées : ${blockedItems.length}`,
    `- Affectées société : ${companyAssignedItems.length}`,
    `- Sans société : ${companyUnassignedItems.length}`,
    `- Réalisées à vérifier : ${countByStatus(activeItems, 'realisee a verifier')}`,
    '',
    'Répartition par étape',
    ...formatDistribution(groupByValue(activeItems, (item) => item.currentStage || 'Sans étape')),
    '',
    'Répartition par acteur',
    ...formatDistribution(groupByValue(activeItems, (item) => item.actor || 'Acteur non renseigné')),
    '',
    'Répartition par demandeur',
    ...formatDistribution(groupByValue(activeItems, (item) => item.requester || 'Demandeur non renseigné')),
    '',
    'DI/DT en retard',
    ...formatReportingItems(lateItems, 8, true),
    '',
    'Relances à faire',
    ...formatReportingItems(reminderItems, 8, false),
    '',
    'Blocages',
    ...formatBlockedItems(blockedItems, 6),
    '',
    'Prochaines échéances',
    ...formatReportingItems(upcomingItems, 8, true),
    '',
    'Cordialement,',
    '',
    'Julien SUBILS',
  ];

  return {
    subject,
    body: lines.join('\r\n'),
    count: activeItems.length,
    lateItems,
    reminderItems,
    blockedItems,
    upcomingItems,
    companyAssignedItems,
    companyUnassignedItems,
    companyAssignedTotal: companyAssignedItems.length,
    companyUnassignedTotal: companyUnassignedItems.length,
    alertReminderTotal,
    preAlertReminderTotal,
    alertReminderDetails: getReminderEmailDetails(alertItems, 'alert'),
    preAlertReminderDetails: getReminderEmailDetails(preAlertItems, 'prealert'),
    activeItems,
    budgetReport,
    advancedReport,
    statusGroups: groupByValue(activeItems, (item) => item.internalStatus || 'Sans statut'),
    mechanismGroups: groupByValue(activeItems, (item) => item.contractMechanism || 'Sans mecanisme'),
    companyGroups: groupByValue(activeItems, (item) => getAssignedCompany(item) || 'Société non affectée'),
    stageGroups: groupByValue(activeItems, (item) => item.currentStage || 'Sans etape'),
    actorGroups: groupByValue(activeItems, (item) => item.actor || 'Acteur non renseigne'),
    requesterGroups: groupByValue(activeItems, (item) => item.requester || 'Demandeur non renseigne'),
  };
}

function renderReportingVisual(report) {
  if (!dom.reportingVisual) return;

  const kpis = [
    { label: 'Suivies', value: report.count, tone: 'primary' },
    { label: 'En retard', value: report.lateItems.length, tone: report.lateItems.length ? 'danger' : 'ok' },
    { label: 'A relancer', value: report.reminderItems.length, tone: report.reminderItems.length ? 'warning' : 'ok' },
    { label: 'Bloquees', value: report.blockedItems.length, tone: report.blockedItems.length ? 'danger' : 'ok' },
    { label: 'Affectees societe', value: report.companyAssignedTotal, tone: report.companyAssignedTotal ? 'ok' : 'warning' },
  ];

  dom.reportingVisual.innerHTML = `
    <div class="reporting-kpis">
      ${kpis.map((kpi) => `
        <div class="reporting-kpi ${kpi.tone}">
          <span>${escapeHtml(kpi.label)}</span>
          <strong>${kpi.value}</strong>
        </div>
      `).join('')}
    </div>
    <div class="reporting-layout">
      <section class="reporting-panel">
        <h3>Repartition par etape</h3>
        ${reportingBars(report.stageGroups, report.count)}
      </section>
      <section class="reporting-panel">
        <h3>Repartition par acteur</h3>
        ${reportingBars(report.actorGroups, report.count)}
      </section>
      <section class="reporting-panel">
        <h3>Repartition par demandeur</h3>
        ${reportingBars(report.requesterGroups, report.count)}
      </section>
      <section class="reporting-panel">
        <h3>DI/DT par societe</h3>
        ${reportingBars(report.companyGroups, report.count)}
      </section>
      <section class="reporting-panel attention">
        <h3>Points d'attention</h3>
        ${reportingAttentionList(report)}
      </section>
    </div>
  `;
}

function reportingBars(groups, total) {
  const rows = Object.entries(groups)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
    .slice(0, 6);

  if (!rows.length) return '<div class="reporting-empty">Aucune donnee</div>';

  return rows.map(([label, count]) => {
    const percent = total ? Math.max(6, Math.round((count / total) * 100)) : 0;
    return `
      <div class="reporting-bar-row">
        <div class="reporting-bar-label">
          <span>${escapeHtml(label)}</span>
          <strong>${count}</strong>
        </div>
        <div class="reporting-bar-track"><span style="width:${percent}%"></span></div>
      </div>
    `;
  }).join('');
}

function reportingAttentionList(report) {
  const rows = [
    ...report.lateItems.slice(0, 4).map((item) => ({ tone: 'danger', label: 'Retard', item, date: formatIsoDate(getDueDate(item)) })),
    ...report.reminderItems.slice(0, 3).map((item) => ({ tone: 'warning', label: 'Relance', item, date: formatIsoDate(item.reminderDate) })),
    ...report.blockedItems.slice(0, 3).map((item) => ({ tone: 'danger', label: 'Blocage', item, date: '' })),
  ].slice(0, 8);

  if (!rows.length) return '<div class="reporting-empty">Aucun point critique</div>';

  return `
    <div class="reporting-attention-list">
      ${rows.map((row) => `
        <div class="reporting-attention-item">
          <span class="reporting-pill ${row.tone}">${escapeHtml(row.label)}</span>
          <strong>${escapeHtml(row.item.number || 'Sans numero')}</strong>
          <span>${escapeHtml(row.item.actor || 'Acteur non renseigne')}</span>
          ${row.date ? `<em>${escapeHtml(row.date)}</em>` : ''}
        </div>
      `).join('')}
    </div>
  `;
}
function openReportingDashboard() {
  const report = buildReportingEmail();
  const popup = window.open('', 'didtReportingDashboard');
  if (!popup) {
    alert('Ouverture bloquée par le navigateur. Autorisez les pop-ups pour ouvrir le reporting.');
    return;
  }

  popup.document.open();
  popup.document.write(buildReportingDashboardHtml(report));
  popup.document.close();
}

function buildReportingDashboardHtml(report) {
  const todayLabel = new Date().toLocaleDateString('fr-FR');
  const completionCount = countByStatus(report.activeItems, 'realisee a verifier') + countByStatus(report.activeItems, 'cloturee');
  const progress = report.count ? Math.round((completionCount / report.count) * 100) : 0;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reporting DI/DT</title>
  <style>${reportingDashboardCss()}</style>
</head>
<body>
  <main class="dashboard">
    <header class="hero">
      <div>
        <p class="eyebrow">Pilotage DI/DT</p>
        <h1>Reporting travaux</h1>
        <p>Vue consolidée au ${escapeHtml(todayLabel)} - ${report.count} DI/DT non archivées suivies.</p>
      </div>
      <div class="hero-actions">
        <button type="button" onclick="window.print()">Exporter PDF</button>
        <div class="hero-score">
          <span>Avancement</span>
          <strong>${progress}%</strong>
        </div>
      </div>
    </header>

    <section class="kpi-grid">
      ${dashboardKpi('DI/DT suivies', report.count, 'base')}
      ${dashboardKpi('En retard', report.lateItems.length, report.lateItems.length ? 'danger' : 'ok')}
      ${dashboardKpi('À relancer', report.reminderItems.length, report.reminderItems.length ? 'warning' : 'ok')}
      ${dashboardKpi('Bloquées', report.blockedItems.length, report.blockedItems.length ? 'danger' : 'ok')}
      ${dashboardKpi('En cours', countByStatus(report.activeItems, 'en cours'), 'base')}
      ${dashboardKpi('À lancer', countByStatus(report.activeItems, 'a lancer'), 'warning')}
      ${dashboardKpi('Affectées société', report.companyAssignedTotal, report.companyUnassignedTotal ? 'warning' : 'ok')}
      ${dashboardKpi('Sans société', report.companyUnassignedTotal, report.companyUnassignedTotal ? 'danger' : 'ok')}
      ${dashboardKpi('Budget estimé', formatCurrency(report.budgetReport.estimatedTotal), 'base')}
      ${dashboardKpi('Budget engagé', formatCurrency(report.budgetReport.committedTotal), report.budgetReport.committedTotal ? 'base' : 'ok')}
      ${dashboardClickableKpi('Relances alertes', report.alertReminderTotal, report.alertReminderTotal ? 'base' : 'ok', 'alert-reminder-details')}
      ${dashboardClickableKpi('Relances pré-alertes', report.preAlertReminderTotal, report.preAlertReminderTotal ? 'base' : 'ok', 'prealert-reminder-details')}
    </section>

    <section id="alert-reminder-details" class="panel full reminder-detail-panel is-hidden">
      <div class="panel-title">
        <h2>Détail des relances alertes</h2>
        <span>${report.alertReminderDetails.length} relance(s)</span>
      </div>
      ${dashboardReminderDetails(report.alertReminderDetails)}
    </section>

    <section id="prealert-reminder-details" class="panel full reminder-detail-panel is-hidden">
      <div class="panel-title">
        <h2>Détail des relances pré-alertes</h2>
        <span>${report.preAlertReminderDetails.length} relance(s)</span>
      </div>
      ${dashboardReminderDetails(report.preAlertReminderDetails)}
    </section>

    <section class="grid two">
      ${dashboardPanel('Santé globale', dashboardHealth(report.advancedReport))}
      ${dashboardPanel('Délais et anticipation', dashboardDelayMetrics(report.advancedReport))}
    </section>

    <section class="grid three">
      ${dashboardPanel('Top urgences', dashboardRiskList(report.advancedReport.riskItems))}
      ${dashboardPanel('À sécuriser', dashboardSecurityList(report.advancedReport))}
      ${dashboardPanel('Plus anciennes ouvertes', dashboardOldOpenList(report.advancedReport.oldOpenItems))}
    </section>


    <section class="grid two">
      ${dashboardPanel('Répartition par statut', dashboardBars(report.statusGroups, report.count, 'status'))}
      ${dashboardPanel('Répartition par étape', dashboardBars(report.stageGroups, report.count, 'stage'))}
    </section>

    <section class="grid three">
      ${dashboardPanel('Répartition par acteur', dashboardBars(report.actorGroups, report.count, 'actor'))}
      ${dashboardPanel('Répartition par demandeur', dashboardBars(report.requesterGroups, report.count, 'requester'))}
      ${dashboardPanel('DI/DT par société', dashboardBars(report.companyGroups, report.count, 'company'))}
    </section>

    <section class="grid three">
      ${dashboardPanel('Sociétés à affecter', dashboardList(report.companyUnassignedItems, 'danger', true))}
    </section>
    <section class="grid three contractual-grid">
      ${dashboardPanel('Synthèse contractualisation', dashboardBudgetSummary(report.budgetReport))}
      ${dashboardPanel('Camembert mécanismes', dashboardPie(report.budgetReport.mechanismCountGroups, report.count, 'mechanism-count'))}
      ${dashboardPanel('Camembert budget engagé', dashboardPie(report.budgetReport.committedByMechanism, report.budgetReport.committedTotal, 'mechanism-budget', true))}
    </section>

    <section class="grid three">
      ${dashboardPanel('Budget engagé par société', dashboardBars(report.advancedReport.committedByCompany, report.budgetReport.committedTotal, 'company-budget', true))}
      ${dashboardPanel('Budget estimé par mécanisme', dashboardBars(report.advancedReport.estimatedByMechanism, report.budgetReport.estimatedTotal, 'mechanism-estimated', true))}
      ${dashboardPanel('Relances par acteur', dashboardBars(report.advancedReport.reminderByActor, Object.values(report.advancedReport.reminderByActor).reduce((sum, value) => sum + value, 0), 'reminder-actor'))}
    </section>

    <section class="grid two">
      ${dashboardPanel('Répartition par priorité', dashboardPie(report.advancedReport.priorityGroups, report.count, 'priority'))}
      ${dashboardPanel('Répartition par type de suivi', dashboardPie(report.advancedReport.trackingTypeGroups, report.count, 'tracking-type'))}
    </section>

    <section class="grid three">
      ${dashboardPanel('DI/DT en retard', dashboardList(report.lateItems, 'danger', true))}
      ${dashboardPanel('Relances à faire', dashboardList(report.reminderItems, 'warning', false))}
      ${dashboardPanel('Blocages', dashboardBlockedList(report.blockedItems))}
    </section>

    <section class="panel full">
      <div class="panel-title">
        <h2>Prochaines échéances</h2>
        <span>${report.upcomingItems.length} élément(s)</span>
      </div>
      ${dashboardTable(report.upcomingItems)}
    </section>

    <section class="panel full dashboard-filter-panel">
      <div class="panel-title">
        <h2>Vue filtrable des DI/DT</h2>
        <span>${report.activeItems.length} élément(s)</span>
      </div>
      ${dashboardFilterControls(report)}
      ${dashboardFullTable(report.activeItems)}
    </section>
  </main>
  <script>
    document.querySelectorAll('[data-detail-target]').forEach((card) => {
      card.addEventListener('click', () => {
        const target = document.getElementById(card.dataset.detailTarget);
        if (!target) return;
        const wasHidden = target.classList.contains('is-hidden');
        document.querySelectorAll('.reminder-detail-panel').forEach((panel) => { panel.classList.add('is-hidden'); });
        target.classList.toggle('is-hidden', !wasHidden);
        if (wasHidden) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    document.querySelectorAll('[data-dashboard-filter]').forEach((select) => {
      select.addEventListener('change', () => {
        const filters = Object.fromEntries(Array.from(document.querySelectorAll('[data-dashboard-filter]')).map((input) => [input.dataset.dashboardFilter, input.value]));
        document.querySelectorAll('[data-didt-row]').forEach((row) => {
          const visible = (!filters.status || row.dataset.status === filters.status) &&
            (!filters.actor || row.dataset.actor === filters.actor) &&
            (!filters.mechanism || row.dataset.mechanism === filters.mechanism);
          row.hidden = !visible;
        });
      });
    });
  </script>
</body>
</html>`;
}

function buildAdvancedReport(rows, lateItems, reminderItems, budgetReport) {
  const today = new Date().toISOString().slice(0, 10);
  const total = rows.length || 0;
  const noActorItems = rows.filter((item) => !item.actor && !isClosed(item));
  const noNextActionItems = rows.filter((item) => !item.nextAction && !isClosed(item));
  const noEstimatedBudgetItems = rows.filter((item) => parseAmount(item.estimatedAmount) <= 0 && !isClosed(item));
  const noCommittedBudgetItems = rows.filter((item) => parseAmount(item.committedAmount) <= 0 && !isClosed(item));
  const lateWithoutReminderItems = lateItems.filter((item) => getReminderEmailCount(item, 'alert') === 0);
  const dueSoon7Items = rows.filter((item) => {
    const dueDate = getDueDate(item);
    if (!dueDate || isClosed(item)) return false;
    const limit = new Date();
    limit.setDate(limit.getDate() + 7);
    return dueDate >= today && dueDate <= limit.toISOString().slice(0, 10);
  });
  const dueSoon30Items = rows.filter((item) => {
    const dueDate = getDueDate(item);
    if (!dueDate || isClosed(item)) return false;
    const limit = new Date();
    limit.setDate(limit.getDate() + 30);
    return dueDate >= today && dueDate <= limit.toISOString().slice(0, 10);
  });

  const lateDays = lateItems.map((item) => daysBetween(getDueDate(item), today)).filter((value) => value > 0);
  const ages = rows.filter((item) => !isClosed(item)).map((item) => daysBetween(getOpenDate(item), today)).filter((value) => value >= 0);
  const oldOpenItems = rows
    .filter((item) => !isClosed(item))
    .map((item) => ({ item, age: daysBetween(getOpenDate(item), today) }))
    .sort((a, b) => b.age - a.age)
    .slice(0, 5);

  const reminderEntries = rows.flatMap((item) => (item.history || [])
    .filter((entry) => isReminderEmailEntry(entry))
    .map((entry) => ({ item, entry })));
  const reminderByActor = reminderEntries.reduce((groups, row) => {
    const key = row.item.actor || 'Acteur non renseigné';
    groups[key] = (groups[key] || 0) + 1;
    return groups;
  }, {});
  const lastReminderAges = rows.map((item) => {
    const last = (item.history || []).filter((entry) => isReminderEmailEntry(entry)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
    return last ? daysBetween(String(last.date || '').slice(0, 10), today) : null;
  }).filter((value) => value !== null && value >= 0);

  const riskItems = rows
    .filter((item) => !isClosed(item))
    .map((item) => ({ item, score: getRiskScore(item, today) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  const healthPenalties = [
    percent(lateItems.length, total) * 0.35,
    percent(noActorItems.length, total) * 0.2,
    percent(noNextActionItems.length, total) * 0.15,
    percent(noEstimatedBudgetItems.length, total) * 0.1,
    percent(lateWithoutReminderItems.length, total) * 0.2,
  ];
  const healthScore = Math.max(0, Math.round(100 - healthPenalties.reduce((sum, value) => sum + value, 0)));

  return {
    healthScore,
    lateRate: percent(lateItems.length, total),
    noActorRate: percent(noActorItems.length, total),
    noNextActionRate: percent(noNextActionItems.length, total),
    budgetCommitmentRate: budgetReport.estimatedTotal ? Math.round((budgetReport.committedTotal / budgetReport.estimatedTotal) * 100) : 0,
    averageAge: average(ages),
    averageLateDays: average(lateDays),
    maxLateDays: lateDays.length ? Math.max(...lateDays) : 0,
    dueSoon7Items,
    dueSoon30Items,
    noActorItems,
    noNextActionItems,
    noEstimatedBudgetItems,
    noCommittedBudgetItems,
    lateWithoutReminderItems,
    oldOpenItems,
    riskItems,
    reminderByActor,
    averageDaysSinceReminder: average(lastReminderAges),
    priorityGroups: groupByValue(rows, (item) => item.priority || 'Sans priorité'),
    trackingTypeGroups: groupByValue(rows, (item) => item.trackingType || 'Sans type'),
    committedByCompany: sumByValue(rows, (item) => item.companySelected || item.companyExpected || 'Société non renseignée', (item) => parseAmount(item.committedAmount)),
    estimatedByMechanism: budgetReport.estimatedByMechanism,
  };
}

function getOpenDate(item) {
  return String(item.receivedAt || item.createdAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
}

function daysBetween(startIso, endIso) {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.round((end - start) / 86400000);
}

function average(values) {
  if (!values.length) return 0;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function percent(value, total) {
  return total ? Math.round((value / total) * 100) : 0;
}

function getRiskScore(item, today) {
  const dueDate = getDueDate(item);
  let score = 0;
  if (dueDate && dueDate < today) score += 40 + Math.min(30, daysBetween(dueDate, today));
  if (item.reminderDate && item.reminderDate <= today) score += 15;
  if (item.blockedReason) score += 25;
  if (!item.actor) score += 20;
  if (!item.nextAction) score += 15;
  if (parseAmount(item.estimatedAmount) <= 0) score += 5;
  return score;
}

function getAssignedCompany(item) {
  return String(item.companySelected || item.companyExpected || '').trim();
}

function hasAssignedCompany(item) {
  return Boolean(getAssignedCompany(item));
}

function buildBudgetReport(rows) {
  const estimatedTotal = rows.reduce((total, item) => total + parseAmount(item.estimatedAmount), 0);
  const committedTotal = rows.reduce((total, item) => total + parseAmount(item.committedAmount), 0);
  const itemsWithEstimated = rows.filter((item) => parseAmount(item.estimatedAmount) > 0).length;
  const itemsWithCommitted = rows.filter((item) => parseAmount(item.committedAmount) > 0).length;

  return {
    estimatedTotal,
    committedTotal,
    remainingEstimated: Math.max(0, estimatedTotal - committedTotal),
    itemsWithEstimated,
    itemsWithCommitted,
    mechanismCountGroups: groupByValue(rows, (item) => item.contractMechanism || 'Sans mecanisme'),
    committedByMechanism: sumByValue(rows, (item) => item.contractMechanism || 'Sans mecanisme', (item) => parseAmount(item.committedAmount)),
    estimatedByMechanism: sumByValue(rows, (item) => item.contractMechanism || 'Sans mecanisme', (item) => parseAmount(item.estimatedAmount)),
  };
}

function parseAmount(value) {
  if (value === null || value === undefined || value === '') return 0;
  const normalized = String(value).replace(/\s/g, '').replace(/€/g, '').replace(/,/g, '.');
  const amount = Number.parseFloat(normalized);
  return Number.isFinite(amount) ? amount : 0;
}

function sumByValue(rows, getValue, getAmount) {
  return rows.reduce((groups, item) => {
    const amount = getAmount(item);
    if (amount <= 0) return groups;
    const key = getValue(item);
    groups[key] = (groups[key] || 0) + amount;
    return groups;
  }, {});
}

function formatCurrency(value) {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function dashboardHealth(report) {
  return `
    <div class="health-layout">
      <div class="score-ring" style="--score:${report.healthScore}"><span>${report.healthScore}</span><em>/100</em></div>
      <div class="health-bars">
        ${dashboardMiniGauge('Retard', report.lateRate, report.lateRate > 20 ? 'danger' : 'ok')}
        ${dashboardMiniGauge('Sans acteur', report.noActorRate, report.noActorRate > 10 ? 'warning' : 'ok')}
        ${dashboardMiniGauge('Sans action', report.noNextActionRate, report.noNextActionRate > 10 ? 'warning' : 'ok')}
        ${dashboardMiniGauge('Budget engagé', report.budgetCommitmentRate, 'ok')}
      </div>
    </div>
  `;
}

function dashboardMiniGauge(label, value, tone) {
  return `
    <div class="mini-gauge ${tone}">
      <div><span>${escapeHtml(label)}</span><strong>${value}%</strong></div>
      <div class="mini-track"><i style="width:${Math.min(100, Math.max(0, value))}%"></i></div>
    </div>
  `;
}

function dashboardDelayMetrics(report) {
  return `
    <div class="metric-grid">
      <div><span>Âge moyen ouvert</span><strong>${report.averageAge} j</strong></div>
      <div><span>Retard moyen</span><strong>${report.averageLateDays} j</strong></div>
      <div><span>Retard max</span><strong>${report.maxLateDays} j</strong></div>
      <div><span>Échéances 7 j</span><strong>${report.dueSoon7Items.length}</strong></div>
      <div><span>Échéances 30 j</span><strong>${report.dueSoon30Items.length}</strong></div>
      <div><span>Depuis dernière relance</span><strong>${report.averageDaysSinceReminder} j</strong></div>
    </div>
  `;
}

function dashboardRiskList(rows) {
  if (!rows.length) return '<p class="empty">Aucune urgence forte.</p>';
  return `<div class="item-list">${rows.map(({ item, score }) => `
    <article class="list-item">
      <span class="pill danger">Score ${score}</span>
      <strong>${escapeHtml(item.number || 'Sans numéro')}</strong>
      <p>${escapeHtml(item.nextAction || getShortDesignation(item))}</p>
      <small>${escapeHtml(item.actor || 'Acteur non renseigné')}</small>
    </article>
  `).join('')}</div>`;
}

function dashboardSecurityList(report) {
  const rows = [
    ['Sans acteur', report.noActorItems.length],
    ['Sans prochaine action', report.noNextActionItems.length],
    ['Sans budget estimé', report.noEstimatedBudgetItems.length],
    ['Sans budget engagé', report.noCommittedBudgetItems.length],
    ['En retard sans relance', report.lateWithoutReminderItems.length],
  ];
  return `<div class="security-list">${rows.map(([label, value]) => `<div><span>${escapeHtml(label)}</span><strong>${value}</strong></div>`).join('')}</div>`;
}

function dashboardOldOpenList(rows) {
  if (!rows.length) return '<p class="empty">Aucune DI/DT ouverte.</p>';
  return `<div class="item-list">${rows.map(({ item, age }) => `
    <article class="list-item">
      <span class="pill warning">${age} j</span>
      <strong>${escapeHtml(item.number || 'Sans numéro')}</strong>
      <p>${escapeHtml(getShortDesignation(item))}</p>
      <small>${escapeHtml(item.actor || 'Acteur non renseigné')}</small>
    </article>
  `).join('')}</div>`;
}
function dashboardBudgetSummary(report) {
  const ratio = report.estimatedTotal ? Math.round((report.committedTotal / report.estimatedTotal) * 100) : 0;
  return `
    <div class="budget-summary">
      <div><span>Estimé</span><strong>${formatCurrency(report.estimatedTotal)}</strong></div>
      <div><span>Engagé</span><strong>${formatCurrency(report.committedTotal)}</strong></div>
      <div><span>Reste estimé</span><strong>${formatCurrency(report.remainingEstimated)}</strong></div>
      <div><span>DI/DT avec estimatif</span><strong>${report.itemsWithEstimated}</strong></div>
      <div><span>DI/DT engagées</span><strong>${report.itemsWithCommitted}</strong></div>
      <div><span>Taux engagé</span><strong>${ratio}%</strong></div>
    </div>
  `;
}

function dashboardPie(groups, total, type, isCurrency = false) {
  const rows = Object.entries(groups)
    .filter(([, value]) => value > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (!rows.length || total <= 0) return '<p class="empty">Aucune donnée exploitable.</p>';

  let current = 0;
  const segments = rows.map(([, value], index) => {
    const start = current;
    const end = current + (value / total) * 100;
    current = end;
    return `var(--chart-${index}) ${start}% ${end}%`;
  }).join(', ');

  return `
    <div class="pie-layout ${escapeHtml(type)}">
      <div class="pie" style="background: conic-gradient(${segments});"><span>${isCurrency ? formatCurrency(total) : total}</span></div>
      <div class="pie-legend">
        ${rows.map(([label, value], index) => `
          <div><i style="background:var(--chart-${index})"></i><span>${escapeHtml(label)}</span><strong>${isCurrency ? formatCurrency(value) : value}</strong></div>
        `).join('')}
      </div>
    </div>
  `;
}
function dashboardKpi(label, value, tone) {
  return `
    <article class="kpi ${tone}">
      <span>${escapeHtml(label)}</span>
      <strong>${value}</strong>
    </article>
  `;
}

function dashboardClickableKpi(label, value, tone, targetId) {
  return `
    <button class="kpi ${tone} clickable" type="button" data-detail-target="${escapeHtml(targetId)}">
      <span>${escapeHtml(label)}</span>
      <strong>${value}</strong>
      <em>Voir le détail</em>
    </button>
  `;
}

function dashboardReminderDetails(rows) {
  if (!rows.length) return '<p class="empty">Aucune relance tracée.</p>';

  return `
    <div class="reminder-detail-list">
      ${rows.map((entry) => `
        <article class="reminder-detail-item">
          <div>
            <span class="pill ${entry.reminderType === 'prealert' ? 'warning' : 'danger'}">${entry.reminderType === 'prealert' ? 'Pré-alerte' : 'Alerte'}</span>
            <strong>${escapeHtml(entry.number || 'Sans numéro')}</strong>
            <small>${escapeHtml(entry.date || 'Date non renseignée')}</small>
          </div>
          <p>${escapeHtml(entry.subject || entry.text || 'Relance email')}</p>
          <dl>
            <dt>Acteur</dt><dd>${escapeHtml(entry.actor || '-')}</dd>
            <dt>Demandeur</dt><dd>${escapeHtml(entry.requester || '-')}</dd>
          </dl>
          ${entry.body ? `<pre>${escapeHtml(entry.body)}</pre>` : ''}
        </article>
      `).join('')}
    </div>
  `;
}
function dashboardPanel(title, content) {
  return `
    <section class="panel">
      <div class="panel-title"><h2>${escapeHtml(title)}</h2></div>
      ${content}
    </section>
  `;
}

function dashboardBars(groups, total, type, isCurrency = false) {
  const rows = Object.entries(groups)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'))
    .slice(0, 8);

  if (!rows.length) return '<p class="empty">Aucune donnée.</p>';

  return `<div class="bars ${type}">${rows.map(([label, count], index) => {
    const percent = total ? Math.round((count / total) * 100) : 0;
    return `
      <div class="bar-row">
        <div class="bar-label"><span>${escapeHtml(label)}</span><strong>${isCurrency ? formatCurrency(count) : count}</strong></div>
        <div class="bar-track"><span class="bar-color-${index % 6}" style="width:${Math.max(4, percent)}%"></span></div>
      </div>
    `;
  }).join('')}</div>`;
}

function dashboardList(rows, tone, includeDueDate) {
  if (!rows.length) return '<p class="empty">Aucun élément.</p>';

  return `<div class="item-list">${rows.slice(0, 8).map((item) => {
    const date = includeDueDate ? formatIsoDate(getDueDate(item)) : formatIsoDate(item.reminderDate);
    return `
      <article class="list-item">
        <span class="pill ${tone}">${date || 'Sans date'}</span>
        <strong>${escapeHtml(item.number || 'Sans numéro')}</strong>
        <p>${escapeHtml(item.nextAction || getShortDesignation(item))}</p>
        <small>${escapeHtml(item.actor || 'Acteur non renseigné')}</small>
      </article>
    `;
  }).join('')}</div>`;
}

function dashboardBlockedList(rows) {
  if (!rows.length) return '<p class="empty">Aucun blocage.</p>';

  return `<div class="item-list">${rows.slice(0, 8).map((item) => `
    <article class="list-item">
      <span class="pill danger">Blocage</span>
      <strong>${escapeHtml(item.number || 'Sans numéro')}</strong>
      <p>${escapeHtml(item.blockedReason || 'Blocage non précisé')}</p>
      <small>${escapeHtml(item.actor || 'Acteur non renseigné')}</small>
    </article>
  `).join('')}</div>`;
}

function dashboardFilterControls(report) {
  return `
    <div class="dashboard-filters">
      ${dashboardSelect('status', 'Statut', report.statusGroups)}
      ${dashboardSelect('actor', 'Acteur', report.actorGroups)}
      ${dashboardSelect('mechanism', 'Mécanisme', report.mechanismGroups)}
    </div>
  `;
}

function dashboardSelect(name, label, groups) {
  const options = Object.keys(groups).sort((a, b) => a.localeCompare(b, 'fr'));
  return `
    <label>${escapeHtml(label)}
      <select data-dashboard-filter="${escapeHtml(name)}">
        <option value="">Tous</option>
        ${options.map((option) => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join('')}
      </select>
    </label>
  `;
}

function dashboardFullTable(rows) {
  if (!rows.length) return '<p class="empty">Aucune DI/DT.</p>';

  return `
    <table class="dashboard-full-table">
      <thead><tr><th>DI/DT</th><th>Statut</th><th>Étape</th><th>Mécanisme</th><th>Acteur</th><th>Échéance</th><th>Budget engagé</th></tr></thead>
      <tbody>
        ${rows.map((item) => `
          <tr data-didt-row data-status="${escapeHtml(item.internalStatus || '')}" data-actor="${escapeHtml(item.actor || 'Acteur non renseigne')}" data-mechanism="${escapeHtml(item.contractMechanism || 'Sans mecanisme')}">
            <td>${escapeHtml(item.number || '')}</td>
            <td>${escapeHtml(item.internalStatus || '')}</td>
            <td>${escapeHtml(item.currentStage || '')}</td>
            <td>${escapeHtml(item.contractMechanism || '')}</td>
            <td>${escapeHtml(item.actor || 'Acteur non renseigné')}</td>
            <td>${escapeHtml(formatIsoDate(getDueDate(item)))}</td>
            <td>${escapeHtml(formatCurrency(parseAmount(item.committedAmount)))}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}
function dashboardTable(rows) {
  if (!rows.length) return '<p class="empty">Aucune échéance à venir.</p>';

  return `
    <table>
      <thead>
        <tr><th>DI/DT</th><th>Échéance</th><th>Statut</th><th>Acteur</th><th>Prochaine action</th></tr>
      </thead>
      <tbody>
        ${rows.map((item) => `
          <tr>
            <td>${escapeHtml(item.number || '')}</td>
            <td>${escapeHtml(formatIsoDate(getDueDate(item)))}</td>
            <td>${escapeHtml(item.internalStatus || '')}</td>
            <td>${escapeHtml(item.actor || 'Acteur non renseigné')}</td>
            <td>${escapeHtml(item.nextAction || '')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function reportingDashboardCss() {
  return `
    :root { --bg:#f3f6f8; --panel:#ffffff; --text:#172033; --muted:#64748b; --border:#d7dde6; --teal:#0f766e; --teal2:#2da99c; --blue:#2563eb; --danger:#b42318; --warning:#b7791f; --ok:#047857; --chart-0:#0f766e; --chart-1:#2563eb; --chart-2:#d97706; --chart-3:#7c3aed; --chart-4:#dc2626; --chart-5:#0891b2; }
    * { box-sizing:border-box; }
    body { margin:0; background:var(--bg); color:var(--text); font-family:Arial, Helvetica, sans-serif; }
    .dashboard { padding:22px; display:grid; gap:16px; }
    .hero { display:grid; grid-template-columns:1fr auto; gap:18px; align-items:center; background:linear-gradient(135deg, #0f766e, #2563eb); color:#fff; border-radius:8px; padding:22px 24px; }
    .eyebrow { margin:0 0 6px; text-transform:uppercase; letter-spacing:.08em; font-size:12px; opacity:.82; }
    h1 { margin:0; font-size:34px; letter-spacing:0; }
    .hero p:last-child { margin:8px 0 0; opacity:.88; }
    .hero-score { min-width:150px; border:1px solid rgba(255,255,255,.35); border-radius:8px; padding:14px; text-align:center; background:rgba(255,255,255,.12); }
    .hero-score span { display:block; font-size:12px; opacity:.82; text-transform:uppercase; font-weight:700; }
    .hero-score strong { display:block; margin-top:6px; font-size:38px; line-height:1; }
    .kpi-grid { display:grid; grid-template-columns:repeat(6, minmax(120px, 1fr)); gap:12px; }
    .kpi, .panel { background:var(--panel); border:1px solid var(--border); border-radius:8px; box-shadow:0 8px 22px rgba(15,23,42,.06); }
    .kpi { min-height:96px; padding:14px; border-top:5px solid var(--blue); text-align:left; }
    button.kpi { cursor:pointer; font:inherit; color:inherit; }
    button.kpi.clickable { position:relative; transition:transform .12s ease, box-shadow .12s ease; }
    button.kpi.clickable:hover { transform:translateY(-2px); box-shadow:0 12px 28px rgba(15,23,42,.12); }
    button.kpi.clickable em { display:block; margin-top:8px; color:var(--blue); font-size:12px; font-style:normal; font-weight:700; }
    .kpi span { color:var(--muted); font-size:12px; font-weight:700; text-transform:uppercase; }
    .kpi strong { display:block; margin-top:10px; font-size:34px; line-height:1; }
    .kpi.ok { border-top-color:var(--ok); } .kpi.warning { border-top-color:#f2c037; } .kpi.danger { border-top-color:var(--danger); }
    .grid { display:grid; gap:16px; } .grid.two { grid-template-columns:1fr 1fr; } .grid.three { grid-template-columns:repeat(3, 1fr); }
    .panel { padding:16px; min-width:0; }
    .panel.full { overflow:auto; }
    .panel-title { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:12px; }
    .panel-title h2 { margin:0; font-size:17px; }
    .panel-title span { color:var(--muted); font-size:13px; }
    .bar-row { display:grid; gap:6px; margin-bottom:12px; }
    .bar-label { display:grid; grid-template-columns:1fr auto; gap:8px; font-size:13px; }
    .bar-label span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .bar-track { height:10px; background:#e8edf3; border-radius:999px; overflow:hidden; }
    .bar-track span { display:block; height:100%; border-radius:inherit; }
    .bar-color-0 { background:#0f766e; } .bar-color-1 { background:#2563eb; } .bar-color-2 { background:#d97706; } .bar-color-3 { background:#7c3aed; } .bar-color-4 { background:#dc2626; } .bar-color-5 { background:#0891b2; }
    .health-layout { display:grid; grid-template-columns:150px 1fr; gap:16px; align-items:center; }
    .score-ring { --score:0; width:140px; aspect-ratio:1; border-radius:50%; display:grid; place-items:center; background:conic-gradient(#34d399 calc(var(--score) * 1%), #e8edf3 0); box-shadow:inset 0 0 0 24px #fff, 0 0 0 1px #e8edf3; }
    .score-ring span { font-size:36px; font-weight:900; line-height:1; }
    .score-ring em { margin-top:-34px; color:var(--muted); font-style:normal; font-size:12px; font-weight:800; }
    .health-bars { display:grid; gap:10px; }
    .mini-gauge { display:grid; gap:5px; }
    .mini-gauge > div:first-child { display:grid; grid-template-columns:1fr auto; gap:10px; font-size:12px; }
    .mini-track { height:9px; border-radius:999px; overflow:hidden; background:#e8edf3; }
    .mini-track i { display:block; height:100%; border-radius:inherit; background:#34d399; }
    .mini-gauge.warning .mini-track i { background:#f2c037; }
    .mini-gauge.danger .mini-track i { background:#b42318; }
    .metric-grid, .security-list { display:grid; grid-template-columns:repeat(2, minmax(120px, 1fr)); gap:10px; }
    .metric-grid div, .security-list div { border:1px solid #e8edf3; border-radius:8px; background:#fbfcfe; padding:10px; }
    .metric-grid span, .security-list span { display:block; color:var(--muted); font-size:12px; font-weight:800; text-transform:uppercase; }
    .metric-grid strong, .security-list strong { display:block; margin-top:6px; font-size:22px; }    .budget-summary { display:grid; grid-template-columns:repeat(2, minmax(130px, 1fr)); gap:10px; }
    .budget-summary div { border:1px solid #e8edf3; border-radius:8px; padding:10px; background:#fbfcfe; }
    .budget-summary span { display:block; color:var(--muted); font-size:12px; font-weight:700; text-transform:uppercase; }
    .budget-summary strong { display:block; margin-top:6px; font-size:20px; }
    .pie-layout { display:grid; grid-template-columns:230px 1fr; gap:22px; align-items:center; }
    .pie { width:220px; aspect-ratio:1; border-radius:50%; display:grid; place-items:center; box-shadow:inset 0 0 0 42px #fff, 0 0 0 1px #e8edf3; }
    .pie span { max-width:118px; text-align:center; font-size:16px; font-weight:900; }
    .pie-legend { display:grid; gap:8px; min-width:0; }
    .pie-legend div { display:grid; grid-template-columns:auto 1fr auto; gap:8px; align-items:center; font-size:12px; }
    .pie-legend i { width:10px; height:10px; border-radius:50%; }
    .pie-legend span { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }    .item-list { display:grid; gap:10px; }
    .list-item { border:1px solid #e8edf3; border-radius:8px; padding:10px; background:#fbfcfe; }
    .list-item strong { display:block; margin-top:7px; font-size:13px; }
    .list-item p { margin:5px 0; color:#334155; font-size:13px; line-height:1.35; }
    .list-item small { color:var(--muted); }
    .pill { display:inline-flex; border-radius:999px; padding:3px 8px; font-size:11px; font-weight:700; }
    .pill.warning { background:#fef0c7; color:#93370d; } .pill.danger { background:#fee4e2; color:#912018; }
    .hero-actions { display:grid; grid-template-columns:auto; gap:10px; justify-items:end; }
    .hero-actions button { cursor:pointer; border:1px solid rgba(255,255,255,.32); background:rgba(255,255,255,.14); color:#fff; border-radius:8px; padding:8px 12px; font-weight:800; }
    .dashboard-filters { display:grid; grid-template-columns:repeat(3, minmax(160px, 1fr)); gap:10px; margin-bottom:12px; }
    .dashboard-filters label { display:grid; gap:5px; color:var(--muted); font-size:12px; font-weight:800; text-transform:uppercase; }
    .dashboard-filters select { width:100%; border:1px solid var(--border); border-radius:8px; padding:8px 10px; background:#fff; color:var(--text); }
    .dashboard-full-table tr[hidden] { display:none; }
    @media print { .hero-actions button, .dashboard-filters { display:none; } body { background:#fff; } .dashboard { padding:0; } .panel, .kpi { box-shadow:none; break-inside:avoid; } }
    .empty { color:var(--muted); margin:0; }
    .reminder-detail-panel.is-hidden { display:none !important; }
    .reminder-detail-list { display:grid; grid-template-columns:repeat(2, minmax(260px, 1fr)); gap:12px; }
    .reminder-detail-item { border:1px solid #e8edf3; border-radius:8px; padding:12px; background:#fbfcfe; }
    .reminder-detail-item > div { display:grid; grid-template-columns:auto 1fr auto; gap:8px; align-items:center; }
    .reminder-detail-item p { margin:10px 0; font-weight:700; }
    .reminder-detail-item dl { display:grid; grid-template-columns:auto 1fr; gap:4px 10px; margin:0; font-size:12px; }
    .reminder-detail-item dt { color:var(--muted); }
    .reminder-detail-item dd { margin:0; }
    .reminder-detail-item pre { white-space:pre-wrap; max-height:180px; overflow:auto; margin:10px 0 0; padding:10px; border-radius:8px; background:#f1f5f9; font-family:Consolas, 'Courier New', monospace; font-size:12px; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { text-align:left; border-bottom:1px solid #e8edf3; padding:10px 8px; vertical-align:top; }
    th { color:#475569; font-size:12px; text-transform:uppercase; }
    tbody tr:hover { background:#f8fafc; }
    @media (max-width:1100px) { .kpi-grid { grid-template-columns:repeat(3, 1fr); } .grid.two, .grid.three, .reminder-detail-list, .dashboard-filters { grid-template-columns:1fr; } .pie-layout, .health-layout { grid-template-columns:1fr; } .hero { grid-template-columns:1fr; } }
    @media (max-width:700px) { .dashboard { padding:12px; } .kpi-grid { grid-template-columns:1fr 1fr; } h1 { font-size:28px; } }
  `;
}
function countByStatus(rows, expectedStatus) {
  return rows.filter((item) => normalizeText(item.internalStatus) === expectedStatus).length;
}

function groupByValue(rows, getValue) {
  return rows.reduce((groups, item) => {
    const key = getValue(item);
    groups[key] = (groups[key] || 0) + 1;
    return groups;
  }, {});
}

function formatDistribution(groups) {
  const rows = Object.entries(groups).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
  return rows.length ? rows.map(([label, count]) => `- ${label} : ${count}`) : ['- Aucun élément'];
}

function formatReportingItems(rows, limit, includeDueDate) {
  if (!rows.length) return ['- Aucun élément'];

  const visibleRows = rows.slice(0, limit).map((item) => {
    const dueDate = includeDueDate ? formatIsoDate(getDueDate(item)) : formatIsoDate(item.reminderDate);
    const dateText = dueDate ? ` - échéance ${dueDate}` : '';
    const actorText = item.actor ? ` - acteur ${item.actor}` : ' - acteur non renseigné';
    const actionText = item.nextAction ? ` - action : ${item.nextAction}` : '';
    return `- ${item.number || 'Sans numéro'}${dateText}${actorText}${actionText}`;
  });

  if (rows.length > limit) {
    visibleRows.push(`- ... ${rows.length - limit} autre(s) DI/DT dans l'outil`);
  }

  return visibleRows;
}

function formatBlockedItems(rows, limit) {
  if (!rows.length) return ['- Aucun blocage'];

  const visibleRows = rows.slice(0, limit).map((item) => {
    const actorText = item.actor ? ` - acteur ${item.actor}` : ' - acteur non renseigné';
    return `- ${item.number || 'Sans numéro'}${actorText} - blocage : ${item.blockedReason}`;
  });

  if (rows.length > limit) {
    visibleRows.push(`- ... ${rows.length - limit} autre(s) blocage(s) dans l'outil`);
  }

  return visibleRows;
}

function setReportingStatus(message, type) {
  if (!dom.reportingStatus) return;
  dom.reportingStatus.textContent = message;
  dom.reportingStatus.className = `status ${type || ''}`.trim();
}
function fillOptions() {
  fillSelect(dom.statusFilter, ['Tous les statuts', ...STATUSES], '');
  fillSelect(dom.stageFilter, ['Toutes les étapes', ...STAGES], '');
  fillSelect(dom.contractFilter, ['Tous les mécanismes', ...CONTRACT_MECHANISMS], '');
  fillSelect(dom.sortByDateFilter, ['Pas de tri', 'Plus urgent (proche)', 'Moins urgent (lointain)'], '');
  fillSelect(dom.fieldInternalStatus, EDITOR_STATUSES);
  fillSelect(dom.fieldCurrentStage, EDITOR_STAGES);
  fillSelect(dom.fieldPriority, PRIORITIES);
  fillSelect(dom.fieldTrackingType, TRACKING_TYPES);
  fillSelect(dom.fieldContractMechanism, CONTRACT_MECHANISMS);
  fillSelect(dom.fieldContractStatus, CONTRACT_STATUSES);
  updateActorFilter();
  fillSelect(dom.fieldCurrentStage, EDITOR_STAGES);
  fillSelect(dom.fieldPriority, PRIORITIES);
  fillSelect(dom.fieldTrackingType, TRACKING_TYPES);
  fillSelect(dom.fieldContractMechanism, CONTRACT_MECHANISMS);
  fillSelect(dom.fieldContractStatus, CONTRACT_STATUSES);
}

function fillSelect(select, values, emptyValue = null) {
  select.innerHTML = values.map((value, index) => {
    const optionValue = emptyValue !== null && index === 0 ? emptyValue : value;
    return `<option value="${escapeHtml(optionValue)}">${escapeHtml(value)}</option>`;
  }).join('');
}

function ensureSelectOption(select, value) {
  if (!select || !value || Array.from(select.options).some((option) => option.value === value)) return;
  select.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`);
}

function updateActorFilter() {
  if (!dom.actorFilter) return;
  const current = dom.actorFilter.value;
  const actors = [...new Set(items.map((item) => item.actor).filter((value) => value && value.trim()))]
    .sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));

  fillSelect(dom.actorFilter, ['Tous les acteurs', ...actors], '');
  if (actors.includes(current)) {
    dom.actorFilter.value = current;
  } else {
    dom.actorFilter.value = '';
  }
}

function bindEvents() {
  dom.newDidtBtn.addEventListener('click', () => openEditor());
  dom.importHistoryBtn.addEventListener('click', () => dom.importHistoryFile.click());
  dom.importHistoryFile.addEventListener('change', importHistoricalFile);
  dom.exportBtn.addEventListener('click', exportData);
  dom.importBtn.addEventListener('click', () => dom.importFile.click());
  dom.importFile.addEventListener('change', importData);
  dom.analyzeBtn.addEventListener('click', parseMailFromTextarea);
  dom.clearMailBtn.addEventListener('click', clearMail);
  dom.saveBtn.addEventListener('click', saveEditor);
  dom.deleteBtn.addEventListener('click', deleteCurrent);
  dom.addHistoryBtn.addEventListener('click', addHistoryNote);

  [dom.viewAlerts, dom.viewPreAlerts, dom.viewTable, dom.viewArchive].forEach((input) => {
    input.addEventListener('change', () => {
      saveViews();
      render();
    });
  });

  [dom.searchInput, dom.designationFilter, dom.numberFilter, dom.statusFilter, dom.stageFilter, dom.contractFilter, dom.companyFilter, dom.nextActionFilter, dom.requesterFilter, dom.actorFilter, dom.desiredDateFilter, dom.sortByDateFilter].forEach((input) => {
    input.addEventListener('input', render);
    input.addEventListener('change', render);
  });

  dom.clearFiltersBtn.addEventListener('click', clearAllFilters);

  [dom.dropZone, dom.mailText].forEach((zone) => {
    zone.addEventListener('dragover', (event) => {
      event.preventDefault();
      dom.dropZone.classList.add('dragover');
    });

    zone.addEventListener('dragleave', () => {
      dom.dropZone.classList.remove('dragover');
    });

    zone.addEventListener('drop', handleDrop);
  });
}

function removeUnusedReminderColumn() {
  document.querySelectorAll('th.reminder-col').forEach((cell) => cell.remove());
}
function initResizableColumns() {
  const table = document.querySelector('.table-wrapper table');
  if (!table) return;

  table.querySelectorAll('thead th').forEach((th) => {
    th.style.position = 'relative';
    const resizer = document.createElement('div');
    resizer.className = 'col-resizer';
    th.appendChild(resizer);

    let startX = 0;
    let startWidth = 0;

    const onMouseMove = (event) => {
      const newWidth = startWidth + event.clientX - startX;
      if (newWidth > 50) {
        th.style.width = `${newWidth}px`;
      }
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    resizer.addEventListener('mousedown', (event) => {
      event.preventDefault();
      startX = event.clientX;
      startWidth = th.offsetWidth;
      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    });
  });
}

async function loadInitialItems() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    try {
      return JSON.parse(stored).map(normalizeItem);
    } catch {
      console.warn('Impossible de charger le stockage local, format invalide.');
    }
  }

  if (Array.isArray(window.DIDT_DATABASE) && window.DIDT_DATABASE.length) {
    return window.DIDT_DATABASE.map(normalizeItem);
  }

  const fallback = await loadFallbackDatabase();
  return Array.isArray(fallback) ? fallback.map(normalizeItem) : [];
}

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

async function loadFallbackDatabase() {
  try {
    const response = await fetch('./data/didt-data.js');
    const text = await response.text();
    const match = text.match(/window\.DIDT_DATABASE\s*=\s*(\[.*\]);?/s);
    if (!match) return [];
    return JSON.parse(match[1]);
  } catch (error) {
    console.warn('Impossible de charger la base de secours :', error);
    return [];
  }
}

function loadContacts() {
  const stored = localStorage.getItem(CONTACTS_STORAGE_KEY);
  try {
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveContacts() {
  localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(contacts));
}

function addContact(fullName) {
  if (!fullName || !fullName.trim()) return;
  const normalized = canonicalContactName(fullName);
  const existingKey = contactIdentityKey(normalized);
  if (!contacts.some((contact) => contactIdentityKey(contact) === existingKey)) {
    contacts.push(normalized);
    contacts = dedupeContacts(contacts);
    saveContacts();
    updateContactsDatalist();
  }
}

function updateContactsList(fieldValues) {
  fieldValues.forEach((value) => {
    if (value && value.trim()) {
      addContact(value);
    }
  });
}

function updateContactsDatalist() {
  const datalist = document.getElementById('contactsList');
  if (!datalist) return;
  datalist.innerHTML = contacts.map((contact) => `<option value="${escapeHtml(contact)}">`).join('');
}

function extractExistingContacts() {
  const sourceNames = [...contacts];
  items.forEach((item) => {
    [item.requester, item.actor, item.internalReferent, item.companyContact].forEach((contact) => {
      if (contact && contact.trim()) {
        sourceNames.push(contact.trim());
      }
    });
  });
  contacts = dedupeContacts(sourceNames);
  saveContacts();
  updateContactsDatalist();
}

function loadCompanies() {
  const stored = localStorage.getItem(COMPANIES_STORAGE_KEY);
  try {
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveCompanies() {
  localStorage.setItem(COMPANIES_STORAGE_KEY, JSON.stringify(companies));
}

function addCompany(companyName) {
  if (!companyName || !companyName.trim()) return;
  const normalized = companyName.trim();
  if (!companies.includes(normalized)) {
    companies.push(normalized);
    companies.sort();
    saveCompanies();
    updateCompaniesDatalist();
  }
}

function updateCompaniesList(fieldValues) {
  fieldValues.forEach((value) => {
    if (value && value.trim()) {
      addCompany(value);
    }
  });
}

function updateCompaniesDatalist() {
  const datalist = document.getElementById('companiesList');
  if (!datalist) return;
  datalist.innerHTML = companies.map((company) => `<option value="${escapeHtml(company)}">`).join('');
}

function extractExistingCompanies() {
  items.forEach((item) => {
    [item.companyExpected, item.companySelected].forEach((company) => {
      if (company && company.trim() && !companies.includes(company.trim())) {
        companies.push(company.trim());
      }
    });
  });
  companies.sort();
  saveCompanies();
  updateCompaniesDatalist();
}

function restoreViews() {
  const stored = localStorage.getItem(VIEW_STORAGE_KEY);
  if (!stored) return;

  try {
    const views = JSON.parse(stored);
    dom.viewAlerts.checked = views.alerts !== false;
    dom.viewPreAlerts.checked = views.preAlerts !== false;
    dom.viewTable.checked = views.table !== false;
    dom.viewArchive.checked = views.archive !== false;
  } catch {
    // Ignore corrupted view preferences.
  }
}

function saveViews() {
  localStorage.setItem(VIEW_STORAGE_KEY, JSON.stringify({
    alerts: dom.viewAlerts.checked,
    preAlerts: dom.viewPreAlerts.checked,
    table: dom.viewTable.checked,
    archive: dom.viewArchive.checked,
  }));
}

async function handleDrop(event) {
  event.preventDefault();
  dom.dropZone.classList.remove('dragover');

  const files = Array.from(event.dataTransfer.files || []);
  const droppedText = event.dataTransfer.getData('text/plain');

  if (files.length > 0) {
    for (const file of files) {
      await parseMailFile(file);
    }
    return;
  }

  if (droppedText) {
    dom.mailText.value = droppedText;
    parseMail(droppedText, 'texte déposé');
    return;
  }

  setStatus('Aucun texte exploitable détecté dans le dépôt.', 'error');
}

async function parseMailFile(file) {
  if (file.name.toLowerCase().endsWith('.msg')) {
    setStatus('Fichier .msg détecté. Tentative de lecture du contenu Outlook...', '');
  }

  try {
    const text = await readEmailFileText(file);
    if (!text.trim()) throw new Error('Empty email content');
    dom.mailText.value = text;
    parseMail(text, file.name);
  } catch {
    setStatus('Impossible de lire ce fichier email. Colle le contenu du mail.', 'error');
  }
}

async function readEmailFileText(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const extension = file.name.split('.').pop()?.toLowerCase();

  if (extension === 'eml' || extension === 'txt') {
    return new TextDecoder('utf-8').decode(bytes);
  }

  if (extension === 'msg') {
    const utf16Text = extractUtf16LeStrings(bytes);
    const asciiText = extractPrintableAscii(bytes);
    const hasMailFields = /(?:DIDT|DI\/DT)/i.test(utf16Text) &&
      /(?:Demandeur|Descriptif|Date souhait)/i.test(utf16Text);

    return cleanupExtractedEmailText(hasMailFields ? utf16Text : `${utf16Text}\n${asciiText}`);
  }

  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const utf16Text = new TextDecoder('utf-16le', { fatal: false }).decode(bytes);
  const asciiText = extractPrintableAscii(bytes);
  return cleanupExtractedEmailText(`${utf8Text}\n${utf16Text}\n${asciiText}`);
}

function extractUtf16LeStrings(bytes) {
  const chunks = [];

  for (let start = 0; start < bytes.length - 1; start += 1) {
    const chars = [];
    let cursor = start;

    while (cursor < bytes.length - 1) {
      const code = bytes[cursor] | (bytes[cursor + 1] << 8);
      if (!isReadableTextCode(code)) break;
      chars.push(String.fromCharCode(code));
      cursor += 2;
    }

    if (chars.length >= 4) {
      chunks.push(chars.join(''));
      start = cursor - 1;
    }
  }

  return chunks.join('\n');
}

function isReadableTextCode(code) {
  return code === 9 || code === 10 || code === 13 ||
    (code >= 32 && code <= 126) ||
    (code >= 160 && code <= 591) ||
    (code >= 0x2000 && code <= 0x206f) ||
    code === 0x20ac;
}

function extractPrintableAscii(bytes) {
  let current = '';
  const chunks = [];

  bytes.forEach((byte) => {
    if ((byte >= 32 && byte <= 126) || byte === 10 || byte === 13 || byte === 9) {
      current += String.fromCharCode(byte);
    } else {
      if (current.length >= 4) chunks.push(current);
      current = '';
    }
  });

  if (current.length >= 4) chunks.push(current);
  return chunks.join('\n');
}

function cleanupExtractedEmailText(text) {
  return text
    .split(String.fromCharCode(0))
    .join('')
    .replace(/(?:__)?substg1\.0_[0-9a-f]{8}/gi, ' ')
    .replace(/[\uFFFD\u25A1]/g, ' ')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !/^(?:Root Entry|__properties_version1\.0)$/i.test(line))
    .join('\n');
}

function parseMailFromTextarea() {
  const text = dom.mailText.value.trim();
  if (!text) {
    setStatus('Colle un contenu de mail avant analyse.', 'error');
    return;
  }
  parseMail(text, 'texte collé');
}

function clearMail() {
  dom.mailText.value = '';
  setStatus('Zone mail effacée.', '');
}

function parseMail(rawText, sourceLabel) {
  const parsed = extractFields(normalizeMailText(rawText));

  if (!parsed.number) {
    setStatus('Aucun numéro DI/DT détecté. Vérifie que le mail contient un numéro du type UDHA-DIDT-20260151.', 'error');
    return;
  }

  const existing = items.find((item) => normalizeText(item.number) === normalizeText(parsed.number));
  const now = new Date().toISOString();
  let item;

  if (existing) {
    item = structuredClone(existing);
    mergeMailData(item, parsed);
    item.updatedAt = now;
    item.history.unshift({
      date: now,
      type: 'Email',
      text: `Email analysé (${sourceLabel}). Données Processmar mises à jour sans écraser le pilotage.`,
    });
    items[items.findIndex((entry) => entry.id === existing.id)] = normalizeItem(item);
    setStatus(`DI/DT ${parsed.number} mise à jour.`, 'ok');
  } else {
    item = createItem(parsed, sourceLabel);
    items.unshift(item);
    setStatus(`DI/DT ${parsed.number} créée.`, 'ok');
  }

  if (parsed.requester) {
    addContact(parsed.requester);
  }

  persist();
  render();
  openEditor(item);
}

function extractFields(text) {
  const numberMatch =
    text.match(/(?:DIDT|DI\/DT|DI-DT)[^\n]*?(UDHA[-\s]?DIDT[-\s]?\d{6,})/i) ||
    text.match(/\b(UDHA[-\s]?DIDT[-\s]?\d{6,})\b/i);
  const linkMatch = text.match(/https?:\/\/\S+/i);

  return {
    number: numberMatch ? numberMatch[1].replace(/\s+/g, '-').toUpperCase() : '',
    requester: extractMailValue(text, 'Demandeur'),
    description: extractDescription(text),
    equipment: extractInlineValue(text, 'Equipement') || extractInlineValue(text, 'Équipement'),
    desiredDate: extractDesiredDate(text),
    orientationSector:
      extractMailValue(text, "Secteur d'orientation") ||
      extractMailValue(text, 'Secteur d’orientation'),
    orientation: extractMailValue(text, 'Orientation'),
    processStep: extractMailValue(text, 'Etape') || extractMailValue(text, 'Étape'),
    link: linkMatch ? linkMatch[0].replace(/[),.;]+$/, '') : '',
    receivedAt: extractMailDate(text) || new Date().toISOString().slice(0, 10),
  };
}

function extractMailValue(text, label) {
  const regex = new RegExp(`(?:^|\\n)\\s*${escapeRegExp(label)}\\s*:\\s*([^\\n]+)`, 'i');
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function extractInlineValue(text, label) {
  const regex = new RegExp(
    `${escapeRegExp(label)}\\s*:\\s*([^\\n]+?)(?=\\s+(?:Date souhaitée|Secteur|Orientation|Etape|Étape)\\s*:|$)`,
    'i',
  );
  const match = text.match(regex);
  return match ? match[1].trim() : '';
}

function extractDescription(text) {
  const match = text.match(
    /Descriptif\s*:\s*([\s\S]*?)(?=\s+Equipement\s*:|\s+Équipement\s*:|\nSecteur|\nOrientation|\nEtape|\nÉtape|$)/i,
  );
  return match ? match[1].trim() : '';
}

function extractDesiredDate(text) {
  const match = text.match(
    /Date souhaitée\s*:?\s*([\s\S]*?)(?=\s+Secteur|\s+Orientation|\s+Etape|\s+Étape|$)/i,
  );
  return match ? match[1].replace(/\s+/g, ' ').replace(/\.$/, '').trim() : '';
}

function extractMailDate(text) {
  const match = text.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/);
  return match ? `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}` : '';
}

function render() {
  updateActorFilter();
  const filtered = getFilteredItems();
  const activeItems = filtered.filter((item) => !item.archived);
  const archivedItems = filtered.filter((item) => item.archived);
  const sortedActive = sortItems(activeItems);
  const sortedArchived = sortItems(archivedItems);

  dom.alertsView.style.display = dom.viewAlerts.checked ? 'block' : 'none';
  dom.preAlertsView.style.display = dom.viewPreAlerts.checked ? 'block' : 'none';
  dom.archiveView.style.display = dom.viewArchive.checked ? 'block' : 'none';
  dom.tableView.style.display = dom.viewTable.checked ? 'block' : 'none';

  updateQuickFilterButtons();
  renderKpis(activeItems);
  renderAlerts(sortedActive);
  renderPreAlerts(sortedActive);
  renderArchive(sortedArchived);
  renderTable(sortedActive);
  updateSortIndicators();
}

function renderArchive(filtered) {
  if (filtered.length === 0) {
    dom.archiveList.innerHTML = '<div class="empty">Aucune DI/DT archivée.</div>';
    return;
  }

  const grouped = filtered.reduce((groups, item) => {
    const year = item.archivedAt ? item.archivedAt.slice(0, 4) : 'Sans année';
    groups[year] = groups[year] || [];
    groups[year].push(item);
    return groups;
  }, {});

  const years = Object.keys(grouped).sort((a, b) => b.localeCompare(a));
  dom.archiveList.innerHTML = years.map((year) => `
    <div class="archive-year">
      <h3>${escapeHtml(year)}</h3>
      <div class="archive-items">
        ${grouped[year].sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || '')).map((item) => `
          <div class="archive-item" data-open-id="${escapeHtml(item.id)}">
            <strong>${escapeHtml(item.number)}</strong>
            <div>Archivée le ${escapeHtml(formatDateTime(item.archivedAt))}</div>
            <div>${escapeHtml(item.requester || '-')} / ${escapeHtml(item.actor || '-')}</div>
            <div>${escapeHtml(getShortDesignation(item))}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  dom.archiveList.querySelectorAll('.archive-item').forEach((card) => {
    card.addEventListener('click', () => openEditorById(card.dataset.openId));
  });
}

function initHeaderSorting() {
  document.querySelectorAll('.table-wrapper th.sortable').forEach((th) => {
    const indicator = document.createElement('span');
    indicator.className = 'sort-indicator';
    th.appendChild(indicator);

    th.addEventListener('click', () => {
      const sortField = th.dataset.sort;
      if (!sortField) return;

      if (currentSortField === sortField) {
        currentSortDirection = currentSortDirection === 'asc' ? 'desc' : 'asc';
      } else {
        currentSortField = sortField;
        currentSortDirection = 'asc';
      }

      render();
    });
  });
}

function updateSortIndicators() {
  document.querySelectorAll('.table-wrapper th.sortable').forEach((th) => {
    const indicator = th.querySelector('.sort-indicator');
    if (!indicator) return;

    if (th.dataset.sort === currentSortField) {
      indicator.textContent = currentSortDirection === 'asc' ? '▲' : '▼';
    } else {
      indicator.textContent = '';
    }
  });
}

function getFilteredItems() {
  const query = normalizeText(dom.searchInput.value);
  const designationQuery = normalizeText(dom.designationFilter.value);
  const numberQuery = normalizeText(dom.numberFilter.value);
  const companyQuery = normalizeText(dom.companyFilter.value);
  const nextActionQuery = normalizeText(dom.nextActionFilter.value);
  const requesterQuery = normalizeText(dom.requesterFilter.value);
  const desiredDateQuery = normalizeText(dom.desiredDateFilter.value);
  const status = dom.statusFilter.value;
  const stage = dom.stageFilter.value;
  const mechanism = dom.contractFilter.value;
  const actor = dom.actorFilter.value;

  return items.filter((item) => {
    const searchable = normalizeText([
      item.number, item.requester, item.description, item.equipment, item.companyExpected,
      item.companySelected, item.contractMechanism, item.nextAction, item.processStep,
    ].join(' '));

    return (!query || searchable.includes(query)) &&
      (!designationQuery || normalizeText(getDesignation(item)).includes(designationQuery)) &&
      (!numberQuery || normalizeText(item.number).includes(numberQuery)) &&
      (!status || item.internalStatus === status) &&
      (!stage || item.currentStage === stage) &&
      (!mechanism || item.contractMechanism === mechanism) &&
      (!companyQuery || normalizeText([item.companySelected, item.companyExpected].join(' ')).includes(companyQuery)) &&
      (!nextActionQuery || normalizeText(item.nextAction).includes(nextActionQuery)) &&
      (!requesterQuery || normalizeText(item.requester).includes(requesterQuery)) &&
      (!actor || item.actor === actor) &&
      (!desiredDateQuery || normalizeText([item.desiredDate, item.internalDueDate, formatIsoDate(getDueDate(item))].join(' ')).includes(desiredDateQuery)) &&
      matchesQuickFilter(item);
  });
}

function sortItems(items) {
  if (currentSortField) {
    return items.slice().sort((a, b) => compareItems(a, b, currentSortField, currentSortDirection));
  }

  const sortOption = dom.sortByDateFilter.value;
  
  if (!sortOption || sortOption === '') {
    return items;
  }

  const itemsWithDates = items.map((item) => ({
    item,
    isoDate: getDueDate(item) || frenchDateToIso(item.desiredDate) || '9999-12-31',
  }));

  if (sortOption === 'Plus urgent (proche)') {
    return itemsWithDates.sort((a, b) => a.isoDate.localeCompare(b.isoDate)).map(x => x.item);
  } else if (sortOption === 'Moins urgent (lointain)') {
    return itemsWithDates.sort((a, b) => b.isoDate.localeCompare(a.isoDate)).map(x => x.item);
  }

  return items;
}

function compareItems(a, b, field, direction) {
  const getValue = (item) => {
    switch (field) {
      case 'number': return item.number || '';
      case 'internalStatus': return item.internalStatus || '';
      case 'currentStage': return item.currentStage || '';
      case 'contractMechanism': return item.contractMechanism || '';
      case 'company': return item.companySelected || item.companyExpected || '';
      case 'nextAction': return item.nextAction || '';
      case 'requester': return item.requester || '';
      case 'actor': return item.actor || '';
      case 'reminderDate': return item.reminderDate || '';
      case 'desiredDate': return item.desiredDate || '';
      default: return '';
    }
  };

  const valueA = getValue(a).toString().toLowerCase();
  const valueB = getValue(b).toString().toLowerCase();

  if (valueA === valueB) return 0;
  const comparison = valueA > valueB ? 1 : -1;
  return direction === 'asc' ? comparison : -comparison;
}

function renderKpis(filtered) {
  const alertCounts = getAlertCounts(filtered);
  const alertItems = buildAlerts(filtered).map((alert) => alert.item);
  const preAlertItems = buildPreAlerts(filtered).map((alert) => alert.item);
  const cards = [
    ['Total', filtered.length],
    ['À qualifier', filtered.filter((item) => item.internalStatus === 'À qualifier').length],
    ['À relancer', alertCounts.reminder],
    ['En retard', alertCounts.late],
    ['Bloquées', filtered.filter((item) => item.blockedReason || item.internalStatus === 'En retard').length],
    ['Relances alertes', getReminderEmailTotal(alertItems, 'alert')],
    ['Relances pré-alertes', getReminderEmailTotal(preAlertItems, 'prealert')],
  ];

  dom.kpiGrid.innerHTML = cards.map(([label, value]) => `
    <div class="kpi"><span>${escapeHtml(label)}</span><strong>${value}</strong></div>
  `).join('');
}

function renderAlerts(filtered) {
  const alerts = buildAlerts(filtered);

  if (alerts.length === 0) {
    dom.alertsList.innerHTML = '<div class="empty">Aucune alerte sur les DI/DT affichées.</div>';
    return;
  }

  dom.alertsList.innerHTML = alerts.map((alert) => {
    const reminderCount = getReminderEmailCount(alert.item, 'alert');
    return `
    <div class="alert-item ${alert.level === 'danger' ? 'danger-alert' : ''}">
      <strong>${escapeHtml(alert.item.number)}</strong>
      <div>
        <span class="badge ${alert.level === 'danger' ? 'danger' : 'warning'}">${alert.level === 'danger' ? 'Urgent' : 'À suivre'}</span>
        ${escapeHtml(alert.message)}
        <div class="alert-meta">
          <span>Demandeur : <strong>${escapeHtml(alert.item.requester || '-')}</strong></span>
          <span>Acteur : <strong>${escapeHtml(alert.item.actor || '-')}</strong></span>
        </div>
        <div>${escapeHtml(alert.item.nextAction || alert.item.description || '')}</div>
      </div>
      <div class="alert-actions">
        ${reminderIndicator(reminderCount)}
        <button data-open-id="${escapeHtml(alert.item.id)}">Ouvrir</button>
        <button data-email-id="${escapeHtml(alert.item.id)}" data-email-type="alert">Relancer</button>
      </div>
    </div>
  `;
  }).join('');

  dom.alertsList.querySelectorAll('[data-open-id]').forEach((button) => {
    button.addEventListener('click', () => openEditorById(button.dataset.openId));
  });
  dom.alertsList.querySelectorAll('[data-email-id]').forEach((button) => {
    button.addEventListener('click', () => openReminderEmail(button.dataset.emailId, button.dataset.emailType));
  });
}

function renderPreAlerts(filtered) {
  const preAlerts = buildPreAlerts(filtered);

  if (preAlerts.length === 0) {
    dom.preAlertsList.innerHTML = '<div class="empty">Aucune pré-alertes pour les DI/DT affichées.</div>';
    return;
  }

  dom.preAlertsList.innerHTML = preAlerts.map((alert) => {
    const reminderCount = getReminderEmailCount(alert.item, 'prealert');
    return `
    <div class="alert-item">
      <strong>${escapeHtml(alert.item.number)}</strong>
      <div>
        <span class="badge warning">Pré-alerte</span>
        ${escapeHtml(alert.message)}
        <div class="alert-meta">
          <span>Demandeur : <strong>${escapeHtml(alert.item.requester || '-')}</strong></span>
          <span>Acteur : <strong>${escapeHtml(alert.item.actor || '-')}</strong></span>
        </div>
        <div>${escapeHtml(alert.item.nextAction || alert.item.description || '')}</div>
      </div>
      <div class="alert-actions">
        ${reminderIndicator(reminderCount)}
        <button data-open-id="${escapeHtml(alert.item.id)}">Ouvrir</button>
        <button data-email-id="${escapeHtml(alert.item.id)}" data-email-type="prealert">Relancer</button>
      </div>
    </div>
  `;
  }).join('');

  dom.preAlertsList.querySelectorAll('[data-open-id]').forEach((button) => {
    button.addEventListener('click', () => openEditorById(button.dataset.openId));
  });
  dom.preAlertsList.querySelectorAll('[data-email-id]').forEach((button) => {
    button.addEventListener('click', () => openReminderEmail(button.dataset.emailId, button.dataset.emailType));
  });
}

function getReminderEmailCount(item, reminderType = '') {
  return (item.history || []).filter((entry) => isReminderEmailEntry(entry, reminderType)).length;
}

function isReminderEmailEntry(entry, reminderType = '') {
  if (!entry || entry.type !== 'Relance email') return false;
  if (!reminderType) return true;
  if (entry.reminderType) return entry.reminderType === reminderType;

  const text = normalizeText(`${entry.subject || ''} ${entry.text || ''}`);
  if (reminderType === 'prealert') return text.includes('pre-alerte') || text.includes('pre alerte');
  return text.includes('relance didt') || text.includes('relance di/dt') || (!text.includes('pre-alerte') && !text.includes('pre alerte'));
}

function getReminderEmailTotal(rows, reminderType = '') {
  return rows.reduce((total, item) => total + getReminderEmailCount(item, reminderType), 0);
}

function getReminderEmailDetails(rows, reminderType = '') {
  return rows.flatMap((item) => (item.history || [])
    .filter((entry) => isReminderEmailEntry(entry, reminderType))
    .map((entry) => ({
      number: item.number,
      requester: item.requester,
      actor: item.actor,
      reminderType: entry.reminderType || reminderType || 'alert',
      date: formatDateTime(entry.date),
      subject: entry.subject || '',
      text: entry.text || '',
      body: entry.body || '',
    })))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
function reminderIndicator(count) {
  const label = count > 0
    ? `${count} relance${count > 1 ? 's' : ''} email`
    : 'Aucune relance email';

  return `
    <span class="reminder-indicator ${count > 0 ? 'has-reminders' : ''}" title="${escapeHtml(label)}">
      <span class="reminder-dot" aria-hidden="true"></span>
      <span class="reminder-count">${count}</span>
    </span>
  `;
}

function buildPreAlerts(filtered) {
  const today = new Date().toISOString().slice(0, 10);
  const limit = new Date();
  limit.setDate(limit.getDate() + 30);
  const threshold = limit.toISOString().slice(0, 10);

  return filtered
    .map((item) => ({ item, dueDate: getDueDate(item) }))
    .filter(({ item, dueDate }) => dueDate && dueDate >= today && dueDate <= threshold && !isClosed(item))
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map(({ item, dueDate }) => ({
      item,
      message: `Échéance prévue le ${formatIsoDate(dueDate)}.`,
    }));
}

function openReminderEmail(itemId, type) {
  const item = items.find((entry) => entry.id === itemId);
  if (!item) return;

  const dueDate = formatIsoDate(getDueDate(item));
  const isPreAlert = type === 'prealert';
  const subject = isPreAlert
    ? `Pré-alerte DI/DT ${item.number}`
    : `Relance DI/DT ${item.number}`;

  const statusTextPlain = isPreAlert
    ? `Bonjour,\r\n\r\nVous êtes désigné acteur de la DI/DT ${item.number}, il reste un mois avant son échéance le ${dueDate || '...'}. \r\n\r\nMerci de confirmer l'avancement ou de proposer une nouvelle date si nécessaire.\r\n\r\n`
    : `Bonjour,\r\n\r\nVous êtes désigné acteur de la DI/DT ${item.number}, son échéance est passée depuis le ${dueDate || '...'}.\r\n\r\nMerci de me faire un retour pour confirmer si les travaux sont réalisés ou proposer une nouvelle date svp.\r\n\r\n`;

  const bodyPlain = `${statusTextPlain}` +
    `Détails de la DI/DT :\r\n` +
    `- Numéro : ${item.number}\r\n` +
    `- Demandeur : ${item.requester || '-'}\r\n` +
    `- Acteur : ${item.actor || '-'}\r\n` +
    `- Date souhaitée : ${item.desiredDate || '-'}\r\n` +
    `- Lien Processmar : ${item.link || '-'}\r\n\r\n` +
    `Merci par avance.\r\n\r\n` +
    `Cordialement,\r\n\r\n` +
    `Julien SUBILS`;

  const now = new Date().toISOString();

  const shouldLog = confirm("Voulez-vous tracer cette relance dans l'historique ?");
  if (shouldLog) {
    item.history.unshift({
      date: now,
      type: 'Relance email',
      reminderType: isPreAlert ? 'prealert' : 'alert',
      subject,
      body: bodyPlain,
      text: `Relance email : ${subject}`,
    });

    persist();
    render();
  }

  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyPlain)}`;
  window.location.href = mailto;
}

function renderTable(filtered) {
  if (filtered.length === 0) {
    dom.tableBody.innerHTML = '<tr><td colspan="10">Aucune DI/DT.</td></tr>';
    return;
  }

  dom.tableBody.innerHTML = filtered.map((item) => {
    const priorityClass = getPriorityRowClass(item.priority);
    const sourceBadge = sourceTypeBadge(item.sourceType);
    const actorCell = item.actor 
      ? `<td>${escapeHtml(item.actor)}</td>`
      : `<td class="actor-missing"><span class="badge danger">À renseigner</span></td>`;
    const company = item.companySelected || item.companyExpected || '';
    const companyCell = company
      ? `<td>${escapeHtml(company)}</td>`
      : `<td class="company-missing"><span class="company-flag" title="Société non affectée">⚑ À affecter</span></td>`;
    
    return `
    <tr class="${priorityClass}" data-open-id="${escapeHtml(item.id)}">
      <td><div class="designation-cell" title="${escapeHtml(getDesignation(item))}">${sourceBadge}<span>${escapeHtml(getShortDesignation(item))}</span></div></td>
      <td>${escapeHtml(item.number)}</td>
      <td>${statusBadge(item.internalStatus)}</td>
      <td>${escapeHtml(item.currentStage)}</td>
      <td>${escapeHtml(item.contractMechanism)}</td>
      ${companyCell}
      <td>${escapeHtml(item.nextAction || '')}</td>
      <td>${escapeHtml(item.requester || '')}</td>
      ${actorCell}
      <td>${escapeHtml(item.desiredDate || '')}</td>
    </tr>
  `;
  }).join('');

  dom.tableBody.querySelectorAll('[data-open-id]').forEach((row) => {
    row.addEventListener('click', () => openEditorById(row.dataset.openId));
  });
}

function sourceTypeBadge(sourceType) {
  const type = sourceType || 'manuel';
  const labels = {
    email: 'Email',
    historique: 'Historique',
    manuel: 'Manuel',
  };
  return `<span class="source-badge source-${escapeHtml(type)}">${escapeHtml(labels[type] || 'Manuel')}</span>`;
}

function getPriorityRowClass(priority) {
  const normalized = normalizeText(priority);
  if (normalized.includes('critique')) return 'priority-row priority-critical';
  if (normalized.includes('haute')) return 'priority-row priority-high';
  if (normalized.includes('basse')) return 'priority-row priority-low';
  return 'priority-row priority-normal';
}

function statusBadge(status) {
  let className = 'primary';
  if (['En retard', 'À relancer'].includes(status)) className = 'danger';
  if (['En attente', 'À lancer', 'À qualifier'].includes(status)) className = 'warning';
  if (['Clôturée', 'Réalisée à vérifier'].includes(status)) className = 'ok';
  return `<span class="badge ${className}">${escapeHtml(status || '')}</span>`;
}

function buildAlerts(filtered) {
  const today = new Date().toISOString().slice(0, 10);
  const alerts = [];

  filtered.forEach((item) => {
    const dueDate = getDueDate(item);
    if (dueDate && dueDate < today && !isClosed(item)) {
      alerts.push({ item, level: 'danger', message: `Échéance dépassée depuis le ${formatIsoDate(dueDate)}.` });
    }
    if (item.reminderDate && item.reminderDate <= today && !isClosed(item)) {
      alerts.push({ item, level: 'warning', message: `Relance à faire depuis le ${formatIsoDate(item.reminderDate)}.` });
    }
    if (!item.nextAction && !isClosed(item)) {
      alerts.push({ item, level: 'warning', message: 'Aucune prochaine action renseignée.' });
    }
    if (item.blockedReason) {
      alerts.push({ item, level: 'danger', message: `Blocage : ${item.blockedReason}` });
    }
  });

  return alerts;
}

function openEditorById(id) {
  const item = items.find((entry) => entry.id === id);
  if (item) openEditor(item);
}

function openEditor(item = null) {
  const source = item ? structuredClone(item) : createItem({}, 'création manuelle');
  currentId = source.id;
  fillEditor(source);
  dom.editorDialog.showModal();
}

function fillEditor(item) {
  dom.dialogTitle.textContent = item.number ? `Fiche ${item.number}` : 'Nouvelle DI/DT';
  ensureSelectOption(dom.fieldInternalStatus, item.internalStatus);
  ensureSelectOption(dom.fieldCurrentStage, item.currentStage);

  const map = {
    fieldNumber: item.number,
    fieldRequester: item.requester,
    fieldEquipment: item.equipment,
    fieldDesiredDate: item.desiredDate,
    fieldOrientation: item.orientation,
    fieldProcessStep: item.processStep,
    fieldDescription: item.description,
    fieldLink: item.link,
    fieldInternalStatus: item.internalStatus,
    fieldCurrentStage: item.currentStage,
    fieldPriority: item.priority,
    fieldTrackingType: item.trackingType,
    fieldActor: item.actor,
    fieldNextAction: item.nextAction,
    fieldReminderDate: item.reminderDate,
    fieldInternalDueDate: item.internalDueDate,
    fieldBlockedReason: item.blockedReason,
    fieldContractMechanism: item.contractMechanism,
    fieldCompanyExpected: item.companyExpected,
    fieldCompanySelected: item.companySelected,
    fieldEstimatedAmount: item.estimatedAmount,
    fieldCommittedAmount: item.committedAmount,
    fieldContractReference: item.contractReference,
    fieldInternalReferent: item.internalReferent,
    fieldCompanyContact: item.companyContact,
    fieldContractStatus: item.contractStatus,
    fieldMilestoneDit: item.milestoneDit,
    fieldMilestoneContract: item.milestoneContract,
    fieldMilestonePlanning: item.milestonePlanning,
    fieldMilestoneExecution: item.milestoneExecution,
    fieldMilestoneCompletion: item.milestoneCompletion,
  };

  Object.entries(map).forEach(([id, value]) => {
    dom[id].value = value || '';
  });
  dom.fieldLink.dispatchEvent(new Event('input'));
  dom.fieldArchived.checked = Boolean(item.archived);

  renderHistory(item);
}

function renderHistory(item) {
  dom.historyList.innerHTML = (item.history || []).map((entry, index) => {
    const historyDetails = entry.subject || entry.body
      ? `${entry.subject ? `Sujet : ${entry.subject}\n\n` : ''}${entry.body || entry.text || ''}`
      : entry.text || '';
    const historyType = entry.type || 'Note';
    const className = normalizeText(historyType).replace(/[^a-z0-9]+/g, '-');

    return `
    <div class="history-item history-${escapeHtml(className)}">
      <div class="history-header">
        <div>
          <span class="history-type">${escapeHtml(historyType)}</span>
          <strong>${escapeHtml(formatDateTime(entry.date))}</strong>
        </div>
        <button type="button" class="history-delete" data-history-index="${index}">Supprimer</button>
      </div>
      <div class="history-text">${escapeHtml(historyDetails)}</div>
    </div>
  `;
  }).join('') || '<div class="empty">Aucun historique.</div>';

  dom.historyList.querySelectorAll('.history-delete').forEach((button) => {
    button.addEventListener('click', () => {
      const entryIndex = Number(button.dataset.historyIndex);
      if (!Number.isNaN(entryIndex)) {
        removeHistoryEntry(item.id, entryIndex);
      }
    });
  });
}

function removeHistoryEntry(itemId, index) {
  const password = prompt('Mot de passe requis pour supprimer une info :');
  if (password !== '029418') {
    alert('Mot de passe incorrect. Suppression annulée.');
    return;
  }

  const item = items.find((entry) => entry.id === itemId);
  if (!item || !Array.isArray(item.history)) return;

  item.history.splice(index, 1);
  persist();
  if (item.id === currentId) {
    fillEditor(item);
  }
  render();
}

function saveEditor() {
  const item = readEditor();
  if (!item.number) {
    alert('Le numéro DI/DT est obligatoire.');
    return;
  }

  // Mettre à jour la base de données des contacts
  updateContactsList([
    item.requester,
    item.actor,
    item.internalReferent,
    item.companyContact,
  ]);
  updateCompaniesList([
    item.companyExpected,
    item.companySelected,
  ]);

  const index = items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) {
    items[index] = item;
  } else {
    items.unshift(item);
  }

  persist();
  render();
  dom.editorDialog.close();
}

function readEditor() {
  const existing = items.find((entry) => entry.id === currentId);
  const now = new Date().toISOString();

  return normalizeItem({
    ...(existing || {}),
    id: currentId || createId(),
    createdAt: existing?.createdAt || now,
    updatedAt: now,
    number: dom.fieldNumber.value.trim(),
    requester: canonicalContactName(dom.fieldRequester.value),
    equipment: dom.fieldEquipment.value.trim(),
    desiredDate: dom.fieldDesiredDate.value.trim(),
    orientation: dom.fieldOrientation.value.trim(),
    processStep: dom.fieldProcessStep.value.trim(),
    description: dom.fieldDescription.value.trim(),
    link: dom.fieldLink.value.trim(),
    internalStatus: dom.fieldInternalStatus.value,
    currentStage: dom.fieldCurrentStage.value,
    priority: dom.fieldPriority.value,
    trackingType: dom.fieldTrackingType.value,
    actor: canonicalContactName(dom.fieldActor.value),
    nextAction: dom.fieldNextAction.value.trim(),
    reminderDate: dom.fieldReminderDate.value,
    internalDueDate: dom.fieldInternalDueDate.value,
    archived: dom.fieldArchived.checked,
    archivedAt: dom.fieldArchived.checked ? (existing?.archivedAt || now) : '',
    blockedReason: dom.fieldBlockedReason.value.trim(),
    contractMechanism: dom.fieldContractMechanism.value,
    companyExpected: dom.fieldCompanyExpected.value.trim(),
    companySelected: dom.fieldCompanySelected.value.trim(),
    estimatedAmount: dom.fieldEstimatedAmount.value,
    committedAmount: dom.fieldCommittedAmount.value,
    contractReference: dom.fieldContractReference.value.trim(),
    internalReferent: canonicalContactName(dom.fieldInternalReferent.value),
    companyContact: canonicalContactName(dom.fieldCompanyContact.value),
    contractStatus: dom.fieldContractStatus.value,
    stages: existing?.stages || [],
    history: existing?.history || [],
    archivedAt: existing?.archivedAt || '',
  });
}

function addHistoryNote() {
  const note = dom.historyNote.value.trim();
  if (!note) return;

  const item = readEditor();
  item.history.unshift({ date: new Date().toISOString(), type: 'Note', text: note });
  const index = items.findIndex((entry) => entry.id === item.id);
  if (index >= 0) items[index] = item;
  currentId = item.id;
  dom.historyNote.value = '';
  persist();
  fillEditor(item);
  render();
}

function deleteCurrent() {
  const index = items.findIndex((entry) => entry.id === currentId);
  if (index < 0) {
    dom.editorDialog.close();
    return;
  }

  if (!confirm(`Supprimer la DI/DT ${items[index].number} ?`)) return;
  items.splice(index, 1);
  persist();
  render();
  dom.editorDialog.close();
}

function exportData() {
  downloadFile(JSON.stringify(items, null, 2), 'suivi_didt.json', 'application/json;charset=utf-8');
}

async function importData(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());
    if (!Array.isArray(imported)) throw new Error('Invalid format');
    items = imported.map(normalizeItem);
    persist();
    extractExistingContacts();
    extractExistingCompanies();
    render();
    setStatus(`Sauvegarde importée : ${items.length} DI/DT.`, 'ok');
  } catch {
    setStatus('Import impossible : fichier JSON invalide.', 'error');
  } finally {
    event.target.value = '';
  }
}

async function importHistoricalFile(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  try {
    const rows = await parseHistoricalFile(file);
    const parsedItems = rows.map(mapHistoricalRowToItem).filter(Boolean);
    if (!parsedItems.length) {
      setStatus('Import historique impossible : aucune DI/DT reconnue dans le fichier.', 'error');
      return;
    }

    let created = 0;
    let updated = 0;
    let skipped = 0;

    parsedItems.forEach((item) => {
      const existing = items.find((entry) => normalizeText(entry.number) === normalizeText(item.number));
      if (existing) {
        mergeHistoricalItem(existing, item);
        updated += 1;
      } else {
        items.push(item);
        created += 1;
      }
    });

    skipped = rows.length - parsedItems.length;
    items = items.map(normalizeItem);
    persist();
    extractExistingContacts();
    extractExistingCompanies();
    render();
    setStatus(`Historique importé : ${created} créée(s), ${updated} mise(s) à jour, ${skipped} ligne(s) ignorée(s).`, 'ok');
  } catch (error) {
    console.error(error);
    setStatus('Import historique impossible : utilise un export Excel .xlsx, HTML/XLS ou CSV UTF-8 puis réessaie.', 'error');
  } finally {
    event.target.value = '';
  }
}

async function parseHistoricalFile(file) {
  if (isXlsxFile(file)) {
    return parseXlsxHistoricalExport(await file.arrayBuffer());
  }
  return parseHistoricalExport(await file.text());
}

function isXlsxFile(file) {
  return /\.xlsx$/i.test(file.name || '') ||
    file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
}

function parseXlsxHistoricalExport(buffer) {
  if (!window.XLSX) {
    throw new Error('Bibliothèque XLSX non chargée.');
  }

  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet || !sheet['!ref']) return [];

  const range = XLSX.utils.decode_range(sheet['!ref']);
  const rows = [];
  for (let rowIndex = range.s.r; rowIndex <= range.e.r; rowIndex += 1) {
    const row = [];
    for (let colIndex = range.s.c; colIndex <= range.e.c; colIndex += 1) {
      const address = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      const cell = sheet[address];
      row.push({
        text: cell ? String(cell.w ?? cell.v ?? '').trim() : '',
        href: cell?.l?.Target || '',
      });
    }
    rows.push(row);
  }

  const headerIndex = rows.findIndex((line) => line.some((cell) => normalizeHeader(cell.text) === 'titre'));
  if (headerIndex === -1) return [];

  const headers = rows[headerIndex].map((cell) => normalizeHeader(cell.text));
  return rows.slice(headerIndex + 1)
    .filter((line) => line.some((cell) => cell.text))
    .map((line) => headers.reduce((entry, header, index) => {
      if (!header) return entry;
      const cell = line[index] || { text: '', href: '' };
      entry[header] = cell.text;
      if (header === 'titre' && cell.href) {
        entry.__titleHref = normalizeHistoricalHref(cell.href);
      }
      return entry;
    }, {}));
}

function parseHistoricalExport(text) {
  const content = String(text || '');
  return /<table|<html|<a\s/i.test(content) ? parseHtmlTableExport(content) : parseCsv(content);
}

function parseHtmlTableExport(text) {
  const doc = new DOMParser().parseFromString(String(text || ''), 'text/html');
  const table = doc.querySelector('table');
  if (!table) return [];

  const rawRows = Array.from(table.querySelectorAll('tr')).map((tr) => Array.from(tr.children).map((cell) => {
    const link = cell.querySelector('a[href]');
    return {
      text: cell.textContent.replace(/\s+/g, ' ').trim(),
      href: link ? link.getAttribute('href') : '',
    };
  }));

  const headerIndex = rawRows.findIndex((line) => line.some((cell) => normalizeHeader(cell.text) === 'titre'));
  if (headerIndex === -1) return [];

  const headers = rawRows[headerIndex].map((cell) => normalizeHeader(cell.text));
  return rawRows.slice(headerIndex + 1)
    .filter((line) => line.some((cell) => cell.text))
    .map((line) => headers.reduce((entry, header, index) => {
      if (!header) return entry;
      const cell = line[index] || { text: '', href: '' };
      entry[header] = cell.text;
      if (header === 'titre' && cell.href) {
        entry.__titleHref = normalizeHistoricalHref(cell.href);
      }
      return entry;
    }, {}));
}

function normalizeHistoricalHref(href) {
  const value = String(href || '').trim();
  if (!value) return '';
  try {
    return new URL(value, DIDT_INTRANET_URL).href;
  } catch {
    return value;
  }
}

function parseCsv(text) {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const separator = detectCsvSeparator(clean);
  const lines = [];
  let row = [];
  let value = '';
  let inQuotes = false;

  for (let index = 0; index < clean.length; index += 1) {
    const char = clean[index];
    const next = clean[index + 1];
    if (char === '"') {
      if (inQuotes && next === '"') {
        value += '"';
        index += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === separator && !inQuotes) {
      row.push(value);
      value = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') index += 1;
      row.push(value);
      lines.push(row);
      row = [];
      value = '';
    } else {
      value += char;
    }
  }

  if (value || row.length) {
    row.push(value);
    lines.push(row);
  }

  const headerIndex = lines.findIndex((line) => line.some((cell) => normalizeHeader(cell) === 'titre'));
  if (headerIndex === -1) return [];

  const headers = lines[headerIndex].map(normalizeHeader);
  return lines.slice(headerIndex + 1)
    .filter((line) => line.some((cell) => String(cell || '').trim()))
    .map((line) => headers.reduce((entry, header, index) => {
      if (header) entry[header] = String(line[index] || '').trim();
      return entry;
    }, {}));
}

function detectCsvSeparator(text) {
  const firstLines = String(text || '').split(/\r?\n/).slice(0, 5).join('\n');
  const semicolons = (firstLines.match(/;/g) || []).length;
  const commas = (firstLines.match(/,/g) || []).length;
  return semicolons >= commas ? ';' : ',';
}

function normalizeHeader(value) {
  return normalizeText(value)
    .replace(/['’]/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mapHistoricalRowToItem(row) {
  const title = getHistoricalValue(row, ['titre']);
  const number = extractDidtNumber(title);
  if (!number) return null;

  const description = getHistoricalValue(row, ['descriptif']) || title;
  const status = mapHistoricalStatus(getHistoricalValue(row, ['statut']));
  const priority = mapHistoricalPriority(getHistoricalValue(row, ['prio e', 'priorite', 'priorit', 'priorite e']));
  const actor = getHistoricalValue(row, ['responsable de l etape en cours', 'responsable de letape en cours']);
  const requester = getHistoricalValue(row, ['emetteur']);
  const dateEngagement = getHistoricalValue(row, ['date dengagement', 'date d engagement']);
  const commission = getHistoricalValue(row, ['commission de secteur', 'commission de secteur']);
  const security = getHistoricalValue(row, ['securite que side est liee a une action prevenant le risque']);
  const equipment = getHistoricalValue(row, ['equipement n ma']);
  const unit = getHistoricalValue(row, ['unite']);
  const orientation = getHistoricalValue(row, ['orientation']);
  const sourceLink = row.__titleHref || buildIntranetDidtLookupLink(number);

  return createItem({
    number,
    sourceType: 'historique',
    requester,
    description,
    equipment: [equipment, unit].filter(Boolean).join(' - '),
    desiredDate: '',
    internalDueDate: '',
    orientation,
    processStep: title,
    link: sourceLink,
    receivedAt: frenchDateToIso(dateEngagement) || '',
    internalStatus: status,
    currentStage: status === 'Clôturée' || status === 'Abandonnée / annulée' ? 'Réalisation des travaux' : 'Qualification / cadrage',
    priority,
    actor,
    nextAction: status === 'Clôturée' || status === 'Abandonnée / annulée' ? '' : 'Qualifier le besoin et définir le mode de traitement',
    contractMechanism: mapHistoricalMechanism(commission),
    companyExpected: '',
    companySelected: '',
    contractStatus: commission ? 'À faire' : 'Sans objet',
    milestoneDit: frenchDateToIso(dateEngagement),
    history: [{
      date: new Date().toISOString(),
      type: 'Import historique',
      text: [
        'Création depuis ancien tableau Excel.',
        row.__titleHref ? 'Lien intranet récupéré depuis l’export Ennov.' : 'Lien généré vers la recherche Polenov à partir du numéro DI/DT.',
        dateEngagement ? `Date d'engagement source : ${dateEngagement}` : '',
        orientation ? `Orientation : ${orientation}` : '',
        security ? `Sécurité : ${security}` : '',
        commission ? `Commission : ${commission}` : '',
      ].filter(Boolean).join(' '),
    }],
  }, 'ancien tableau Excel');
}

function getHistoricalValue(row, names) {
  for (const name of names) {
    const key = normalizeHeader(name);
    if (row[key]) return row[key];
  }
  return '';
}

function extractDidtNumber(value) {
  const match = String(value || '').match(/UDHA[-\s]?DIDT[-\s]?\d{7,}/i);
  return match ? match[0].replace(/\s+/g, '-').replace(/UDHA-DIDT/i, 'UDHA-DIDT') : '';
}

function buildIntranetDidtLookupLink(number) {
  const value = String(number || '').trim();
  return value ? `${DIDT_INTRANET_URL}?search=${encodeURIComponent(value)}` : DIDT_INTRANET_URL;
}

function mapHistoricalStatus(value) {
  const text = normalizeText(value);
  if (text.includes('termine') || text.includes('termin')) return 'Clôturée';
  if (text.includes('sans suite')) return 'Abandonnée / annulée';
  if (text.includes('actualite') || text.includes('actualité')) return 'En cours';
  return 'À qualifier';
}

function mapHistoricalPriority(value) {
  const text = normalizeText(value);
  if (text.includes('crit')) return 'Critique';
  if (text.includes('haut') || text.includes('eleve')) return 'Haute';
  if (text.includes('bas')) return 'Basse';
  return 'Normale';
}

function mapHistoricalMechanism(value) {
  const text = normalizeText(value);
  if (text.includes('apm')) return "Contrat d'ilotage électrique APM";
  if (text.includes('transverse')) return 'OE contrat exploit';
  if (text.includes('gst')) return 'Commande prévisionnelle';
  return 'À définir';
}

function mergeHistoricalItem(existing, imported) {
  [
    'requester', 'description', 'equipment', 'orientation', 'processStep',
    'actor', 'contractMechanism', 'milestoneDit',
  ].forEach((key) => {
    if (!existing[key] && imported[key]) existing[key] = imported[key];
  });

  if (imported.link && (!existing.link || existing.link.includes('?search='))) {
    existing.link = imported.link;
  }

  if (existing.internalStatus === 'À qualifier' && imported.internalStatus) {
    existing.internalStatus = imported.internalStatus;
  }
  if ((!existing.history || []).every((entry) => entry.type !== 'Import historique')) {
    existing.history = existing.history || [];
    existing.history.unshift({
      date: new Date().toISOString(),
      type: 'Import historique',
      text: 'Données rapprochées depuis ancien tableau Excel.',
    });
  }
  existing.updatedAt = new Date().toISOString();
}

function createItem(parsed = {}, sourceLabel) {
  const now = new Date().toISOString();
  return normalizeItem({
    id: parsed.id || createId(),
    createdAt: parsed.createdAt || now,
    updatedAt: now,
    number: parsed.number || '',
    sourceType: parsed.sourceType || getSourceTypeFromLabel(sourceLabel),
    requester: parsed.requester || '',
    description: parsed.description || '',
    equipment: parsed.equipment || '',
    desiredDate: parsed.desiredDate || '',
    orientationSector: parsed.orientationSector || '',
    orientation: parsed.orientation || '',
    processStep: parsed.processStep || '',
    link: parsed.link || '',
    receivedAt: parsed.receivedAt || now.slice(0, 10),
    internalStatus: parsed.internalStatus || 'À qualifier',
    currentStage: parsed.currentStage || 'Qualification / cadrage',
    priority: parsed.priority || 'Normale',
    trackingType: parsed.trackingType || 'Action directe',
    actor: parsed.actor || '',
    nextAction: parsed.nextAction || 'Qualifier le besoin et définir le mode de traitement',
    reminderDate: parsed.reminderDate || '',
    internalDueDate: parsed.internalDueDate || '',
    blockedReason: parsed.blockedReason || '',
    contractMechanism: parsed.contractMechanism || 'À définir',
    companyExpected: parsed.companyExpected || '',
    companySelected: parsed.companySelected || '',
    estimatedAmount: parsed.estimatedAmount || '',
    committedAmount: parsed.committedAmount || '',
    contractReference: parsed.contractReference || '',
    internalReferent: parsed.internalReferent || '',
    companyContact: parsed.companyContact || '',
    contractStatus: parsed.contractStatus || 'À faire',
    milestoneDit: parsed.milestoneDit || '',
    milestoneContract: parsed.milestoneContract || '',
    milestonePlanning: parsed.milestonePlanning || '',
    milestoneExecution: parsed.milestoneExecution || '',
    milestoneCompletion: parsed.milestoneCompletion || '',
    stages: parsed.stages,
    history: parsed.history || [{ date: now, type: 'Email', text: `Création depuis email (${sourceLabel}).` }],
  });
}

function normalizeItem(item) {
  return {
    ...item,
    id: item.id || createId(),
    sourceType: item.sourceType || inferSourceType(item),
    stages: item.stages || [],
    history: item.history || [],
    archived: item.archived || false,
    archivedAt: item.archivedAt || '',
  };
}

function getSourceTypeFromLabel(sourceLabel = '') {
  const text = normalizeText(sourceLabel);
  if (text.includes('ancien tableau') || text.includes('historique')) return 'historique';
  if (text.includes('creation manuelle') || text.includes('manuelle')) return 'manuel';
  return 'email';
}

function inferSourceType(item) {
  const history = Array.isArray(item.history) ? item.history : [];
  if (history.some((entry) => entry.type === 'Import historique')) return 'historique';
  if (history.some((entry) => entry.type === 'Email' || normalizeText(entry.text).includes('email'))) return 'email';
  return 'manuel';
}

function getMailChangedFields(item, parsed) {
  const labels = {
    requester: 'demandeur',
    description: 'descriptif',
    equipment: 'équipement',
    desiredDate: 'date souhaitée',
    orientationSector: 'secteur orientation',
    orientation: 'orientation',
    processStep: 'étape Processmar',
    link: 'lien Processmar',
    receivedAt: 'date réception',
  };

  return Object.keys(labels).filter((key) => parsed[key] && String(item[key] || '') !== String(parsed[key] || '')).map((key) => labels[key]);
}
function mergeMailData(item, parsed) {
  [
    'requester', 'description', 'equipment', 'desiredDate', 'orientationSector',
    'orientation', 'processStep', 'link', 'receivedAt',
  ].forEach((key) => {
    if (parsed[key]) item[key] = parsed[key];
  });
}

function getAlertCounts(rows) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    reminder: rows.filter((item) => item.reminderDate && item.reminderDate <= today && !isClosed(item)).length,
    late: rows.filter((item) => getDueDate(item) && getDueDate(item) < today && !isClosed(item)).length,
  };
}

function getDueDate(item) {
  return item.internalDueDate || frenchDateToIso(item.desiredDate);
}

function frenchDateToIso(value) {
  const text = normalizeText(value);
  const numeric = text.match(/(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})/);
  if (numeric) {
    let year = numeric[3];
    if (year.length === 2) year = `20${year}`;
    return `${year}-${numeric[2].padStart(2, '0')}-${numeric[1].padStart(2, '0')}`;
  }

  const months = {
    janvier: '01',
    janv: '01',
    fevrier: '02',
    février: '02',
    fevr: '02',
    mars: '03',
    avril: '04',
    avr: '04',
    mai: '05',
    juin: '06',
    juillet: '07',
    juil: '07',
    juill: '07',
    aout: '08',
    août: '08',
    septembre: '09',
    sept: '09',
    octobre: '10',
    oct: '10',
    novembre: '11',
    nov: '11',
    decembre: '12',
    décembre: '12',
    dec: '12',
  };
  const textMatch = text.match(/(\d{1,2})\s+([a-z]+)\.?\s+(\d{4})/);
  return textMatch && months[textMatch[2]]
    ? `${textMatch[3]}-${months[textMatch[2]]}-${textMatch[1].padStart(2, '0')}`
    : '';
}

function isClosed(item) {
  return ['Clôturée', 'Abandonnée / annulée'].includes(item.internalStatus);
}

function stageClass(state) {
  return {
    'À venir': '',
    'En cours': 'active',
    Terminé: 'done',
    'En attente': 'waiting',
    Bloqué: 'blocked',
    'Sans objet': '',
  }[state] || '';
}

function shortStageName(name) {
  return name
    .replace('Qualification / cadrage', 'Qualification')
    .replace('Préparation travaux', 'Prépa')
    .replace('Réalisation des travaux', 'Travaux')
    .replace('Essais et mise en service', 'Essais / MES')
    .replace('Rapport fin de travaux', 'RFT');
}

function getDesignation(item) {
  return item.description || item.nextAction || 'Sans désignation';
}

function getShortDesignation(item) {
  const designation = getDesignation(item).replace(/\s+/g, ' ').trim();
  return designation.length > 240 ? `${designation.slice(0, 240).trim()}...` : designation;
}

function normalizeMailText(rawText) {
  return String(rawText || '')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeText(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatIsoDate(value) {
  if (!value) return '';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('fr-FR');
}

function createId() {
  return crypto.randomUUID ? crypto.randomUUID() : `didt-${Date.now()}-${Math.random()}`;
}

function setStatus(message, type) {
  dom.dropStatus.textContent = message;
  dom.dropStatus.className = `status ${type || ''}`.trim();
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
