import React from 'react'

const LABELS = {
  pending: 'Order request placed',
  paid: 'Payment recorded',
  processing: 'Seller is preparing the order',
  ready: 'Order ready for collection',
  shipped: 'Seller dispatched the order',
  delivered: 'Buyer confirmed receipt',
  cancelled: 'Order cancelled',
  requested: 'Delivery request opened',
  accepted: 'Transporter assigned',
  pickedup: 'Produce picked up',
  intransit: 'Delivery in transit',
  delivery_requested: 'Delivery request opened',
  delivery_accepted: 'Transporter assigned',
  delivery_pickedup: 'Produce picked up',
  delivery_intransit: 'Delivery in transit',
  delivery_delivered: 'Transporter recorded delivery'
}

function collectEvents(order) {
  const orderEvents = (Array.isArray(order?.events) ? order.events : []).map(event => ({ ...event, source: 'order' }))
  const deliveryEvents = (Array.isArray(order?.deliveryRequest?.events) ? order.deliveryRequest.events : []).map(event => ({ ...event, source: 'delivery' }))
  const seen = new Set()
  return [...orderEvents, ...deliveryEvents]
    .filter(event => {
      const key = [event.status, event.at || '', event.note || ''].join('|')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime())
}

export default function OrderTimeline({ order }) {
  const events = collectEvents(order)
  return (
    <section className="dashboard-panel mt-5" aria-labelledby="order-activity-heading">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><p className="section-kicker">Order history</p><h2 id="order-activity-heading">Progress & updates</h2></div>
        <span className="text-xs text-gray-500">{events.length} {events.length === 1 ? 'update' : 'updates'}</span>
      </div>
      {events.length ? <ol className="mt-5 space-y-4">
        {events.map((event, index) => (
          <li key={event._id || [event.status, event.at, index].join('-')} className="flex gap-3">
            <span className="mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-green-100 text-sm font-bold text-green-800" aria-hidden="true">✓</span>
            <div className="min-w-0 flex-1 border-b border-gray-100 pb-4 last:border-0 last:pb-0">
              <p className="font-semibold text-gray-900">{LABELS[event.status] || String(event.status || 'Order update').replaceAll('_', ' ')}</p>
              {event.note && <p className="mt-1 break-words text-sm text-gray-600">{event.note}</p>}
              {event.at && <time className="mt-1 block text-xs text-gray-500" dateTime={new Date(event.at).toISOString()}>{new Date(event.at).toLocaleString()}</time>}
            </div>
          </li>
        ))}
      </ol> : <p className="mt-4 text-sm text-gray-600">No progress updates have been recorded yet.</p>}
    </section>
  )
}
