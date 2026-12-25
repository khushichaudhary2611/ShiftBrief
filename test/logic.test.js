import test from 'node:test'
import assert from 'node:assert/strict'
import { InputError, newIncident, transition } from '../server/rules.js'
import { handoff, ordered } from '../client/board.js'

const input = { title: ' Gateway errors ', service: 'Auth', owner: 'Ana', action: 'Check metrics', severity: 'High' }

test('trim input and keep status and IDs under server control', () => {
  const row = newIncident({ ...input, status: 'Resolved', _id: 'spoof', resolution: 'override' })
  assert.equal(row.title, 'Gateway errors')
  assert.equal(row.status, 'Open')
  assert.equal(row._id, undefined)
  assert.equal(row.resolution, undefined)
})

test('reject blank inputs, non-string owners, long titles and unknown severity', () => {
  for (const bad of [{ owner: {} }, { title: ' '.repeat(7) }, { title: 'a'.repeat(101) },
    { severity: 'Average' }, { action: '' }]) {
    assert.throws(() => newIncident({ ...input, ...bad }), InputError)
  }
})

test('only defined transitions are allowed and closing requires a real note', () => {
  assert.equal(transition({ status: 'Investigating' }).from, 'Open')
  assert.throws(() => transition({ status: 'Open' }), InputError)
  assert.throws(() => transition({ status: 'Resolved', resolution: '      ' }), InputError)
  assert.equal(transition({ status: 'Resolved', resolution: 'Restored' }).from, 'Investigating')
})

test('handoff includes all active work in severity order and excludes resolved incidents', () => {
  const row = newIncident(input)
  const critical = { ...row, title: 'Outage', severity: 'Critical', status: 'Investigating' }
  const done = { ...critical, title: 'Fixed', status: 'Resolved' }
  const rows = [done, row, critical]
  assert.deepEqual(ordered(rows), [critical, row, done])
  const copy = handoff(rows)
  assert.ok(copy.startsWith('[Critical] Outage'))
  assert.match(copy, /Gateway errors/)
  assert.match(copy, /Check metrics/)
  assert.doesNotMatch(copy, /Fixed/)
  assert.match(handoff([done]), /No unresolved/)
})
