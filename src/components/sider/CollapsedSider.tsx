import { IconPanelLeftOutline16, NewChatIcon } from '../base/icons.js'
import { useTranslate } from '../../i18n/index.js'
import { setSiderCollapsed } from '../../services/settings.js'
import { newChat } from '../../services/chat/store.js'
import { IconButton } from '../base/IconButton.js'
import styles from './Sider.module.css'

/** 收起后左上角的按钮组 */
export const CollapsedSider = () => {
  const t = useTranslate()
  return (
    <div className={styles.collapsed}>
      <IconButton size="m" tooltip={t('expandSiderbarButton')} tooltipPlacement="bottom"
        icon={<IconPanelLeftOutline16 />} onClick={() => setSiderCollapsed(false)} />
      <IconButton size="m" tooltip={t('newChat')} tooltipPlacement="bottom"
        icon={<NewChatIcon />} onClick={newChat} />
    </div>
  )
}
