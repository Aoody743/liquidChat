import type { ReactNode } from 'react'
import { GlassLens } from './ReferenceSurface.js'

export type GlassSegmentOption<Value extends string> = {
  value: Value
  label: ReactNode
}

export const GlassSegments = <Value extends string>({
  value,
  options,
  label,
  onChange,
  kind = 'radio',
  className,
}: {
  value: Value
  options: GlassSegmentOption<Value>[]
  label: string
  onChange: (value: Value) => void
  kind?: 'radio' | 'tab'
  className?: string
}) => (
  <div
    role={kind === 'tab' ? 'tablist' : 'radiogroup'}
    aria-label={label}
    className={className}
    data-glass-host=""
  >
    <GlassLens value={value} />
    {options.map((option) => {
      const selected = option.value === value
      return (
        <button
          key={option.value}
          type="button"
          role={kind}
          aria-selected={kind === 'tab' ? selected : undefined}
          aria-checked={kind === 'radio' ? selected : undefined}
          className="glass-segment"
          onClick={() => onChange(option.value)}
        >
          {selected ? <span className="glass-segment-highlight" data-glass-highlight="" /> : null}
          <span className="glass-segment-label">{option.label}</span>
        </button>
      )
    })}
  </div>
)
