import { useContext, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import { Badge, Button } from './ui'
import StageFlow from './StageFlow'

const tabs = ['Journey', 'Summary', 'Agents', 'Filter', 'Numbers', 'Timing', 'Expected']

function tone(verdict) {
  return verdict === 'BLOCK' ? 'block' : verdict === 'FLAG' ? 'flag' : 'allow'
}

function sourceLabel(source) {
  if (!source || source === 'synthetic') return 'Synthetic'
  if (source === 'srbh') return 'SR-BH 2020'
  if (source === 'seeds') return 'Payload seeds'
  if (source.startsWith('upload:')) return 'Upload · ' + source.slice(7)
  if (source.startsWith('srbh+')) return 'SR-BH + injection'
  return source
}

export default function RequestDrawer({ rec, onClose, defaultOutcome = 'malicious', onChanged }) {
  const { state } = useContext(AppContext)
  const [tab, setTab] = useState('Summary')
  const [review, setReview] = useState({ outcome: defaultOutcome, justification: '', corrected: '' })
  const [history, setHistory] = useState([])
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!rec?.id) return
    setTab('Summary')
    setMsg('')
    setReview({ outcome: defaultOutcome, justification: '', corrected: '' })
    api(`/api/decisions/${rec.id}/adjudications`, { csrf: state.csrf })
      .then((r) => setHistory(r.adjudications || []))
      .catch(() => setHistory([]))
  }, [rec?.id, defaultOutcome, state.csrf])

  if (!rec) return null

  async function saveReview(e) {
    e.preventDefault()
    setMsg('')
    try {
      await api(`/api/decisions/${rec.id}/adjudicate`, {
        method: 'POST',
        csrf: state.csrf,
        body: { outcome: review.outcome, justification: review.justification, corrected_verdict: review.corrected || null },
      })
      setMsg('Review saved')
      setHistory((await api(`/api/decisions/${rec.id}/adjudications`, { csrf: state.csrf })).adjudications || [])
      onChanged?.()
    } catch (x) { setMsg(x.message) }
  }

  const ex = rec.explanation || {}
  const agents = rec.agents || {}
  const known = rec.label === 0 || rec.label === 1
  const match = known ? (rec.label === 1) === (rec.verdict !== 'ALLOW') : null

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/25" onClick={onClose}>
      <motion.aside initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.22 }}
        onClick={(e) => e.stopPropagation()}
        className="h-full w-full max-w-xl overflow-y-auto border-l border-[var(--line)] bg-[var(--bg)] p-5 scrollbar-thin">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone={tone(rec.verdict)}>{rec.verdict}</Badge>
              <span className="text-xs text-[var(--muted)]">score {rec.score == null ? 'n/a' : rec.score.toFixed(2)}</span>
            </div>
            <h2 className="mt-2 text-sm font-semibold">{rec.method} {rec.path}</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">{sourceLabel(rec.source_dataset)} · {new Date(rec.ts * 1000).toLocaleTimeString()}</p>
          </div>
          <button onClick={onClose} className="rounded-lg border border-[var(--line)] p-1.5"><X size={16} /></button>
        </div>

        <div className="mt-4 flex flex-wrap gap-1">
          {tabs.map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded-full px-3 py-1.5 text-xs ${tab === t ? 'bg-[var(--accent)] text-white' : 'border border-[var(--line)] text-[var(--muted)]'}`}>
              {t}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-3 text-sm">
          {tab === 'Journey' && (
            <StageFlow rec={rec} />
          )}

          {tab === 'Summary' && (
            <>
              <p className="leading-relaxed text-[var(--muted)]">{ex.summary}</p>
              <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 font-mono text-xs break-all">{rec.method} {rec.path}{rec.payload ? `\n${rec.payload}` : ''}</div>
              {ex.evidence?.length > 0 && <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--muted)]">{ex.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>}
              <div className="text-xs text-[var(--muted)]"><b className="text-[var(--ink)]">Recommended action:</b> {ex.action || '—'}</div>
            </>
          )}

          {tab === 'Agents' && (
            <div className="space-y-2">
              {Object.keys(agents).length === 0 && <p className="text-xs text-[var(--muted)]">Fast filter cleared this request; no agent ran.</p>}
              {Object.entries(agents).map(([name, a]) => (
                <div key={name} className="rounded-xl border border-[var(--line)] p-3">
                  <div className="flex justify-between text-xs"><span className="font-medium capitalize">{name}</span><span>{a.model || ''}</span></div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs text-[var(--muted)]">
                    <div>score <b className="text-[var(--ink)]">{a.score?.toFixed(2)}</b></div>
                    <div>conf <b className="text-[var(--ink)]">{a.confidence?.toFixed(2)}</b></div>
                    <div>weight <b className="text-[var(--ink)]">{a.weight?.toFixed(2)}</b></div>
                  </div>
                  {a.reason && <p className="mt-2 text-xs text-[var(--muted)]">{a.reason}</p>}
                </div>
              ))}
            </div>
          )}

          {tab === 'Filter' && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Route</span><span>{rec.route}</span></div>
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Rules matched</span><span>{(rec.rule_ids || []).join(', ') || 'none'}</span></div>
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Rules version</span><span>{rec.rules_version || '—'}</span></div>
              <div className="flex justify-between py-2"><span className="text-[var(--muted)]">Cache hit</span><span>{rec.cache_hit ? 'yes' : 'no'}</span></div>
            </div>
          )}

          {tab === 'Numbers' && (
            <div className="space-y-3">
              {Object.entries(agents).map(([name, a]) => (
                <div key={name} className="rounded-xl border border-[var(--line)] p-3">
                  <div className="text-xs font-medium capitalize">{name}</div>
                  {a.detail?.top_features && (
                    <table className="mt-2 w-full text-xs">
                      <thead><tr className="text-left text-[var(--muted)]"><th>feature</th><th>value</th><th>z</th></tr></thead>
                      <tbody>{a.detail.top_features.map((f) => <tr key={f.feature}><td>{f.feature}</td><td>{f.value}</td><td>{f.z}</td></tr>)}</tbody>
                    </table>
                  )}
                  {a.detail?.tokens?.length > 0 && <p className="mt-2 text-xs text-[var(--muted)]">tokens: {a.detail.tokens.join(', ')}</p>}
                  {a.detail?.probs && <p className="mt-2 text-xs text-[var(--muted)]">{Object.entries(a.detail.probs).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>}
                  {!a.detail?.top_features && !a.detail?.tokens && !a.detail?.probs && <p className="mt-2 text-xs text-[var(--muted)]">No numeric detail exposed for this agent.</p>}
                </div>
              ))}
            </div>
          )}

          {tab === 'Timing' && (
            <div className="space-y-2 text-xs">
              {Object.entries(rec.timings || {}).filter(([k]) => k !== 'per_agent').map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">{k.replace('_', ' ')}</span><span>{v} ms</span></div>
              ))}
              {rec.timings?.per_agent && Object.entries(rec.timings.per_agent).map(([k, v]) => (
                <div key={k} className="flex justify-between py-1 pl-3 text-[var(--muted)]"><span>{k}</span><span>{v} ms</span></div>
              ))}
            </div>
          )}

          {tab === 'Expected' && (
            <div className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Dataset</span><span>{sourceLabel(rec.source_dataset)}</span></div>
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Expected</span><span>{rec.label === 1 ? 'attack' : rec.label === 0 ? 'normal' : 'unknown'} · {rec.expected_attack_type || '—'}</span></div>
              <div className="flex justify-between border-b border-[var(--line)] py-2"><span className="text-[var(--muted)]">Decided</span><span>{rec.verdict} · {rec.attack_type}</span></div>
              <div className="flex justify-between py-2"><span className="text-[var(--muted)]">Match</span><span style={{ color: match == null ? 'var(--muted)' : match ? 'var(--allowed)' : 'var(--blocked)' }}>{match == null ? '—' : match ? 'yes' : 'no'}</span></div>
            </div>
          )}
        </div>

        <form onSubmit={saveReview} className="mt-5 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
          <div className="text-xs font-semibold">Analyst review</div>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select value={review.outcome} onChange={(e) => setReview({ ...review, outcome: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-2 text-xs">
              <option value="malicious">Confirm attack</option>
              <option value="benign">Mark safe</option>
              <option value="undetermined">Not sure</option>
            </select>
            <select value={review.corrected} onChange={(e) => setReview({ ...review, corrected: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-2 text-xs">
              <option value="">Keep verdict</option>
              <option value="ALLOW">Correct to ALLOW</option>
              <option value="FLAG">Correct to FLAG</option>
              <option value="BLOCK">Correct to BLOCK</option>
            </select>
          </div>
          <textarea value={review.justification} onChange={(e) => setReview({ ...review, justification: e.target.value })}
            placeholder="Reason (required)" className="mt-2 min-h-16 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-2 text-xs" />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-[11px] text-[var(--muted)]">{msg || `${history.length} previous review(s)`}</span>
            <Button type="submit" className="px-3 py-1.5 text-xs">Save review</Button>
          </div>
        </form>
      </motion.aside>
    </div>
  )
}