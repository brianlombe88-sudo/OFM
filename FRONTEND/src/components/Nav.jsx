import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'

function getUser() {
  try {
    return JSON.parse(localStorage.getItem('fm_user') || 'null')
  } catch {
    return null
  }
}

export default function Nav() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const token = localStorage.getItem('fm_token')
  const user = token ? getUser() : null
  const seller = ['farmer', 'marketeer', 'admin'].includes(user?.role)

  const links = [
    { to: '/', label: 'Home', end: true },
    { to: '/market', label: 'Marketplace' },
    ...(token ? [{ to: '/orders', label: 'Orders' }, { to: '/cart', label: 'Cart' }] : []),
    ...(seller ? [{ to: '/seller-dashboard', label: 'Seller workspace' }] : []),
    ...(user?.role === 'buyer' ? [{ to: '/buyer-dashboard', label: 'My dashboard' }] : []),
    ...(user?.role === 'transporter' ? [{ to: '/transporter-dashboard', label: 'Transport' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin-dashboard', label: 'Admin' }] : [])
  ]

  function logout() {
    localStorage.removeItem('fm_token')
    localStorage.removeItem('fm_user')
    setMenuOpen(false)
    navigate('/')
  }

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <nav className="site-nav">
      <div className="nav-inner">
        <Link to="/" className="brand-mark" onClick={closeMenu} aria-label="OFM home">
          <span className="brand-symbol" aria-hidden="true">OFM</span>
          <span>Our Farm Market</span>
        </Link>

        <div className="nav-links">
          {links.map(link => (
            <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
              {link.label}
            </NavLink>
          ))}
        </div>

        <div className="nav-actions">
          {token ? (
            <>
              {seller && <Link to="/add-product" className="btn-primary">＋ List produce</Link>}
              <span className="nav-link nav-user" title={user?.name}>{user?.name || 'My account'}</span>
              <button type="button" className="btn-secondary" onClick={logout}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="nav-link">Sign in</Link>
              <Link to="/register" className="btn-primary">Join OFM</Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-nav-toggle"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-navigation"
          onClick={() => setMenuOpen(open => !open)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      {menuOpen && <div className="nav-mobile-panel" id="mobile-navigation">
        {links.map(link => (
          <NavLink key={link.to} to={link.to} end={link.end} onClick={closeMenu} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            {link.label}
          </NavLink>
        ))}
        {token ? (
          <>
            {seller && <Link to="/add-product" className="nav-link" onClick={closeMenu}>＋ List produce</Link>}
            <button type="button" className="nav-link text-left" onClick={logout}>Sign out</button>
          </>
        ) : (
          <>
            <Link to="/login" className="nav-link" onClick={closeMenu}>Sign in</Link>
            <Link to="/register" className="nav-link" onClick={closeMenu}>Join OFM</Link>
          </>
        )}
      </div>}
    </nav>
  )
}
