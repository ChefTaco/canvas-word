import { EDITOR_CLIPBOARD } from '../dataset/constant/Editor'
import { DeepRequired } from '../interface/Common'
import { IEditorOption } from '../interface/Editor'
import { IElement } from '../interface/Element'
import {
  createDomFromElementList,
  getNonDeletedElementList,
  sanitizeClipboardHTML,
  zipElementList
} from './element'

export interface IClipboardData {
  text: string
  elementList: IElement[]
}

// The copied fragment is kept in localStorage so it can be pasted, with its
// structure, into an editor in another tab of the same origin. Anything else
// on the origin can write that key, so it is read as untrusted data: a value
// that is not a text and a list of elements is ignored and removed, and the
// paste falls back to the system clipboard. Storage may also be unavailable.
const MAX_CLIPBOARD_ELEMENT_DEPTH = 64

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isClipboardElementList(value: unknown, depth = 0): boolean {
  if (!Array.isArray(value) || depth > MAX_CLIPBOARD_ELEMENT_DEPTH) return false
  return value.every(element => {
    if (!isRecord(element) || typeof element.value !== 'string') return false
    const { valueList, control, trList } = element
    if (
      valueList !== undefined &&
      !isClipboardElementList(valueList, depth + 1)
    ) {
      return false
    }
    if (control !== undefined) {
      if (!isRecord(control)) return false
      if (
        control.value !== undefined &&
        control.value !== null &&
        !isClipboardElementList(control.value, depth + 1)
      ) {
        return false
      }
    }
    if (trList !== undefined) {
      if (!Array.isArray(trList)) return false
      return trList.every(
        tr =>
          isRecord(tr) &&
          Array.isArray(tr.tdList) &&
          tr.tdList.every(
            td => isRecord(td) && isClipboardElementList(td.value, depth + 1)
          )
      )
    }
    return true
  })
}

function parseClipboardData(clipboardText: string): IClipboardData | null {
  let data: unknown
  try {
    // A stored "__proto__" key must never reach an object merge.
    data = JSON.parse(clipboardText, (key, value) =>
      key === '__proto__' ? undefined : value
    )
  } catch {
    return null
  }
  if (
    !isRecord(data) ||
    typeof data.text !== 'string' ||
    !isClipboardElementList(data.elementList)
  ) {
    return null
  }
  return { text: data.text, elementList: <IElement[]>data.elementList }
}

export function setClipboardData(data: IClipboardData) {
  try {
    localStorage.setItem(
      EDITOR_CLIPBOARD,
      JSON.stringify({
        text: data.text,
        elementList: data.elementList
      })
    )
  } catch {
    // Storage is full or unavailable: an older fragment must not answer for
    // this copy.
    removeClipboardData()
  }
}

export function getClipboardData(): IClipboardData | null {
  let clipboardText: string | null = null
  try {
    clipboardText = localStorage.getItem(EDITOR_CLIPBOARD)
  } catch {
    return null
  }
  if (clipboardText === null) return null
  const data = parseClipboardData(clipboardText)
  if (!data) removeClipboardData()
  return data
}

export function removeClipboardData() {
  try {
    localStorage.removeItem(EDITOR_CLIPBOARD)
  } catch {
    // storage unavailable
  }
}

export async function writeClipboardItem(
  text: string,
  html: string,
  elementList: IElement[]
) {
  if (!text && !html && !elementList.length) return
  const plainText = new Blob([text], { type: 'text/plain' })
  const htmlText = new Blob([html], { type: 'text/html' })
  if (window.ClipboardItem) {
    // @ts-ignore
    const item = new ClipboardItem({
      [plainText.type]: plainText,
      [htmlText.type]: htmlText
    })
    await window.navigator.clipboard.write([item])
  } else {
    const fakeElement = document.createElement('div')
    fakeElement.setAttribute('contenteditable', 'true')
    // Never parse markup in the live document: parse it inertly and sanitize.
    fakeElement.append(sanitizeClipboardHTML(html))
    document.body.append(fakeElement)
    // add new range
    const selection = window.getSelection()
    const range = document.createRange()
    // 增加尾行换行字符避免dom复制缺失
    const br = document.createElement('span')
    br.innerText = '\n'
    fakeElement.append(br)
    // 扩选选区并执行复制
    range.selectNodeContents(fakeElement)
    selection?.removeAllRanges()
    selection?.addRange(range)
    document.execCommand('copy')
    fakeElement.remove()
  }
  // 编辑器结构化数据
  setClipboardData({ text, elementList })
}

export async function writeElementList(
  elementList: IElement[],
  options: DeepRequired<IEditorOption>
) {
  const clipboardElementList = getNonDeletedElementList(elementList)
  const clipboardDom = createDomFromElementList(clipboardElementList, options)
  // 写入剪贴板
  document.body.append(clipboardDom)
  const text = clipboardDom.innerText
  // 先追加后移除，否则innerText无法解析换行符
  clipboardDom.remove()
  const html = clipboardDom.innerHTML
  if (!text && !html && !clipboardElementList.length) return
  await writeClipboardItem(
    text,
    html,
    zipElementList(clipboardElementList, { isClone: false })
  )
}

export function getIsClipboardContainFile(clipboardData: DataTransfer) {
  let isFile = false
  for (let i = 0; i < clipboardData.items.length; i++) {
    const item = clipboardData.items[i]
    if (item.kind === 'file') {
      isFile = true
      break
    }
  }
  return isFile
}
