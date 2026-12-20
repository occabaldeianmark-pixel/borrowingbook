import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../api.js'
import { useAuth } from '../auth.jsx'
import Notice from '../components/Notice.jsx'

// Sample accounts only fill in the email. The sample password is in README.md.
const demoAccounts = [
  { role: 'Admin', email: 'admin@example.com' },
  { role: 'Librarian', email: 'maria@example.com' },
  { role: 'Member', email: 'ana@example.com' },
  { role: 'Member (has an overdue book)', email: 'ben@example.com' },
]

export default function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'member' })
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function switchMode(next) {
    setMode(next)
    setError('')
    setInfo('')
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setInfo('')
    setBusy(true)

    try {
      if (mode === 'login') {
        await login(form.email, form.password)
        navigate('/books')
      } else {
        const data = await api.post('register.php', form)
        setInfo(data.message)
        setMode('login')
        setForm({ ...form, password: '' })
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="auth-wrap">
      <div className="card auth-card">
        <h1 className="auth-title">
          Libro<span>Link</span>
        </h1>
        <p className="muted center">Borrow books from your local library.</p>

        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'tab active' : 'tab'} onClick={() => switchMode('login')}>
            Log in
          </button>
          <button type="button" role="tab" aria-selected={mode === 'register'} className={mode === 'register' ? 'tab active' : 'tab'} onClick={() => switchMode('register')}>
            Create account
          </button>
        </div>

        <Notice message={error} kind="error" />
        <Notice message={info} kind="ok" />

        <form onSubmit={submit} className="form">
          {mode === 'register' && (
            <label>
              Full name
              <input name="full_name" value={form.full_name} onChange={change} maxLength={100} required />
            </label>
          )}

          <label>
            Email
            <input type="email" name="email" value={form.email} onChange={change} autoComplete="username" required />
          </label>

          <label>
            Password
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={change}
              minLength={mode === 'register' ? 8 : undefined}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>

          {mode === 'register' && (
            <label>
              I am a
              <select name="role" value={form.role} onChange={change}>
                <option value="member">Member (borrow books)</option>
                <option value="librarian">Librarian (needs admin approval)</option>
              </select>
            </label>
          )}

          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="demo">
            <h2>Sample accounts</h2>
            <p className="muted small">Tap one to fill in the email. The sample password is in README.md.</p>
            <ul>
              {demoAccounts.map((account) => (
                <li key={account.email}>
                  <div>
                    <strong>{account.role}</strong>
                    <span className="muted small">{account.email}</span>
                  </div>
                  <button type="button" className="btn btn-ghost" onClick={() => setForm({ ...form, email: account.email })}>
                    Use
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
