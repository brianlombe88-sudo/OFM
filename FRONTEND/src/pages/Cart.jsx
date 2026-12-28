import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { getCart, removeFromCart, updateCartItem, clearCart, checkout as apiCheckout } from '../api'
import { formatCurrency, getProductCurrency } from '../utils/currency'

export default function Cart() {
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [checking, setChecking] = useState(false)
  const [busyItem, setBusyItem] = useState('')
  const [deliveryMethod, setDeliveryMethod] = useState('pickup')
  const [deliveryAddress, setDeliveryAddress] = useState('')

  useEffect(() => {
    if (!token) {
      navigate('/login')
      return
    }
    let active = true
    getCart(token)
      .then(data => {
        if (!active) return
        if (data.message && !data.cart) throw new Error(data.message)
        setCart(data.cart?.items || [])
        setLoadError('')
      })
      .catch(error => {
        if (active) setLoadError(error.message || 'Your cart could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [token, navigate])

  const currencyTotals = useMemo(() => cart.reduce((groups, item) => {
    if (!item.product) return groups
    const currency = getProductCurrency(item.product)
    const subtotal = Number(item.product.price || 0) * Number(item.quantity || 0)
    groups.set(currency, (groups.get(currency) || 0) + subtotal)
    return groups
  }, new Map()), [cart])

  const itemCount = cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0)

  async function changeItem(productId, action) {
    setBusyItem(productId)
    setActionError('')
    try {
      const result = action === 'remove'
        ? await removeFromCart(productId, token)
        : await updateCartItem(productId, action, token)
      if (!result.cart) throw new Error(result.message || 'Your cart could not be updated.')
      setCart(result.cart.items || [])
    } catch (error) {
      setActionError(error.message || 'Your cart could not be updated. Please try again.')
    } finally {
      setBusyItem('')
    }
  }

  async function handleCheckout(event) {
    event.preventDefault()
    if (!cart.length || checking) return
    if (deliveryMethod === 'delivery' && !deliveryAddress.trim()) {
      setActionError('Enter the delivery address before continuing.')
      return
    }
    const unavailable = cart.some(item => !item.product || Number(item.quantity) > Number(item.product.quantity))
    if (unavailable) {
      setActionError('One or more items are no longer available in the requested quantity. Remove or adjust them before checkout.')
      return
    }

    setChecking(true)
    setActionError('')
    try {
      const items = cart.map(item => ({ productId: item.product._id, quantity: item.quantity }))
      const result = await apiCheckout(
        items,
        deliveryMethod,
        deliveryAddress.trim(),
        deliveryMethod === 'delivery' ? 'cash_on_delivery' : 'cash_on_pickup',
        token
      )
      if (!Array.isArray(result.orders) || !result.orders.length) {
        throw new Error(result.message || 'Checkout could not be completed.')
      }
      // Order creation is the primary action. A cart-clear failure must not
      // make the buyer repeat checkout and accidentally create duplicate orders.
      try { await clearCart(token) } catch { /* Orders were already created. */ }
      navigate('/orders', { state: { checkoutComplete: true, orderCount: result.orders.length } })
    } catch (error) {
      setActionError(error.message || 'Checkout failed. Your cart has been kept so you can try again.')
    } finally {
      setChecking(false)
    }
  }

  if (!token) return null
  if (loading) return <div className="page-shell"><div className="dashboard-loading">Loading your cart…</div></div>
  if (loadError) return <div className="page-shell cart-page"><div className="catalog-state" role="alert"><strong>Your cart is temporarily unavailable.</strong><p>{loadError}</p><button type="button" className="btn-secondary" onClick={() => window.location.reload()}>Try again</button></div></div>

  return (
    <div className="page-shell cart-page">
      <header className="cart-page-heading">
        <p className="section-kicker">Your selected produce</p>
        <h1 className="display-heading text-4xl sm:text-5xl">Shopping cart</h1>
        <p>Check your produce and quantities before sending order requests to sellers.</p>
      </header>

      {actionError && <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950" role="alert">{actionError}</p>}

      {!cart.length ? (
        <section className="cart-empty-state rounded-2xl border border-gray-200 bg-white p-10 text-center">
          <h2 className="text-xl font-bold text-gray-900">Your cart is empty</h2>
          <p className="my-3 text-gray-600">Find fresh produce from OFM sellers and add it here.</p>
          <Link to="/market" className="btn-primary inline-flex">Explore marketplace</Link>
        </section>
      ) : (
        <form onSubmit={handleCheckout} className="cart-layout grid grid-cols-1 gap-7 lg:grid-cols-3">
          <section className="space-y-3 lg:col-span-2" aria-label="Cart items">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Selected items</h2>
              <span className="text-sm text-gray-500">{itemCount} {itemCount === 1 ? 'unit' : 'units'}</span>
            </div>
            {cart.map((item, index) => {
              const product = item.product
              const productId = product?._id || item._id || String(index)
              const currency = product ? getProductCurrency(product) : 'NGN'
              const lineTotal = product ? Number(product.price || 0) * Number(item.quantity || 0) : 0
              const minimum = Number(product?.minQuantity || 1)
              const maximum = Number(product?.quantity || 0)
              return (
                <article key={productId} className="cart-item-card flex gap-4 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
                  {product?.images?.[0]
                    ? <img src={product.images[0]} alt={product.title || 'Produce'} className="h-24 w-24 shrink-0 rounded-xl object-cover sm:h-28 sm:w-28" />
                    : <div className="grid h-24 w-24 shrink-0 place-items-center rounded-xl bg-green-50 font-serif text-green-800 sm:h-28 sm:w-28">OFM</div>}
                  <div className="min-w-0 flex-1">
                    {product ? <>
                      <Link to={`/product/${product._id}`} className="font-bold text-gray-900 hover:text-green-800">{product.title}</Link>
                      <p className="mt-1 text-sm text-gray-500">{product.category || 'Farm produce'} · {product.unit || 'unit'}</p>
                      <p className="mt-2 text-sm text-gray-700">{formatCurrency(product.price, currency)} each</p>
                      <p className="mt-1 font-bold text-green-900">{formatCurrency(lineTotal, currency)}</p>
                      {maximum < Number(item.quantity) && <p className="mt-2 text-xs font-semibold text-red-700">Only {maximum} currently available. Adjust quantity.</p>}
                    </> : <p className="font-semibold text-red-700">This listing is no longer available. Remove it to continue.</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" aria-label={`Decrease quantity of ${product?.title || 'item'}`} disabled={!product || busyItem === productId || Number(item.quantity) <= minimum} onClick={() => changeItem(productId, Number(item.quantity) - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 font-bold disabled:opacity-40">−</button>
                      <span className="min-w-8 text-center text-sm font-semibold" aria-live="polite">{item.quantity}</span>
                      <button type="button" aria-label={`Increase quantity of ${product?.title || 'item'}`} disabled={!product || busyItem === productId || Number(item.quantity) >= maximum} onClick={() => changeItem(productId, Number(item.quantity) + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-gray-200 font-bold disabled:opacity-40">+</button>
                      <button type="button" disabled={busyItem === productId} onClick={() => changeItem(productId, 'remove')} className="ml-auto text-sm font-semibold text-red-700 hover:text-red-900 disabled:opacity-50">{busyItem === productId ? 'Updating…' : 'Remove'}</button>
                    </div>
                  </div>
                </article>
              )
            })}
            <Link to="/market" className="inline-flex pt-2 text-sm font-semibold text-green-800 hover:underline">← Continue shopping</Link>
          </section>

          <aside className="cart-summary h-fit rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="text-xl font-bold text-gray-900">Order summary</h2>
            <div className="my-5 space-y-4 border-b border-gray-100 pb-5">
              <fieldset>
                <legend className="mb-3 text-sm font-semibold text-gray-800">How would you like to receive your order?</legend>
                <label className="mb-3 flex cursor-pointer items-start gap-3 text-sm">
                  <input type="radio" name="deliveryMethod" value="pickup" checked={deliveryMethod === 'pickup'} onChange={() => setDeliveryMethod('pickup')} className="mt-1" />
                  <span><strong className="block">Collect at the market</strong><span className="text-gray-500">Arrange collection with the seller.</span></span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <input type="radio" name="deliveryMethod" value="delivery" checked={deliveryMethod === 'delivery'} onChange={() => setDeliveryMethod('delivery')} className="mt-1" />
                  <span><strong className="block">Request delivery</strong><span className="text-gray-500">A transporter can be arranged after seller dispatch.</span></span>
                </label>
              </fieldset>
              {deliveryMethod === 'delivery' && <label className="grid gap-2 text-sm font-semibold text-gray-800">Delivery address
                <textarea value={deliveryAddress} onChange={event => setDeliveryAddress(event.target.value)} maxLength={500} required rows={3} placeholder="Enter the full delivery location" className="w-full rounded-lg border border-gray-300 p-3 font-normal" />
              </label>}
            </div>

            <div className="space-y-4 border-b border-gray-100 pb-5">
              <p className="text-sm font-semibold text-gray-800">Items by original listing currency</p>
              {[...currencyTotals.entries()].map(([currency, subtotal]) => (
                <div key={currency} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-gray-600">{currency} subtotal</span>
                  <strong className="text-gray-900">{formatCurrency(subtotal, currency)}</strong>
                </div>
              ))}
              <p className="text-xs leading-5 text-gray-500">Currencies are kept separate. OFM does not convert seller prices. The platform fee and final order total are calculated when each order request is created. A transporter quote is required before a delivery fee can be charged.</p>
            </div>

            <div className="py-5">
              <p className="text-sm font-semibold text-gray-800">Payment arrangement</p>
              <p className="mt-1 text-sm text-gray-600">{deliveryMethod === 'delivery' ? 'Cash on delivery' : 'Cash on pickup'}</p>
              <p className="mt-1 text-xs leading-5 text-gray-500">No online payment is taken. Payment remains outstanding until you arrange it with the seller.</p>
            </div>
            <button type="submit" disabled={checking || cart.some(item => !item.product || Number(item.quantity) > Number(item.product.quantity))} className="btn-primary w-full justify-center disabled:cursor-not-allowed disabled:opacity-50">
              {checking ? 'Placing order requests…' : 'Place order requests'}
            </button>
            <p className="mt-3 text-center text-xs leading-5 text-gray-500">Each seller receives a separate order request. You can follow progress from Orders.</p>
          </aside>
        </form>
      )}
    </div>
  )
}
