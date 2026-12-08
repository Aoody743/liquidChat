import { useTheme } from '../../app/theme.js'
import { setReasoningEffort, useSettings } from '../../services/settings.js'
import { useTranslate } from '../../i18n/index.js'
import { RangeSlider } from '../../glass/vendor/controls/RangeSlider.js'
import {
  GlassPopover,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '../../glass/vendor/glass-popover.js'
import { IconChevronDownOutline14 } from '../base/icons.js'
import styles from './ReasoningControl.module.css'

const levels = ['none', 'low', 'high', 'max'] as const
const labels = ['effortOff', 'effortLow', 'effortHigh', 'effortMax'] as const
const restThumb = { w: 56, h: 48 }
const pressedThumb = { w: 116, h: 70 }

export const ReasoningControl = ({
  anchor,
  docked,
  disabled,
}: {
  anchor: string
  docked: boolean
  disabled: boolean
}) => {
  const t = useTranslate()
  const theme = useTheme()
  const value = useSettings((state) => Math.max(0, levels.indexOf(state.reasoningEffort)))
  const formatValue = (index: number) => t(labels[Math.round(index)])
  const label = formatValue(value)

  return (
    <GlassPopover tempo="quick" opening="stretch">
      <GlassPopoverTrigger
        className={styles.trigger}
        aria-label={`${t('reasoningEffort')}: ${label}`}
        disabled={disabled}
      >
        <span className={styles.provider}>DeepSeek</span>
        <span className={styles.value}>{label}</span>
        <IconChevronDownOutline14 />
      </GlassPopoverTrigger>
      <GlassPopoverContent
        className={styles.panel}
        anchor={anchor}
        over="edge"
        align="end"
        side={docked ? 'top' : 'bottom'}
        sideOffset={10}
        collisionPadding={16}
        aria-label={t('reasoningEffort')}
        initialFocus="input[type='range']"
      >
        <div className={styles.heading}>
          <GlassPopoverTitle className={styles.level}>{label}</GlassPopoverTitle>
          <span className={styles.model}>DeepSeek Flash</span>
        </div>
        <RangeSlider
          label={t('reasoningEffort')}
          value={value}
          min={0}
          max={levels.length - 1}
          step={1}
          formatValue={formatValue}
          ticks={levels.length}
          showValue={false}
          size="lg"
          theme={theme}
          color={theme === 'dark' ? '#6e92ef' : '#4c62c5'}
          restFrost={0.64}
          refraction={23}
          dispersion={0.07}
          rimIntensity={0.7}
          pressSpeed={23}
          pressBounce={0.16}
          restThumb={restThumb}
          pressedThumb={pressedThumb}
          onChange={(index) => {
            const effort = levels[Math.round(index)]
            if (effort) {
              setReasoningEffort(effort)
            }
          }}
        />
      </GlassPopoverContent>
    </GlassPopover>
  )
}
