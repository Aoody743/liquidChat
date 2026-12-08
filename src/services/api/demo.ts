import type { CreateMessageRequest, MessageStreamEvent } from './types.js'

/** Feed the same reply events used by a live conversation, entirely in the browser. */
export async function* streamDemoReply(
  body: CreateMessageRequest,
  signal: AbortSignal,
  chinese: boolean
): AsyncGenerator<MessageStreamEvent> {
  const question = body.messages.findLast((message) => message.role === 'user')?.content
  const text = typeof question === 'string'
    ? question
    : question?.flatMap((block) => block.type === 'text' ? [block.text] : []).join(' ') ?? ''
  const glass = /glass|玻璃|设置|settings|折射/i.test(text)
  const reply = chinese
    ? glass
      ? '试着把鼠标慢慢移到输入框或按钮边缘。玻璃光标会拉出一条亮边，然后和控件融在一起。\n\n打开 **设置 → 外观**，可以边移动鼠标，边调折射、模糊和通透度。'
      : '这是一条本地演示回复。你已经开启了一段对话，可以继续发消息、切换会话，或打开设置试试玻璃效果。'
    : glass
      ? 'Move your cursor slowly toward the composer or a button. The glass droplet stretches at the edge and merges with the control.\n\nOpen **Settings → Appearance** to try changing refraction, blur, and transparency as you move.'
      : 'This is a local demo reply. You can send another message, switch conversations, or open Settings to try the glass effects.'

  signal.throwIfAborted()
  yield { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }
  for (const chunk of Array.from(reply.matchAll(/.{1,12}|\n/gu), (match) => match[0])) {
    await new Promise<void>((resolve) => setTimeout(resolve, 26))
    signal.throwIfAborted()
    yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: chunk } }
  }
  yield { type: 'content_block_stop', index: 0 }
  yield {
    type: 'message_delta',
    delta: {
      stop_reason: 'end_turn',
      stop_sequence: null,
      title: text.trim().replace(/\s+/g, ' ').slice(0, 34) || (chinese ? '演示对话' : 'Demo chat'),
    },
  }
  yield { type: 'message_stop' }
}
