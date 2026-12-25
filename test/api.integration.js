import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { MongoClient, ObjectId } from 'mongodb'
import { createApp } from '../server/app.js'
import { localMongo } from '../server/localMongo.js'

let mongo, client, incidents, server, url
const sample = { title: 'Login unavailable', service: 'Auth', owner: 'Priya', severity: 'Critical', action: 'Check gateway logs' }

before(async () => {
  mongo = await localMongo()
  client = await MongoClient.connect(mongo.getUri())
  incidents = client.db('shiftbrief_test').collection('incidents')
  server = createApp(incidents).listen(0, '127.0.0.1')
  await once(server, 'listening')
  url = 'http://127.0.0.1:' + server.address().port + '/api/incidents'
})

after(async () => {
  if (server) await new Promise(done => server.close(done))
  await client?.close()
  await mongo?.stop()
})

async function send(method, path, body, expected) {
  const res = await fetch(url + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  })
  const data = await res.json()
  assert.equal(res.status, expected, JSON.stringify(data))
  if (expected >= 400) assert.ok(data.error)
  return data
}

test('a bad POST cannot create an incident', async () => {
  const count = await incidents.countDocuments()
  await send('POST', '', { ...sample, owner: '   ' }, 400)
  assert.equal(await incidents.countDocuments(), count)
})

test('invalid and missing IDs produce distinct errors', async () => {
  const patch = { status: 'Investigating' }
  await send('PATCH', '/broken/status', patch, 400)
  await send('PATCH', '/' + new ObjectId() + '/status', patch, 404)
})

test('create, list, investigate and resolve with an atomic status guard', async () => {
  const created = await send('POST', '', sample, 201)
  const path = '/' + created._id + '/status'
  const filter = { _id: new ObjectId(created._id) }
  const lookup = () => incidents.findOne(filter)
  assert.equal((await lookup()).status, 'Open')
  const list = await send('GET', '', undefined, 200)
  assert.ok(list.some(row => row._id === created._id))
  const fix = { status: 'Resolved', resolution: 'Rolled back the deploy' }
  await send('PATCH', path, fix, 409)
  await send('PATCH', path, { status: 'Investigating' }, 200)
  await send('PATCH', path, { status: 'Resolved', resolution: '     ' }, 400)
  assert.equal((await lookup()).status, 'Investigating')
  await send('PATCH', path, fix, 200)
  await send('PATCH', path, { ...fix, resolution: 'Stale update' }, 409)
  const stored = await lookup()
  assert.equal(stored.status, 'Resolved')
  assert.equal(stored.resolution, fix.resolution)
})

test('POST computes priority server-side, stores businessImpact and ignores client priority', async () => {
  await send('POST', '', { ...sample, businessImpact: 'Urgent' }, 400)
  const created = await send('POST', '', {
    ...sample,
    severity: 'Critical',
    businessImpact: 'High',
    priority: 'P4'
  }, 201)
  assert.equal(created.businessImpact, 'High')
  assert.equal(created.priority, 'P1')
  const stored = await incidents.findOne({ _id: new ObjectId(created._id) })
  assert.equal(stored.businessImpact, 'High')
  assert.equal(stored.priority, 'P1')
})

test('GET normalizes legacy records and sorts unresolved incidents by priority first', async () => {
  await incidents.deleteMany({})
  const now = new Date()
  const { insertedId: legacyId } = await incidents.insertOne({
    title: 'Legacy critical issue',
    service: 'Billing',
    owner: 'Maya',
    severity: 'Critical',
    action: 'Inspect logs',
    status: 'Open',
    createdAt: new Date(+now - 1000),
    updatedAt: new Date(+now - 1000)
  })
  const lowOpen = await send('POST', '', { ...sample, title: 'Low open issue', severity: 'Low', businessImpact: 'Low' }, 201)
  const p1Open = await send('POST', '', { ...sample, title: 'P1 open issue', severity: 'Critical', businessImpact: 'High' }, 201)
  const p1Resolved = await send('POST', '', { ...sample, title: 'P1 resolved issue', severity: 'Critical', businessImpact: 'High' }, 201)
  await send('PATCH', `/${p1Resolved._id}/status`, { status: 'Investigating' }, 200)
  await send('PATCH', `/${p1Resolved._id}/status`, { status: 'Resolved', resolution: 'Fixed issue' }, 200)

  const list = await send('GET', '', undefined, 200)
  const legacy = list.find(row => row._id === legacyId.toString())
  assert.equal(legacy.businessImpact, 'Medium')
  assert.equal(legacy.priority, 'P2')
  assert.deepEqual(
    list.map(row => row._id),
    [p1Open._id, legacyId.toString(), lowOpen._id, p1Resolved._id]
  )
})
