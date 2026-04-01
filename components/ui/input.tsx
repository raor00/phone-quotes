import * as React from 'react'

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ style, ...props }, ref) {
    return (
      <input
        ref={ref}
        style={{
          width: '100%',
          minHeight: 42,
          borderRadius: 12,
          border: '1px solid #d1d5db',
          padding: '0.65rem 0.8rem',
          background: '#fff',
          ...(style || {}),
        }}
        {...props}
      />
    )
  }
)
