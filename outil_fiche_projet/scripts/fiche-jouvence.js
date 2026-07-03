const $ = (id) => document.getElementById(id)

const FIELD_IDS = [
  'titre',
  'budget',
  'urgence',
  'presentation',
  'etatIntro',
  'etatPuces',
  'etatConclusion',
  'pourquoiIntro',
  'pourquoiPuces',
  'pourquoiConclusion',
  'conseqIntro',
  'conseqPuces',
  'conseqConclusion',
  'strategieIntro',
  'strategiePuces',
  'strategieConclusion',
  'modernisationPuces',
  'travauxIntro',
  'travauxPuces',
  'impactDem',
  'nSurete',
  'nSecu',
  'nExploit',
  'nPerte',
  'nVetuste',
  'nImpact',
  'nRetard',
  'nRegl',
  'nPerf',
  'analyseConclusion',
  'budgetTexte',
  'budgetPuces',
  'methodeEstimation',
  'urgenceTexte',
  'urgencePuces',
  'urgenceConclusion',
  'synthese',
  'nomFichier',
]

const SCORES = [
  ['Sûreté', 'nSurete'],
  ['Sécurité / Radioprotection', 'nSecu'],
  ['Exploitation', 'nExploit'],
  ['Perte de fonction', 'nPerte'],
  ['Vétusté / Obsolescence', 'nVetuste'],
  ['Impact sur le démantèlement', 'nImpact'],
  ['Risque de retard du démantèlement', 'nRetard'],
  ['Contraintes réglementaires', 'nRegl'],
  ['Performance énergétique', 'nPerf'],
]

function val(id) {
  return ($(id).value || '').trim()
}

function lignes(id) {
  return val(id)
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
}

function paragraphes(id) {
  return val(id)
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
}

function setStatus(message, isError = false) {
  const status = $('status')
  status.className = isError ? 'status status-danger' : 'status'
  status.textContent = message
}

function paragraph(text, bold = false, size = 22, spacingAfter = 120) {
  return new docx.Paragraph({
    spacing: { after: spacingAfter },
    children: [new docx.TextRun({ text, bold, size, font: 'Arial' })],
  })
}

function title(text) {
  return new docx.Paragraph({
    alignment: docx.AlignmentType.CENTER,
    spacing: { after: 260 },
    children: [
      new docx.TextRun({
        text: text.toUpperCase(),
        bold: true,
        size: 28,
        font: 'Arial',
      }),
    ],
  })
}

function heading(num, text) {
  return new docx.Paragraph({
    spacing: { before: 180, after: 120 },
    children: [
      new docx.TextRun({
        text: `${num}. ${text.toUpperCase()}`,
        bold: true,
        size: 24,
        font: 'Arial',
      }),
    ],
  })
}

function bullet(text) {
  return new docx.Paragraph({
    numbering: { reference: 'default-bullet', level: 0 },
    spacing: { after: 60 },
    children: [new docx.TextRun({ text, size: 22, font: 'Arial' })],
  })
}

function addText(children, id) {
  paragraphes(id).forEach((item) => children.push(paragraph(item)))
}

function addBullets(children, id) {
  lignes(id).forEach((item) => children.push(bullet(item)))
}

function cell(text, bold = false) {
  return new docx.TableCell({
    children: [
      new docx.Paragraph({
        children: [
          new docx.TextRun({
            text: String(text),
            bold,
            size: 21,
            font: 'Arial',
          }),
        ],
      }),
    ],
    margins: { top: 80, bottom: 80, left: 100, right: 100 },
  })
}

function multicritereTable() {
  const rows = [['Critère', 'Note'], ...SCORES.map(([label, id]) => [label, val(id)])]

  return new docx.Table({
    width: { size: 9000, type: docx.WidthType.DXA },
    rows: rows.map(
      (row, index) =>
        new docx.TableRow({
          children: [cell(row[0], index === 0), cell(row[1], index === 0)],
        }),
    ),
  })
}

