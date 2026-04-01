import * as React from 'react'

export interface CheckboxProps {
  id?: string
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

export function Checkbox({ id, checked = false, onCheckedChange }: CheckboxProps) {
  return (
    <input
      id={id}
      type='checkbox'
      checked={checked}
      onChange={(event) => onCheckedChange?.(event.target.checked)}
      style={{ width: 16, height: 16 }}
    />
  )
}
