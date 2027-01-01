import React, { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getMe } from '../api'

const dashboardForRole = {
  buyer: '/buyer-dashboard',
  farmer: '/seller-dashboard',
  marketeer: '/seller-dashboard',
  transporter: '/transporter-dashboard',
  admin: '/admin-dashboard'
}

export default function RoleGate({ allowedRoles, requireFacilityAgent = false, children }) {
  const location = useLocation()
  const [attempt, setAttempt] = useState(0)
  const [status, setStatus] = useState({ type: 'loading' })
  const token = localStorage.getItem('fm_token')

  useEffect(() => {
    let active = true

    if (!token) {
      setStatus({ type: 'unauthenticated' })
      return () => { active = false }
    }

    setStatus({ type: 'loading' })
    getMe(token)
      .then(result => {
        if (!active) return
        if (!result.user) {
          if (result.statusCode === 401) {
            localStorage.removeItem('fm_token')
            localStorage.removeItem('fm_user')
            setStatus({ type: 'unauthenticated' })
          } else {
            setStatus({ type: 'error', message: result.message || 'Your account could not be verified. Please try again.' })
          }
          return
        }

        const verifiedUser = result.user
        const cachedUser = (() => {
          try { return JSON.parse(localStorage.getItem('fm_user') || 'null') || {} }
          catch { return {} }
        })()
        localStorage.setItem('fm_user', JSON.stringify({
          ...cachedUser,
          ...verifiedUser,
          id: verifiedUser._id || verifiedUser.id || cachedUser.id
        }))
        const isApprovedFacilityAgent = verifiedUser.role === 'marketeer' && verifiedUser.isFacilityAgent === true
        setStatus({
          type: allowedRoles.includes(verifiedUser.role) &&
            (requireFacilityAgent ? isApprovedFacilityAgent : !isApprovedFacilityAgent) ? 'allowed' : 'forbidden',
          role: verifiedUser.role,
          isFacilityAgent: isApprovedFacilityAgent
        })
      })
      .catch(() => {
        if (active) setStatus({
          type: 'error',
          message: 'OFM could not verify your account because the server is temporarily unreachable. Check your connection and try again.'
        })
      })

    return () => { active = false }
  }, [token, attempt, allowedRoles.join('|'), requireFacilityAgent])

  if (status.type === 'loading') {
    return <div className="dashboard-shell"><div className="dashboard-loading">Verifying your OFM workspace…</div></div>
  }

  if (status.type === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  if (status.type === 'forbidden') {
    return <Navigate to={status.isFacilityAgent ? '/agent-dashboard' : (dashboardForRole[status.role] || '/')} replace />
  }

  if (status.type === 'error') {
    return (
      <div className="dashboard-shell">
        <div className="dashboard-panel" role="alert">
          <h2>Workspace temporarily unavailable</h2>
          <p>{status.message}</p>
          <button type="button" className="btn-primary mt-4" onClick={() => setAttempt(value => value + 1)}>Try again</button>
        </div>
      </div>
    )
  }

  return children
}
