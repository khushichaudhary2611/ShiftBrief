import express from 'express'
import { ObjectId } from 'mongodb'
import { InputError, newIncident, normalizeIncident, sortIncidents, transition } from './rules.js'

export function createApp(incidents) {
  const app = express()
  app.disable('x-powered-by')
  app.use('/api', express.json({ limit: '8kb' }))

  app.get('/api/incidents', async (_req, res) => {
    const rows = await incidents.find().sort({ createdAt: -1, _id: -1 }).toArray()
    res.json(sortIncidents(rows.map(normalizeIncident)))
  })

  app.post('/api/incidents', async (req, res) => {
    const incident = newIncident(req.body)
    const { insertedId } = await incidents.insertOne(incident)
    res.status(201).json({ ...incident, _id: insertedId })
  })

  app.patch('/api/incidents/:id/status', async (req, res) => {
    if (!ObjectId.isValid(req.params.id)) throw new InputError('Invalid incident ID.')
    const _id = new ObjectId(req.params.id)
    const { from, changes } = transition(req.body)
    // A stale tab cannot overwrite an incident that another tab has advanced.
    const raw = await incidents.findOneAndUpdate(
      { _id, status: from },
      { $set: changes },
      { returnDocument: 'after' }
    )
    const incident = raw ? normalizeIncident(raw) : raw
    if (incident) return res.json(incident)
    if (!await incidents.findOne({ _id }, { projection: { _id: 1 } })) {
      return res.status(404).json({ error: 'Incident not found.' })
    }
    res.status(409).json({ error: `This action requires status “${from}”. Refresh the board.` })
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route.' }))
  app.use(express.static('dist'))
  app.use((error, _req, res, _next) => {
    if (error instanceof InputError) return res.status(400).json({ error: error.message })
    if (error.status === 400) return res.status(400).json({ error: 'Invalid JSON.' })
    if (error.status === 413) return res.status(413).json({ error: 'Request too large.' })
    console.error('Request failed', error.name)
    res.status(500).json({ error: 'Could not complete the request. Check the server and retry.' })
  })
  return app
}
