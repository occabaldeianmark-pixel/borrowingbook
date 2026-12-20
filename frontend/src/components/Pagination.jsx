export default function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.total_pages <= 1) return null
  const { current_page: page, total_pages: pages } = pagination

  return (
    <nav className="pagination" aria-label="Pages">
      <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
        ← Previous
      </button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="btn btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Next →
      </button>
    </nav>
  )
}
