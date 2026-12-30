import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { submitIdentityVerification } from '../api'

const requirements = {
  farmer: [
    ['identity_document', 'NRC or passport', 'Upload a clear photo or PDF of your national identity document.'],
    ['selfie', 'Clear selfie', 'Use a recent, well-lit photo of your face. Keep your full face visible.']
  ],
  marketeer: [
    ['identity_document', 'NRC or passport', 'Upload a clear photo or PDF of your national identity document.'],
    ['selfie', 'Clear selfie', 'Use a recent, well-lit photo of your face. Keep your full face visible.']
  ],
  transporter: [
    ['identity_document', 'NRC or passport', 'Upload a clear photo or PDF of your national identity document.'],
    ['selfie', 'Clear selfie', 'Use a recent, well-lit photo of your face. Keep your full face visible.'],
    ['vehicle_document', 'Vehicle registration', 'Upload a readable copy of the vehicle registration document.'],
    ['driver_document', 'Driving licence', 'Upload a clear photo or PDF of your driving licence.']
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

  if (!token || !required.length) {
    return <main className="dashboard-shell identity-verification-page"><section className="identity-verification-card"><p>This page is available to signed-in farmers, marketeers and transporters.</p><Link to="/login" className="btn-primary">Sign in</Link></section></main>
  }

  const roleLabel = role === 'transporter' ? 'transporter' : role === 'marketeer' ? 'marketeer' : 'farmer'
  return (
    <main className="dashboard-shell identity-verification-page">
      <section className="identity-verification-card" aria-labelledby="identity-title">
        <header className="identity-verification-header">
          <p className="section-kicker">OFM ACCOUNT TRUST</p>
          <p className="identity-step">IDENTITY CHECK · {required.length} {required.length === 1 ? 'DOCUMENT' : 'DOCUMENTS'}</p>
          <h1 id="identity-title">Verify your identity</h1>
          <p className="identity-intro">One last step to help keep the OFM marketplace safe. Please provide the documents below so our authorised team can review your {roleLabel} account.</p>
          <div className="identity-privacy-note">
            <strong>Your documents stay private</strong>
            <span>They are encrypted before storage and are not displayed on your public profile.</span>
          </div>
        </header>

        {error && <p role="alert" className="identity-message identity-message-error">{error}</p>}
        {notice && <p role="status" className="identity-message identity-message-success">{notice}</p>}

        <form className="identity-upload-form" onSubmit={submit}>
          <div className="identity-section-heading">
            <h2>Documents we need</h2>
            <p>Upload each item below. Make sure all details can be read clearly.</p>
          </div>

          <div className="identity-upload-list">
            {required.map(([kind, label, description], index) => (
              <div className="identity-upload-item" key={kind}>
                <div className="identity-upload-heading">
                  <span className="identity-upload-number">{index + 1}</span>
                  <div>
                    <label className="identity-upload-label" htmlFor={`identity-${kind}`}>{label}<span className="identity-required">Required</span></label>
                    <p>{description}</p>
                  </div>
                </div>
                <input
                  id={`identity-${kind}`}
                  className="identity-file-input"
                  type="file"
                  accept={kind === 'selfie' ? 'image/jpeg,image/png' : 'image/jpeg,image/png,application/pdf'}
                  required
                  onChange={event => setFiles(current => ({ ...current, [kind]: event.target.files?.[0] || null }))}
                />
                <div className="identity-file-hint">JPEG, PNG or PDF · Maximum 1 MB{kind === 'selfie' ? ' · Photo only' : ''}</div>
                {files[kind] && <p className="identity-file-selected">Selected: {files[kind].name}</p>}
              </div>
            ))}
          </div>

          <label className="identity-consent">
            <input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} required />
            <span>I consent to OFM securely processing these identity documents for account verification. I understand that authorised administrators can review them and that the files are scheduled for deletion 90 days after a decision.</span>
          </label>

          <button type="submit" className="btn-primary identity-submit" disabled={busy || !consent}>
            {busy ? 'Encrypting and submitting…' : 'Submit documents for review'}
          </button>
        </form>

        <footer className="identity-verification-footer">
          <p>Only an authorised OFM administrator can review your documents. Your account will be approved after a manual review.</p>
          <Link to="/">Return to OFM</Link>
        </footer>
      </section>
    </main>
  )
}
