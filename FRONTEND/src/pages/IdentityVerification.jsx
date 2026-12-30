import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { submitIdentityVerification } from '../api'

const requirements = {
  farmer: [
    ['identity_document', 'NRC or passport'],
    ['selfie', 'A clear selfie']
  ],
  marketeer: [
    ['identity_document', 'NRC or passport'],
    ['selfie', 'A clear selfie']
  ],
  transporter: [
    ['identity_document', 'NRC or passport'],
    ['selfie', 'A clear selfie'],
    ['vehicle_document', 'Vehicle registration document'],
    ['driver_document', 'Driving licence']
  ]
}

function readFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('A selected file could not be read.'))
    reader.readAsDataURL(file)
  })
}

export default function IdentityVerification() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  let user = null
  try { user = JSON.parse(localStorage.getItem('fm_user') || 'null') } catch {}
  const role = user?.role
  const required = requirements[role] || []
  const [files, setFiles] = useState({})
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const documents = await Promise.all(required.map(async ([kind]) => {
        const file = files[kind]
        if (!file) throw new Error('Please provide every required document.')
        if (file.size > 1024 * 1024) throw new Error('Each file must be 1 MB or smaller.')
        return { kind, name: file.name, mimeType: file.type, data: await readFile(file) }
      }))
      const result = await submitIdentityVerification(documents, token)
      setNotice(result.message || 'Your documents have been submitted for review.')
      setFiles({})
    } catch (err) {
      setError(err.message || 'Your documents could not be submitted.')
    } finally {
      setBusy(false)
    }
  }

  if (!token || !required.length) return <main className="dashboard-shell"><p>This page is available to signed-in farmers, marketeers and transporters.</p><Link to="/login">Sign in</Link></main>

  return (
    <main className="dashboard-shell" style={{ maxWidth: 820, margin: '0 auto', padding: '32px 18px' }}>
      <section className="auth-panel" style={{ borderRadius: 18, padding: 28 }}>
        <p className="section-kicker">OFM ACCOUNT TRUST</p>
        <h1 style={{ fontSize: 32, marginBottom: 8 }}>Identity verification</h1>
        <p className="mb-6 text-sm leading-6 text-gray-600">To protect buyers and marketplace members, {role === 'transporter' ? 'transporters' : 'people selling through OFM'} must submit identity documents for private administrator review. Your documents are encrypted before storage and are never shown on your public profile.</p>
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {notice && <p role="status" className="mb-4 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
        <form className="auth-form" onSubmit={submit}>
          {required.map(([kind, label]) => (
            <label key={kind}>{label}
              <input className="form-control" type="file" accept={kind === 'selfie' ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf'} required onChange={event => setFiles(current => ({ ...current, [kind]: event.target.files?.[0] || null }))} />
              <small className="text-gray-500">JPEG, PNG or PDF · maximum 1 MB{kind === 'selfie' ? ' · image only' : ''}</small>
            </label>
          ))}
          <label className="flex items-start gap-3 text-sm leading-5 text-gray-700"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required /> I consent to OFM securely processing these identity documents for account verification. I understand that authorised administrators can review them and that the files are scheduled for deletion 90 days after a decision.</label>
          <button type="submit" className="btn-primary mt-2 w-full" disabled={busy || !consent}>{busy ? 'Encrypting and submitting…' : 'Submit for verification'}</button>
        </form>
        <p className="mt-5 text-xs leading-5 text-gray-500">Do not upload documents belonging to another person. Only an authorised OFM administrator can review these files. Approved status is granted only after manual review.</p>
        <p className="mt-5 text-sm"><Link to="/" className="font-bold text-green-800">Return to OFM</Link></p>
      </section>
    </main>
  )
}
