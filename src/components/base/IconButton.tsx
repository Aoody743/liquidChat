import clsx from 'clsx'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Tooltip, type TooltipPlacement } from './Tooltip.js'
import { GlassButton } from '../../glass/vendor/glass-button.js'

export const IconButton = ({
  icon,
  size = 'xs',
  tooltip,
  tooltipPlacement,
  className,
  ...props
}: {
  icon: ReactNode
  size?: 'xs' | 'm' | 'xl'
  tooltip?: string
  tooltipPlacement?: TooltipPlacement
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'>) => {
  const button = (
    <GlassButton
      asChild
      size={size === 'xs' ? 'sm' : size === 'm' ? 'md' : 'lg'}
      className={clsx('!px-0 aspect-square shrink-0', className)}
      icon={icon}
    >
      <button type="button" aria-label={tooltip} {...props} />
    </GlassButton>
  )
  return tooltip ? (
    <Tooltip content={tooltip} placement={tooltipPlacement}>
      {button}
    </Tooltip>
  ) : (
    button
  )
}
