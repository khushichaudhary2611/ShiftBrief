import React from 'react'
import { CircleCheckBig, CircleDashed, ChevronDown, Layers } from 'lucide-react'

export const statuses = ['Open', 'Investigating', 'Resolved']
export const severities = ['Critical', 'High', 'Low']
export const businessImpacts = ['High', 'Medium', 'Low']
export const priorities = ['P1', 'P2', 'P3', 'P4']

export function Brand() {
  return <div className="brand">
    <svg viewBox="0 0 32 32" width="31" height="31" fill="currentColor" aria-hidden="true">
      <path d="M12 2h19l-5.4 7H6.2zM6.2 12h24l-5.4 7H.8zM6.4 22h19L20 29H1z"/>
    </svg>
    ShiftBrief
  </div>
}

export function StateIcon({ name, size = 16 }) {
  if (name === 'Investigating') return <svg height={size} width={size} viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8.3" fill="none" stroke="currentColor" strokeWidth="1.8"/>
    <path d="M10 4.4a5.6 5.6 0 0 1 0 11.2Z" fill="currentColor"/>
  </svg>
  const Icon = { Open: CircleDashed, Resolved: CircleCheckBig }[name] || Layers
  return <Icon size={size} strokeWidth={2.1} aria-hidden="true"/>
}

export function Status({ value }) {
  return <span className={'badge ' + value}><StateIcon name={value} size={14}/>{value}</span>
}

export function Severity({ value }) {
  const filled = 3 - severities.indexOf(value)
  return <span className={'severity ' + value}>
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      {[4, 8, 12].map((height, i) =>
        <rect key={i} x={i * 5 + 1} y={14 - height} width="3.4" height={height} rx=".9"
          fill={i < filled ? 'currentColor' : '#dce1e9'}/>)}
    </svg>{value}
  </span>
}

export function Owner({ name }) {
  const initials = name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('')
  const hue = Array.from(name).reduce((sum, c) => sum + c.codePointAt(0), 0) % 5
  return <span className="owner">
    <span className={'avatar tone' + hue} aria-hidden="true">{initials.toUpperCase()}</span>
    <span>{name}</span>
  </span>
}

// P1 red, P2 orange, P3 blue, P4 grey. The color tokens live in styles.css.
export function Priority({ value }) {
  const level = priorities.includes(value) ? value : 'P4'
  return <span className={'priority ' + level.toLowerCase()}>{level}</span>
}

export function Dropdown({ label, icon: Icon, children, ...props }) {
  return <span className="dropdown">
    {Icon && <Icon size={16} aria-hidden="true"/>}
    <select aria-label={label} {...props}>{children}</select>
    <ChevronDown className="caret" aria-hidden="true" size={15}/>
  </span>
}

export function reported(iso) {
  const date = new Date(iso)
  const day = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  const clock = date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  return <time dateTime={iso} title={date.toLocaleString()}>{day} <span>·</span> {clock}</time>
}

// The first ring shows the full status mix. The other rings highlight one share.
export function Ring({ counts, selected, size = 48 }) {
  const total = counts.reduce((sum, value) => sum + value, 0)
  let offset = 0
  const split = !selected && counts.filter(Boolean).length > 1
  return <svg className="ring" width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="22" r="18" stroke="#edf0f5"/>
    {counts.map((count, i) => {
      const share = total ? count / total * 100 : 0
      const start = selected ? 0 : offset
      offset += share
      if (!share || (selected && selected !== statuses[i])) return null
      const length = split ? share - Math.min(1.5, share / 3) : share
      return <circle key={i} className={statuses[i]} cx="22" cy="22" r="18" pathLength="100"
        stroke="var(--signal)" strokeDasharray={length + ' ' + (100 - length)} strokeDashoffset={-start}/>
    })}
  </svg>
}
