import React, { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getIdentitySubmissions, getIdentityDocumentUrl, reviewIdentitySubmission } from '../api'

const kinds = {
  identity_document: 'NRC / passport',
  selfie: 'Selfie',
  vehicle_document: 'Vehicle document',
  driver_document: 'Driving licence'
}
const dateTime = value => value ? new Date(value).toLocaleString() : '—'

export default function AdminVerifications() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  let user = null
  try { user = JSON.parse(localStorage.getItem('fm_user') || 'null') } catch {}
  const [submissions, setSubmissions] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    if (!token || user?.role !== 'admin') { navigate('/login'); return }
    setBusy(true)
    setError('')
    try {
      const data = await getIdentitySubmissions(token)
      setSubmissions(data.submissions || [])
    } catch (err) {
      setError(err.message || 'Identity submissions could not be loaded.')
    } finally {
      setBusy(false)
    }
  }, [navigate, token, user?.role])

  useEffect(() => { load() }, [load])

  async function openDocument(member, kind) {
    setError('')
    try {
      const response = await fetch(getIdentityDocumentUrl(member._id, kind), {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store'
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.message || 'The private document could not be opened.')
      }
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const opened = window.open(url, '_blank', 'noopener,noreferrer')
      if (!opened) {
        const link = document.createElement('a')
        link.href = url
        link.download = kinds[kind] || 'identity-document'
        link.click()
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (err) {
      setError(err.message || 'The private document could not be opened.')
    }
  }

  async function decide(member, decision) {
    const note = window.prompt('Enter the reason for this verification decision (at least 8 characters):')
    if (!note || note.trim().length < 8) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await reviewIdentitySubmission(token, { userId: member._id, decision, note })
      setNotice(result.message || 'Verification decision saved.')
      await load()
    } catch (err) {
      setError(err.message || 'The decision could not be saved.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="admin-control-page">
      <header className="acc-hero">
        <div>
          <span className="acc-eyebrow">OFM · PRIVATE ADMINISTRATION</span>
          <h1>Identity <em>verification</em></h1>
          <p>Review encrypted identity submissions. Document access and every decision are recorded in the audit history.</p>
          <p><Link to="/admin-control" className="font-semibold text-green-800 underline">Return to Control &amp; Security Centre</Link></p>
        </div>
        <div className="acc-hero-mark" aria-hidden="true">OFM</div>
      </header>
      {error && <div className="acc-message error" role="alert">{error}</div>}
      {notice && <div className="acc-message success" role="status">{notice}</div>}
      <section className="acc-panel">
        <div className="acc-panel-head">
          <div><span className="acc-eyebrow">SELLER & TRANSPORTER TRUST</span><h2>Submissions awaiting review</h2><p>Open each private document, compare the submitted identity details and record a reasoned decision.</p></div>
          <button type="button" onClick={load} disabled={busy}>Refresh</button>
        </div>
        {busy && <p className="acc-loading">Loading secure submissions…</p>}
        <div className="acc-list">
          {submissions.map(member => (
            <article className="acc-listing" key={member._id} style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong>{member.name} · {member.role}</strong>
                <small>{member.email}</small>
                <small>Status: {member.verificationStatus} · Submitted: {dateTime(member.verificationSubmittedAt)}</small>
                {member.verificationReviewNote && <small>Previous review: {member.verificationReviewNote}</small>}
                <div className="acc-actions" style={{ marginTop: 12, flexWrap: 'wrap' }}>
                  {member.documentKinds.map(kind => <button type="button" key={kind} onClick={() => openDocument(member, kind)} disabled={busy}>Open {kinds[kind] || kind}</button>)}
                </div>
              </div>
              <div className="acc-actions" style={{ flexWrap: 'wrap' }}>
                <button type="button" onClick={() => decide(member, 'approved')} disabled={busy}>Approve</button>
                <button type="button" className="acc-danger" onClick={() => decide(member, 'rejected')} disabled={busy}>Reject</button>
                <button type="button" onClick={() => decide(member, 'resubmission_required')} disabled={busy}>Request resubmission</button>
              </div>
            </article>
          ))}
          {!busy && !submissions.length && <div className="acc-empty">There are no identity submissions awaiting review.</div>}
        </div>
        <p className="acc-note">Approval unlocks seller listing or transporter delivery features. Identity files are encrypted at rest and automatically scheduled for deletion 90 days after an administrator's decision.</p>
      </section>
    </main>
  )
}
