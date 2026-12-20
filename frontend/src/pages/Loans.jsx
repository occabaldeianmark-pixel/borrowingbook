import { useEffect, useState } from 'react'
import { api, withQuery } from '../api.js'
import { useAuth } from '../auth.jsx'
import Notice from '../components/Notice.jsx'
import Pagination from '../components/Pagination.jsx'

const statuses = ['pending', 'borrowed', 'overdue', 'returned', 'cancelled']

function day(value) {
  return value ? String(value).slice(0, 10) : '—'
}

export default function Loans() {
  const { user } = useAuth()
  const isMember = user.role === 'member'
  const isLibrarian = user.role === 'librarian'

  const [loans, setLoans] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  async function load() {
    try {
      const data = await api.get(withQuery('loans.php', { status, search: query, page }))
      setLoans(data.loans)
      setPagination(data.pagination)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [status, query, page])

  async function act(request, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return
    setError('')
    setMessage('')
    try {
      const data = await request()
      setMessage(data.message)
    } catch (err) {
      setError(err.message)
    } finally {
      await load()
    }
  }

  const setLoanStatus = (loan, to) => api.put(`loans.php?id=${loan.loan_id}`, { status: to })

  return (
    <section>
      <h1>{isMember ? 'My Loans' : 'Loans'}</h1>
      <p className="muted">Late fine: PHP 5.00 per book for each day after the due date.</p>

      <div className="filters">
        <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} aria-label="Status">
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        {!isMember && (
          <input type="search" placeholder="Search member name, email or loan #" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search loans" />
        )}
      </div>

      <Notice message={error} kind="error" onClose={() => setError('')} />
      <Notice message={message} kind="ok" onClose={() => setMessage('')} />

      {loading ? (
        <p className="page-loading">Loading loans…</p>
      ) : loans.length === 0 ? (
        <p className="empty">No loans found.</p>
      ) : (
        <div className="stack">
          {loans.map((loan) => (
            <article key={loan.loan_id} className="card loan">
              <div className="loan-head">
                <h3>Loan #{loan.loan_id}</h3>
                <span className={`badge badge-${loan.overdue ? 'overdue' : loan.status}`}>
                  {loan.overdue ? 'overdue' : loan.status}
                </span>
              </div>

              {!isMember && (
                <p className="muted">{loan.member_name} · {loan.member_email}</p>
              )}

              <ul className="loan-books">
                {loan.items.map((item) => (
                  <li key={item.book_id}>{item.title}</li>
                ))}
              </ul>

              <dl className="loan-dates">
                <div><dt>Requested</dt><dd>{day(loan.created_at)}</dd></div>
                <div><dt>Handed over</dt><dd>{day(loan.borrowed_at)}</dd></div>
                <div><dt>Due</dt><dd>{day(loan.due_date)}</dd></div>
                <div><dt>Returned</dt><dd>{day(loan.returned_at)}</dd></div>
              </dl>

              {Number(loan.fine) > 0 && (
                <p className="fine">
                  {loan.status === 'borrowed' ? `Fine so far (${loan.days_late} days late)` : 'Late fine'}: PHP {Number(loan.fine).toFixed(2)}
                </p>
              )}
              {loan.status === 'pending' && isMember && (
                <p className="muted small">Please pick up your books at the library desk.</p>
              )}

              <div className="loan-actions">
                {isLibrarian && loan.status === 'pending' && (
                  <button type="button" className="btn btn-primary" onClick={() => act(() => setLoanStatus(loan, 'borrowed'))}>
                    Hand over
                  </button>
                )}
                {isLibrarian && loan.status === 'borrowed' && (
                  <button type="button" className="btn btn-primary" onClick={() => act(() => setLoanStatus(loan, 'returned'), `Mark loan #${loan.loan_id} as returned?`)}>
                    Mark returned
                  </button>
                )}
                {isLibrarian && loan.status === 'pending' && (
                  <button type="button" className="btn btn-ghost" onClick={() => act(() => setLoanStatus(loan, 'cancelled'), `Cancel loan #${loan.loan_id}?`)}>
                    Cancel
                  </button>
                )}
                {isMember && loan.status === 'pending' && (
                  <button type="button" className="btn btn-ghost" onClick={() => act(() => api.del(`loans.php?id=${loan.loan_id}`), `Cancel loan #${loan.loan_id}?`)}>
                    Cancel loan
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Pagination pagination={pagination} onPage={setPage} />
    </section>
  )
}