function addSection(children, num, label, parts) {
  children.push(heading(num, label))

  parts.forEach((part) => {
    if (part.type === 'text') addText(children, part.id)
    if (part.type === 'bullets') addBullets(children, part.id)
    if (part.type === 'table') children.push(multicritereTable())
  })
}

function buildDocumentChildren() {
  const children = [title(val('titre'))]

  addSection(children, 1, 'Présentation du projet', [{ type: 'text', id: 'presentation' }])
  addSection(children, 2, 'Etat actuel', [
    { type: 'text', id: 'etatIntro' },
    { type: 'bullets', id: 'etatPuces' },
    { type: 'text', id: 'etatConclusion' },
  ])
  addSection(children, 3, 'Pourquoi réaliser ce projet ?', [
    { type: 'text', id: 'pourquoiIntro' },
    { type: 'bullets', id: 'pourquoiPuces' },
    { type: 'text', id: 'pourquoiConclusion' },
  ])
  addSection(children, 4, "Conséquences en l'absence de réalisation", [
    { type: 'text', id: 'conseqIntro' },
    { type: 'bullets', id: 'conseqPuces' },
    { type: 'text', id: 'conseqConclusion' },
  ])
  addSection(children, 5, 'Stratégie retenue', [
    { type: 'text', id: 'strategieIntro' },
    { type: 'bullets', id: 'strategiePuces' },
    { type: 'text', id: 'strategieConclusion' },
    { type: 'bullets', id: 'modernisationPuces' },
  ])
  addSection(children, 6, 'Résumé des travaux envisagés', [
    { type: 'text', id: 'travauxIntro' },
    { type: 'bullets', id: 'travauxPuces' },
  ])
  addSection(children, 7, 'Impact sur le démantèlement', [{ type: 'text', id: 'impactDem' }])

  children.push(heading(8, 'Analyse multicritères'))
  children.push(multicritereTable())
  addText(children, 'analyseConclusion')

  addSection(children, 9, 'Budget estimatif', [
    { type: 'text', id: 'budgetTexte' },
    { type: 'bullets', id: 'budgetPuces' },
    { type: 'text', id: 'methodeEstimation' },
  ])
  addSection(children, 10, "Niveau d'urgence", [
    { type: 'text', id: 'urgenceTexte' },
    { type: 'bullets', id: 'urgencePuces' },
    { type: 'text', id: 'urgenceConclusion' },
  ])
  addSection(children, 11, 'Synthèse', [{ type: 'text', id: 'synthese' }])

  return children
}

function sanitizeFileName(value) {
  return (value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[. ]+$/g, '')
    .trim()
}

function projectFileName() {
  const title = sanitizeFileName(val('titre'))
  return `${title || 'fiche projet'}.docx`
}

function syncProjectFileName() {
  const field = $('nomFichier')
  if (field) field.value = projectFileName()
}

