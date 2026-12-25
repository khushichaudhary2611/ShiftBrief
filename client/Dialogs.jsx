import React, { useEffect, useRef, useState } from 'react'
import { ArrowRightLeft, Check, CircleHelp, ClipboardList, Copy, Plus, X } from 'lucide-react'
import { request } from './api.js'
import { handoff, ordered } from './board.js'
import { Dropdown, Owner, Priority, Severity, Status, businessImpacts, reported, severities } from './Elements.jsx'

function Dialog({ title, icon: Icon, close, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    const element = ref.current
    element.showModal()
    const field = element.querySelector('input, textarea:not([readonly])')
    field?.focus()
    return () => {
      element.close()
      previous?.focus({ preventScroll: true })
    }
  }, [])

  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); close() }}>
    <div className="dialog-head">
      <Icon className="head-icon" size={20}/>
      <h2 id="dialog-title">{title}</h2>
      <button className="icon" aria-label="Close" onClick={close}><X size={19}/></button>
    </div>
    {children}
  </dialog>
}

export function Help({ close }) {
  return <Dialog title="Help & shortcuts" icon={CircleHelp} close={close}>
    <div className="drawer-body help">
      <h3>Find an incident</h3>
      <p>Choose a status count to filter the board. Search by incident, owner or service. Use the refresh button for the latest changes from other tabs.</p>
      <h3>Move work forward</h3>
      <p>Select an open incident to start investigating. Once it’s fixed, reopen the details and add a resolution note of at least five characters.</p>
      <h3>Prepare a handoff</h3>
      <p>Refresh before copying. The summary includes every unresolved incident on the loaded board, even when filters are applied.</p>
      <h3>Keyboard shortcuts</h3>
      <div className="shortcut">Focus search on the board <kbd>/</kbd></div>
      <div className="shortcut">Close this panel <kbd>Esc</kbd></div>
    </div>
  </Dialog>
}

export function Handoff({ rows, close }) {
  const text = handoff(rows)
  const active = ordered(rows).filter(row => row.status !== 'Resolved')
  const box = useRef(null)
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
    } catch {
      setManual(true)
    }
  }
  useEffect(() => {
    if (manual) box.current.select()
  }, [manual])

  return <Dialog title="Shift handoff" icon={ArrowRightLeft} close={close}>
    <div className="drawer-body">
      <h3>{active.length} unresolved {active.length === 1 ? 'incident' : 'incidents'}</h3>
      <p>All services, highest priority first. Board filters are ignored.</p>
      {manual ? <textarea ref={box} className="summary" aria-label="Handoff text" readOnly value={text}/> :
        active.length ? active.map(row => <article key={row._id}>
          <div className="tags"><Priority value={row.priority}/><Severity value={row.severity}/><Status value={row.status}/></div>
          <h3>{row.title}</h3>
          <div className="byline">{row.service} · {row.owner}</div>
          <p><strong>Next step</strong> {row.action}</p>
        </article>) : <div className="empty"><Check/> {text}</div>}
    </div>
    <footer>
      <span role="status">{manual ? 'Select the text and press ⌘C or Ctrl+C.' : copied ? 'Copied to clipboard' : ''}</span>
      <button className="primary" onClick={copy}>{copied ? <Check size={16}/> : <Copy size={16}/>} Copy handoff</button>
    </footer>
  </Dialog>
}

function ReportFields() {
  return <>
    <label>Incident title
      <input name="title" placeholder="e.g. Payment requests timing out" required minLength={5} maxLength={100}/>
    </label>
    <label>Service<input name="service" placeholder="Checkout API" required minLength={2} maxLength={40}/></label>
    <div className="pair equal">
      <label>Severity<Dropdown label="Severity" name="severity" defaultValue="High">
        {severities.map(name => <option key={name}>{name}</option>)}
      </Dropdown></label>
      <label>Business impact<Dropdown label="Business impact" name="businessImpact" defaultValue="Medium">
        {businessImpacts.map(name => <option key={name}>{name}</option>)}
      </Dropdown></label>
    </div>
    <label>Owner<input name="owner" placeholder="Name of the engineer" required minLength={2} maxLength={40}/></label>
    <label>Next step<textarea name="action" placeholder="What should the next engineer check?" required minLength={5} maxLength={240}/></label>
    <p className="hint">Priority is calculated automatically from severity and business impact. New incidents start as Open.</p>
  </>
}

function Details({ row }) {
  return <>
    <div className="tags"><Priority value={row.priority}/><Severity value={row.severity}/><Status value={row.status}/></div>
    <h3 className="issue-name">{row.title}</h3>
    <dl>
      <dt>Service</dt><dd>{row.service}</dd>
      <dt>Business impact</dt><dd>{row.businessImpact || 'Medium'}</dd>
      <dt>Owner</dt><dd><Owner name={row.owner}/></dd>
      <dt>Reported</dt><dd>{reported(row.createdAt)}</dd>
      <dt>Last updated</dt><dd>{reported(row.updatedAt)}</dd>
    </dl>
    <div className="note"><h3>{row.resolution ? 'Original next step' : 'Next step'}</h3><p>{row.action}</p></div>
    {row.resolution && <div className="note"><h3>Resolution</h3><p>{row.resolution}</p></div>}
    {row.status === 'Investigating' && <label>Resolution note
      <textarea name="resolution" placeholder="What fixed the issue?" required minLength={5} maxLength={240}/>
      <small>Enter 5–240 characters to resolve this incident.</small>
    </label>}
  </>
}

export function IncidentDialog({ row, close, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const investigating = row?.status === 'Investigating'
  const done = row?.status === 'Resolved'
  const label = !row ? 'Create incident' : investigating ? 'Resolve incident' : 'Start investigating'
  function dismiss() { if (!saving) close() }

  async function submit(event) {
    event.preventDefault()
    if (saving || done) return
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
      const unavailable = err instanceof TypeError || err instanceof SyntaxError
      setError(unavailable ? 'Couldn’t confirm the save. Check your connection and refresh before retrying.' : err.message)
      setSaving(false)
    }
  }
  return <Dialog title={row ? 'Incident details' : 'New incident'} icon={row ? ClipboardList : Plus} close={dismiss}>
    <form onSubmit={submit}>
      <div className="drawer-body fields">
        {row ? <Details row={row}/> : <ReportFields/>}
      </div>
      {error && <div className="error" role="alert">{error}</div>}
      <footer>
        <button type="button" disabled={saving} onClick={dismiss}>{done ? 'Done' : 'Cancel'}</button>
        {!done && <button className="primary" type="submit" disabled={saving}>
          {investigating && <Check size={16}/>}{saving ? 'Saving…' : label}
        </button>}
      </footer>
    </form>
  </Dialog>
}
