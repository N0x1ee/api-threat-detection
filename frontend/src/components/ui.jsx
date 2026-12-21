export function Button({ variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-[var(--accent)] text-white hover:opacity-90',
    outline: 'border border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-2)]',
    ghost: 'text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]',
  }
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Card({ className = '', children, ...props }) {
  return (
    <div className={`rounded-2xl border border-[var(--line)] bg-[var(--surface)] ${className}`} {...props}>
      {children}
    </div>
  )
}

export function Input({ className = '', ...props }) {
  return (
    <input
      className={`w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)] ${className}`}
      {...props}
    />
  )
}

export function Badge({ children, tone = 'neutral' }) {
  const tones = {
    neutral: 'bg-[var(--surface-2)] text-[var(--muted)]',
    allow: 'bg-[var(--accent-soft)] text-[var(--allowed)]',
    flag: 'bg-amber-100 text-[var(--flagged)] dark:bg-amber-950/40',
    block: 'bg-red-100 text-[var(--blocked)] dark:bg-red-950/40',
  }
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>
}