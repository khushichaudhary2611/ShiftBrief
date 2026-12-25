import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRightLeft, CalendarDays, ChevronRight, CircleCheck, CircleDashed, CircleDot,
  Layers, Plus, RefreshCw, Search, SlidersHorizontal
} from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import { request } from './api.js'
import { ordered } from './board.js'
import { IncidentDialog, Handoff } from './Dialogs.jsx'

const filters = [
  ['All incidents', Layers], ['Open', CircleDot],
  ['Investigating', CircleDashed], ['Resolved', CircleCheck]
]

function IncidentRow({ row, open }) {
  const initials = row.owner.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
  const date = new Date(row.createdAt)
  return <button className="row incident" onClick={open}>
    <span className="subject"><b>{row.title}</b><small>{row.service}</small></span>
    <span className={'severity ' + row.severity}><i aria-hidden="true"/>{row.severity}</span>
    <span className={'badge ' + row.status}>{row.status}</span>
    <span className="owner"><span className="avatar" aria-hidden="true">{initials}</span>{row.owner}</span>
    <time title={date.toLocaleString()} dateTime={row.createdAt}>
      {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {date.toLocaleTimeString('en-GB', {hour: '2-digit', minute:'2-digit'})}
    </time>
    <ChevronRight className="arrow" size={17}/>
  </button>
}

function App() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All incidents')
  const [query, setQuery] = useState('')
  const [severity, setSeverity] = useState('')
  const [dialog, setDialog] = useState(null)

  async function load() {
    setLoading(true)
    setError('')
    try {
      setRows(await request())
    } catch {
      setError('Unable to load incidents. Check the server and refresh the board.')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])

  function onSaved(row) {
    setRows(current => [row, ...current.filter(item => item._id !== row._id)])
    setFilter('All incidents')
    setQuery('')
    setSeverity('')
    setDialog(null)
  }

  const visible = ordered(rows).filter(row =>
    (filter === 'All incidents' || row.status === filter) &&
    (!severity || row.severity === severity) &&
    [row.title, row.owner, row.service].some(value => value.toLowerCase().includes(query.trim().toLowerCase()))
  )
  const close = () => setDialog(null)
  const offline = loading || Boolean(error)

  return <>
    <header><div className="wrap nav">
      <div className="brand">
        <svg width="33" height="33" viewBox="0 0 36 36" aria-hidden="true">
          <rect width="36" height="36" rx="10" fill="#4546cf"/>
          <path fill="#fff" d="M6 20 15 8h7L13 20z"/>
          <path fill="#b9caff" d="M14 28 23 16h7l-9 12z"/>
          <path fill="#fff" d="M8 28 23 8h5L13 28z"/>
        </svg>ShiftBrief
      </div>
      <div className="date"><CalendarDays size={16}/>{new Date().toLocaleDateString('en-GB', { weekday:'short', day:'numeric', month:'short', year:'numeric' })}</div>
    </div></header>
    <main className="wrap">
      <div className="heading">
        <div><h1>Incident board</h1><p>Track service issues and prepare the next shift.</p></div>
        <div className="actions">
          <button disabled={offline} onClick={() => setDialog({ type: 'handoff' })}><ArrowRightLeft size={16}/> Shift handoff</button>
          <button className="primary" disabled={offline} onClick={() => setDialog({})}><Plus size={18}/> New incident</button>
        </div>
      </div>
      <div className="stats" aria-label="Filter by status">
        {filters.map(([name, Icon]) => <button key={name} className={'stat ' + name.split(' ')[0]}
          aria-pressed={name === filter} onClick={() => setFilter(name)}>
          <span className="symbol"><Icon size={19}/></span>
          <span>{name}</span>
          <b>{offline ? '–' : name === 'All incidents' ? rows.length : rows.filter(row => row.status === name).length}</b>
        </button>)}
      </div>
      <section className="panel" aria-label="Incidents">
        <div className="tools">
          <label className="search"><Search size={17}/><input type="search" aria-label="Search incidents"
            placeholder="Search incident, service or owner" value={query} onChange={e => setQuery(e.target.value)}/></label>
          <label className="select"><SlidersHorizontal size={15}/>
            <select aria-label="Filter by severity" value={severity} onChange={e => setSeverity(e.target.value)}>
              <option value="">All severities</option><option>Critical</option><option>High</option><option>Low</option>
            </select>
          </label>
          <button className="icon" disabled={loading} title="Refresh board" aria-label="Refresh board" onClick={load}><RefreshCw size={16}/></button>
        </div>
        <div className="row columns" aria-hidden="true">
          <span>Incident / Service</span><span>Severity</span><span>Status</span><span>Owner</span><span>Reported</span>
        </div>
        {loading ? <p className="empty" role="status">Loading incidents…</p> :
          error ? <div className="empty error" role="alert">{error} <button onClick={load}>Retry</button></div> :
          visible.length ? visible.map(row => <IncidentRow key={row._id} row={row} open={() => setDialog({ row })}/>) :
          <p className="empty">{rows.length ? 'No incidents match your filters.' : 'Create your first incident to start tracking.'}</p>}
        {!offline && <div className="count" role="status">Showing {visible.length} of {rows.length} incidents</div>}
      </section>
    </main>
    {dialog && (dialog.type === 'handoff'
      ? <Handoff rows={rows} close={close}/>
      : <IncidentDialog row={dialog.row} close={close} onSaved={onSaved}/>)}
  </>
}

createRoot(document.getElementById('root')).render(<App/>)
