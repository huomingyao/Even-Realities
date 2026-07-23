// ============================================================
// Unicorn Dash G2 - 输入处理模块
// 将 G2 触摸板手势映射为游戏输入
// ============================================================

import { InputType } from './types'

/**
 * 事件类型常量 (来自 OsEventTypeList)
 * 注意: protobuf 零值省略, CLICK_EVENT(0) 会是 undefined
 */
const SCROLL_TOP_EVENT = 1    // 向上滑动
const SCROLL_BOTTOM_EVENT = 2 // 向下滑动
const DOUBLE_CLICK_EVENT = 3  // 双击
const FOREGROUND_ENTER = 4    // 前台进入
const FOREGROUND_EXIT = 5     // 前台退出

export interface InputManager {
  getLastInput(): InputType
  clearInput(): void
  isForeground(): boolean
}

/**
 * 设置输入处理, 订阅 bridge 事件
 */
export function setupInput(bridge: any): InputManager {
  let lastInput: InputType = InputType.NONE
  let foreground = true

  bridge.onEvenHubEvent((event: any) => {
    // 处理触摸板手势 (textEvent)
    if (event.textEvent) {
      const type = event.textEvent.eventType ?? 0
      if (type === 0) {
        // 单击 (CLICK_EVENT, protobuf 零值省略) = 跳跃/确认
        lastInput = InputType.JUMP
      } else if (type === SCROLL_TOP_EVENT) {
        // 向上滑动 = 跳跃
        lastInput = InputType.JUMP
      } else if (type === SCROLL_BOTTOM_EVENT) {
        // 向下滑动 = 菜单操作
        lastInput = InputType.MENU_DOWN
      } else if (type === DOUBLE_CLICK_EVENT) {
        // 双击 = 开始/重新开始
        lastInput = InputType.START
      }
    }

    // 处理系统事件 (sysEvent)
    if (event.sysEvent) {
      const type = event.sysEvent.eventType ?? 0
      if (type === 0) {
        // 单击 (undefined → 0) = 跳跃
        lastInput = InputType.JUMP
      } else if (type === DOUBLE_CLICK_EVENT) {
        // 双击 = 开始
        lastInput = InputType.START
      } else if (type === FOREGROUND_ENTER) {
        foreground = true
      } else if (type === FOREGROUND_EXIT) {
        foreground = false
      }
    }
  })

  return {
    getLastInput: () => lastInput,
    clearInput: () => { lastInput = InputType.NONE },
    isForeground: () => foreground,
  }
}
