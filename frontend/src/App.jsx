import { useContext, useEffect } from 'react'
import { AppContext } from './context/AppContext'
import { api } from './lib/api'
import Landing from './pages/Landing'
import Login from './pages/Login'
import Overview from './pages/Overview'
import Lab from './pages/Lab'
import Requests from './pages/Requests'
import Runs from './pages/Runs'
import Users from './pages/Users'
import Settings from './pages/Settings'

export default function App() {
  const { state } = useContext(AppContext)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark')
  }, [state.theme])

  useEffect(() => {
    if (state.user) return
    api('/api/me').then((m) => {
      dispatch({ type: 'SET_USER', user: { name: m.user, role: m.role }, csrf: m.csrf })
    }).catch(() => {})
  }, [])

  if (state.page === 'landing') return <Landing />
  if (state.page === 'login') return <Login />
  if (!state.user) return <Login />
  if (state.page === 'lab') return <Lab />
  if (state.page === 'requests') return <Requests />
  if (state.page === 'runs') return <Runs />
  if (state.page === 'users') return <Users />
  if (state.page === 'settings') return <Settings />
  return <Overview />
}