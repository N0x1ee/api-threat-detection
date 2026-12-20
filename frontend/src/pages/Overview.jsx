import { useContext, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Activity, ArrowUpRight, Clock3, ShieldAlert, ShieldCheck, ShieldX } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import AppShell from '../components/AppShell'
import { Badge, Card } from '../components/ui'

const tone = (verdict) => verdict === 'BLOCK' ? 'block' : verdict === 'FLAG' ? 'flag' : 'allow'

function Kpi({ label, value, hint, icon: Icon, color }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs uppercase tracking-wide text-[var(--muted)]">{label}</div>
          <div className="mt-2 text-3xl font-semibold tracking-tight">{value}</div>
          <div className="mt-1 text-xs text-[var(--muted)]">{hint}</div>
        </div>
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-[var(--surface-2)]" style={{ color }}>
          <Icon size={18} />
        </div>
      </div>
    </Card>
  )
}

export default function Overview() {
  const { state, dispatch } = useContext(AppContext)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const data = await api('/api/stats', { csrf: state.csrf })
        if (alive) setStats(data)
      } catch (e) {
        if (alive) setError(e.message)
      }
    }
    load()
    const t = setInterval(load, 2000)
    return () => { alive = false; clearInterval(t) }
  }, [state.csrf])

  const c = stats?.counters || {}
  const verdicts = [
    { name: 'Allow', value: c.ALLOW || 0, color: 'var(--allowed)' },
    { name: 'Flag', value: c.FLAG || 0, color: 'var(--flagged)' },
    { name: 'Block', value: c.BLOCK || 0, color: 'var(--blocked)' },
  ]
  const throughput = (stats?.latency_series || []).map((v, i) => ({ i, ms: v }))
  const types = Object.entries(stats?.attack_types || {}).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)

  return (
    <AppShell
      title="Overview"
      subtitle={`Signed in as ${state.user?.name} · ${state.user?.role}`}
      actions={<span className="hidden items-center gap-2 rounded-full border border-[var(--line)] px-3 py-1.5 text-xs text-[var(--muted)] sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[var(--allowed)]" /> live</span>}
    >
      {error && <p className="mb-4 text-sm text-[var(--blocked)]">{error}</p>}
      {!stats && !error && <p className="text-sm text-[var(--muted)]">Loading statistics...</p>}

      {stats && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Requests" value={c.total || 0} hint={`${stats.fast_share || 0}% cleared by fast filter`} icon={Activity} color="var(--accent)" />
            <Kpi label="Allowed" value={c.ALLOW || 0} hint="forwarded to the demo API" icon={ShieldCheck} color="var(--allowed)" />
            <Kpi label="Flagged" value={c.FLAG || 0} hint="waiting for analyst review" icon={ShieldAlert} color="var(--flagged)" />
            <Kpi label="Blocked" value={c.BLOCK || 0} hint="rejected before upstream" icon={ShieldX} color="var(--blocked)" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Request latency</h2>
                  <p className="text-xs text-[var(--muted)]">last {throughput.length} decisions, milliseconds</p>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  <Clock3 size={14} /> p95 {stats.p95_ai_ms ? `${stats.p95_ai_ms} ms` : '—'}
                </div>
              </div>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={throughput}>
                    <defs>
                      <linearGradient id="latency" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--accent)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="i" hide />
                    <YAxis hide domain={[0, 'dataMax + 5']} />
                    <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12 }} />
                    <Area type="monotone" dataKey="ms" stroke="var(--accent)" strokeWidth={2} fill="url(#latency)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold">Verdicts</h2>
              <p className="text-xs text-[var(--muted)]">how requests ended</p>
              <div className="relative mt-2 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={verdicts} dataKey="value" innerRadius={58} outerRadius={82} paddingAngle={3} stroke="none">
                      {verdicts.map((v) => <Cell key={v.name} fill={v.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                  <div>
                    <div className="text-2xl font-semibold">{c.total || 0}</div>
                    <div className="text-xs text-[var(--muted)]">requests</div>
                  </div>
                </div>
              </div>
              <div className="flex justify-center gap-4 text-xs text-[var(--muted)]">
                {verdicts.map((v) => <span key={v.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: v.color }} />{v.name}</span>)}
              </div>
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            <Card className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold">Threats by type</h2>
                  <p className="text-xs text-[var(--muted)]">decided attack family</p>
                </div>
                <button onClick={() => dispatch({ type: 'SET_PAGE', page: 'lab' })} className="flex items-center gap-1 text-xs text-[var(--accent)]">Lab <ArrowUpRight size={13} /></button>
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={types} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={90} tick={{ fontSize: 11, fill: 'var(--muted)' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 12 }} />
                    <Bar dataKey="value" fill="var(--accent)" radius={[0, 6, 6, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="text-sm font-semibold">Pipeline health</h2>
              <p className="text-xs text-[var(--muted)]">each stage answers independently</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {Object.entries(stats.health || {}).map(([name, ok]) => (
                  <div key={name} className="flex items-center gap-2 rounded-xl bg-[var(--surface-2)] px-3 py-2 text-xs">
                    <span className={`h-2 w-2 rounded-full ${ok ? 'bg-[var(--allowed)]' : 'bg-[var(--blocked)]'}`} />
                    {name.replace('_', ' ')}
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl border border-[var(--line)] p-3 text-xs text-[var(--muted)]">
                Agent weights: anomaly {stats.agents?.weights?.anomaly?.toFixed(2) ?? '—'} · payload {stats.agents?.weights?.payload?.toFixed(2) ?? '—'} · behaviour {stats.agents?.weights?.behavior?.toFixed(2) ?? '—'}
              </div>
            </Card>
          </div>

          <Card className="mt-4 overflow-hidden">
            <div className="flex items-center justify-between p-5 pb-3">
              <div>
                <h2 className="text-sm font-semibold">Recent decisions</h2>
                <p className="text-xs text-[var(--muted)]">click a row to inspect the explanation</p>
              </div>
              <span className="text-xs text-[var(--muted)]">{stats.recent?.length || 0} shown</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-y border-[var(--line)] text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <th className="px-5 py-2.5 font-medium">Time</th>
                    <th className="px-5 py-2.5 font-medium">Verdict</th>
                    <th className="px-5 py-2.5 font-medium">Score</th>
                    <th className="px-5 py-2.5 font-medium">Request</th>
                    <th className="px-5 py-2.5 font-medium">Type</th>
                    <th className="px-5 py-2.5 font-medium">Route</th>
                  </tr>
                </thead>
                <tbody>
                  {(stats.recent || []).map((r) => (
                    <motion.tr key={r.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="border-b border-[var(--line)] last:border-0 hover:bg-[var(--surface-2)]">
                      <td className="px-5 py-3 text-xs text-[var(--muted)]">{new Date(r.ts * 1000).toLocaleTimeString()}</td>
                      <td className="px-5 py-3"><Badge tone={tone(r.verdict)}>{r.verdict}</Badge></td>
                      <td className="px-5 py-3 text-xs">{r.score == null ? 'n/a' : r.score.toFixed(2)}</td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs">{r.method} {r.path}</td>
                      <td className="px-5 py-3 text-xs text-[var(--muted)]">{r.attack_type}</td>
                      <td className="px-5 py-3 text-xs text-[var(--muted)]">{r.route}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </AppShell>
  )
}