function downloadBlob(blob, filename) {
  const link = document.createElement('a')
  const url = URL.createObjectURL(blob)

  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

async function genererWord() {
  try {
    if (!window.docx) {
      throw new Error('Bibliothèque docx indisponible. Vérifier la connexion Internet ou le proxy.')
    }

    const doc = new docx.Document({
      styles: {
        default: {
          document: {
            run: { font: 'Arial', size: 22 },
            paragraph: { spacing: { after: 120 } },
          },
        },
      },
      numbering: {
        config: [
          {
            reference: 'default-bullet',
            levels: [
              {
                level: 0,
                format: 'bullet',
                text: '•',
                alignment: docx.AlignmentType.LEFT,
                style: { paragraph: { indent: { left: 720, hanging: 360 } } },
              },
            ],
          },
        ],
      },
      sections: [
        {
          properties: {
            page: {
              size: { orientation: docx.PageOrientation.PORTRAIT },
              margin: { top: 1134, right: 1134, bottom: 1134, left: 1134 },
            },
          },
          children: buildDocumentChildren(),
        },
      ],
    })

    const blob = await docx.Packer.toBlob(doc)
    const filename = projectFileName()
    $('nomFichier').value = filename
    downloadBlob(blob, filename)
    setStatus('Fichier Word généré.')
  } catch (error) {
    setStatus(error.message, true)
  }
}

function viderChamps() {
  const confirmed = window.confirm('Vider tous les champs de la fiche ?')
  if (!confirmed) return

  FIELD_IDS.forEach((id) => {
    const field = $(id)
    if (!field) return
    field.value = ''
  })

  syncProjectFileName()
  setStatus('Champs vidés.')
}

function collectFields() {
  return FIELD_IDS.reduce((payload, id) => {
    payload[id] = val(id)
    return payload
  }, {})
}

function telechargerJSON() {
  const blob = new Blob([JSON.stringify(collectFields(), null, 2)], {
    type: 'application/json',
  })

  downloadBlob(blob, 'fiche_jouvence_champs.json')
}

function chargerJSON(event) {
  const [file] = event.target.files
  if (!file) return

  const reader = new FileReader()
  reader.onload = () => {
    try {
      const payload = JSON.parse(reader.result)

      FIELD_IDS.forEach((id) => {
        if (payload[id] !== undefined) $(id).value = payload[id]
      })

      syncProjectFileName()
      setStatus('Champs rechargés.')
      event.target.value = ''
    } catch {
      setStatus('JSON invalide.', true)
    }
  }
  reader.readAsText(file, 'utf-8')
}


const AI_STORAGE_KEY = 'fiche-projet-jouvence-ai-settings'
const AI_OUTPUT_IDS = FIELD_IDS.filter((id) => id !== 'nomFichier')

const AI_PROVIDER_DEFAULTS = {
  gemini: {
    endpoint: 'http://127.0.0.1:8787/gemini/interactions',
    model: 'gemini-2.5-flash',
    keyLabel: 'Clé API Gemini',
    keyPlaceholder: 'AIza...',
    envVar: 'GEMINI_API_KEY',
  },
  openai: {
    endpoint: 'http://127.0.0.1:8787/v1/responses',
    model: 'gpt-5.5',
    keyLabel: 'Clé API OpenAI',
    keyPlaceholder: 'sk-...',
    envVar: 'OPENAI_API_KEY',
  },
}

const AI_QUESTIONS = [
  ['Projet', 'aiProjectName'],
  ['Périmètre concerné', 'aiScope'],
  ['État actuel', 'aiCurrentState'],
  ['Objectifs du projet', 'aiGoal'],
  ["Risques si rien n'est fait", 'aiNoGoRisk'],
  ['Travaux envisagés', 'aiWorks'],
  ['Contraintes particulières', 'aiConstraints'],
  ['Budget ou ordre de grandeur', 'aiBudget'],
  ['Urgence et calendrier', 'aiUrgencyQuestion'],
  ['Impact sur le démantèlement', 'aiDismantlingImpact'],
  ['Autres informations', 'aiNotes'],
]

function setAiStatus(message, isError = false) {
  const status = $('aiStatus')
  status.className = isError ? 'status status-danger' : 'status'
  status.textContent = message
}

function currentAiProvider() {
  return $('aiProvider').value || 'gemini'
}

function isDefaultEndpoint(value) {
  return Object.values(AI_PROVIDER_DEFAULTS).some((defaults) => defaults.endpoint === value)
}

function isDefaultModel(value) {
  return Object.values(AI_PROVIDER_DEFAULTS).some((defaults) => defaults.model === value)
}

function normalizeAiEndpoint(value) {
  return (value || '').replace('http://localhost:8787', 'http://127.0.0.1:8787')
}

function updateAiProviderDefaults(force = false) {
  const defaults = AI_PROVIDER_DEFAULTS[currentAiProvider()] || AI_PROVIDER_DEFAULTS.gemini
  const endpoint = $('aiEndpoint')
  const model = $('aiModel')
  const apiKey = $('aiApiKey')

  $('aiApiKeyLabel').textContent = defaults.keyLabel
  apiKey.placeholder = defaults.keyPlaceholder

  if (force || !endpoint.value || isDefaultEndpoint(endpoint.value)) {
    endpoint.value = defaults.endpoint
  }

  if (force || !model.value || isDefaultModel(model.value)) {
    model.value = defaults.model
  }
}

function openAiDialog() {
  loadAiSettings()
  $('aiDialog').showModal()
}

function closeAiDialog() {
  $('aiDialog').close()
}

function loadAiSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(AI_STORAGE_KEY) || '{}')
    const savedProvider = settings.provider || 'gemini'

    $('aiProvider').value = savedProvider
    updateAiProviderDefaults(true)

    if (settings.provider && settings.endpoint) $('aiEndpoint').value = settings.endpoint
    if (settings.provider && settings.model) $('aiModel').value = settings.model
    if (settings.apiKey) {
      $('aiApiKey').value = settings.apiKey
      $('aiRememberKey').checked = true
    }
  } catch {
    localStorage.removeItem(AI_STORAGE_KEY)
    $('aiProvider').value = 'gemini'
    updateAiProviderDefaults(true)
  }
}

