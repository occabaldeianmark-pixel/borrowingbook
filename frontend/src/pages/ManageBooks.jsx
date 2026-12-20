import { useEffect, useRef, useState } from 'react'
import { api, withQuery } from '../api.js'
import Cover from '../components/Cover.jsx'
import Notice from '../components/Notice.jsx'
import Pagination from '../components/Pagination.jsx'

const empty = {
  title: '', author: '', category: '', isbn: '', description: '',
  copies_total: 1, photo: '', status: 'active',
}

export default function ManageBooks() {
  const [form, setForm] = useState(empty)
  const [editingId, setEditingId] = useState(null)
  const [books, setBooks] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState(null)
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const formRef = useRef(null)

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search); setPage(1) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  async function load() {
    try {
      const data = await api.get(withQuery('books.php', { search: query, page }))
      setBooks(data.books)
      setCategories(data.categories)
      setPagination(data.pagination)
    } catch (err) {
      setError(err.message)
    }
  }

  useEffect(() => {
    load()
  }, [query, page])

  function change(e) {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  function reset() {
    setForm(empty)
    setEditingId(null)
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setMessage('')
    const body = { ...form, copies_total: Number(form.copies_total) }
    try {
      const data = editingId
        ? await api.put(`books.php?id=${editingId}`, body)
        : await api.post('books.php', body)
      setMessage(data.message)
      reset()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  function edit(book) {
    setEditingId(book.book_id)
    setForm({
      title: book.title,
      author: book.author,
      category: book.category,
      isbn: book.isbn || '',
      description: book.description || '',
      copies_total: book.copies_total,
      photo: book.photo || '',
      status: book.status,
    })
    setMessage('')
    setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  async function remove(book) {
    if (!window.confirm(`Delete "${book.title}"?`)) return
    setError('')
    setMessage('')
    try {
      const data = await api.del(`books.php?id=${book.book_id}`)
      setMessage(data.message)
      if (editingId === book.book_id) reset()
      await load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section>
      <h1>Manage Books</h1>
      <p className="muted">Add books, update copies, or hide a book from members.</p>

      <Notice message={error} kind="error" onClose={() => setError('')} />
      <Notice message={message} kind="ok" onClose={() => setMessage('')} />

      <form ref={formRef} onSubmit={submit} className="card form form-grid">
        <h2 className="span-2">{editingId ? 'Edit book' : 'Add a book'}</h2>

        <label>Title<input name="title" value={form.title} onChange={change} maxLength={150} required /></label>
        <label>Author<input name="author" value={form.author} onChange={change} maxLength={100} required /></label>

        <label>
          Category
          <input name="category" value={form.category} onChange={change} maxLength={50} list="category-list" placeholder="General" />
          <datalist id="category-list">
            {categories.map((c) => <option key={c} value={c} />)}
          </datalist>
        </label>
        <label>ISBN (optional)<input name="isbn" value={form.isbn} onChange={change} maxLength={20} /></label>

        <label>Total copies<input type="number" name="copies_total" min="1" max="1000" value={form.copies_total} onChange={change} required /></label>
        <label>Cover photo link (optional)<input name="photo" value={form.photo} onChange={change} placeholder="https://…" maxLength={255} /></label>

        <label className="span-2">Description (optional)<textarea name="description" rows={3} value={form.description} onChange={change} maxLength={1000} /></label>

        {editingId && (
          <label>
            Status
            <select name="status" value={form.status} onChange={change}>
              <option value="active">Active (members can see it)</option>
              <option value="inactive">Hidden from members</option>
            </select>
          </label>
        )}

        <div className="span-2 form-actions">
          <button type="submit" className="btn btn-primary">{editingId ? 'Save changes' : 'Add book'}</button>
          {editingId && <button type="button" className="btn btn-ghost" onClick={reset}>Cancel editing</button>}
        </div>
      </form>

      <h2 className="section-title">All books</h2>
      <div className="filters">
        <input type="search" placeholder="Search title, author or ISBN" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search books" />
      </div>

      <div className="stack">
        {books.map((book) => (
          <article key={book.book_id} className="card row-card">
            <Cover book={book} small />
            <div className="row-main">
              <h3>{book.title}</h3>
              <p className="muted">{book.author} · {book.category}</p>
              <p>{book.copies_available} of {book.copies_total} copies available</p>
              {book.status === 'inactive' && <span className="badge badge-grey">Hidden</span>}
            </div>
            <div className="row-actions">
              <button type="button" className="btn btn-ghost" onClick={() => edit(book)}>Edit</button>
              <button type="button" className="btn btn-danger" onClick={() => remove(book)}>Delete</button>
            </div>
          </article>
        ))}
        {books.length === 0 && <p className="empty">No books found.</p>}
      </div>

      <Pagination pagination={pagination} onPage={setPage} />
    </section>
  )
}
