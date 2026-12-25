import React from 'react'
import { Activity, AlarmClock, CircleCheckBig, Layers, ShieldAlert } from 'lucide-react'
import { Ring, Severity, StateIcon, severities, statuses } from './Elements.jsx'

function resolutionTime(resolved) {
  if (!resolved.length) return '—'
  const total = resolved.reduce((sum, row) =>
    sum + Math.max(0, Date.parse(row.updatedAt) - Date.parse(row.createdAt)), 0)
  const minutes = Math.round(total / resolved.length / 60000)
  if (minutes < 1) return '<1 min'
  if (minutes < 60) return minutes + ' min'
  return Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm'
}

export function Analytics({ rows, loading }) {
  if (loading) return <p role="status">Loading analytics…</p>
  if (!rows.length) return <div className="empty"><Activity/><h2>No incident data yet</h2><p>Create an incident to see your first report.</p></div>

  const resolved = rows.filter(row => row.status === 'Resolved')
  const active = rows.filter(row => row.status !== 'Resolved')
  const counts = statuses.map(value => rows.filter(row => row.status === value).length)
  const critical = active.filter(row => row.severity === 'Critical').length
  const byService = new Map()
  for (const { service, status } of rows) {
    if (!byService.has(service)) byService.set(service, { name: service, counts: [0, 0, 0], active: 0 })
    const entry = byService.get(service)
    entry.counts[statuses.indexOf(status)]++
    if (status !== 'Resolved') entry.active++
  }
  const services = [...byService.values()].sort((a, b) => b.active - a.active)

  return <section className="analytics" aria-label="Incident analytics">
    <div className="counters">
      {[[Layers, 'Active', active.length], [ShieldAlert, 'Active critical', critical],
        [CircleCheckBig, 'Resolved', resolved.length], [AlarmClock, 'Avg. resolution', resolutionTime(resolved)]]
        .map(([Icon, label, value]) => <div className="counter" key={label}>
          <div className="metric"><span className="metric-label"><Icon size={16}/>{label}</span><b>{value}</b></div>
        </div>)}
    </div>
    <div className="charts">
      <div className="chart">
        <h2>Incident status</h2>
        <div className="mix">
          <div className="donut"><Ring counts={counts} size={148}/><b>{rows.length}</b></div>
          <ul>{statuses.map((status, i) => <li key={status} className={status}>
            <StateIcon name={status}/>{status}<b>{counts[i]}</b>
          </li>)}</ul>
        </div>
      </div>
      <div className="chart">
        <h2>Active incidents by severity</h2>
        <div className="bars">
          {severities.map(value => {
            const count = active.filter(row => row.severity === value).length
            return <div key={value} className={'bar ' + value}>
              <Severity value={value}/>
              <span className="track"><span style={{ width: count / (active.length || 1) * 100 + '%' }}/></span>
              <b>{count}</b>
            </div>
          })}
        </div>
      </div>
    </div>
    <h2>By service</h2>
    <div className="service-list">
      <table>
        <thead><tr><th>Service</th>{statuses.map(status => <th key={status}>{status}</th>)}</tr></thead>
        <tbody>{services.map(service => <tr key={service.name}>
          <th scope="row">{service.name}</th>
          {service.counts.map((count, index) => <td key={index}>{count}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>
}