function saveAiSettings() {
  const settings = {
    provider: currentAiProvider(),
    endpoint: $('aiEndpoint').value.trim(),
    model: $('aiModel').value.trim(),
  }

  if ($('aiRememberKey').checked) {
    settings.apiKey = $('aiApiKey').value.trim()
  }

  localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(settings))
}

function fillAiFromCurrentFields() {
  $('aiProjectName').value = val('titre')
  $('aiBudget').value = `${val('budget')}\n\n${val('budgetTexte')}`.trim()
  $('aiUrgencyQuestion').value = `${val('urgence')}\n\n${val('urgenceTexte')}`.trim()
  $('aiScope').value = val('presentation')
  $('aiCurrentState').value = [val('etatIntro'), val('etatPuces'), val('etatConclusion')]
    .filter(Boolean)
    .join('\n')
  $('aiGoal').value = [val('pourquoiIntro'), val('pourquoiPuces'), val('pourquoiConclusion')]
    .filter(Boolean)
    .join('\n')
  $('aiNoGoRisk').value = [val('conseqIntro'), val('conseqPuces'), val('conseqConclusion')]
    .filter(Boolean)
    .join('\n')
  $('aiWorks').value = [val('strategiePuces'), val('travauxPuces')].filter(Boolean).join('\n')
  $('aiConstraints').value = val('methodeEstimation')
  $('aiDismantlingImpact').value = val('impactDem')
  setAiStatus('Questions préremplies depuis la fiche.')
}

function collectAiAnswers() {
  return AI_QUESTIONS.map(([label, id]) => `${label} :\n${($(id).value || '').trim()}`)
    .filter((entry) => !entry.endsWith(':\n'))
    .join('\n\n')
}

function buildAiSchema() {
  const properties = AI_OUTPUT_IDS.reduce((schema, id) => {
    schema[id] = {
      type: 'string',
      description: `Contenu du champ ${id}`,
    }
    return schema
  }, {})

  return {
    type: 'object',
    additionalProperties: false,
    properties,
    required: AI_OUTPUT_IDS,
  }
}

function buildAiPrompt() {
  return `Tu dois rédiger une fiche projet technique en français pour un contexte APM/CEA.

Objectif : remplir les champs HTML d'une fiche projet à partir des réponses utilisateur.

Règles de rédaction :
- style professionnel, clair, factuel et directement exploitable dans une fiche projet ;
- ne pas inventer de données chiffrées absentes ;
- conserver les acronymes techniques fournis par l'utilisateur ;
- pour les champs de puces, écrire une idée par ligne, sans tiret en début de ligne ;
- pour les notes multicritères, utiliser une valeur de 0 à 5 sous forme de texte ;
- si une information manque, rédiger prudemment à partir des informations disponibles.

Champs attendus : ${AI_OUTPUT_IDS.join(', ')}.

Réponses utilisateur :
${collectAiAnswers()}

Valeurs actuelles de la fiche à prendre comme contexte secondaire :
${JSON.stringify(collectFields(), null, 2)}`
}

