import React, { useEffect, useRef, useState } from 'react'
import { ArrowDownWideNarrow, ChevronLeft, ChevronRight, Search, SearchX, SlidersHorizontal, X } from 'lucide-react'
import { Dropdown, Owner, Priority, Ring, Severity, Status, StateIcon, reported, severities, statuses } from './Elements.jsx'
import { ordered } from './board.js'

const all = 'All incidents'
const pageSize = 8

function Counters({ rows, current, choose, loading }) {
  const counts = statuses.map(name => rows.filter(row => row.status === name).length)
  return <div className="counters" role="group" aria-label="Filter by status">
    {[all, ...statuses].map((name, i) => {
      const count = i ? counts[i - 1] : rows.length
      return <button className={'counter ' + (i ? name : 'All')} key={name}
        aria-pressed={current === name} onClick={() => choose(name)}>
        <span className="metric">
          <span className="metric-label"><StateIcon name={name}/>{name}</span>
          <b>{loading ? '–' : count}</b>
        </span>
        <Ring counts={counts} selected={i === 0 ? null : name}/>
      </button>
    })}
  </div>
}

function IncidentRow({ row, open }) {
  return <button className="row incident" onClick={open}>
    <span className="subject"><b>{row.title}</b><small>{row.service}</small></span>
    <Priority value={row.priority}/>
    <Severity value={row.severity}/>
    <Status value={row.status}/>
    <Owner name={row.owner}/>
    {reported(row.createdAt)}
    <ChevronRight className="arrow" size={17}/>
  </button>
}

export function Board({ rows, loading, active, open }) {
  const [status, setStatus] = useState(all)
  const [query, setQuery] = useState('')
  const [severity, setSeverity] = useState('')
  const [sort, setSort] = useState('priority')
  const [page, setPage] = useState(1)
  const search = useRef(null)
  const list = useRef(null)

  useEffect(() => {
    if (!active) return
    function focusSearch(event) {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.matches('input, textarea, select, [contenteditable]')) return
      event.preventDefault()
      search.current.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [active])

  function change(setter, value) {
    setter(value)
    setPage(1)
  }
  function clear() {
    setStatus(all)
    setQuery('')
    setSeverity('')
    setPage(1)
    search.current.focus()
  }
  function goTo(next) {
    setPage(next)
    list.current.scrollIntoView({ block: 'nearest' })
  }

  const term = query.trim().toLowerCase()
  const filtered = rows.filter(row =>
    (status === all || row.status === status) &&
    (!severity || row.severity === severity) &&
    [row.title, row.owner, row.service, row.priority].some(value => (value || '').toLowerCase().includes(term))
  )
  const sorted = sort === 'priority' ? ordered(filtered) :
    filtered.sort((a, b) => (sort === 'newest' ? -1 : 1) * (Date.parse(a.createdAt) - Date.parse(b.createdAt)))
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize))
  const current = Math.min(page, pages)
  const start = (current - 1) * pageSize
  const visible = sorted.slice(start, start + pageSize)
  const hasFilters = status !== all || term || severity

  return <>
    <Counters rows={rows} loading={loading} current={status} choose={value => change(setStatus, value)}/>
    <section aria-label="Incidents">
      <div className="tools">
        <label className="search">
          <Search size={17} aria-hidden="true"/>
          <input ref={search} type="search" aria-label="Search incidents" aria-keyshortcuts="/"
            placeholder="Search incident, service or owner" value={query} onChange={e => change(setQuery, e.target.value)}/>
          {!query && <kbd>/</kbd>}
        </label>
        {hasFilters && <button className="clear" onClick={clear}><X size={14}/>Clear filters</button>}
        <Dropdown label="Filter by severity" icon={SlidersHorizontal} value={severity} onChange={e => change(setSeverity, e.target.value)}>
          <option value="">All severities</option>
          {severities.map(value => <option key={value}>{value}</option>)}
        </Dropdown>
        <Dropdown label="Sort incidents" icon={ArrowDownWideNarrow} value={sort} onChange={e => change(setSort, e.target.value)}>
          <option value="priority">Priority first</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </Dropdown>
      </div>
      <div className="list" ref={list}>
        <div className="row columns" aria-hidden="true">
          <span>Incident</span><span>Priority</span><span>Severity</span><span>Status</span><span>Owner</span><span>Reported</span>
        </div>
        {loading ? <div className="empty" role="status">Loading incidents…</div> :
          visible.length ? visible.map(row => <IncidentRow key={row._id} row={row} open={() => open(row)}/>) :
          <div className="empty">
            <SearchX/>
            <h2>{hasFilters ? 'No incidents match your filters.' : 'No incidents yet'}</h2>
            <p>{hasFilters ? 'Try another search or clear your filters.' : 'Use New incident to record the first service issue.'}</p>
          </div>}
        {!loading && <div className="foot">
          <span role="status">Showing {pages > 1 ? (start + 1) + '–' + (start + visible.length) : visible.length} of {sorted.length} {sorted.length === 1 ? 'incident' : 'incidents'}</span>
          {pages > 1 && <div className="pages">
            <button className="icon" aria-label="Previous page" disabled={current === 1} onClick={() => goTo(current - 1)}><ChevronLeft size={16}/></button>
            {current} / {pages}
            <button className="icon" aria-label="Next page" disabled={current === pages} onClick={() => goTo(current + 1)}><ChevronRight size={16}/></button>
          </div>}
        </div>}
      </div>
    </section>
  </>
}
