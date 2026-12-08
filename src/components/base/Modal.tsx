import clsx from 'clsx'
import type { ReactNode } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { workspaceGlass } from '../../glass/workspaceGlass.js'
import { GlassButton } from '../../glass/vendor/glass-button.js'
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogTitle,
} from '../../glass/vendor/glass-dialog.js'
import { IconCloseOutline16 } from './icons.js'
import styles from './Modal.module.css'

export const Modal = ({
  title,
  children,
  footer,
  closable = false,
  className,
  mainClassName,
  onClose,
}: {
  title: ReactNode
  children?: ReactNode
  footer?: ReactNode
  closable?: boolean
  className?: string
  mainClassName?: string
  onClose: () => void
}) => {
  const t = useTranslate()
  return (
    <GlassDialog open onOpenChange={(open) => { if (!open) { onClose() } }}>
      <GlassDialogContent
        className={clsx(styles.pane, 'rounded-[20px]', className)}
        data-glass-material="overlay"
        optics={workspaceGlass.optics}
      >
        <div className={styles.header} data-modal-header="">
          <GlassDialogTitle>{title}</GlassDialogTitle>
          {closable ? (
            <GlassButton
              size="sm"
              className="w-8 !px-0"
              icon={<IconCloseOutline16 />}
              aria-label={t('close')}
              onClick={onClose}
            />
          ) : null}
        </div>
        {children ? <div className={clsx(styles.main, mainClassName)}>{children}</div> : null}
        {footer ? <div className={styles.footer}>{footer}</div> : null}
      </GlassDialogContent>
    </GlassDialog>
  )
}