function looksLikeGeneratedFields(response) {
  return (
    response &&
    typeof response === 'object' &&
    !Array.isArray(response) &&
    AI_OUTPUT_IDS.some((id) => Object.prototype.hasOwnProperty.call(response, id))
  )
}

function collectTextValues(value, texts = []) {
  if (!value) return texts

  if (typeof value === 'string') {
    return texts
  }

  if (Array.isArray(value)) {
    value.forEach((item) => collectTextValues(item, texts))
    return texts
  }

  if (typeof value === 'object') {
    if (typeof value.output_text === 'string') texts.push(value.output_text)
    if (typeof value.text === 'string') texts.push(value.text)
    if (typeof value.delta?.text === 'string') texts.push(value.delta.text)

    Object.entries(value).forEach(([key, item]) => {
      if (key !== 'input' && key !== 'prompt') collectTextValues(item, texts)
    })
  }

  return texts
}

function extractResponseText(response) {
  if (typeof response === 'string') return response
  if (response.output_text) return response.output_text

  const candidateText = (response.candidates || [])
    .flatMap((candidate) => candidate.content?.parts || [])
    .map((part) => part.text || '')
    .filter(Boolean)
    .join('\n')

  if (candidateText) return candidateText

  return collectTextValues(response).filter(Boolean).join('\n')
}

function parseAiPayload(response) {
  if (looksLikeGeneratedFields(response)) return response

  const text = extractResponseText(response)
  if (!text) {
    throw new Error('Réponse IA vide ou format Gemini non reconnu.')
  }

  try {
    return JSON.parse(text)
  } catch {
    const match = text.match(/\{[\s\S]*\}/)
    if (!match) throw new Error('La réponse IA ne contient pas de JSON exploitable.')
    return JSON.parse(match[0])
  }
}

function normalizeGeneratedFields(payload) {
  return AI_OUTPUT_IDS.reduce((fields, id) => {
    fields[id] = payload[id] === undefined || payload[id] === null ? '' : String(payload[id]).trim()
    return fields
  }, {})
}

function applyGeneratedFields(fields) {
  const overwrite = $('aiOverwrite').checked

  AI_OUTPUT_IDS.forEach((id) => {
    const target = $(id)
    if (!target) return
    if (!overwrite && val(id)) return

    if (target.type === 'number') {
      const numericValue = Number.parseInt(fields[id], 10)
      target.value = Number.isFinite(numericValue) ? Math.min(5, Math.max(0, numericValue)) : target.value
      return
    }

    if (fields[id]) target.value = fields[id]
  })
}

function buildOpenAiRequest(model) {
  return {
    model,
    instructions:
      'Tu es un assistant de rédaction de fiches projet techniques. Tu réponds uniquement dans le format JSON demandé.',
    input: buildAiPrompt(),
    store: false,
    text: {
      format: {
        type: 'json_schema',
        name: 'fiche_projet_jouvence',
        strict: true,
        schema: buildAiSchema(),
      },
    },
  }
}

function buildGeminiRequest(model) {
  return {
    model,
    input: buildAiPrompt(),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: buildAiSchema(),
    },
  }
}

function buildAiRequestHeaders(provider, apiKey) {
  const headers = { 'Content-Type': 'application/json' }

  if (apiKey && provider === 'gemini') headers['x-goog-api-key'] = apiKey
  if (apiKey && provider === 'openai') headers.Authorization = `Bearer ${apiKey}`

  return headers
}

