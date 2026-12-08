import { BookOpen } from 'lucide-react'

/** Same subject always gets the same colour, so books are easy to tell apart without a picture. */
const hueOf = (text) => [...String(text)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 360, 7)

/**
 * The cover of a book: its own picture when one was added, otherwise a default cover made from the
 * subject, class and board.
 */
export default function BookCover({ book, size = 'card' }) {
  const hue = hueOf(book.subject)
  return (
    <div className={`wf-cover wf-cover--${size}`}>
      {book.thumbnail ? (
        <img src={book.thumbnail} alt={`Cover of ${book.title}`} loading="lazy" />
      ) : (
        <div className="wf-cover__default" style={{ background: `linear-gradient(135deg, hsl(${hue} 62% 38%), hsl(${(hue + 40) % 360} 70% 52%))` }}>
          <span className="wf-cover__board">{book.board}</span>
          <BookOpen className="wf-cover__icon" aria-hidden="true" />
          <strong className="wf-cover__subject">{book.subject}</strong>
          <span className="wf-cover__class">{book.studentClass}</span>
        </div>
      )}
    </div>
  )
}
