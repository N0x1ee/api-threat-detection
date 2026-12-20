import { useContext, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { Pause, Play, RotateCcw, Square, Upload } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api, upload } from '../lib/api'
import AppShell from '../components/AppShell'
import RequestDrawer from '../components/RequestDrawer'
import { Badge, Button, Card, Input } from '../components/ui'

const ATTACKS = ['all', 'sqli', 'xss', 'cmdi', 'traversal', 'recon']
const DETECTION = {
  all: [],
  filter: ['anomaly', 'payload', 'behavior'],
  payload_anomaly: ['behavior'],
  anomaly: ['payload', 'behavior'],
  payload: ['anomaly', 'behavior'],
  behavior: ['anomaly', 'payload'],
}
const DETECTION_LABEL = {
  all: 'all three models',
  filter: 'fast filter only',
  payload_anomaly: 'anomaly + payload',
  anomaly: 'anomaly only',
  payload: 'payload only',
  behavior: 'behaviour only',
}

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

export default function Lab() {
  const { state } = useContext(AppContext)
  const [datasets, setDatasets] = useState([])
  const [dataset, setDataset] = useState('synthetic')
  const [preview, setPreview] = useState([])
  const [sim, setSim] = useState(null)
  const [decisions, setDecisions] = useState([])
  const [selected, setSelected] = useState(null)
  const [attackType, setAttackType] = useState('all')
  const [detection, setDetection] = useState('all')
  const [filters, setFilters] = useState({ q: '', verdict: '', match: '', route: '' })
  const [stress, setStress] = useState(null)
  const [msg, setMsg] = useState('')
  const [form, setForm] = useState({ sessions: '15', speed_rps: 8 })

  const current = datasets.find((d) => d.id === dataset)
  const maxRequests = Math.min(current?.total || 500, 1000)

  useEffect(() => {
    api('/api/datasets', { csrf: state.csrf }).then((r) => setDatasets(r.datasets || [])).catch((e) => setMsg(e.message))
  }, [state.csrf])

  useEffect(() => {
    if (!dataset) return
    api(`/api/datasets/preview?dataset=${encodeURIComponent(dataset)}&n=6`, { csrf: state.csrf })
      .then((r) => setPreview(r.rows || []))
      .catch(() => setPreview([]))
  }, [dataset])

  useEffect(() => {
    setForm((f) => (Number(f.sessions) > maxRequests ? { ...f, sessions: String(maxRequests) } : f))
  }, [maxRequests])

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const [s, d] = await Promise.all([
          api('/api/stats', { csrf: state.csrf }),
          api('/api/decisions?limit=1000', { csrf: state.csrf }),
        ])
        if (!alive) return
        setSim(s.simulator)
        setDecisions(d.decisions || [])
      } catch (e) {
        if (alive) setMsg(e.message)
      }
    }
    load()
    const t = setInterval(load, 1000)
    return () => { alive = false; clearInterval(t) }
  }, [state.csrf])

  const runDecisions = decisions.filter((d) => d.ts >= (sim?.started_at || 0))
  const known = runDecisions.filter((d) => d.label === 0 || d.label === 1)
  const tp = known.filter((d) => d.label === 1 && d.verdict !== 'ALLOW').length
  const fn = known.filter((d) => d.label === 1 && d.verdict === 'ALLOW').length
  const fp = known.filter((d) => d.label === 0 && d.verdict !== 'ALLOW').length
  const tn = known.filter((d) => d.label === 0 && d.verdict === 'ALLOW').length
  const precision = tp + fp ? tp / (tp + fp) : 0
  const recall = tp + fn ? tp / (tp + fn) : 0
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0
  const fpr = fp + tn ? fp / (fp + tn) : 0
  const progress = sim?.total ? Math.min(100, (sim.done / sim.total) * 100) : 0

  const correct = tp + tn
  const wrong = fp + fn
  const accuracy = known.length ? correct / known.length : 0
  const attackTotal = tp + fn
  const detectionRate = attackTotal ? tp / attackTotal : 0
  const normalTotal = fp + tn
  const falseAlarmRate = normalTotal ? fp / normalTotal : 0

  const byType = Object.values(known.reduce((acc, d) => {
    const key = d.expected_attack_type || (d.label ? 'attack' : 'normal')
    const attack = d.label === 1
    const ok = attack ? d.verdict !== 'ALLOW' : d.verdict === 'ALLOW'
    acc[key] ||= { name: key, total: 0, correct: 0, wrong: 0 }
    acc[key].total += 1
    acc[key][ok ? 'correct' : 'wrong'] += 1
    return acc
  }, {})).sort((a, b) => b.total - a.total)

  const sources = useMemo(() => [...new Set(runDecisions.map((d) => d.source_dataset).filter(Boolean))], [runDecisions])

  const filtered = runDecisions.filter((d) => {
    const match = matchOf(d)
    const text = `${d.method} ${d.path} ${d.payload || ''}`.toLowerCase()
    return (!filters.q || text.includes(filters.q.toLowerCase()))
      && (!filters.verdict || d.verdict === filters.verdict)
      && (!filters.match || (filters.match === 'yes' ? match === true : match === false))
      && (!filters.route || d.route === filters.route)
  })

  async function post(path, body) {
    setMsg('')
    try {
      const r = await api(path, { method: 'POST', body, csrf: state.csrf })
      if (r.error) setMsg(r.error)
      if (r.state) setSim(r.state)
      return r
    } catch (e) { setMsg(e.message) }
  }

  const start = () => post('/api/simulate', {
    dataset,
    sessions: Math.max(1, Math.min(Number(form.sessions) || 1, maxRequests)),
    speed_rps: form.speed_rps,
    duration_s: 0,
    attack_types: attackType === 'all' ? [] : [attackType],
    disabled: DETECTION[detection],
  })

  async function control(action) {
    const r = await post(`/api/simulate/${action}`)
    if (r && r.ok === false) setMsg(`Cannot ${action}: the run is ${r.state?.status || 'not active'}.`)
  }

  async function onUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const r = await upload('/api/datasets/upload', file, state.csrf)
      const list = await api('/api/datasets', { csrf: state.csrf })
      setDatasets(list.datasets || [])
      setDataset(r.dataset)
    } catch (x) { setMsg(x.message) }
  }

  return (
    <AppShell title="Lab" subtitle="Choose a dataset, run the test, inspect every decision">
      {msg && <p className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--blocked)]">{msg}</p>}

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--muted)]">Step 1</div>
              <h2 className="text-sm font-semibold">Choose a dataset</h2>
            </div>
            <label className="cursor-pointer rounded-xl border border-[var(--line)] px-2.5 py-1.5 text-[11px] text-[var(--muted)] hover:bg-[var(--surface-2)]">
              <Upload size={13} className="mr-1 inline" /> Upload
              <input type="file" accept=".csv,.json" onChange={onUpload} className="hidden" />
            </label>
          </div>

          <select value={dataset} onChange={(e) => setDataset(e.target.value)} className="mt-3 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm">
            {datasets.map((d) => <option key={d.id} value={d.id}>{d.label} — {d.total ?? 0} requests</option>)}
          </select>
          <p className="mt-2 text-xs text-[var(--muted)]">{current?.description}</p>
          {dataset === 'srbh' && (
            <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-[11px] leading-relaxed text-[var(--flagged)] dark:bg-amber-950/30">
              Out-of-domain: SR-BH is a blog application. The behaviour model was trained on synthetic
              shop endpoints, so it treats /blog/... paths as unknown scanning. Expect false positives.
              For a fairer run, choose Anomaly + Payload (no behaviour).
            </p>
          )}

          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wide text-[var(--muted)]">In this dataset</div>
              <div className="font-semibold">{current?.total ?? 0} requests</div>
            </div>
            <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">
              <div className="text-[10px] uppercase tracking-wide text-[var(--muted)]">Max per run</div>
              <div className="font-semibold">{maxRequests} requests</div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1 text-[11px] text-[var(--muted)]">
            {Object.entries(current?.counts || {}).slice(0, 8).map(([name, n]) => <span key={name} className="rounded-full bg-[var(--surface-2)] px-2 py-0.5">{name} {n}</span>)}
          </div>

          <div className="mt-3 max-h-40 overflow-auto rounded-xl border border-[var(--line)] scrollbar-thin">
            <table className="w-full text-[11px]">
              <tbody>
                {preview.map((r, i) => (
                  <tr key={i} className="border-b border-[var(--line)] last:border-0">
                    <td className="px-2 py-1.5 font-mono">{r.method}</td>
                    <td className="max-w-[150px] truncate px-2 py-1.5">{r.path}</td>
                    <td className="px-2 py-1.5 text-right text-[var(--muted)]">{r.expected_attack_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--muted)]">Step 2</div>
              <h2 className="text-sm font-semibold">Run the test</h2>
            </div>
            <Badge tone={sim?.status === 'running' ? 'allow' : sim?.status === 'paused' ? 'flag' : sim?.status === 'cancelled' ? 'block' : 'neutral'}>{sim?.status || 'idle'}</Badge>
          </div>

          <div className="mt-3 grid grid-cols-[1fr_auto] items-end gap-2">
            <div>
              <div className="font-display text-4xl">{(sim?.elapsed_s ?? 0).toFixed(1)}<span className="ml-1 text-sm text-[var(--muted)]">s</span></div>
              <div className="text-[11px] text-[var(--muted)]">
                {sim?.done ?? 0} / {sim?.total ?? 0} processed · {sim?.actual_rps ?? 0} req/s
              </div>
            </div>
            <div className="text-right text-[11px] text-[var(--muted)]">
              {sim?.status === 'completed' ? sim.reason : sim?.status === 'cancelled' ? sim.reason : sim?.remaining_s == null ? 'no timer' : `${sim.remaining_s}s left`}
            </div>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <motion.div className="h-full bg-[var(--accent)]" animate={{ width: `${progress}%` }} />
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="text-[11px] text-[var(--muted)]">Requests (max {maxRequests})
              <Input type="number" min="1" max={maxRequests} value={form.sessions}
                onChange={(e) => setForm({ ...form, sessions: e.target.value })}
                onBlur={() => setForm((f) => ({ ...f, sessions: String(Math.max(1, Math.min(Number(f.sessions) || 1, maxRequests))) }))}
                className="mt-1 py-2" />
            </label>
            <label className="text-[11px] text-[var(--muted)]">Req/s
              <Input type="number" min="1" max="50" value={form.speed_rps} onChange={(e) => setForm({ ...form, speed_rps: Number(e.target.value) })} className="mt-1 py-2" />
            </label>
            <label className="text-[11px] text-[var(--muted)]">Attack
              <select value={attackType} onChange={(e) => setAttackType(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 py-2 text-sm">
                {ATTACKS.map((a) => <option key={a} value={a}>{a === 'all' ? 'mixed' : a}</option>)}
              </select>
            </label>
          </div>

          <label className="mt-2 block text-[11px] text-[var(--muted)]">Detection mode
            <select value={detection} onChange={(e) => setDetection(e.target.value)} className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-2 py-2 text-sm">
              <option value="all">All three models</option>
              <option value="filter">Fast filter only</option>
              <option value="payload_anomaly">Anomaly + Payload (no behaviour)</option>
              <option value="anomaly">Anomaly only</option>
              <option value="payload">Payload only</option>
              <option value="behavior">Behaviour only</option>
            </select>
          </label>
          {detection === 'filter' && (
            <p className="mt-1 text-[11px] text-[var(--flagged)]">Fast filter only: suspicious requests become FLAG / unknown by the failure policy.</p>
          )}
          {detection !== 'all' && detection !== 'filter' && (
            <p className="mt-1 text-[11px] text-[var(--muted)]">Only the {detection} agent will score suspicious requests.</p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={start} disabled={['running', 'paused'].includes(sim?.status)}><Play size={15} /> Run the Test</Button>
            <Button type="button" variant="outline" onClick={() => control('pause')} disabled={sim?.status !== 'running'}><Pause size={15} /> Pause</Button>
            <Button type="button" variant="outline" onClick={() => control('resume')} disabled={sim?.status !== 'paused'}><RotateCcw size={15} /> Resume</Button>
            <Button type="button" variant="outline" onClick={() => control('stop')} disabled={!['running', 'paused'].includes(sim?.status)}><Square size={15} /> Stop</Button>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2">
            {[['Prec', precision], ['Rec', recall], ['F1', f1], ['FPR', fpr]].map(([label, value]) => (
              <div key={label} className="rounded-lg bg-[var(--surface-2)] p-2 text-center">
                <div className="text-sm font-semibold">{Math.round(value * 100)}%</div>
                <div className="text-[10px] text-[var(--muted)]">{label}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card className="mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-2">
          <div>
            <h2 className="text-sm font-semibold">Live decisions</h2>
            <p className="text-xs text-[var(--muted)]">{filtered.length} shown · Expected = dataset label · Type = decided category · click a row for details</p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Input placeholder="Search" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} className="w-36 py-1.5" />
            <select value={filters.verdict} onChange={(e) => setFilters({ ...filters, verdict: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5"><option value="">verdict</option>{['ALLOW', 'FLAG', 'BLOCK'].map((v) => <option key={v}>{v}</option>)}</select>
            <select value={filters.match} onChange={(e) => setFilters({ ...filters, match: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5"><option value="">match</option><option>yes</option><option>no</option></select>
            <select value={filters.route} onChange={(e) => setFilters({ ...filters, route: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5"><option value="">route</option>{['fast', 'ai', 'rate_limit'].map((v) => <option key={v}>{v}</option>)}</select>
            <button onClick={() => setFilters({ q: '', verdict: '', match: '', route: '' })} className="rounded-lg border border-[var(--line)] px-2 py-1.5 text-[var(--muted)]">reset</button>
          </div>
        </div>
        <div className="max-h-[26rem] overflow-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[var(--surface)]"><tr className="border-y border-[var(--line)] text-left text-[11px] uppercase tracking-wide text-[var(--muted)]"><th className="px-4 py-2">Time</th><th className="px-4 py-2">Source</th><th className="px-4 py-2">Expected</th><th className="px-4 py-2">Decided</th><th className="px-4 py-2">Match</th><th className="px-4 py-2">Score</th><th className="px-4 py-2">Type</th><th className="px-4 py-2">Route</th></tr></thead>
            <tbody>
              {filtered.map((r) => {
                const match = matchOf(r)
                return (
                  <tr key={r.id} onClick={() => setSelected(r)} className="cursor-pointer border-b border-[var(--line)] last:border-0 hover:bg-[var(--surface-2)]">
                    <td className="px-4 py-2 text-xs text-[var(--muted)]">{new Date(r.ts * 1000).toLocaleTimeString()}</td>
                    <td className="px-4 py-2 text-xs text-[var(--muted)]">{sourceLabel(r.source_dataset)}</td>
                    <td className="px-4 py-2 text-xs">{r.label === 1 ? 'attack' : r.label === 0 ? 'normal' : '—'}<div className="text-[10px] text-[var(--muted)]">{r.expected_attack_type || ''}</div></td>
                    <td className="px-4 py-2"><Badge tone={tone(r.verdict)}>{r.verdict}</Badge></td>
                    <td className="px-4 py-2 text-xs" style={{ color: match == null ? 'var(--muted)' : match ? 'var(--allowed)' : 'var(--blocked)' }}>{match == null ? '—' : match ? 'yes' : 'no'}</td>
                    <td className="px-4 py-2 text-xs">{r.score == null ? 'n/a' : r.score.toFixed(2)}</td>
                    <td className="px-4 py-2 text-xs text-[var(--muted)]">{r.attack_type}</td>
                    <td className="px-4 py-2 text-xs text-[var(--muted)]">{r.route}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Run summary</h2>
          <p className="text-xs text-[var(--muted)]">live scores · {DETECTION_LABEL[detection]} · not precomputed</p>

          {known.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--muted)]">Run a test to see the summary.</p>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--surface-2)] p-2">
                  <div className="text-lg font-semibold">{runDecisions.length}</div>
                  <div className="text-[10px] text-[var(--muted)]">total requests</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-2)] p-2">
                  <div className="text-lg font-semibold text-[var(--allowed)]">{correct}</div>
                  <div className="text-[10px] text-[var(--muted)]">correct</div>
                </div>
                <div className="rounded-xl bg-[var(--surface-2)] p-2">
                  <div className="text-lg font-semibold text-[var(--blocked)]">{wrong}</div>
                  <div className="text-[10px] text-[var(--muted)]">wrong</div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-[var(--muted)]">Accuracy on {known.length} labelled rows</span>
                <span className="font-semibold">{Math.round(accuracy * 100)}%</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="h-full bg-[var(--accent)]" style={{ width: `${accuracy * 100}%` }} />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-[var(--line)] p-2">
                  <div className="text-[10px] text-[var(--muted)]">Attack detection</div>
                  <div className="font-semibold">{Math.round(detectionRate * 100)}% ({tp}/{attackTotal})</div>
                </div>
                <div className="rounded-lg border border-[var(--line)] p-2">
                  <div className="text-[10px] text-[var(--muted)]">False alarms on normal</div>
                  <div className="font-semibold">{Math.round(falseAlarmRate * 100)}% ({fp}/{normalTotal})</div>
                </div>
              </div>

              {normalTotal > 0 && fp === normalTotal && (
                <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-[11px] leading-relaxed text-[var(--flagged)] dark:bg-amber-950/30">
                  Every normal row was flagged. On SR-BH this is domain shift: its /blog paths are
                  unknown to the behaviour model. It is a real false-positive result, not a label bug.
                </p>
              )}

              <div className="mt-3 overflow-hidden rounded-xl border border-[var(--line)]">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-left text-[10px] uppercase tracking-wide text-[var(--muted)]">
                      <th className="px-2 py-1.5">Ground truth</th>
                      <th className="px-2 py-1.5 text-right">Total</th>
                      <th className="px-2 py-1.5 text-right">Predicted correctly</th>
                      <th className="px-2 py-1.5 text-right">Failed</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[var(--line)]">
                      <td className="px-2 py-1.5">Attacks (should be caught)</td>
                      <td className="px-2 py-1.5 text-right">{attackTotal}</td>
                      <td className="px-2 py-1.5 text-right text-[var(--allowed)]">{tp}</td>
                      <td className="px-2 py-1.5 text-right text-[var(--blocked)]">{fn}</td>
                    </tr>
                    <tr>
                      <td className="px-2 py-1.5">Normal (should be allowed)</td>
                      <td className="px-2 py-1.5 text-right">{normalTotal}</td>
                      <td className="px-2 py-1.5 text-right text-[var(--allowed)]">{tn}</td>
                      <td className="px-2 py-1.5 text-right text-[var(--blocked)]">{fp}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-3 overflow-hidden rounded-xl border border-[var(--line)]">
                <table className="w-full text-[11px]">
                  <thead>
                    <tr className="border-b border-[var(--line)] text-left text-[10px] uppercase tracking-wide text-[var(--muted)]">
                      <th className="px-2 py-1.5">Per expected type</th>
                      <th className="px-2 py-1.5 text-right">Total</th>
                      <th className="px-2 py-1.5 text-right">Correct</th>
                      <th className="px-2 py-1.5 text-right">Wrong</th>
                      <th className="px-2 py-1.5 text-right">Rate</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byType.map((t) => (
                      <tr key={t.name} className="border-b border-[var(--line)] last:border-0">
                        <td className="px-2 py-1.5">{t.name}</td>
                        <td className="px-2 py-1.5 text-right">{t.total}</td>
                        <td className="px-2 py-1.5 text-right text-[var(--allowed)]">{t.correct}</td>
                        <td className="px-2 py-1.5 text-right text-[var(--blocked)]">{t.wrong}</td>
                        <td className="px-2 py-1.5 text-right">{Math.round((t.correct / t.total) * 100)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="mt-2 grid grid-cols-4 gap-1 text-center text-[10px] text-[var(--muted)]">
                <div className="rounded-lg bg-[var(--surface-2)] py-1.5"><div className="text-sm font-semibold text-[var(--ink)]">{tp}</div>TP attack caught</div>
                <div className="rounded-lg bg-[var(--surface-2)] py-1.5"><div className="text-sm font-semibold text-[var(--ink)]">{fn}</div>FN attack missed</div>
                <div className="rounded-lg bg-[var(--surface-2)] py-1.5"><div className="text-sm font-semibold text-[var(--ink)]">{fp}</div>FP normal flagged</div>
                <div className="rounded-lg bg-[var(--surface-2)] py-1.5"><div className="text-sm font-semibold text-[var(--ink)]">{tn}</div>TN normal allowed</div>
              </div>
            </>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold">Gateway rate limiter</h2>
              <p className="text-xs text-[var(--muted)]">per identity · sliding window</p>
            </div>
            <Badge tone="flag">{stress?.limit ?? 60} / {stress?.window_s ?? 10}s</Badge>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
            The gateway rejects floods before they reach the AI pipeline. This shows
            that abuse protection still works even when every model is bypassed.
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
            {[['Normal', 60], ['Burst', 100], ['Flood', 300]].map(([label, count]) => (
              <button key={label} onClick={() => post('/api/ratelimit/stress', { count, identity: `stress-${Date.now()}` }).then(setStress)}
                className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[var(--muted)] hover:bg-[var(--surface-2)]">{label} · {count}</button>
            ))}
          </div>

          {stress ? (
            <div className="mt-3">
              <div className="flex h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
                <div className="bg-[var(--allowed)]" style={{ width: `${(stress.allowed / stress.sent) * 100}%` }} />
                <div className="bg-[var(--blocked)]" style={{ width: `${(stress.blocked / stress.sent) * 100}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-[var(--muted)]">
                <span>{stress.allowed} allowed</span>
                <span>{stress.blocked} blocked</span>
              </div>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {stress.first_block ? `First 429 at request ${stress.first_block}.` : 'No 429s in this burst.'} Identity <span className="font-mono">{stress.identity}</span>
              </p>
            </div>
          ) : (
            <p className="mt-3 text-[11px] text-[var(--muted)]">Choose a burst to see exactly where the gateway starts returning 429.</p>
          )}
        </Card>
      </div>

      {selected && <RequestDrawer rec={selected} onClose={() => setSelected(null)} />}
    </AppShell>
  )
}