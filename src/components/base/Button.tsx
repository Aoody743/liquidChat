import clsx from 'clsx'
import type { ButtonHTMLAttributes } from 'react'
import { ReferenceSurface } from '../../glass/ReferenceSurface.js'
import styles from './Button.module.css'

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
  <button
    type="button"
    className={clsx(styles.button, styles[variant], styles[size], block && styles.block, className)}
    data-glass="control"
    data-glass-radius="999"
    data-glass-tone={variant}
    data-glass-host=""
    data-glass-kind="button"
    {...props}
  >
    <ReferenceSurface />
    {children}
  </button>
)
