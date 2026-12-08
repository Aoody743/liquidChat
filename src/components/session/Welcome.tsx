import { useIsMobile } from '../../app/viewport.js'
import { useTranslate } from '../../i18n/index.js'
import { useSettings } from '../../services/settings.js'
import { getDraft, setDraftText } from '../../services/chat/drafts.js'
import { sendMessage } from '../../services/chat/store.js'
import { ChatInput } from '../chatInput/ChatInput.js'
import { MobileHeader } from './MobileHeader.js'
import styles from './Welcome.module.css'
import { ReferenceSurface } from '../../glass/ReferenceSurface.js'

/** 新对话：问候语 + 输入框。桌面端居中；移动端输入框吸底 */
export const Welcome = () => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  const demo = useSettings((state) => !state.apiKey)
  return (
    <div className={styles.container}>
      {isMobile ? <MobileHeader /> : null}
      <div className={styles.welcome}>
        <div className={styles.greeting} data-glass-text="">
          {t('welcomeMessageChat250808')}
        </div>
        <ChatInput sessionId={null} />
        {demo ? (
          <button
            type="button"
            className="glass-demo-start"
            data-glass="control"
            data-glass-radius="999"
            data-glass-host=""
            data-glass-kind="button"
            onClick={() => {
              if (!getDraft(null).text.trim()) {
                setDraftText(null, t('demoPrompt'))
              }
              sendMessage(null)
            }}
          >
            <ReferenceSurface />
            {t('demoStart')}
            <span aria-hidden="true"> ↗</span>
          </button>
        ) : null}
        {isMobile ? (
          <div className={styles.caveat} data-glass-caption="">
            {t('contentCaveat')}
          </div>
        ) : null}
      </div>
    </div>
  )
}
