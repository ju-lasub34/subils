const http = require('node:http')

const PORT = Number(process.env.PORT || 8787)
const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses'
const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-goog-api-key')
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (chunk) => chunks.push(chunk))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res, statusCode, payload) {
  setCorsHeaders(res)
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(payload))
}

async function forwardUpstreamResponse(upstreamResponse, res) {
  const responseBody = await upstreamResponse.text()
  setCorsHeaders(res)
  res.writeHead(upstreamResponse.status, {
    'Content-Type': upstreamResponse.headers.get('content-type') || 'application/json; charset=utf-8',
  })
  res.end(responseBody)
}

async function proxyOpenAiRequest(req, res) {
  const body = await readRequestBody(req)
  const authorization = req.headers.authorization || (process.env.OPENAI_API_KEY ? `Bearer ${process.env.OPENAI_API_KEY}` : '')

  if (!authorization) {
    sendJson(res, 401, { error: { message: 'Clé API OpenAI absente.' } })
    return
  }

  const upstreamResponse = await fetch(OPENAI_RESPONSES_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authorization,
    },
    body,
  })

  await forwardUpstreamResponse(upstreamResponse, res)
}

async function proxyGeminiRequest(req, res) {
  const body = await readRequestBody(req)
  const apiKey = req.headers['x-goog-api-key'] || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || ''

  if (!apiKey) {
    sendJson(res, 401, { error: { message: 'Clé API Gemini absente.' } })
    return
  }

  const upstreamResponse = await fetch(GEMINI_INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body,
  })

  await forwardUpstreamResponse(upstreamResponse, res)
}

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res)

  if (req.method === 'OPTIONS') {
    res.writeHead(204)
    res.end()
    return
  }

  if (req.method !== 'POST') {
    sendJson(res, 404, { error: { message: 'Endpoint attendu : POST /v1/responses ou POST /gemini/interactions' } })
    return
  }

  try {
    if (req.url === '/v1/responses') {
      await proxyOpenAiRequest(req, res)
      return
    }

    if (req.url === '/gemini/interactions') {
      await proxyGeminiRequest(req, res)
      return
    }

    sendJson(res, 404, { error: { message: 'Endpoint attendu : POST /v1/responses ou POST /gemini/interactions' } })
  } catch (error) {
    sendJson(res, 500, { error: { message: error.message || String(error) } })
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Proxy IA prêt :`)
  console.log(`- OpenAI : http://localhost:${PORT}/v1/responses`)
  console.log(`- Gemini : http://localhost:${PORT}/gemini/interactions`)
})