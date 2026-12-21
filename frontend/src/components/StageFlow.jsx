import { motion } from 'framer-motion'

export default function StageFlow({ rec }) {
  const t = rec.timings || {}
  const rejected = rec.route === 'rate_limit' ? 1 : rec.route === 'fast' ? 2 : rec.verdict === 'BLOCK' ? 4 : 5
  const stages = [
    ['Gateway', 'forwarded'],
    ['Rate limiter', 'within limit'],
    ['Fast filter', `${t.fast_filter ?? '—'} ms`],
    ['Agents', `${t.agents ?? '—'} ms`],
    ['Decision', `${t.aggregation ?? '—'} ms`],
    [rec.verdict === 'BLOCK' ? 'Blocked' : 'Upstream', rec.verdict],
  ]

  return (
    <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between text-[11px] text-[var(--muted)]">
        <span>Request journey</span>
        <span>{rec.route}</span>
      </div>
      <div className="relative mt-4 flex items-start justify-between gap-1">
        <div className="absolute left-2 right-2 top-3 h-px bg-[var(--line)]" />
        <motion.div className="absolute left-2 top-3 h-px bg-[var(--accent)]" initial={{ width: 0 }}
          animate={{ width: `${(rejected / (stages.length - 1)) * 96}%` }} transition={{ duration: 0.7 }} />
        {stages.map(([name, hint], i) => {
          const done = i <= rejected
          const stop = i === rejected && rec.verdict === 'BLOCK'
          return (
            <div key={name} className="relative z-10 flex w-16 flex-col items-center text-center">
              <div className={`grid h-6 w-6 place-items-center rounded-full text-[10px] ${stop ? 'bg-[var(--blocked)] text-white' : done ? 'bg-[var(--accent)] text-white' : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)]'}`}>
                {i + 1}
              </div>
              <div className="mt-1 text-[10px] leading-tight">{name}</div>
              <div className="text-[9px] text-[var(--muted)]">{hint}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}