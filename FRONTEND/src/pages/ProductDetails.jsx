import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { addToCart as apiAddToCart, createOrder, getProduct, getProductReviews, trackAnalyticsEvent, likeProduct } from '../api'
import { formatCurrency, getProductCurrency } from '../utils/currency'

function locationLabel(location = {}) {
  return [location.town, location.district, location.province].filter(Boolean).join(', ')
}

export default function ProductDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const token = localStorage.getItem('fm_token')
  const [product, setProduct] = useState(null)
  const [reviews, setReviews] = useState([])
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(0)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      try {
        const result = await getProduct(id)
        if (!result.product) throw new Error(result.message || 'Product not found.')
        if (active) { setProduct(result.product); setLikeCount(result.product.likes?.length || 0); const me = JSON.parse(localStorage.getItem('fm_user') || 'null'); setLiked(Boolean(me?.id && result.product.likes?.some(userId => String(userId) === String(me.id)))) }
        trackAnalyticsEvent({ type: 'product_view', productId: id })
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not load this product.')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => { active = false }
  }, [id])

  useEffect(() => {
    let active = true
    getProductReviews(id)
      .then(result => { if (active) setReviews(result.reviews || []) })
      .catch(() => { if (active) setReviews([]) })
      .finally(() => { if (active) setReviewsLoading(false) })
    return () => { active = false }
  }, [id])

  async function toggleLike() {
    if (!token) { navigate('/login'); return }
    const result = await likeProduct(id, token)
    if (typeof result.liked === 'boolean') { setLiked(result.liked); setLikeCount(Number(result.likes) || 0) }
    else setNotice(result.message || 'Could not update like.')
  }

  async function purchase(action) {
    if (!token) {
      navigate('/login')
      return
    }
    setWorking(true)
    setNotice('')
    try {
      const result = action === 'cart'
        ? await apiAddToCart(id, quantity, token)
        : await createOrder(id, quantity, 'pickup', null, token)
      if (action === 'cart' && result.cart) {
        setNotice('Added to your cart.')
      } else if (action === 'buy' && result.order) {
        navigate('/orders')
      } else {
        throw new Error(result.message || 'The request could not be completed.')
      }
    } catch (requestError) {
      setNotice(requestError.message || 'The request could not be completed.')
    } finally {
      setWorking(false)
    }
  }

  if (loading) return <div className="page-shell product-detail-page"><div className="dashboard-loading">Loading product details…</div></div>
  if (error || !product) return <div className="page-shell"><div className="catalog-state" role="alert">{error || 'Product not found.'}<p><Link className="btn-secondary" to="/market">Back to marketplace</Link></p></div></div>

  const currency = getProductCurrency(product)
  const location = locationLabel(product.location)
  const available = Number(product.quantity) > 0 && !product.isSoldOut
  const averageRating = reviews.length
    ? (reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length).toFixed(1)
    : null

  return (
    <div className="page-shell">
      <Link to="/market" className="mb-5 inline-flex font-semibold text-green-800 hover:underline">← Marketplace</Link>
      <div className="product-detail-layout grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,.9fr)]">
        <div className="product-gallery overflow-hidden rounded-2xl border border-gray-200 bg-white">
          {product.images?.[0]
            ? <img src={product.images[0]} alt={product.title} className="aspect-[1.2] w-full object-cover" />
            : <div className="product-card-placeholder aspect-[1.2] text-5xl">OFM</div>}
          {product.images?.length > 1 && <div className="grid grid-cols-4 gap-2 p-3">{product.images.slice(1, 5).map((image, index) => <img key={`${image}-${index}`} src={image} alt={`${product.title} view ${index + 2}`} className="aspect-square w-full rounded-lg object-cover" />)}</div>}
        </div>

        <section className="product-detail-info">
          <div className="section-kicker">{product.category || 'Farm produce'}</div>
          <h1 className="display-heading mt-2 text-4xl text-gray-900 sm:text-5xl">{product.title}</h1>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600">
            {averageRating && <span><strong className="text-amber-700">★ {averageRating}</strong> · {reviews.length} reviews</span>}
            <span>{location || 'Location not listed'}</span><button type="button" onClick={toggleLike} className="font-bold text-green-800" aria-pressed={liked}>{liked ? '♥ Liked' : '♡ Like'} · {likeCount}</button>
          </div>
          <p className="mt-6 whitespace-pre-line leading-7 text-gray-700">{product.description || 'The seller has not added a description yet.'}</p>

          <div className="surface-card product-purchase-card mt-7 p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-gray-100 pb-5">
              <div>
                <p className="text-sm text-gray-500">Price per {product.unit || 'unit'}</p>
                <p className="mt-1 text-3xl font-extrabold text-green-900">{formatCurrency(product.price, currency)}</p>
                <p className="mt-1 text-xs font-bold tracking-wider text-gray-500">{currency} · seller’s original listing currency</p>
              </div>
              <span className={`status-pill${available ? '' : ' danger'}`}>{available ? `${product.quantity} ${product.unit || 'units'} available` : 'Out of stock'}</span>
            </div>

            {product.seller && <div className="border-b border-gray-100 py-5">
              <p className="text-xs font-bold uppercase tracking-wider text-gray-500">Listed by</p>
              <p className="mt-1 font-bold text-gray-900">{product.seller.name || 'OFM seller'}</p>
              <p className="text-sm capitalize text-gray-600">{product.seller.role || 'Seller'}{product.seller.location?.town ? ` · ${product.seller.location.town}` : ''}</p>
            </div>}

            {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-900">{notice}</p>}
            <label className="field-label mt-5">Quantity
              <input
                className="form-control max-w-36"
                type="number"
                min={product.minQuantity || 1}
                max={product.quantity}
                value={quantity}
                onChange={event => setQuantity(Math.max(1, Number(event.target.value) || 1))}
                disabled={!available}
              />
            </label>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button type="button" className="btn-primary" disabled={!available || working} onClick={() => purchase('cart')}>{working ? 'Working…' : 'Add to cart'}</button>
              <button type="button" className="btn-secondary" disabled={!available || working} onClick={() => purchase('buy')}>Buy now</button>
              <button type="button" className="btn-secondary sm:col-span-2" disabled={Boolean(product.isPaused) || working} onClick={() => navigate(token ? '/negotiations?product=' + id : '/login')}>Make an offer / pre-order</button>
            </div>
            {!token && <p className="mt-4 text-center text-sm text-gray-600"><Link to="/login" className="font-bold text-green-800">Sign in</Link> or <Link to="/register" className="font-bold text-green-800">create an account</Link> to order.</p>}
          </div>
        </section>
      </div>

      <section className="product-reviews mt-12 border-t border-gray-200 pt-8">
        <p className="section-kicker">Buyer feedback</p>
        <h2 className="display-heading mb-5 text-3xl">Product reviews</h2>
        {reviewsLoading ? <p className="text-gray-500">Loading reviews…</p> : reviews.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map(review => <article key={review._id} className="surface-card p-5">
              <div className="flex justify-between gap-4"><strong>{review.reviewer?.name || 'OFM buyer'}</strong><span className="text-amber-700">{'★'.repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}</span></div>
              <p className="mt-2 text-gray-700">{review.comment}</p>
              <time className="mt-3 block text-xs text-gray-500">{new Date(review.createdAt).toLocaleDateString()}</time>
            </article>)}
          </div>
        ) : <p className="text-gray-600">No reviews yet.</p>}
      </section>
    </div>
  )
}
