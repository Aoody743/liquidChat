import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import { IconMicFill16, IconMicOutline16 } from '../base/icons.js'
import { Tooltip } from '../base/Tooltip.js'
import type { VoiceInputStatus } from './useVoiceInput.js'
import styles from './VoiceButton.module.css'
import { GlassButton } from '../../glass/vendor/glass-button.js'

/**
 * 语音输入按钮。
 * 录音中为两层圆：外层半透明光圈 + 内层实心品牌色；
 * 外层先展开、内层随后放大，之后外层按固定节奏呼吸，与音量无关。
 * 按钮左侧显示「录音中 Ns」，窄屏不展示读秒。
 */
export const VoiceButton = ({
  status,
  disabled = false,
  seconds,
  onClick,
}: {
  status: VoiceInputStatus
  /** 非安全上下文中按钮置灰，tooltip 提示录音需要 HTTPS */
  disabled?: boolean
  /** 本次录音已录秒数，录音中显示在按钮左侧 */
  seconds: number
  onClick: () => void
}) => {
  const t = useTranslate()
  const recording = status === 'recording'

  const label = disabled
    ? t('voiceInputRequiresHttps')
    : recording
      ? t('voiceInputStop')
      : status === 'transcribing'
        ? t('voiceInputCancel')
        : t('voiceInput')

  return (
    <>
      {recording ? <span className={styles.timer}>{t('voiceInputTimer', { seconds })}</span> : null}
      <Tooltip content={label}>
        <GlassButton
          type="button"
          size="md"
          material={recording ? 'tinted' : 'clear'}
          className={clsx('w-10 !px-0', recording && 'workspace-danger')}
          aria-label={label}
          aria-pressed={recording}
          disabled={disabled}
          onClick={onClick}
          icon={
            recording ? <IconMicFill16 /> : status === 'transcribing' ? (
              <span className={styles.loading} />
            ) : <IconMicOutline16 />
          }
        >
        </GlassButton>
      </Tooltip>
    </>
  )
}
