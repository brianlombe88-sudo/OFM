import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createProduct } from '../api'
import CurrencySelect from '../components/CurrencySelect'
import { DEFAULT_SELLER_CURRENCY } from '../utils/currency'

function storedUser() {
  try {
    return JSON.parse(localStorage.getItem('fm_user') || '{}')
  } catch {
    return {}
  }
}

export default function AddProduct() {
  const navigate = useNavigate()
  const user = storedUser()
  const [form, setForm] = useState({
    title: '', description: '', category: '', price: '', currency: user.defaultCurrency || DEFAULT_SELLER_CURRENCY,
    unit: 'kg', quantity: '', minQuantity: '1'
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  function update(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    const token = localStorage.getItem('fm_token')
    if (!token) {
      navigate('/login')
      return
    }
    setSaving(true)
    setError('')
    try {
      const result = await createProduct({
        ...form,
        price: Number(form.price),
        quantity: Number(form.quantity),
        minQuantity: Number(form.minQuantity) || 1,
        isSoldOut: Number(form.quantity) <= 0
      }, token)
      if (!result.product) throw new Error(result.message || 'Could not publish this listing.')
      navigate(`/product/${result.product._id}`)
    } catch (requestError) {
      setError(requestError.message || 'Could not publish this listing.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-shell">
      <div className="mx-auto max-w-3xl">
        <p className="section-kicker">Seller workspace</p>
        <h1 className="display-heading mb-2 text-4xl text-gray-900">List your produce</h1>
        <p className="mb-7 text-gray-600">Choose the currency for this listing. Your price will be shown as entered, without conversion.</p>
        {error && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800">{error}</p>}
        <form onSubmit={submit} className="surface-card grid gap-5 p-5 sm:grid-cols-2 sm:p-8">
          <label className="field-label sm:col-span-2">Product name
            <input className="form-control" name="title" value={form.title} onChange={update} required maxLength="100" />
          </label>
          <label className="field-label">Category
            <select className="form-control" name="category" value={form.category} onChange={update} required>
              <option value="">Select category</option>
              {['Vegetables', 'Fruits', 'Grains', 'Tubers', 'Livestock', 'Poultry', 'Eggs', 'Dairy', 'Other'].map(category => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="field-label">Unit
            <select className="form-control" name="unit" value={form.unit} onChange={update}>
              {['kg', 'bag', 'crate', 'piece', 'bunch', 'litre', 'tonne'].map(unit => <option key={unit}>{unit}</option>)}
            </select>
          </label>
          <label className="field-label">Price per {form.unit}
            <input className="form-control" name="price" type="number" min="0" step="0.01" value={form.price} onChange={update} required />
          </label>
          <label className="field-label">Listing currency
            <CurrencySelect value={form.currency} onChange={update} />
          </label>
          <label className="field-label">Available quantity
            <input className="form-control" name="quantity" type="number" min="0" step="0.01" value={form.quantity} onChange={update} required />
          </label>
          <label className="field-label">Minimum order quantity
            <input className="form-control" name="minQuantity" type="number" min="1" step="1" value={form.minQuantity} onChange={update} />
          </label>
          <label className="field-label sm:col-span-2">Description
            <textarea className="form-control" name="description" rows="4" maxLength="1500" value={form.description} onChange={update} />
          </label>
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Publishing…' : 'Publish listing'}</button>
            <Link to="/seller-dashboard" className="btn-secondary">Back to seller workspace</Link>
          </div>
        </form>
      </div>
    </div>
  )
}
