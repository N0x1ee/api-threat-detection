import { motion } from 'framer-motion'

const nodes = [
  { x: 54, y: 112, label: 'Client' },
  { x: 158, y: 112, label: 'Gateway' },
  { x: 272, y: 112, label: 'Fast filter' },
  { x: 392, y: 112, label: '3 agents' },
  { x: 502, y: 112, label: 'Decision' },
]

function Packet({ color, delay, branch }) {
  const path = branch === 'allow'
    ? { cx: [54, 158, 272, 392, 502, 606], cy: [112, 112, 112, 112, 112, 54] }
    : { cx: [54, 158, 272, 392, 502, 606], cy: [112, 112, 112, 112, 112, 170] }

  return (
    <motion.circle
      r="5"
      fill={color}
      animate={path}
      transition={{ duration: 4.2, repeat: Infinity, delay, ease: 'easeInOut', times: [0, 0.2, 0.4, 0.62, 0.8, 1] }}
    />
  )
}

export default function PacketPreview() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold">Live request flow</div>
          <div className="text-xs text-[var(--muted)]">one request at a time, explained at every stage</div>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <span className="h-2 w-2 rounded-full bg-[var(--allowed)]" /> allowed
          <span className="ml-2 h-2 w-2 rounded-full bg-[var(--blocked)]" /> blocked
        </div>
      </div>

      <svg viewBox="0 0 660 220" className="w-full">
        <defs>
          <linearGradient id="flow" x1="0" x2="1">
            <stop offset="0%" stopColor="var(--line)" stopOpacity="0.2" />
            <stop offset="50%" stopColor="var(--accent)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--line)" stopOpacity="0.2" />
          </linearGradient>
        </defs>

        <path d="M54 112 H502" stroke="url(#flow)" strokeWidth="1.5" strokeDasharray="5 6" />
        <path d="M502 112 C550 112, 560 54, 606 54" stroke="var(--line)" strokeWidth="1.5" fill="none" strokeDasharray="4 5" />
        <path d="M502 112 C550 112, 560 170, 606 170" stroke="var(--line)" strokeWidth="1.5" fill="none" strokeDasharray="4 5" />

        {nodes.map((n) => (
          <g key={n.label}>
            <rect x={n.x - 40} y={n.y - 19} width="80" height="38" rx="12" fill="var(--surface-2)" stroke="var(--line)" />
            <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10" fill="var(--ink)">{n.label}</text>
          </g>
        ))}

        <g>
          <rect x="562" y="34" width="84" height="40" rx="12" fill="var(--accent-soft)" stroke="var(--accent)" />
          <text x="604" y="58" textAnchor="middle" fontSize="10" fill="var(--allowed)">Upstream</text>
        </g>
        <g>
          <rect x="562" y="150" width="84" height="40" rx="12" fill="var(--surface-2)" stroke="var(--blocked)" />
          <text x="604" y="174" textAnchor="middle" fontSize="10" fill="var(--blocked)">Blocked</text>
        </g>

        <Packet color="var(--allowed)" delay={0} branch="allow" />
        <Packet color="var(--blocked)" delay={1.6} branch="block" />
      </svg>

      <div className="grid grid-cols-3 gap-2 text-[11px] text-[var(--muted)]">
        <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">Fast filter clears most traffic</div>
        <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">Agents score suspicious requests</div>
        <div className="rounded-xl bg-[var(--surface-2)] px-3 py-2">Verdict is explained</div>
      </div>
    </div>
  )
}