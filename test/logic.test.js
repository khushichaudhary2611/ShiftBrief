import test from 'node:test'
import assert from 'node:assert/strict'
import { InputError, newIncident, normalizeIncident, priorityFor, sortIncidents, transition } from '../server/rules.js'
import { handoff, ordered } from '../client/board.js'

const input = { title: ' Gateway errors ', service: 'Auth', owner: 'Ana', action: 'Check metrics', severity: 'High' }

test('trim input and keep status, IDs and priority under server control', () => {
  const row = newIncident({ ...input, status: 'Resolved', _id: 'spoof', resolution: 'override', priority: 'P1' })
  assert.equal(row.title, 'Gateway errors')
  assert.equal(row.status, 'Open')
  assert.equal(row.businessImpact, 'Medium')
  assert.equal(row.priority, 'P3')
  assert.equal(row._id, undefined)
  assert.equal(row.resolution, undefined)
})

test('calculate priority for all nine severity and business impact combinations', () => {
  const expected = [
    ['Critical', 'High', 'P1'],
    ['Critical', 'Medium', 'P2'],
    ['Critical', 'Low', 'P2'],
    ['High', 'High', 'P2'],
    ['High', 'Medium', 'P3'],
    ['High', 'Low', 'P3'],
    ['Low', 'High', 'P3'],
    ['Low', 'Medium', 'P4'],
    ['Low', 'Low', 'P4']
  ]
  for (const [severity, businessImpact, priority] of expected) {
    assert.equal(priorityFor(severity, businessImpact), priority)
    const created = newIncident({ ...input, severity, businessImpact, priority: 'P4' })
    assert.equal(created.businessImpact, businessImpact)
    assert.equal(created.priority, priority)
  }
})

test('reject blank inputs, non-string owners, long titles, unknown severity and invalid impact', () => {
  for (const bad of [{ owner: {} }, { title: ' '.repeat(7) }, { title: 'a'.repeat(101) },
    { severity: 'Average' }, { businessImpact: 'Urgent' }, { businessImpact: '   ' }, { action: '' }]) {
    assert.throws(() => newIncident({ ...input, ...bad }), InputError)
  }
})

test('normalizeIncident defaults legacy incidents to Medium business impact and recalculates priority', () => {
  const legacy = normalizeIncident({ title: 'Old bug', severity: 'Critical', status: 'Open', createdAt: new Date() })
  assert.equal(legacy.businessImpact, 'Medium')
  assert.equal(legacy.priority, 'P2')
  const tampered = normalizeIncident({ title: 'Old bug', severity: 'Low', businessImpact: 'Low', priority: 'P1', status: 'Open' })
  assert.equal(tampered.priority, 'P4')
})

test('only defined transitions are allowed and closing requires a real note', () => {
  assert.equal(transition({ status: 'Investigating' }).from, 'Open')
  assert.throws(() => transition({ status: 'Open' }), InputError)
  assert.throws(() => transition({ status: 'Resolved', resolution: '      ' }), InputError)
  assert.equal(transition({ status: 'Resolved', resolution: 'Restored' }).from, 'Investigating')
})

test('handoff and sorting order unresolved incidents by priority first and exclude resolved incidents', () => {
  const p3 = newIncident(input)
  const p1 = newIncident({ ...input, title: 'Outage', severity: 'Critical', businessImpact: 'High' })
  p1.status = 'Investigating'
  const p2 = newIncident({ ...input, title: 'Slow checkout', severity: 'High', businessImpact: 'High' })
  const done = { ...p1, title: 'Fixed', status: 'Resolved' }
  const rows = [done, p3, p2, p1]
  assert.deepEqual(ordered(rows), [p1, p2, p3, done])
  assert.deepEqual(sortIncidents(rows), [p1, p2, p3, done])
  const copy = handoff(rows)
  assert.ok(copy.startsWith('[P1 · Critical] Outage'))
  assert.match(copy, /\[P2 · High\] Slow checkout/)
  assert.match(copy, /\[P3 · High\] Gateway errors/)
  assert.match(copy, /Check metrics/)
  assert.doesNotMatch(copy, /Fixed/)
  assert.match(handoff([done]), /No unresolved/)
})
