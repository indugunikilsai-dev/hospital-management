/**
 * CarePlus Hospital Management API — json-server with custom business logic.
 *
 *   npm run server   -> http://localhost:4000/api
 *
 * Layers (in order):
 *   1. json-server defaults (CORS, logger, static build of the React app)
 *   2. authenticate        – resolves Bearer token -> req.user
 *   3. custom routes       – auth, booking, payments, lab, support, stats ...
 *   4. accessControl       – role based rules for generic REST routes
 *   5. json-server router  – CRUD, filtering, sorting, paging, _expand
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import jsonServer from 'json-server'

import { createRepo, HttpError } from './lib/helpers.js'
import { stripSecrets } from './lib/security.js'
import { authenticate } from './middleware/auth.js'
import { accessControl, timestamps } from './middleware/access.js'
import authRoutes from './routes/auth.js'
import appointmentRoutes from './routes/appointments.js'
import billingRoutes from './routes/billing.js'
import clinicalRoutes from './routes/clinical.js'
import supportRoutes from './routes/support.js'
import statsRoutes from './routes/stats.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, 'db.json')
const DIST = join(__dirname, '..', 'dist')
const PORT = Number(process.env.PORT) || 4000
const DELAY = Number(process.env.API_DELAY) || 0

if (!existsSync(DB_PATH)) {
  console.log('db.json not found — generating seed data...')
  execFileSync(process.execPath, [join(__dirname, 'seed.js')], { stdio: 'inherit' })
}

const server = jsonServer.create()
const router = jsonServer.router(DB_PATH)
const repo = createRepo(router.db)

server.use(jsonServer.defaults({ static: DIST, logger: process.env.NODE_ENV !== 'test' }))
server.use(jsonServer.bodyParser)
if (DELAY) server.use('/api', (_req, _res, next) => setTimeout(next, DELAY))

server.get('/api/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }))

server.use('/api', authenticate(repo))

const ctx = { repo, db: router.db }
authRoutes(server, ctx)
appointmentRoutes(server, ctx)
billingRoutes(server, ctx)
clinicalRoutes(server, ctx)
supportRoutes(server, ctx)
statsRoutes(server, ctx)

server.use('/api', accessControl(repo), timestamps)

// Never leak password hashes, even to admins.
router.render = (_req, res) => res.jsonp(stripSecrets(res.locals.data))
server.use('/api', router)

// Single-page-app fallback for the production build (npm run build).
server.get(/^\/(?!api\/).*/, (req, res, next) => {
  const index = join(DIST, 'index.html')
  if (req.accepts('html') && existsSync(index)) return res.sendFile(index)
  next()
})

// JSON error handler
server.use((err, _req, res, _next) => {
  const status = err instanceof HttpError ? err.status : err.status || 500
  if (status >= 500) console.error(err)
  res.status(status).json({ message: status >= 500 ? 'Internal server error' : err.message, details: err.details })
})

const httpServer = server.listen(PORT, () => {
  console.log(`\n🏥 CarePlus HMS API running at http://localhost:${PORT}/api`)
  console.log('   Demo logins: patient@hms.com / patient123 · doctor@hms.com / doctor123 · admin@hms.com / admin123\n')
})

httpServer.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n✖ Port ${PORT} is already in use — the API is probably already running in another terminal.`)
    console.error(`  Check http://localhost:${PORT}/api/health, stop the other one (Ctrl+C), or use another port:`)
    console.error(`    PowerShell:  $env:PORT=4001; npm run server`)
    console.error(`    cmd:         set PORT=4001 && npm run server\n`)
    process.exit(1)
  }
  throw err
})
