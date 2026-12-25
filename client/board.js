const rank = { Critical: 0, High: 1, Low: 2 }

export function ordered(rows) {
  return [...rows].sort((a, b) =>
    Number(a.status === 'Resolved') - Number(b.status === 'Resolved') ||
    rank[a.severity] - rank[b.severity] ||
    Date.parse(b.createdAt) - Date.parse(a.createdAt)
  )
}

export function handoff(rows) {
  const active = ordered(rows).filter(row => row.status !== 'Resolved')
  if (!active.length) return 'No unresolved incidents to hand over.'
  return active.map(row =>
    `[${row.severity}] ${row.title} · ${row.service}\n${row.status} · ${row.owner}\nNext step: ${row.action}`
  ).join('\n\n')
}