function buildAiRequestBody(provider, model) {
  if (provider === 'gemini') return buildGeminiRequest(model)
  return buildOpenAiRequest(model)
}

async function checkProxyStatus() {
  const endpoint = normalizeAiEndpoint($('aiEndpoint').value.trim())

  if (!endpoint.includes('127.0.0.1:8787') && !endpoint.includes('localhost:8787')) {
    setAiStatus('Endpoint distant configuré : le test proxy local ne s\'applique pas.')
    return true
  }

  try {
    const response = await fetch(endpoint, { method: 'OPTIONS' })
    if (response.ok || response.status === 204) {
      setAiStatus('Proxy local joignable.')
      return true
    }

    setAiStatus(`Proxy local non joignable : HTTP ${response.status}.`, true)
    return false
  } catch {
    setAiStatus('Proxy local non joignable. Double-clique sur lancer_outil.bat ou lance node .\\server\\ai-proxy.cjs.', true)
    return false
  }
}

async function generateAiFields() {
  const provider = currentAiProvider()
  const endpoint = $('aiEndpoint').value.trim()
  const apiKey = $('aiApiKey').value.trim()
  const model = $('aiModel').value.trim()
  const defaults = AI_PROVIDER_DEFAULTS[provider] || AI_PROVIDER_DEFAULTS.gemini

  if (!endpoint) {
    setAiStatus('Renseigner un endpoint IA.', true)
    return
  }

  const usesLocalProxy = endpoint.includes('localhost') || endpoint.includes('127.0.0.1')

  if (!apiKey && !usesLocalProxy) {
    setAiStatus(`Renseigner une clé API ou utiliser le proxy local avec ${defaults.envVar}.`, true)
    return
  }

  if (!model) {
    setAiStatus('Renseigner un modèle.', true)
    return
  }

  if (!collectAiAnswers()) {
    setAiStatus('Répondre à au moins une question avant de générer.', true)
    return
  }

  saveAiSettings()
  setAiStatus(`Génération ${provider === 'gemini' ? 'Gemini' : 'OpenAI'} en cours...`)

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: buildAiRequestHeaders(provider, apiKey),
      body: JSON.stringify(buildAiRequestBody(provider, model)),
    })

    const body = await response.json().catch(() => ({}))
    if (!response.ok) {
      const message = body.error?.message || `Erreur IA HTTP ${response.status}`
      throw new Error(message)
    }

    const generatedFields = normalizeGeneratedFields(parseAiPayload(body))
    applyGeneratedFields(generatedFields)
    syncProjectFileName()
    setAiStatus('Champs générés et remplis.')
    setStatus('Champs générés par IA.')
  } catch (error) {
    const details = error.message || String(error)
    setAiStatus(
      `Génération impossible : ${details}. Double-clique sur lancer_outil.bat, ou vérifie la clé ${provider === 'gemini' ? 'Gemini' : 'OpenAI'}.`,
      true,
    )
  }
}
function init() {
  $('aiAssistantBtn').addEventListener('click', openAiDialog)
  $('closeAiDialogBtn').addEventListener('click', closeAiDialog)
  $('fillAiFromCurrentBtn').addEventListener('click', fillAiFromCurrentFields)
  $('generateAiBtn').addEventListener('click', generateAiFields)
  $('checkProxyBtn').addEventListener('click', checkProxyStatus)
  $('aiProvider').addEventListener('change', () => updateAiProviderDefaults(true))
  $('generateWordBtn').addEventListener('click', genererWord)
  $('titre').addEventListener('input', syncProjectFileName)
  $('exportJsonBtn').addEventListener('click', telechargerJSON)
  $('importJsonBtn').addEventListener('click', () => $('importJSON').click())
  $('clearFieldsBtn').addEventListener('click', viderChamps)
  $('importJSON').addEventListener('change', chargerJSON)
  loadAiSettings()
  syncProjectFileName()
}

document.addEventListener('DOMContentLoaded', init)
