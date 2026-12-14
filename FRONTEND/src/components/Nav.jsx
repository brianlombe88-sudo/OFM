import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import Icon from './Icon'

function getUser() {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null') } catch { return null }
}

export default function Nav() {
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const token = localStorage.getItem('fm_token')
  const user = token ? getUser() : null
  const seller = ['farmer', 'marketeer', 'admin'].includes(user?.role)
  const links = [
    { to: '/', label: 'Home', icon: 'home', end: true },
    { to: '/market', label: 'Explore', icon: 'search' },
    ...(token ? [{ to: '/orders', label: 'Orders', icon: 'package' }, { to: '/cart', label: 'Cart', icon: 'cart' }] : []),
    ...(seller ? [{ to: '/seller-dashboard', label: 'Dashboard', icon: 'user' }] : []),
    ...(user?.role === 'buyer' ? [{ to: '/buyer-dashboard', label: 'Dashboard', icon: 'user' }] : []),
    ...(user?.role === 'transporter' ? [{ to: '/transporter-dashboard', label: 'Deliveries', icon: 'truck' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin-dashboard', label: 'Admin', icon: 'users' }] : [])
  ]
  function logout() {
    localStorage.removeItem('fm_token')
    localStorage.removeItem('fm_user')
    setMenuOpen(false)
    navigate('/')
  }
  function closeMenu() { setMenuOpen(false) }

  return <nav className="site-nav">
    <div className="nav-inner">
      <Link to="/" className="brand-mark" onClick={closeMenu} aria-label="OFM home"><span className="brand-symbol">OFM</span><span className="brand-name">Our Farm Market</span></Link>
      <div className="nav-links">{links.map(link => <NavLink key={link.to} to={link.to} end={link.end} title={link.label} aria-label={link.label} className={({ isActive }) => `nav-icon-link${isActive ? ' active' : ''}`}><Icon name={link.icon} size={21}/><span className="nav-icon-label">{link.label}</span></NavLink>)}</div>
      <div className="nav-actions">{token ? <><span className="nav-user" title={user?.name}><Icon name="user" size={18}/><span>{user?.name || 'Account'}</span></span><button type="button" className="btn-secondary nav-signout" onClick={logout}>Sign out</button></> : <><Link to="/login" className="nav-link">Log in</Link><Link to="/register" className="btn-primary nav-join">Join</Link></>}</div>
      <button type="button" className="mobile-nav-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><Icon name={menuOpen ? 'close' : 'menu'} size={23}/></button>
    </div>
    {menuOpen && <div className="nav-mobile-panel">{links.map(link => <NavLink key={link.to} to={link.to} end={link.end} onClick={closeMenu} className={({ isActive }) => `nav-mobile-link${isActive ? ' active' : ''}`}><Icon name={link.icon}/>{link.label}</NavLink>)}{token ? <button type="button" className="nav-mobile-link" onClick={logout}>Sign out</button> : <><Link to="/login" className="nav-mobile-link" onClick={closeMenu}>Log in</Link><Link to="/register" className="nav-mobile-link" onClick={closeMenu}>Join OFM</Link></>}</div>}
  </nav>
}
