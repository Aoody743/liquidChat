import clsx from 'clsx'
import { GlassSelect } from '../../glass/vendor/glass-select.js'

export type SelectOption<T extends string> = { value: T; label: string; lang?: string }

export const Select = <T extends string>({
  value,
  options,
  onChange,
  placeholder,
  ariaLabel,
  className,
  disabled = false,
}: {
  value: T
  options: SelectOption<T>[]
  onChange: (value: T) => void
  placeholder?: string
  ariaLabel?: string
  className?: string
  disabled?: boolean
}) => (
  <GlassSelect
    label={<span className="sr-only">{ariaLabel}</span>}
    value={options.some((option) => option.value === value) ? value : null}
    options={options.map((option) => ({
      value: option.value,
      label: <span lang={option.lang}>{option.label}</span>,
    }))}
    onValueChange={(next) => {
      const option = options.find((option) => option.value === next)
      if (option) {
        onChange(option.value)
      }
    }}
    placeholder={placeholder}
    className={clsx('max-w-full !gap-0', className)}
    disabled={disabled}
  />
)
