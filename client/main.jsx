import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRightLeft, ChartColumn, CircleHelp, ListChecks, Plus, RefreshCw, WifiOff
} from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import { Brand } from './Elements.jsx'
import { Board } from './Board.jsx'
import { Analytics } from './Analytics.jsx'
import { IncidentDialog, Handoff, Help } from './Dialogs.jsx'
import { request } from './api.js'

function Header({ view, switchView, loading, error, refreshed, refresh, help }) {
  return <header className="top">
    <div className="wrap nav">
      <Brand/>
      <nav aria-label="Workspace">
        {['Incidents', 'Analytics'].map(name => {
          const Icon = name === 'Incidents' ? ListChecks : ChartColumn
          return <button key={name} aria-current={name === view ? 'page' : undefined}
            onClick={() => switchView(name)}><Icon size={17}/>{name}</button>
        })}
      </nav>
      <div className="utilities">
        <span className="sync">{loading ? 'Refreshing…' : error ? 'Refresh failed' :
          'Updated ' + refreshed?.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
        <button className="icon" disabled={loading} title="Refresh board" aria-label="Refresh board" onClick={refresh}>
          <RefreshCw size={16} className={loading ? 'spin' : ''}/>
        </button>
        <span className="separator"/>
        <button className="icon" title="Help & shortcuts" aria-label="Help & shortcuts" onClick={help}><CircleHelp size={19}/></button>
      </div>
    </div>
  </header>
}

function App() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [refreshed, setRefreshed] = useState(null)
  const [view, setView] = useState('Incidents')
  const [dialog, setDialog] = useState(null)
  const [boardVersion, setBoardVersion] = useState(0)
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    setError(false)
    try {
      setRows(await request())
      setRefreshed(new Date())
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { load() }, [])
  useEffect(() => {
    if (!notice) return
    const timeout = setTimeout(() => setNotice(''), 3200)
    return () => clearTimeout(timeout)
  }, [notice])

  function onSaved(row) {
    setRows(current => [row, ...current.filter(item => item._id !== row._id)])
    setBoardVersion(value => value + 1)
    setView('Incidents')
    setDialog(null)
    setNotice(row.status === 'Open' ? 'Incident created' : 'Status updated to ' + row.status)
  }

  const active = rows.filter(row => row.status !== 'Resolved')
  const services = new Set(active.map(row => row.service)).size
  const close = () => setDialog(null)
  const board = view === 'Incidents'
  const offline = loading || error
  const summary = active.length
    ? active.length + ' active incident' + (active.length === 1 ? '' : 's') +
      ' across ' + services + (services === 1 ? ' service' : ' services')
    : 'No active incidents'

  return <>
    <Header view={view} switchView={setView} loading={loading} error={error}
      refreshed={refreshed} refresh={load} help={() => setDialog({ type: 'help' })}/>
    <main className="wrap">
      <div className="heading">
        <div>
          <h1>{board ? 'Incident board' : 'Analytics'}</h1>
          <p>{offline ? (error ? 'Data unavailable' : 'Loading incidents…') :
            board ? summary : 'Incident volume and resolution times across all services'}</p>
        </div>
        <div className="actions">
          <button disabled={offline} onClick={() => setDialog({ type: 'handoff' })}>
            <ArrowRightLeft size={16}/> Shift handoff
          </button>
          <button className="primary" disabled={offline} onClick={() => setDialog({ type: 'incident' })}>
            <Plus size={18}/> New incident
          </button>
        </div>
      </div>
      {error ? <div className="empty" role="alert"><WifiOff/><h2>Couldn’t load incidents</h2>
        <p>Check your connection and confirm the server is running.</p><button onClick={load}>Retry</button>
      </div> : <>
        <div hidden={!board} aria-busy={loading}>
          <Board rows={rows} key={boardVersion} loading={loading} active={board && !dialog}
            open={row => setDialog({ type: 'incident', row })}/>
        </div>
        {!board && <Analytics rows={rows} loading={loading}/>}
      </>}
    </main>
    <div className="notice" role="status">{notice}</div>
    {dialog?.type === 'help' && <Help close={close}/>}
    {dialog?.type === 'handoff' && <Handoff rows={rows} close={close}/>}
    {dialog?.type === 'incident' && <IncidentDialog row={dialog.row} close={close} onSaved={onSaved}/>}
  </>
}

createRoot(document.getElementById('root')).render(<App/>)
