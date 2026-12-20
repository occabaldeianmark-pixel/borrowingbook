import { useState } from 'react'
import { NavLink, Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { useAuth } from './auth.jsx'
import Login from './pages/Login.jsx'
import Books from './pages/Books.jsx'
import Basket from './pages/Basket.jsx'
import Loans from './pages/Loans.jsx'
import ManageBooks from './pages/ManageBooks.jsx'
import Accounts from './pages/Accounts.jsx'

// Only lets the listed roles see a page. The PHP API checks roles again on the server.
function RequireRole({ roles, children }) {
  const { user, ready } = useAuth()
  if (!ready) return <p className="page-loading">Loading…</p>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/books" replace />
  return children
}

function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  async function handleLogout() {
    await logout()
    setOpen(false)
    navigate('/login')
  }

  const links = [{ to: '/books', label: 'Books' }]
  if (user?.role === 'member') {
    links.push({ to: '/basket', label: 'My Basket' }, { to: '/loans', label: 'My Loans' })
  }
  if (user?.role === 'librarian') {
    links.push({ to: '/loans', label: 'Loans' }, { to: '/manage-books', label: 'Manage Books' })
  }
  if (user?.role === 'admin') {
    links.push({ to: '/loans', label: 'Loans' }, { to: '/accounts', label: 'Accounts' })
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <span className="brand">
          Libro<span>Link</span>
        </span>

        {user && (
          <>
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={open}
              aria-label="Menu"
              onClick={() => setOpen(!open)}
            >
              ☰
            </button>

            <nav className={open ? 'nav-links open' : 'nav-links'}>
              {links.map((link) => (
                <NavLink key={link.to} to={link.to} onClick={() => setOpen(false)}>
                  {link.label}
                </NavLink>
              ))}
              <span className="nav-user">
                {user.full_name} · {user.role}
              </span>
              <button type="button" className="btn btn-light" onClick={handleLogout}>
                Log out
              </button>
            </nav>
          </>
        )}
      </div>
    </header>
  )
}

export default function App() {
  const { user, ready } = useAuth()

  return (
    <>
      <Navbar />
      <main className="page">
        <Routes>
          <Route path="/" element={ready ? <Navigate to={user ? '/books' : '/login'} replace /> : null} />
          <Route path="/login" element={user ? <Navigate to="/books" replace /> : <Login />} />
          <Route path="/books" element={<RequireRole><Books /></RequireRole>} />
          <Route path="/basket" element={<RequireRole roles={['member']}><Basket /></RequireRole>} />
          <Route path="/loans" element={<RequireRole><Loans /></RequireRole>} />
          <Route path="/manage-books" element={<RequireRole roles={['librarian']}><ManageBooks /></RequireRole>} />
          <Route path="/accounts" element={<RequireRole roles={['admin']}><Accounts /></RequireRole>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="footer">© 2026 LibroLink · Library Borrowing System</footer>
    </>
  )
}
