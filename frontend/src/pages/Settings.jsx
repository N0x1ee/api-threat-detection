import { useContext, useState } from 'react'
import AppShell from '../components/AppShell'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import { Button, Card } from '../components/ui'

export default function Settings() {
  const { state, dispatch } = useContext(AppContext)
  const [msg, setMsg] = useState('')

  async function resetDemo() {
    if (!window.confirm('Clear all decisions and reset agent weights?')) return
    try {
      await api('/api/reset', { method: 'POST', csrf: state.csrf })
      setMsg('Demo data cleared.')
    } catch (e) { setMsg(e.message) }
  }

  return (
    <AppShell title="Settings" subtitle="Local demo configuration">
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Appearance</h2>
          <p className="mt-1 text-xs text-[var(--muted)]">The theme is stored in this browser.</p>
          <Button variant="outline" className="mt-4" onClick={() => dispatch({ type: 'SET_THEME', theme: state.theme === 'dark' ? 'light' : 'dark' })}>
            Switch to {state.theme === 'dark' ? 'light' : 'dark'} mode
          </Button>
        </Card>
        <Card className="p-5">
          <h2 className="text-sm font-semibold">Account</h2>
          <div className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between border-b border-[var(--line)] pb-2"><span className="text-[var(--muted)]">User</span><span>{state.user?.name}</span></div>
            <div className="flex justify-between border-b border-[var(--line)] pb-2"><span className="text-[var(--muted)]">Role</span><span>{state.user?.role}</span></div>
            <div className="flex justify-between"><span className="text-[var(--muted)]">Session</span><span>server-side</span></div>
          </div>
        </Card>
        {state.user?.role === 'admin' && (
          <Card className="p-5 md:col-span-2">
            <h2 className="text-sm font-semibold">Demo data</h2>
            <p className="mt-1 text-xs text-[var(--muted)]">Clear decisions, reviews, and reset the adaptive agent weights.</p>
            <Button variant="outline" className="mt-4" onClick={resetDemo}>Reset demo</Button>
            {msg && <p className="mt-2 text-xs text-[var(--muted)]">{msg}</p>}
          </Card>
        )}
      </div>
    </AppShell>
  )
}