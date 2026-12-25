export class InputError extends Error {}

function field(body, name, min, max) {
  const value = typeof body?.[name] === 'string' ? body[name].trim() : ''
  if (value.length < min || value.length > max) {
    throw new InputError(`${name} must be ${min}–${max} characters.`)
  }
  return value
}

export function newIncident(body) {
  const title = field(body, 'title', 5, 100)
  const service = field(body, 'service', 2, 40)
  const owner = field(body, 'owner', 2, 40)
  const action = field(body, 'action', 5, 240)
  const severity = body.severity
  if (!['Critical', 'High', 'Low'].includes(severity)) {
    throw new InputError('Choose Critical, High or Low severity.')
  }
  const now = new Date()
  return { title, service, owner, action, severity, status: 'Open', createdAt: now, updatedAt: now }
}

// The expected current status is part of the write condition in MongoDB.
export function transition(body) {
  const status = body?.status
  const updatedAt = new Date()
  if (status === 'Investigating') {
    return { from: 'Open', changes: { status, updatedAt } }
  }
  if (status === 'Resolved') {
    const resolution = field(body, 'resolution', 5, 240)
    return { from: 'Investigating', changes: { status, resolution, updatedAt } }
  }
  throw new InputError('Choose Investigating or Resolved.')
}
