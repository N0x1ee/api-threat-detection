import { useContext, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import AppShell from '../components/AppShell'
import RequestDrawer from '../components/RequestDrawer'
import { Badge, Button, Card } from '../components/ui'

function tone(verdict) {
  return verdict === 'BLOCK' ? 'block' : verdict === 'FLAG' ? 'flag' : 'allow'
}

function matchOf(r) {
  if (r.label !== 0 && r.label !== 1) return null
  return (r.label === 1) === (r.verdict !== 'ALLOW')
}

function sourceLabel(source) {
  if (!source || source === 'synthetic') return 'Synthetic'
  if (source === 'srbh') return 'SR-BH 2020'
  if (source === 'seeds') return 'Payload seeds'
  if (source.startsWith('upload:')) return 'Upload · ' + source.slice(7)
  if (source.startsWith('srbh+')) return 'SR-BH + injection'
  return source
}

export default function Runs() {
  const { state } = useContext(AppContext)
  const [rows, setRows] = useState([])
  const [filters, setFilters] = useState({ verdict: '', match: '', source: '', type: '' })
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    let alive = true
    async function load() {
      const r = await api('/api/decisions?limit=1000', { csrf: state.csrf })
      if (alive) setRows(r.decisions || [])
    }
    load().catch(() => {})
    const t = setInterval(() => load().catch(() => {}), 2000)
    return () => { alive = false; clearInterval(t) }
  }, [state.csrf])

  const filtered = rows.filter((r) => {
    const match = matchOf(r)
    return (!filters.verdict || r.verdict === filters.verdict)
      && (!filters.match || (filters.match === 'yes' ? match === true : match === false))
      && (!filters.source || (r.source_dataset || '').includes(filters.source))
      && (!filters.type || r.attack_type === filters.type)
  })

  function exportCsv() {
    const head = ['id', 'time', 'source', 'expected', 'expected_type', 'verdict', 'match', 'score', 'decided_type', 'route', 'latency_ms']
    const lines = filtered.map((r) => [r.id, new Date(r.ts * 1000).toISOString(), r.source_dataset || '', r.label, r.expected_attack_type || '', r.verdict, matchOf(r), r.score, r.attack_type, r.route, r.latency_ms])
    const csv = [head, ...lines].map((line) => line.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'decisions.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <AppShell title="Decision log" subtitle="Every request the pipeline has seen">
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
          <div>
            <h2 className="text-sm font-semibold">{filtered.length} decisions</h2>
            <p className="text-xs text-[var(--muted)]">click a row for the full explanation</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[['verdict', ['ALLOW', 'FLAG', 'BLOCK']], ['match', ['yes', 'no']]].map(([key, values]) => (
              <select key={key} value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-xs">
                <option value="">{key}</option>
                {values.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ))}
            <Button variant="outline" onClick={exportCsv} className="px-3 py-1.5 text-xs"><Download size={13} /> CSV</Button>
          </div>
        </div>

        <div className="max-h-[70vh] overflow-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--surface)]">
              <tr className="border-y border-[var(--line)] text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <th className="px-5 py-2.5 font-medium">Time</th>
                <th className="px-5 py-2.5 font-medium">Source</th>
                <th className="px-5 py-2.5 font-medium">Expected</th>
                <th className="px-5 py-2.5 font-medium">Decided</th>
                <th className="px-5 py-2.5 font-medium">Match</th>
                <th className="px-5 py-2.5 font-medium">Score</th>
                <th className="px-5 py-2.5 font-medium">Type</th>
                <th className="px-5 py-2.5 font-medium">Route</th>
                <th className="px-5 py-2.5 font-medium">ms</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => {
                const match = matchOf(r)
                return (
                  <tr key={r.id} onClick={() => setSelected(r)} className="cursor-pointer border-b border-[var(--line)] last:border-0 hover:bg-[var(--surface-2)]">
                    <td className="px-5 py-2.5 text-xs text-[var(--muted)]">{new Date(r.ts * 1000).toLocaleTimeString()}</td>
                    <td className="px-5 py-2.5 text-xs text-[var(--muted)]">{sourceLabel(r.source_dataset)}</td>
                    <td className="px-5 py-2.5 text-xs">{r.label === 1 ? 'attack' : r.label === 0 ? 'normal' : '—'} <span className="text-[var(--muted)]">{r.expected_attack_type || ''}</span></td>
                    <td className="px-5 py-2.5"><Badge tone={tone(r.verdict)}>{r.verdict}</Badge></td>
                    <td className="px-5 py-2.5 text-xs" style={{ color: match == null ? 'var(--muted)' : match ? 'var(--allowed)' : 'var(--blocked)' }}>{match == null ? '—' : match ? 'yes' : 'no'}</td>
                    <td className="px-5 py-2.5 text-xs">{r.score == null ? 'n/a' : r.score.toFixed(2)}</td>
                    <td className="px-5 py-2.5 text-xs text-[var(--muted)]">{r.attack_type}</td>
                    <td className="px-5 py-2.5 text-xs text-[var(--muted)]">{r.route}</td>
                    <td className="px-5 py-2.5 text-xs text-[var(--muted)]">{r.latency_ms}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {selected && <RequestDrawer rec={selected} onClose={() => setSelected(null)} />}
    </AppShell>
  )
}