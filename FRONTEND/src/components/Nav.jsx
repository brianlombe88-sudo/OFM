import React, { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import Icon from './Icon'
import { getCart, getNotifications, getSecurityAlerts } from '../api'

function getUser() {
  try { return JSON.parse(localStorage.getItem('fm_user') || 'null') }
  catch { return null }
}

function dashboardFor(role) {
  if (role === 'farmer' || role === 'marketeer') return '/seller-dashboard'
  if (role === 'buyer') return '/buyer-dashboard'
  if (role === 'transporter') return '/transporter-dashboard'
  if (role === 'facility_agent') return '/storage'
  if (role === 'admin') return '/admin-dashboard'
  return '/'
}

export default function Nav() {
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const iconRailRef = useRef(null)
  const [cartCount, setCartCount] = useState(0)
  const [orderAlerts, setOrderAlerts] = useState(0)
  const [securityAlertCount, setSecurityAlertCount] = useState(0)
  const token = localStorage.getItem('fm_token')
  const user = token ? getUser() : null
  const canSell = ['farmer', 'marketeer', 'admin'].includes(user?.role)
  const dashboardPath = user ? dashboardFor(user.role) : '/login'

  // Always-on ping-pong icon rail: move to the final icon, pause, reverse to the first, repeat.
  useEffect(() => {
    const rail = iconRailRef.current
    if (!rail) return
    const track = rail.querySelector('.ofm-nav-track')
    const firstSet = track?.querySelector('.ofm-nav-set')
    if (!track || !firstSet) return

    let frame = 0
    let previous = 0
    let pausedByUser = false
    let direction = 1
    let pauseUntil = 0
    const speed = 0.035
    const endpointPause = 900

    const getEnd = () => Math.max(0, firstSet.offsetLeft + firstSet.offsetWidth - rail.clientWidth)

    const update = (time) => {
      const end = getEnd()
      if (!pausedByUser && !document.hidden && end > 2 && time >= pauseUntil) {
        if (previous) {
          const elapsed = Math.min(time - previous, 40)
          const next = rail.scrollLeft + elapsed * speed * direction
          if (direction > 0 && next >= end) {
            rail.scrollLeft = end
            direction = -1
            pauseUntil = time + endpointPause
          } else if (direction < 0 && next <= 0) {
            rail.scrollLeft = 0
            direction = 1
            pauseUntil = time + endpointPause
          } else {
            rail.scrollLeft = Math.max(0, Math.min(end, next))
          }
        }
      }
      previous = time

      const centre = rail.getBoundingClientRect().left + rail.clientWidth / 2
      let nearest = null
      let distance = Infinity
      firstSet.querySelectorAll('.nav-icon-link').forEach(link => {
        const rect = link.getBoundingClientRect()
        const currentDistance = Math.abs(centre - (rect.left + rect.width / 2))
        if (currentDistance < distance) {
          distance = currentDistance
          nearest = link
        }
      })
      track.querySelectorAll('.nav-icon-link').forEach(link => {
        link.classList.toggle('is-nav-focus', link === nearest)
      })
      frame = requestAnimationFrame(update)
    }

    const pause = () => { pausedByUser = true }
    const resume = () => { pausedByUser = false; previous = 0 }
    const resetForResize = () => {
      rail.scrollLeft = 0
      direction = 1
      pauseUntil = 0
      previous = 0
    }

    rail.scrollLeft = 0
    rail.addEventListener('mouseenter', pause)
    rail.addEventListener('mouseleave', resume)
    rail.addEventListener('focusin', pause)
    rail.addEventListener('focusout', resume)
    window.addEventListener('resize', resetForResize)
    frame = requestAnimationFrame(update)
    return () => {
      cancelAnimationFrame(frame)
      rail.removeEventListener('mouseenter', pause)
      rail.removeEventListener('mouseleave', resume)
      rail.removeEventListener('focusin', pause)
      rail.removeEventListener('focusout', resume)
      window.removeEventListener('resize', resetForResize)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!token || user?.role !== 'buyer') { setCartCount(0); return }
    let active = true
    const refreshCart = () => getCart(token).then(data => { if (active) setCartCount((data.cart?.items || []).length) }).catch(() => { if (active) setCartCount(0) })
    refreshCart()
    window.addEventListener('ofm:cart-updated', refreshCart)
    return () => { active = false; window.removeEventListener('ofm:cart-updated', refreshCart) }
  }, [token, location.pathname, user?.role])

  useEffect(() => {
    if (!token || !['buyer', 'farmer', 'marketeer', 'admin'].includes(user?.role)) { setOrderAlerts(0); return }
    let active = true
    getNotifications(token).then(data => {
      if (!active) return
      setOrderAlerts(data.unreadCount || 0)
    }).catch(() => { if (active) setOrderAlerts(0) })
    return () => { active = false }
  }, [token, location.pathname, user?.role])

  useEffect(() => {
    if (!token || user?.role !== 'admin') { setSecurityAlertCount(0); return }
    let active = true
    const refreshSecurityAlerts = () => getSecurityAlerts(token, 'open')
      .then(data => { if (active) setSecurityAlertCount(data.unreadCount || 0) })
      .catch(() => { if (active) setSecurityAlertCount(0) })
    refreshSecurityAlerts()
    const interval = setInterval(refreshSecurityAlerts, 60000)
    return () => { active = false; clearInterval(interval) }
  }, [token, user?.role, location.pathname])

  // Each control has one destination. Dashboard is role-aware; Sell opens the listing form.
  const links = [
    { to: '/', label: 'Home', icon: 'home', end: true },
    { to: '/market', label: 'Market', icon: 'store' },
    { to: '/market-prices', label: 'Price Watch', icon: 'trending-up' },
    { to: '/negotiations', label: 'Offers', icon: 'handshake', auth: true, show: ['buyer', 'farmer', 'marketeer'].includes(user?.role) },
    { to: '/storage', label: 'Storage', icon: 'warehouse', auth: true, show: ['buyer', 'farmer', 'marketeer', 'admin'].includes(user?.role) || Boolean(user?.isFacilityAgent) },
    { to: '/orders', label: 'Orders', icon: 'clipboard-list', auth: true, show: ['buyer', 'farmer', 'marketeer', 'admin'].includes(user?.role) },
    { to: '/cart', label: 'Cart', icon: 'cart', auth: true, show: user?.role === 'buyer' },
    { to: '/add-product', label: 'Sell', icon: 'plus-circle', auth: true, show: canSell },
    { to: dashboardPath, label: 'Dashboard', icon: 'layout-dashboard', auth: true, show: Boolean(user), end: true },
    { to: '/admin-control', label: 'Security Centre', icon: 'shield-check', auth: true, show: user?.role === 'admin' }
  ].filter(item => (!item.auth || token) && (item.show === undefined || item.show))

  function closeMenu() { setMenuOpen(false) }
  function logout() {
    localStorage.removeItem('fm_token')
    localStorage.removeItem('fm_user')
    closeMenu()
    navigate('/')
  }

  return (
    <nav className="site-nav ofm-social-nav">
      <div className="nav-inner">
        <Link to="/" className="brand-mark" aria-label="OFM Home" onClick={closeMenu}>
          <span className="brand-symbol">ofm</span><span className="brand-name">Our Farm Market</span>
        </Link>
        <div className="nav-links ofm-nav-group" ref={iconRailRef} aria-label="Main navigation">
          <div className="ofm-nav-track">
            {[0, 1].map(copy => <div className="ofm-nav-set" key={copy} aria-hidden={copy === 1 ? 'true' : undefined}>
              {links.map(item => (
                <NavLink key={item.to} to={item.to} end={item.end} title={item.label} aria-label={item.label} tabIndex={copy === 1 ? -1 : undefined} onClick={copy === 1 ? e => e.preventDefault() : undefined} className={({ isActive }) => 'nav-icon-link' + (isActive ? ' active' : '')}>
                  <span className="nav-icon-with-badge"><Icon name={item.icon} size={24} />{item.label === 'Cart' && cartCount > 0 && <span className="nav-count-badge" aria-label={`${cartCount} items in cart`}>{cartCount > 99 ? '99+' : cartCount}</span>}{item.label === 'Orders' && orderAlerts > 0 && <span className="nav-count-badge" aria-label={`${orderAlerts} orders need attention`}>{orderAlerts > 99 ? '99+' : orderAlerts}</span>}{item.label === 'Security Centre' && securityAlertCount > 0 && <span className="nav-count-badge" aria-label={`${securityAlertCount} open security alerts`}>{securityAlertCount > 99 ? '99+' : securityAlertCount}</span>}</span><span className="nav-icon-label">{item.label}</span>
                </NavLink>
              ))}
            </div>)}
          </div>
        </div>
        <div className="nav-actions ofm-nav-account">
          {token ? (
            <button type="button" className="nav-icon-link" title="Sign out" aria-label="Sign out" onClick={logout}><Icon name="log-out" size={22} /></button>
          ) : (
            <>
              <Link to="/login" className="nav-icon-link" title="Log in" aria-label="Log in"><Icon name="user" size={22} /></Link>
              <Link to="/register" className="nav-icon-link" title="Create account" aria-label="Create account"><Icon name="user-plus" size={22} /></Link>
            </>
          )}
        </div>
        <button type="button" className="mobile-nav-toggle" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}>
          <Icon name={menuOpen ? 'close' : 'menu'} size={24} />
        </button>
      </div>
      {menuOpen && (
        <div className="nav-mobile-panel">
          {links.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={closeMenu} className="nav-mobile-link">
              <Icon name={item.icon} />{item.label}
            </NavLink>
          ))}
          {token
            ? <button type="button" className="nav-mobile-link" onClick={logout}><Icon name="log-out" />Sign out</button>
            : <><Link className="nav-mobile-link" to="/login" onClick={closeMenu}><Icon name="user" />Log in</Link><Link className="nav-mobile-link" to="/register" onClick={closeMenu}><Icon name="user-plus" />Join</Link></>}
        </div>
      )}
    </nav>
  )
}
