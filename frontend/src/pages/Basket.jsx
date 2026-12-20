import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api.js'
import Cover from '../components/Cover.jsx'
import Notice from '../components/Notice.jsx'

export default function Basket() {
  const [items, setItems] = useState([])
  const [limit, setLimit] = useState(5)
  const [selected, setSelected] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function load() {
    try {
      const data = await api.get('basket.php')
      setItems(data.items)
      setLimit(data.limit)
      // Forget ticks for items that are gone
      setSelected((prev) => prev.filter((id) => data.items.some((i) => i.basket_item_id === id)))
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function toggle(id) {
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  }

  async function changeDays(item, days) {
    setError('')
    try {
      await api.put(`basket.php?id=${item.basket_item_id}`, { loan_days: Number(days) })
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  async function remove(item) {
    setError('')
    setMessage('')
    try {
      await api.del(`basket.php?id=${item.basket_item_id}`)
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  // ids = a list of basket item ids, or null to borrow everything
  async function borrow(ids) {
    setError('')
    setMessage('')
    try {
      const data = await api.post('loans.php', { basket_item_ids: ids })
      setMessage(data.message)
      setSelected([])
    } catch (err) {
      setError(err.message)
    } finally {
      await load()
    }
  }

  if (loading) return <p className="page-loading">Loading your basket…</p>

  return (
    <section>
      <h1>My Basket</h1>
      <p className="muted">You can hold up to {limit} books at once.</p>

      <Notice message={error} kind="error" onClose={() => setError('')} />
      <Notice message={message} kind="ok" onClose={() => setMessage('')} />
      {message && <p><Link to="/loans">See my loans →</Link></p>}

      {items.length === 0 ? (
        <p className="empty">Your basket is empty. <Link to="/books">Browse books</Link></p>
      ) : (
        <>
          <div className="stack">
            {items.map((item) => {
              const gone = item.status !== 'active' || Number(item.copies_available) < 1
              return (
                <article key={item.basket_item_id} className="card row-card">
                  <Cover book={item} small />
                  <div className="row-main">
                    <label className="check">
                      <input type="checkbox" checked={selected.includes(item.basket_item_id)} onChange={() => toggle(item.basket_item_id)} />
                      Select
                    </label>
                    <h3>{item.title}</h3>
                    <p className="muted">{item.author}</p>
                    {gone && <p className="stock stock-out">No copies available right now</p>}

                    <label className="inline">
                      Loan period
                      <select value={item.loan_days} onChange={(e) => changeDays(item, e.target.value)}>
                        <option value={7}>7 days</option>
                        <option value={14}>14 days</option>
                      </select>
                    </label>
                  </div>

                  <div className="row-actions">
                    <button type="button" className="btn btn-primary" disabled={gone} onClick={() => borrow([item.basket_item_id])}>
                      Borrow this book
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => remove(item)}>
                      Remove
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="actions-bar">
            <strong>{items.length} in basket</strong>
            <button type="button" className="btn btn-primary" disabled={selected.length === 0} onClick={() => borrow(selected)}>
              Borrow selected ({selected.length})
            </button>
            <button type="button" className="btn btn-dark" onClick={() => borrow(null)}>
              Borrow all
            </button>
          </div>
        </>
      )}
    </section>
  )
}
