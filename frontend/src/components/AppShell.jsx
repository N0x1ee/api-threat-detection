import { useContext } from 'react'
import { motion } from 'framer-motion'
import { Activity, FlaskConical, History, Users, Settings, LogOut, Moon, Sun, Send } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import Brand from './Brand'

const links = [
  ['overview', 'Overview', Activity],
  ['lab', 'Lab', FlaskConical],
  ['requests', 'Requests', Send],
  ['runs', 'Runs', History],
  ['users', 'Users', Users],
]

export default function AppShell({ title, subtitle, actions, children }) {
  const { state, dispatch } = useContext(AppContext)

  async function logout() {
    await api('/logout', { method: 'POST', csrf: state.csrf })
    dispatch({ type: 'LOGOUT' })
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      <aside className="sticky top-0 hidden h-screen w-64 flex-col border-r border-[var(--line)] bg-[var(--surface)] px-4 py-5 lg:flex">
        <Brand />

        <nav className="mt-10 space-y-1">
          {links.filter(([key]) => key !== 'users' || state.user?.role === 'admin').map(([key, label, Icon]) => (
            <button
              key={key}
              onClick={() => dispatch({ type: 'SET_PAGE', page: key })}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                state.page === key
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--ink)]'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-[var(--line)] p-3">
            <div className="flex items-center gap-2 text-xs text-[var(--muted)]">
              <span className="h-2 w-2 rounded-full bg-[var(--allowed)]" />
              Pipeline online
            </div>
            <div className="mt-2 text-xs text-[var(--muted)]">Fast filter + 3 agents</div>
          </div>
          <div className="flex items-center justify-between rounded-xl bg-[var(--surface-2)] p-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-medium">{state.user?.name}</div>
              <div className="text-[11px] text-[var(--muted)]">{state.user?.role}</div>
            </div>
            <button onClick={logout} title="Sign out" className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-black/5">
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--bg)]/85 px-5 py-4 backdrop-blur">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">{title}</h1>
            {subtitle && <p className="text-xs text-[var(--muted)]">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-2">
            {actions}
            <button
              onClick={() => dispatch({ type: 'SET_THEME', theme: state.theme === 'dark' ? 'light' : 'dark' })}
              className="rounded-xl border border-[var(--line)] p-2 text-[var(--muted)] hover:bg-[var(--surface-2)]"
              title="Toggle theme"
            >
              {state.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
            <button onClick={() => dispatch({ type: 'SET_PAGE', page: 'settings' })} title="Settings" className="rounded-xl border border-[var(--line)] p-2 text-[var(--muted)] hover:bg-[var(--surface-2)]">
              <Settings size={16} />
            </button>
          </div>
        </header>

        <motion.main initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}
          className="mx-auto max-w-7xl px-5 py-7">
          {children}
        </motion.main>
      </div>
    </div>
  )
}