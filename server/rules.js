export class InputError extends Error {}

export const severities = ['Critical', 'High', 'Low']
export const businessImpacts = ['High', 'Medium', 'Low']
export const priorities = ['P1', 'P2', 'P3', 'P4']

// The single source of truth for priority: severity × business impact.
export const PRIORITY_MATRIX = {
  Critical: { High: 'P1', Medium: 'P2', Low: 'P2' },
  High: { High: 'P2', Medium: 'P3', Low: 'P3' },
  Low: { High: 'P3', Medium: 'P4', Low: 'P4' }
}

// Legacy incidents created before business impact existed default to Medium.
export const DEFAULT_BUSINESS_IMPACT = 'Medium'

export function priorityFor(severity, businessImpact) {
  const impact = businessImpacts.includes(businessImpact) ? businessImpact : DEFAULT_BUSINESS_IMPACT
  return PRIORITY_MATRIX[severity]?.[impact] || 'P4'
}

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
  if (!severities.includes(severity)) {
    throw new InputError('Choose Critical, High or Low severity.')
  }
  // A missing business impact is accepted and defaults to Medium; any other
  // value must be one of High, Medium or Low. Priority sent by the client is
  // always ignored: the server computes it from severity and impact.
  const impact = body.businessImpact
  const missingImpact = impact === undefined || impact === null || impact === ''
  if (!missingImpact && !businessImpacts.includes(impact)) {
    throw new InputError('Choose High, Medium or Low business impact.')
  }
  const businessImpact = missingImpact ? DEFAULT_BUSINESS_IMPACT : impact
  const now = new Date()
  return {
    title, service, owner, action, severity,
    businessImpact,
    priority: priorityFor(severity, businessImpact),
    status: 'Open', createdAt: now, updatedAt: now
  }
}

// Normalize a stored incident read from MongoDB: legacy documents without a
// business impact default to Medium, and the priority is always recalculated
// from severity × impact so every response carries a consistent value.
export function normalizeIncident(doc) {
  if (!doc) return doc
  const businessImpact = businessImpacts.includes(doc.businessImpact) ? doc.businessImpact : DEFAULT_BUSINESS_IMPACT
  return { ...doc, businessImpact, priority: priorityFor(doc.severity, businessImpact) }
}

const priorityOrder = { P1: 0, P2: 1, P3: 2, P4: 3 }
const severityOrder = { Critical: 0, High: 1, Low: 2 }

export function sortIncidents(rows) {
  return [...rows].sort((a, b) =>
    Number(a.status === 'Resolved') - Number(b.status === 'Resolved') ||
    (priorityOrder[a.priority] ?? 3) - (priorityOrder[b.priority] ?? 3) ||
    (severityOrder[a.severity] ?? 2) - (severityOrder[b.severity] ?? 2) ||
    +new Date(b.createdAt) - +new Date(a.createdAt)
  )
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
