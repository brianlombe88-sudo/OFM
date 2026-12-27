import React from 'react'

const paths = {
  home: <><path d="m3 10 9-7 9 7"/><path d="M5 9v11h14V9"/><path d="M9 20v-6h6v6"/></>,
  'arrow-left': <><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></>,
  'arrow-right': <><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></>,
  'arrow-up-right': <><path d="M7 17 17 7"/><path d="M8 7h9v9"/></>,
  search: <><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/></>,
  cart: <><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.9a2 2 0 0 0 1.9-1.4L22 8H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
  store: <><path d="M3 10h18l-1.5-6h-15L3 10Z"/><path d="M5 10v10h14V10M9 20v-6h6v6"/><path d="M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/></>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
  package: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/></>,
  truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="19" r="1.5"/><circle cx="18" cy="19" r="1.5"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  close: <><path d="m6 6 12 12M18 6 6 18"/></>,
  plus: <><path d="M12 5v14M5 12h14"/></>,
  'plus-circle': <><circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/></>,
  'user-plus': <><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></>,
  'user-circle': <><circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="3"/><path d="M6.5 19a6 6 0 0 1 11 0"/></>,
  'log-out': <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  'layout-dashboard': <><rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/></>,
  leaf: <><path d="M20 4c-8 0-14 4-14 11a5 5 0 0 0 5 5c7 0 11-6 9-16Z"/><path d="M4 21c3-5 7-8 13-11"/></>,
  wheat: <><path d="M12 22V3"/><path d="M12 8c-4 0-6-2-6-5 4 0 6 2 6 5ZM12 13c-4 0-6-2-6-5 4 0 6 2 6 5ZM12 18c-4 0-6-2-6-5 4 0 6 2 6 5ZM12 8c4 0 6-2 6-5-4 0-6 2-6 5ZM12 13c4 0 6-2 6-5-4 0-6 2-6 5ZM12 18c4 0 6-2 6-5-4 0-6 2-6 5Z"/></>,
  carrot: <><path d="m7 8 10 1-5 12-5-13Z"/><path d="M11 8 8 3M13 8l4-5M9 9 4 7"/></>,
  egg: <path d="M12 3c-4 0-7 7-7 12a7 7 0 0 0 14 0c0-5-3-12-7-12Z"/>,
  milk: <><path d="M8 3h8l2 4-1 14H7L6 7l2-4Z"/><path d="M8 3v4h8V3M7 11h10"/></>,
  apple: <><path d="M12 8c-3-4-9-2-9 4 0 5 4 9 8 9 1 0 2-1 3-1s2 1 3 1c4 0 7-4 7-9 0-6-6-8-9-4h-3Z"/><path d="M12 8c0-3 1-5 4-6"/></>,
  star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z"/>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h5"/><circle cx="16" cy="14" r=".7" fill="currentColor"/></>,
  image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
  'trending-up': <><path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/></>,
  'clipboard-list': <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6a1.5 1.5 0 0 0-1.5-1.5h-3A1.5 1.5 0 0 0 9 4.5ZM9 10h6M9 14h6M9 18h3"/></>,
  warehouse: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10Z"/><path d="M3 10h18M7 21v-7h4v7M15 14h2v3h-2z"/></>,
  'shield-check': <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  handshake: <><path d="m8 12 3-3a2 2 0 0 1 3 0l1 1"/><path d="m3 11 4-4 4 2M21 11l-4-4-3 2"/><path d="m7 13 4 4a2 2 0 0 0 3 0l4-4M3 11l-1 1 4 5 2-2M21 11l1 1-4 5-2-2"/></>,
  'chart-no-axes-combined': <><path d="M3 3v18h18"/><path d="m7 14 4-4 4 4 6-7"/><path d="M17 7h4v4"/></>,
  'help-circle': <><circle cx="12" cy="12" r="9"/><path d="M9.6 9a2.5 2.5 0 1 1 4.2 1.8c-1.1 1-1.8 1.3-1.8 3M12 17h.01"/></>
}

export default function Icon({ name, size = 20, className = '' }) {
  const drawing = paths[name] || paths['help-circle']
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{drawing}</svg>
}
