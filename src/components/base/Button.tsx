import clsx from 'clsx'
import type { ButtonHTMLAttributes } from 'react'
import { GlassButton } from '../../glass/vendor/glass-button.js'

const sizes = { s: 'sm', m: 'md', l: 'lg' } as const

export const Button = ({
  variant = 'primary',
  size = 'l',
  block = false,
  className,
  children,
  ...props
}: {
  variant?: 'primary' | 'outlined' | 'danger' | 'dangerOutlined'
  size?: 'l' | 'm' | 's'
  block?: boolean
} & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <GlassButton
    asChild
    size={sizes[size]}
    material={variant === 'primary' || variant === 'danger' ? 'tinted' : 'clear'}
    className={clsx(
      variant === 'primary' && 'workspace-primary',
      variant === 'danger' && 'workspace-danger',
      variant === 'dangerOutlined' && 'workspace-danger-text',
      block && 'w-full',
      className
    )}
  >
    <button type="button" {...props}>{children}</button>
  </GlassButton>
)
