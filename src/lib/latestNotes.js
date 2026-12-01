// Activity & Progress "latest note" (owner 12/1/26, layout D): "the last note made should always show entirely & have the
// date of the note shown - so that way i can easily open a file & see whats going on". The newest touch someone actually
// logged - a note, call, email or meeting - shows in full with its date + time and who logged it; the two before it show on
// one line each. Automatic entries (stage, quote, follow-up changes) never push a note out of this spot.

export const MANUAL_TYPES = ['note', 'call', 'email', 'meeting']
export const TYPE_LABEL = { note: 'Note', call: 'Call', email: 'Email', meeting: 'Meeting' }

// The newest n logged touches, newest first (whatever order they arrive in).
export function latestTouches(acts, n = 3) {
  return (acts || [])
    .filter((a) => a && MANUAL_TYPES.includes(a.type))
    .slice()
    .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))
    .slice(0, n)
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
function valid(iso) { const d = new Date(iso); return isNaN(d) ? null : d }

// 'Nov 28' this year, 'Nov 28, 2025' another year - on this computer's clock (Florida), not UTC.
export function noteDay(iso, now = new Date()) {
  const d = valid(iso); if (!d) return ''
  return `${MON[d.getMonth()]} ${d.getDate()}${d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : ''}`
}

// 'Dec 1 · 10:42 AM'
export function noteWhen(iso, now = new Date()) {
  const d = valid(iso); if (!d) return ''
  let h = d.getHours(); const m = String(d.getMinutes()).padStart(2, '0'), ap = h >= 12 ? 'PM' : 'AM'
  h = h % 12 || 12
  return `${noteDay(iso, now)} · ${h}:${m} ${ap}`
}

// 'today' / 'yesterday' / '3 days ago' (calendar days on this computer's clock); past a week the date says enough.
export function noteAgo(iso, now = new Date()) {
  const d = valid(iso); if (!d) return ''
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const n = Math.round((day(now) - day(d)) / 86400000)
  if (n <= 0) return 'today'
  if (n === 1) return 'yesterday'
  if (n < 7) return `${n} days ago`
  return ''
}

// One line for the earlier touches: the body with its line breaks folded.
export function oneLine(body) {
  return String(body || '').replace(/\s+/g, ' ').trim()
}
