import * as React from 'react'

export function Label(props: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label style={{ display: 'block', fontWeight: 600, marginBottom: 6 }} {...props} />
}
