import { mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { MongoClient } from 'mongodb'
import { createApp } from './app.js'

const demo = process.argv.includes('--demo')
const port = Number(process.env.PORT || 4000)
let local, client, server

async function shutdown() {
  if (server?.listening) await new Promise(done => server.close(done))
  await client?.close()
  await local?.stop()
}

try {
  let uri = process.env.MONGODB_URI
  if (demo) {
    const { localMongo } = await import('./localMongo.js')
    const folder = resolve('.demo-data')
    await mkdir(folder, { recursive: true })
    local = await localMongo(folder)
    uri = local.getUri('shiftbrief')
  }
  if (!uri) throw new Error('Missing configuration')
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  await client.connect()
  const incidents = client.db().collection('incidents')
  if (demo && !await incidents.findOne()) {
    const { sampleIncidents } = await import('./sample.js')
    await incidents.insertMany(sampleIncidents())
  }
  server = createApp(incidents).listen(port, '127.0.0.1')
  await once(server, 'listening')
  console.log(`ShiftBrief is ready at http://127.0.0.1:${port} (${demo ? 'local demo' : 'configured MongoDB'})`)
  process.once('SIGINT', shutdown)
  process.once('SIGTERM', shutdown)
} catch (error) {
  console.error('Startup failed.', error.code || error.name,
    demo ? 'Check the MongoDB download, data folder and port.' : 'Check PORT and MONGODB_URI in .env.')
  await shutdown()
  process.exitCode = 1
}
