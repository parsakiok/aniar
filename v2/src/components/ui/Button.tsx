import type { ButtonHTMLAttributes, ReactNode } from 'react'

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'primary' | 'danger' | 'ghost' | 'dangerSolid'
  size?: 'md' | 'sm'
  icon?: boolean
  children?: ReactNode
}
export function Button({ variant = 'default', size = 'md', icon, className = '', type = 'button', ...rest }: Props) {
  const v = variant === 'dangerSolid' ? 'danger solid' : variant === 'default' ? '' : variant
  return <button type={type} className={`btn ${v} ${size === 'sm' ? 'sm' : ''} ${icon ? 'icon' : ''} ${className}`} {...rest} />
}
