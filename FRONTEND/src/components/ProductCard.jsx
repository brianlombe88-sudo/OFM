import React from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency, getProductCurrency } from '../utils/currency'

function locationLabel(location = {}) {
  return [location.town, location.district, location.province].filter(Boolean).join(', ')
}

export default function ProductCard({ product }) {
  const image = product.images?.[0]
  const available = Number(product.quantity) > 0 && !product.isSoldOut
  const currency = getProductCurrency(product)
  const location = locationLabel(product.location)

  return (
    <article className="product-card">
      <Link to={`/product/${product._id}`} aria-label={`View ${product.title}`}>
        <div className="product-card-image-wrap">
          {image
            ? <img className="product-card-image" src={image} alt={product.title} loading="lazy" />
            : <div className="product-card-placeholder" aria-hidden="true">OFM</div>}
          <span className={`product-stock${available ? '' : ' out'}`}>{available ? 'Available' : 'Sold out'}</span>
        </div>
      </Link>
      <div className="product-card-body">
        <div className="product-card-category">{product.category || 'Farm produce'}{product.isFeatured && product.featuredUntil && new Date(product.featuredUntil) > new Date() ? ' · FEATURED' : ''}</div>
        <Link to={`/product/${product._id}`}><h3 className="product-card-title" title={product.title}>{product.title}</h3></Link>
        <div className="product-card-meta">
          <span>{location || 'Location not listed'}</span>
          <span>{available ? `${product.quantity} ${product.unit || 'units'}` : 'Unavailable'}</span>
        </div>
        <div className="product-card-footer">
          <div className="product-price">
            {formatCurrency(product.price, currency)}
            <span className="product-price-code">per {product.unit || "unit"}</span>
          </div>
          <div className="product-seller" title={product.seller?.name || 'OFM seller'}>
            {product.seller?._id ? <Link to={`/seller/${product.seller._id}`}>{product.seller.name || 'OFM seller'}</Link> : (product.seller?.name || 'OFM seller')}
          </div>
        </div>
      </div>
    </article>
  )
}
