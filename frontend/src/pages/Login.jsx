import { useContext, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import Brand from '../components/Brand'
import { Button, Input } from '../components/ui'

export default function Login() {
  const { state, dispatch } = useContext(AppContext)
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      const me = await api('/login', { method: 'POST', body: { username: u, password: p } })
      const session = await api('/api/me')
      dispatch({ type: 'SET_USER', user: { name: me.user, role: me.role }, csrf: session.csrf })
    } catch (x) {
      setErr(x.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-[var(--bg)] text-[var(--ink)] lg:grid-cols-2">
      <section className="relative hidden overflow-hidden border-r border-[var(--line)] p-10 lg:flex lg:flex-col">
        <div className="pointer-events-none absolute inset-0 paper" />
        <div className="pointer-events-none absolute -left-20 top-1/3 h-80 w-80 rounded-full bg-[var(--accent)] opacity-[0.09] blur-3xl" />
        <div className="relative z-10">
          <Brand />
        </div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
          className="relative z-10 my-auto max-w-lg">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-xs text-[var(--muted)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--allowed)]" />
            Local demo console
          </div>
          <h1 className="font-display text-5xl leading-none">Look closer at every request.</h1>
          <p className="mt-5 text-sm leading-relaxed text-[var(--muted)]">
            Sign in to inspect live traffic, review flagged requests, and see exactly which
            stage made the decision.
          </p>
          <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--line)] pt-6 text-sm">
            <div><div className="text-lg font-semibold">3</div><div className="text-xs text-[var(--muted)]">agents</div></div>
            <div><div className="text-lg font-semibold">17</div><div className="text-xs text-[var(--muted)]">features</div></div>
            <div><div className="text-lg font-semibold">&lt;1 ms</div><div className="text-xs text-[var(--muted)]">filter</div></div>
          </div>
        </motion.div>
        <div className="relative z-10 text-xs text-[var(--muted)]">Flask · SQLite · React</div>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <motion.form onSubmit={submit} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
          className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <div className="mb-6 grid h-11 w-11 place-items-center rounded-2xl bg-[var(--surface-2)] text-[var(--accent)]">
            <LockKeyhole size={18} />
          </div>
          <h2 className="font-display text-3xl">Sign in</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Use your analyst or administrator account.</p>

          <label className="mt-6 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Username</label>
          <Input value={u} onChange={(e) => setU(e.target.value)} className="mt-2" autoFocus />

          <label className="mt-4 block text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Password</label>
          <Input type="password" value={p} onChange={(e) => setP(e.target.value)} className="mt-2" />

          {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-[var(--blocked)] dark:bg-red-950/30">{err}</p>}

          <Button type="submit" disabled={loading} className="mt-6 w-full py-3">
            {loading ? 'Signing in...' : 'Sign in'} {!loading && <ArrowRight size={15} />}
          </Button>

          <Button type="button" variant="ghost" onClick={() => dispatch({ type: 'SET_PAGE', page: 'landing' })} className="mt-2 w-full">
            <ArrowLeft size={15} /> Back to home
          </Button>

          <div className="mt-8 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3 text-xs text-[var(--muted)]">
            Sessions are server-side, cookies are HttpOnly, and failed logins are rate-limited.
          </div>
        </motion.form>
      </section>
    </div>
  )
}