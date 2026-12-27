import React, { useState, useEffect } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { getCart, removeFromCart, updateCartItem, clearCart, checkout as apiCheckout, addToCart } from '../api'
import { formatCurrency, getProductCurrency } from '../utils/currency'

export default function Cart() {
  const navigate = useNavigate()
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [checking, setChecking] = useState(false)
  const [deliveryMethod, setDeliveryMethod] = useState('pickup')
  const [deliveryAddress, setDeliveryAddress] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('cash_on_pickup')

  const token = localStorage.getItem('fm_token')

  useEffect(() => {
    if (!token) {
      navigate('/login')
    } else {
      loadCart()
    }
  }, [token, navigate])

  const loadCart = async () => {
    try {
      const data = await getCart(token)
      setCart(data.cart?.items || [])
    } catch (error) {
      console.error('Failed to load cart:', error)
    }
    setLoading(false)
  }

  const handleRemoveFromCart = async (productId) => {
    try {
      const res = await removeFromCart(productId, token)
      if (res.cart) {
        setCart(res.cart.items)
      }
    } catch (error) {
      alert('Failed to remove from cart')
    }
  }

  const handleUpdateQuantity = async (productId, newQty) => {
    if (newQty < 1) return
    try {
      const res = await updateCartItem(productId, newQty, token)
      if (res.cart) {
        setCart(res.cart.items)
      }
    } catch (error) {
      alert('Failed to update quantity')
    }
  }

  const handleCheckout = async () => {
    if (cart.length === 0) {
      alert('Your cart is empty')
      return
    }

    if (deliveryMethod === 'delivery' && !deliveryAddress.trim()) {
      alert('Please enter a delivery address')
      return
    }

    setChecking(true)
    try {
      const items = cart.map(item => ({
        productId: item.product._id,
        quantity: item.quantity
      }))

      const res = await apiCheckout(items, deliveryMethod, deliveryAddress, paymentMethod, token)
      if (res.orders) {
        alert('Order requests placed. Payment has not been collected. Check Orders for seller updates.')
        await clearCart(token)
        navigate('/orders')
      } else {
        alert(res.message || 'Checkout failed')
      }
    } catch (error) {
      alert('Checkout failed: ' + error.message)
    }
    setChecking(false)
  }

  if (loading) return <p className="text-center py-8">Loading cart...</p>
  if (!token) return <p className="text-center py-8">Please log in to view your cart</p>

  const currencyTotals = cart.reduce((groups, item) => {
    if (!item.product) return groups
    const currency = getProductCurrency(item.product)
    const lineSubtotal = Number(item.product.price) * Number(item.quantity)
    const platformFee = Math.round(lineSubtotal * 0.01)
    const deliveryFee = deliveryMethod === 'delivery' ? 50 : 0
    const deliveryFeeTax = Math.round(deliveryFee * 0.01)
    const current = groups.get(currency) || { subtotal: 0, platformFee: 0, deliveryFee: 0, total: 0 }
    current.subtotal += lineSubtotal
    current.platformFee += platformFee
    current.deliveryFee += deliveryFee + deliveryFeeTax
    current.total += lineSubtotal + platformFee + deliveryFee + deliveryFeeTax
    groups.set(currency, current)
    return groups
  }, new Map())

  return (
    <div className="page-shell cart-page">
      <header className="cart-page-heading"><p className="section-kicker">Your selected produce</p><h1 className="display-heading text-4xl sm:text-5xl">Shopping cart</h1><p>Review quantities, delivery preferences and totals before placing your order.</p></header>

      <div className="cart-layout grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Cart Items */}
        <div className="lg:col-span-2">
          {cart.length === 0 ? (
            <div className="cart-empty-state bg-white p-8 rounded-lg shadow-md text-center">
              <p className="text-gray-600 mb-4">Your cart is empty</p>
              <Link to="/market" className="text-green-600 font-semibold hover:underline">
                Continue Shopping →
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map((item) => (
                <div key={item.product._id} className="cart-item-card bg-white p-6 rounded-lg shadow-md">
                  <div className="flex gap-4">
                    {/* Product Image */}
                    {item.product.images?.[0]
                      ? <img src={item.product.images[0]} alt={item.product.title} className="h-20 w-20 flex-shrink-0 rounded-lg object-cover" />
                      : <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-lg bg-green-50 font-serif text-green-800">OFM</div>}

                    {/* Product Details */}
                    <div className="flex-1">
                      <h3 className="font-bold text-lg">{item.product.title}</h3>
                      <p className="text-gray-600 text-sm mb-2">{item.product.category}</p>
                      <p className="text-gray-600 text-sm">
                        {formatCurrency(item.product.price, getProductCurrency(item.product))} × {item.quantity} = <span className="font-bold">{formatCurrency(item.product.price * item.quantity, getProductCurrency(item.product))}</span>
                      </p>
                    </div>

                    {/* Quantity Controls */}
                    <div className="flex flex-col items-end justify-between">
                      <button
                        onClick={() => handleRemoveFromCart(item.product._id)}
                        className="text-red-600 hover:text-red-800 font-semibold text-sm"
                      >
                        ✕ Remove
                      </button>
                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => handleUpdateQuantity(item.product._id, item.quantity - 1)}
                          className="px-2 py-1 bg-gray-200 hover:bg-gray-300 rounded"
                        >
                          −
                        </button>
                        <span className="px-3 py-1 bg-gray-100 rounded min-w-10 text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => handleUpdateQuantity(item.product._id, item.quantity + 1)}
                          className="px-2 py-1 bg-gray-200 hover:bg-gray-300 rounded"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Checkout Summary */}
        <div className="lg:col-span-1">
          <div className="cart-summary bg-white p-6 rounded-lg shadow-md sticky top-4">
            <h3 className="text-2xl font-bold mb-6">Order Summary</h3>

            {/* Delivery Method */}
            <div className="mb-6 pb-6 border-b">
              <label className="block font-semibold mb-3">Delivery Method</label>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    value="pickup"
                    checked={deliveryMethod === 'pickup'}
                    onChange={(e) => { setDeliveryMethod(e.target.value); setPaymentMethod(e.target.value === 'delivery' ? 'cash_on_delivery' : 'cash_on_pickup') }}
                    className="w-4 h-4"
                  />
                  <span>Pickup at Market</span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="radio"
                    value="delivery"
                    checked={deliveryMethod === 'delivery'}
                    onChange={(e) => setDeliveryMethod(e.target.value)}
                    className="w-4 h-4"
                  />
                  <span>Delivery to Address</span>
                </label>
              </div>
            </div>

            {/* Delivery Address */}
            {deliveryMethod === 'delivery' && (
              <div className="mb-6 pb-6 border-b">
                <label className="block font-semibold mb-2">Delivery Address</label>
                <textarea
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Enter full delivery address"
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  rows={3}
                />
              </div>
            )}

            <div className="mb-6 pb-6 border-b">
              <label className="block font-semibold mb-3">Payment method</label>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="radio" name="paymentMethod" value={deliveryMethod === 'delivery' ? 'cash_on_delivery' : 'cash_on_pickup'}
                    checked={paymentMethod === (deliveryMethod === 'delivery' ? 'cash_on_delivery' : 'cash_on_pickup')}
                    onChange={event => setPaymentMethod(event.target.value)} className="w-4 h-4"/>
                  <span>{deliveryMethod === 'delivery' ? 'Cash on delivery' : 'Cash on pickup'}</span>
                </label>
              </div>
              <p className="mt-2 text-xs text-gray-500">Online Mobile Money and bank payments will appear when a verified payment provider is connected. No payment is taken at this step.</p>
            </div>

            {/* Pricing */}
            <div className="mb-6 space-y-4 border-b pb-6 text-sm">
              {[...currencyTotals.entries()].map(([currency, totals]) => (
                <div key={currency} className="space-y-2">
                  <p className="font-bold text-gray-800">{currency} order summary</p>
                  <div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span>{formatCurrency(totals.subtotal, currency)}</span></div>
                  <div className="flex justify-between"><span className="text-gray-600">Platform fee</span><span>{formatCurrency(totals.platformFee, currency)}</span></div>
                  {deliveryMethod === 'delivery' && <div className="flex justify-between"><span className="text-gray-600">Delivery & fee</span><span>{formatCurrency(totals.deliveryFee, currency)}</span></div>}
                  <div className="flex justify-between border-t pt-2 font-bold"><span>Total · {currency}</span><span>{formatCurrency(totals.total, currency)}</span></div>
                </div>
              ))}
              <p className="text-xs text-gray-500">Each currency is shown separately. No exchange conversion is applied.</p>
            </div>

            {/* Total */}
            <div className="mb-6">
              <div className="mb-6"><span className="text-xl font-bold">Totals by currency</span></div>

              <button
                onClick={handleCheckout}
                disabled={cart.length === 0 || checking}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white font-bold py-3 rounded-lg transition"
              >
                {checking ? 'Processing...' : 'Proceed to Checkout'}
              </button>
            </div>

            <Link
              to="/market"
              className="block text-center text-green-600 hover:text-green-800 font-semibold"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
