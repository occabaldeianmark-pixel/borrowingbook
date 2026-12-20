import { useState } from 'react'

// Book cover: the photo if there is one, otherwise a coloured block with the first letters
export default function Cover({ book, small = false }) {
  const [broken, setBroken] = useState(false)
  const hue = (Number(book.book_id) * 47) % 360
  const initials = book.title
    .split(' ')
    .filter((w) => /^[A-Za-z0-9]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')

  if (book.photo && !broken) {
    return (
      <img
        className={small ? 'cover cover-small' : 'cover'}
        src={book.photo}
        alt={`Cover of ${book.title}`}
        loading="lazy"
        onError={() => setBroken(true)}
      />
    )
  }

  return (
    <div
      className={small ? 'cover cover-small cover-fallback' : 'cover cover-fallback'}
      style={{ background: `linear-gradient(145deg, hsl(${hue} 38% 34%), hsl(${hue} 42% 22%))` }}
      aria-hidden="true"
    >
      <span>{initials || '?'}</span>
    </div>
  )
}
