import React from 'react'
import { CURRENCY_OPTIONS } from '../utils/currency'

export default function CurrencySelect({ value, onChange, name = 'currency', className = 'form-control', ...props }) {
  return (
    <select name={name} value={value} onChange={onChange} className={className} {...props}>
      {CURRENCY_OPTIONS.map(({ code, name: label }) => (
        <option key={code} value={code}>{code} — {label}</option>
      ))}
    </select>
  )
}
