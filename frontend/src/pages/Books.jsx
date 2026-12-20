import { useEffect, useState } from 'react'
import { api, withQuery } from '../api.js'
import { useAuth } from '../auth.jsx'
import Cover from '../components/Cover.jsx'
import Notice from '../components/Notice.jsx'
import Pagination from '../components/Pagination.jsx'

export default function Books() {
  const { user } = useAuth()
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)

  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [onlyAvailable, setOnlyAvailable] = useState(false)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  // Wait until the user stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  async function load() {
    setLoading(true)
    setError('')
    try {
      const data = await api.get(
        withQuery('books.php', { search: query, category, available: onlyAvailable, page })
      )
      setBooks(data.books)
      setCategories(data.categories)
      setPagination(data.pagination)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [query, category, onlyAvailable, page])

  async function addToBasket(book) {
    setMessage('')
    setError('')
    try {
      const data = await api.post('basket.php', { book_id: book.book_id })
      setMessage(`"${book.title}": ${data.message}`)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h1>Books</h1>
      <p className="muted">
        {pagination ? `${pagination.total_books} books found` : 'Browse the library catalogue.'}
      </p>

      <div className="filters">
        <input
          type="search"
          placeholder="Search title, author or ISBN"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search books"
        />

        <select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1) }} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>

        <label className="check">
          <input type="checkbox" checked={onlyAvailable} onChange={(e) => { setOnlyAvailable(e.target.checked); setPage(1) }} />
          Available only
        </label>
      </div>

      <Notice message={error} kind="error" onClose={() => setError('')} />
      <Notice message={message} kind="ok" onClose={() => setMessage('')} />

      {loading ? (
        <p className="page-loading">Loading books…</p>
      ) : books.length === 0 ? (
        <p className="empty">No books match your search.</p>
      ) : (
        <div className="grid">
          {books.map((book) => {
            const out = Number(book.copies_available) < 1
            return (
              <article key={book.book_id} className="card book">
                <Cover book={book} />
                <div className="book-body">
                  <span className="chip">{book.category}</span>
                  <h3>{book.title}</h3>
                  <p className="muted">{book.author}</p>
                  <p className={out ? 'stock stock-out' : 'stock stock-ok'}>
                    {out ? 'All copies are out' : `${book.copies_available} of ${book.copies_total} available`}
                  </p>
                  {book.status === 'inactive' && <span className="badge badge-grey">Hidden from members</span>}

                  {user.role === 'member' && (
                    <button type="button" className="btn btn-primary btn-block" disabled={out} onClick={() => addToBasket(book)}>
                      {out ? 'Unavailable' : 'Add to basket'}
                    </button>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <Pagination pagination={pagination} onPage={setPage} />
    </section>
  )
}
