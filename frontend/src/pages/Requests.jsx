import { useContext, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Play, ShieldAlert } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import AppShell from '../components/AppShell'
import RequestDrawer from '../components/RequestDrawer'
import { Badge, Button, Card, Input } from '../components/ui'

const PRESETS = [
  ['Normal search', 'GET', '/search', 'q=red+running+shoes', ''],
  ['Normal, but contains an apostrophe', 'GET', '/search', 'q=men%27s+running+shoes', ''],
  ['SQL injection', 'GET', '/search', "q=%27+OR+1%3D1--", ''],
  ['SQL injection, obfuscated', 'GET', '/search', 'q=1%27/**/oR/**/2%3D2--', ''],
  ['XSS in a feedback form', 'POST', '/feedback', '', '{"message": "<script>alert(document.cookie)</script>"}'],
  ['XSS, obfuscated', 'POST', '/feedback', '', '{"message": "<details open ontoggle=alert(1)>"}'],
  ['Command injection', 'GET', '/files', 'name=report.pdf%3B+cat+%2Fetc%2Fpasswd', ''],
  ['Path traversal, double-encoded', 'GET', '/files', 'name=..%252f..%252fetc%252fpasswd', ''],
  ['Probe of a hidden admin page', 'GET', '/admin', '', ''],
]

export default function Requests() {
  const { state } = useContext(AppContext)
  const [form, setForm] = useState({ method: 'GET', endpoint: '/search', query: 'q=red+running+shoes', body: '' })
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState(null)
  const [defaultOutcome, setDefaultOutcome] = useState('malicious')
  const [queue, setQueue] = useState([])
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function loadQueue() {
    const s = await api('/api/stats', { csrf: state.csrf })
    setQueue(s.queue || [])
  }

  useEffect(() => {
    loadQueue().catch((e) => setMsg(e.message))
    const t = setInterval(() => loadQueue().catch(() => {}), 2000)
    return () => clearInterval(t)
  }, [state.csrf])

  function usePreset(i) {
    const [, method, endpoint, query, body] = PRESETS[i]
    setForm({ method, endpoint, query, body })
  }

  async function analyze(e) {
    e?.preventDefault()
    setBusy(true)
    setMsg('')
    try {
      const rec = await api('/api/analyze', { method: 'POST', csrf: state.csrf, body: form })
      setResult(rec)
      setSelected(rec)
      await loadQueue()
    } catch (x) { setMsg(x.message) } finally { setBusy(false) }
  }

  function review(rec, outcome) {
    setDefaultOutcome(outcome)
    setSelected(rec)
  }

  return (
    <AppShell title="Requests" subtitle="Build a request, analyze it, and review flagged traffic">
      {msg && <p className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--blocked)]">{msg}</p>}

      <div className="grid gap-4 xl:grid-cols-[1.05fr_0.95fr]">
        <Card className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--muted)]">Try a request</div>
              <h2 className="font-display mt-1 text-3xl">Custom attack builder</h2>
            </div>
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-2)] text-[var(--accent)]"><Play size={17} /></div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {PRESETS.map(([name], i) => (
              <button key={name} onClick={() => usePreset(i)} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] text-[var(--muted)] hover:bg-[var(--surface-2)]">
                {name}
              </button>
            ))}
          </div>

          <form onSubmit={analyze} className="mt-4">
            <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
              <label className="text-xs text-[var(--muted)]">Method
                <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })} className="mt-1 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm">
                  <option>GET</option><option>POST</option><option>PUT</option><option>DELETE</option>
                </select>
              </label>
              <label className="text-xs text-[var(--muted)]">Endpoint
                <Input value={form.endpoint} onChange={(e) => setForm({ ...form, endpoint: e.target.value })} className="mt-1 font-mono" />
              </label>
            </div>
            <label className="mt-3 block text-xs text-[var(--muted)]">Query string
              <Input value={form.query} onChange={(e) => setForm({ ...form, query: e.target.value })} className="mt-1 font-mono" />
            </label>
            <label className="mt-3 block text-xs text-[var(--muted)]">Body
              <textarea value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} className="mt-1 min-h-24 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 font-mono text-xs" />
            </label>
            <Button type="submit" disabled={busy} className="mt-4 w-full py-3">{busy ? 'Analyzing...' : 'Analyze request'}</Button>
          </form>

          {result && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge tone={result.verdict === 'BLOCK' ? 'block' : result.verdict === 'FLAG' ? 'flag' : 'allow'}>{result.verdict}</Badge>
                  <span className="text-xs text-[var(--muted)]">score {result.score == null ? 'n/a' : result.score.toFixed(2)}</span>
                </div>
                <button onClick={() => setSelected(result)} className="text-xs text-[var(--accent)]">Open full detail</button>
              </div>
              <p className="mt-2 text-sm text-[var(--muted)]">{result.explanation?.summary}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--muted)]">
                <span>type: {result.attack_type}</span>
                <span>route: {result.route}</span>
                <span>{result.latency_ms} ms</span>
              </div>
            </motion.div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs uppercase tracking-wide text-[var(--muted)]">Review queue</div>
              <h2 className="text-sm font-semibold">Flagged requests</h2>
            </div>
            <ShieldAlert size={17} className="text-[var(--flagged)]" />
          </div>

          <div className="mt-3 space-y-2">
            {queue.length === 0 && <p className="rounded-xl border border-dashed border-[var(--line)] p-4 text-xs text-[var(--muted)]">Nothing waiting for review.</p>}
            {queue.map((r) => (
              <div key={r.id} className="rounded-xl border border-[var(--line)] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-xs">{r.method} {r.path}</div>
                    <div className="mt-1 text-[11px] text-[var(--muted)]">{r.attack_type} · score {r.score == null ? 'n/a' : r.score.toFixed(2)}</div>
                  </div>
                  <Badge tone="flag">FLAG</Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button onClick={() => review(r, 'malicious')} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] text-[var(--blocked)]">Confirm attack</button>
                  <button onClick={() => review(r, 'benign')} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] text-[var(--allowed)]">Mark safe</button>
                  <button onClick={() => review(r, 'undetermined')} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] text-[var(--muted)]">Not sure</button>
                  <button onClick={() => setSelected(r)} className="rounded-full border border-[var(--line)] px-2.5 py-1 text-[11px] text-[var(--accent)]">Why?</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {selected && <RequestDrawer rec={selected} defaultOutcome={defaultOutcome} onClose={() => setSelected(null)} onChanged={loadQueue} />}
    </AppShell>
  )
}