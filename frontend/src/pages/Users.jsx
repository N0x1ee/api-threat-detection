import { useContext, useEffect, useState } from 'react'
import { KeyRound, UserPlus } from 'lucide-react'
import { AppContext } from '../context/AppContext'
import { api } from '../lib/api'
import AppShell from '../components/AppShell'
import { Badge, Button, Card, Input } from '../components/ui'

export default function Users() {
  const { state } = useContext(AppContext)
  const [users, setUsers] = useState([])
  const [form, setForm] = useState({ username: '', password: '', role: 'analyst' })
  const [msg, setMsg] = useState('')

  async function load() {
    const data = await api('/api/users', { csrf: state.csrf })
    setUsers(data.users || [])
  }

  useEffect(() => { load().catch((e) => setMsg(e.message)) }, [state.csrf])

  async function create(e) {
    e.preventDefault()
    setMsg('')
    try {
      await api('/api/users', { method: 'POST', body: form, csrf: state.csrf })
      setForm({ username: '', password: '', role: 'analyst' })
      await load()
    } catch (x) { setMsg(x.message) }
  }

  async function update(username, body) {
    try {
      await api(`/api/users/${username}`, { method: 'PATCH', body, csrf: state.csrf })
      await load()
    } catch (x) { setMsg(x.message) }
  }

  async function resetPassword(username) {
    const password = window.prompt(`New password for ${username}`)
    if (!password) return
    try {
      await api(`/api/users/${username}/reset-password`, { method: 'POST', body: { password }, csrf: state.csrf })
      setMsg(`Password reset for ${username}`)
    } catch (x) { setMsg(x.message) }
  }

  return (
    <AppShell title="Users" subtitle="Administrator accounts and roles">
      {msg && <p className="mb-4 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-sm text-[var(--muted)]">{msg}</p>}

      <Card className="p-5">
        <div className="flex items-center gap-2">
          <UserPlus size={16} className="text-[var(--accent)]" />
          <h2 className="text-sm font-semibold">Create account</h2>
        </div>
        <form onSubmit={create} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_150px_auto]">
          <Input placeholder="Username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <Input placeholder="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm">
            <option value="analyst">analyst</option>
            <option value="admin">admin</option>
          </select>
          <Button type="submit">Create</Button>
        </form>
      </Card>

      <Card className="mt-4 overflow-hidden">
        <div className="flex items-center justify-between p-5 pb-3">
          <h2 className="text-sm font-semibold">Accounts</h2>
          <span className="text-xs text-[var(--muted)]">{users.length} total</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-[var(--line)] text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <th className="px-5 py-2.5 font-medium">Username</th>
                <th className="px-5 py-2.5 font-medium">Role</th>
                <th className="px-5 py-2.5 font-medium">Status</th>
                <th className="px-5 py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.username} className="border-b border-[var(--line)] last:border-0">
                  <td className="px-5 py-3">{u.username}</td>
                  <td className="px-5 py-3">
                    <select value={u.role} onChange={(e) => update(u.username, { role: e.target.value })} className="rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-xs">
                      <option value="analyst">analyst</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="px-5 py-3">
                    <Badge tone={u.active ? 'allow' : 'neutral'}>{u.active ? 'active' : 'disabled'}</Badge>
                  </td>
                  <td className="space-x-3 px-5 py-3 text-right">
                    <button onClick={() => resetPassword(u.username)} className="inline-flex items-center gap-1 text-xs text-[var(--accent)]"><KeyRound size={13} /> Reset</button>
                    <button onClick={() => update(u.username, { active: !u.active })} className="text-xs text-[var(--muted)] hover:text-[var(--ink)]">
                      {u.active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </AppShell>
  )
}