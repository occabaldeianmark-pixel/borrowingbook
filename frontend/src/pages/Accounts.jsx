import { useEffect, useState } from 'react'
import { api, withQuery } from '../api.js'
import Notice from '../components/Notice.jsx'

export default function Accounts() {
  const [accounts, setAccounts] = useState([])
  const [role, setRole] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 300)
    return () => clearTimeout(timer)
  }, [search])

  async function load() {
    try {
      const data = await api.get(withQuery('accounts.php', { role, search: query }))
      setAccounts(data.accounts)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    load()
  }, [role, query])

  async function setStatus(account, status) {
    setError('')
    setMessage('')
    try {
      await api.put(`accounts.php?id=${account.user_id}`, { account_status: status })
      setMessage(`${account.full_name} is now ${status}.`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h1>Accounts</h1>
      

      <div className="filters">
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="">All roles</option>
          <option value="librarian">Librarians</option>
          <option value="member">Members</option>
          <option value="admin">Admin</option>
        </select>
        <input type="search" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search accounts" />
      </div>

      <Notice message={error} kind="error" onClose={() => setError('')} />
      <Notice message={message} kind="ok" onClose={() => setMessage('')} />

      <div className="stack">
        {accounts.map((account) => (
          <article key={account.user_id} className="card row-card">
            <div className="row-main">
              <h3>{account.full_name}</h3>
              <p className="muted">{account.email}</p>
              <p>
                <span className="chip">{account.role}</span>{' '}
                <span className={`badge badge-${account.account_status}`}>{account.account_status}</span>
              </p>
            </div>

            {account.role === 'librarian' && (
              <div className="row-actions">
                <button type="button" className="btn btn-primary" disabled={account.account_status === 'approved'} onClick={() => setStatus(account, 'approved')}>
                  Approve
                </button>
                <button type="button" className="btn btn-ghost" disabled={account.account_status === 'rejected'} onClick={() => setStatus(account, 'rejected')}>
                  Reject
                </button>
              </div>
            )}
          </article>
        ))}
        {accounts.length === 0 && <p className="empty">No accounts found.</p>}
      </div>
    </section>
  )
}
