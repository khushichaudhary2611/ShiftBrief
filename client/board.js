const priorityRank = { P1: 0, P2: 1, P3: 2, P4: 3 }
const severityRank = { Critical: 0, High: 1, Low: 2 }
const priorityMatrix = {
  Critical: { High: 'P1', Medium: 'P2', Low: 'P2' },
  High: { High: 'P2', Medium: 'P3', Low: 'P3' },
  Low: { High: 'P3', Medium: 'P4', Low: 'P4' }
}

export function resolvePriority(row) {
  if (row?.priority && row.priority in priorityRank) return row.priority
  const impact = row?.businessImpact || 'Medium'
  return priorityMatrix[row?.severity]?.[impact] || 'P4'
}

export function ordered(rows) {
  return [...rows].sort((a, b) =>
    Number(a.status === 'Resolved') - Number(b.status === 'Resolved') ||
    priorityRank[resolvePriority(a)] - priorityRank[resolvePriority(b)] ||
    (severityRank[a.severity] ?? 2) - (severityRank[b.severity] ?? 2) ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt)
  )
}

export function handoff(rows) {
  const active = ordered(rows).filter(row => row.status !== 'Resolved')
  if (!active.length) return 'No unresolved incidents to hand over.'
  return active.map(row =>
    `[${resolvePriority(row)} · ${row.severity}] ${row.title} · ${row.service}\n${row.status} · ${row.owner}\nNext step: ${row.action}`
  ).join('\n\n')
}
