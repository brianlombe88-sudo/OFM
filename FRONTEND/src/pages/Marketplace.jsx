import React from 'react'
import ProductCatalog from '../components/ProductCatalog'

export default function Marketplace() {
  return (
    <div className="page-shell">
      <header className="mb-7">
        <p className="section-kicker">Browse without an account</p>
        <h1 className="display-heading mb-2 text-4xl text-gray-900 sm:text-5xl">The marketplace</h1>
        <p className="max-w-2xl text-base leading-7 text-gray-600">
          Search real listings from registered sellers. Prices remain in each seller’s chosen currency.
        </p>
      </header>
      <ProductCatalog />
    </div>
  )
}
