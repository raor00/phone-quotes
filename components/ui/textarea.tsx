import * as React from 'react'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ style, ...props }, ref) {
    return (
      <textarea
        ref={ref}
        style={{
          width: '100%',
          borderRadius: 12,
          border: '1px solid #d1d5db',
          padding: '0.75rem 0.8rem',
          background: '#fff',
          ...(style || {}),
        }}
        {...props}
      />
    )
  }
)
