import * as React from 'react'

type Variant = 'default' | 'outline' | 'secondary' | 'destructive'
type Size = 'default' | 'sm'

const variantClasses: Record<Variant, string> = {
  default: 'background:#111827;color:#fff;border:1px solid #111827;',
  outline: 'background:#fff;color:#111827;border:1px solid #d1d5db;',
  secondary: 'background:#e5e7eb;color:#111827;border:1px solid #e5e7eb;',
  destructive: 'background:#dc2626;color:#fff;border:1px solid #dc2626;',
}

const sizeClasses: Record<Size, string> = {
  default: 'padding:0.6rem 1rem;font-size:0.95rem;',
  sm: 'padding:0.45rem 0.75rem;font-size:0.82rem;',
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'default', size = 'default', style, ...props },
  ref
) {
  return (
    <button
      ref={ref}
      style={{
        borderRadius: 12,
        cursor: props.disabled ? 'not-allowed' : 'pointer',
        opacity: props.disabled ? 0.65 : 1,
        ...Object.fromEntries(
          `${variantClasses[variant]}${sizeClasses[size]}`
            .split(';')
            .filter(Boolean)
            .map((rule) => rule.split(':'))
        ),
        ...(style || {}),
      }}
      {...props}
    />
  )
})
