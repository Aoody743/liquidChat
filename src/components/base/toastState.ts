import { createElement } from 'react'
import { translate, type LinkedMessage } from '../../i18n/index.js'
import { toast } from '../../glass/vendor/glass-toast.js'

export const showToast = (message: LinkedMessage | string) => {
  if (typeof message === 'string') {
    toast(message, { duration: 3000 })
    return
  }
  const link = message.link
  toast(translate(message.key, message.params), {
    type: message.type,
    duration: link ? 5000 : 3000,
    description: link && createElement(
      'a',
      { href: link.href, target: '_blank', rel: 'noreferrer', className: 'underline' },
      translate(link.key)
    ),
  })
}
