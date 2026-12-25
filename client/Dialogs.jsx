import React, { useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { request } from './api.js'
import { handoff } from './board.js'

export function Dialog({ title, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }}>
    <div className="dialog-head">
      <h2 id="dialog-title">{title}</h2>
      <button className="icon" aria-label="Close" onClick={close}><X size={18}/></button>
    </div>
    {children}
  </dialog>
}

export function Handoff({ rows, close }) {
  const text = handoff(rows)
  const box = useRef(null)
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setFeedback('Copied')
    } catch {
      box.current.select()
      setFeedback('Use Ctrl+C or ⌘C to copy')
    }
  }
  return <Dialog title="Shift handoff" close={close}>
    <p>All unresolved incidents, highest severity first. Board filters are ignored.</p>
    <textarea className="summary" readOnly aria-label="Handoff text" ref={box} value={text}/>
    <footer><span role="status">{feedback}</span>
      <button className="primary" onClick={copy}><Copy size={16}/> Copy handoff</button>
    </footer>
  </Dialog>
}

function ReportFields() {
  return <>
    <label>Incident title<input name="title" placeholder="e.g. Elevated checkout latency" required minLength={5} maxLength={100}/></label>
    <div className="pair">
      <label>Service<input name="service" placeholder="Payments API" required minLength={2} maxLength={40}/></label>
      <label>Severity<select name="severity" defaultValue="High">
        <option>Critical</option><option>High</option><option>Low</option>
      </select></label>
    </div>
    <label>Owner<input name="owner" placeholder="Who is responsible?" required minLength={2} maxLength={40}/></label>
    <label>Next step<textarea name="action" placeholder="What should the next engineer check?" required minLength={5} maxLength={240}/></label>
  </>
}

function Details({ row }) {
  return <>
    <div className="meta">{row.service} · {row.severity} · {row.status}</div>
    <div><strong>Owner</strong><p>{row.owner}</p></div>
    <div><strong>{row.resolution ? 'Original next step' : 'Next step'}</strong><p>{row.action}</p></div>
    {row.resolution && <div><strong>Resolution</strong><p>{row.resolution}</p></div>}
    <small>Last updated {new Date(row.updatedAt).toLocaleString()}</small>
    {row.status === 'Investigating' &&
      <label>Resolution note<textarea name="resolution" placeholder="What fixed the issue?" required minLength={5} maxLength={240}/></label>}
  </>
}

export function IncidentDialog({ row, close, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const investigating = row?.status === 'Investigating'
  const label = !row ? 'Create incident' : investigating ? 'Resolve incident' : 'Start investigating'
  function dismiss() { if (!saving) close() }

  async function submit(event) {
    event.preventDefault()
    if (saving || row?.status === 'Resolved') return
    const values = Object.fromEntries(new FormData(event.currentTarget))
    setSaving(true)
    setError('')
    try {
      const saved = row
        ? await request('/' + row._id + '/status', 'PATCH', {
            status: investigating ? 'Resolved' : 'Investigating', ...values
          })
        : await request('', 'POST', values)
      onSaved(saved)
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }
  return <Dialog title={row?.title || 'New incident'} close={dismiss}>
    <form onSubmit={submit}>
      {row ? <Details row={row}/> : <ReportFields/>}
      {error && <div className="error" role="alert">{error}</div>}
      <footer>
        <button type="button" disabled={saving} onClick={dismiss}>{row?.status === 'Resolved' ? 'Done' : 'Cancel'}</button>
        {row?.status !== 'Resolved' &&
          <button className="primary" type="submit" disabled={saving}>
            {investigating && <Check size={16}/>}{saving ? 'Saving…' : label}
          </button>}
      </footer>
    </form>
  </Dialog>
}
