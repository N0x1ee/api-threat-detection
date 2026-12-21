import { ShieldCheck } from 'lucide-react'

export default function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent)] text-white">
        <ShieldCheck size={18} strokeWidth={2} />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-tight">AI Threat Detection</div>
          <div className="text-[11px] text-[var(--muted)]">API security console</div>
        </div>
      )}
    </div>
  )
}