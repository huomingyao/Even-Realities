// ============================================================
// Unicorn Dash G2 - 主入口
// 官方 Image-Based App Pattern:
//   - 全屏透明文本容器 = 事件捕获层 (isEventCapture: 1)
//   - 288x144 图像容器 = 游戏画面 (4-bit 灰度 framebuffer)
// 帧循环串行化: 每帧 await updateImageRawData, BLE 自然限速
// ============================================================

import {
  waitForEvenAppBridge,
  TextContainerProperty,
  ImageContainerProperty,
  CreateStartUpPageContainer,
  ImageRawDataUpdate,
} from '@evenrealities/even_hub_sdk'

import { GameState } from './types'
import { setupInput } from './input'
import { createGame, tickGame } from './game'
import { composeFrame, FB_W, FB_H } from './renderer'

// ============================================================
// 常量
// ============================================================

const HS_KEY = 'unicorn_dash_high_score'
/** 图像容器在 576x288 画布上居中 */
const IMG_X = Math.floor((576 - FB_W) / 2)   // 144
const IMG_Y = Math.floor((288 - FB_H) / 2)   // 72
/** PLAYING 状态最小帧间隔 (模拟器上 BLE 很快, 防止游戏速度失控) */
const MIN_FRAME_MS = 380
/** 单次 BLE 调用超时保护 */
const BLE_TIMEOUT_MS = 4000

const EVENT_LAYER_ID = 1
const EVENT_LAYER_NAME = 'eventLayer'
const SCREEN_ID = 2
const SCREEN_NAME = 'gameScreen'

// ============================================================
// 主程序
// ============================================================

async function main() {
  // 1. 等待 SDK Bridge 就绪
  const bridge = await waitForEvenAppBridge()
  console.log('[UnicornDash] Bridge ready')

  // 2. 创建启动页: 透明事件层 (后) + 图像层 (前)
  const eventLayer = new TextContainerProperty({
    xPosition: 0,
    yPosition: 0,
    width: 576,
    height: 288,
    containerID: EVENT_LAYER_ID,
    containerName: EVENT_LAYER_NAME,
    content: ' ',          // 单空格, 不能为空
    isEventCapture: 1,     // 恰好 1 个容器捕获事件
    borderWidth: 0,
    borderColor: 0,
    paddingLength: 0,
    zOrderIndex: 1,        // 后层
  })

  const imageLayer = new ImageContainerProperty({
    xPosition: IMG_X,
    yPosition: IMG_Y,
    width: FB_W,
    height: FB_H,
    containerID: SCREEN_ID,
    containerName: SCREEN_NAME,
    zOrderIndex: 2,        // 前层
  })

  const pageConfig = new CreateStartUpPageContainer({
    containerTotalNum: 2,
    textObject: [eventLayer],
    imageObject: [imageLayer],
  })
  const result = await bridge.createStartUpPageContainer(pageConfig)

  if (result !== 0) {
    // one-shot 限制: vite HMR 热重载后页面已存在, 退用 rebuild 重画
    console.warn('[UnicornDash] createStartUpPageContainer:', result, '- trying rebuild')
    const rebuilt = await bridge.rebuildPageContainer(pageConfig)
    if (!rebuilt) {
      console.error('[UnicornDash] rebuildPageContainer also failed')
      return
    }
  }
  console.log('[UnicornDash] Page created (event layer + image layer)')

  // 3. 输入 + 高分
  const inputManager = setupInput(bridge)

  let highScore = 0
  try {
    const saved = await bridge.getLocalStorage(HS_KEY)
    if (saved) highScore = parseInt(saved, 10) || 0
  } catch {
    // 首次运行无高分
  }

  const game = createGame(highScore)

  // 4. 屏幕输出: 浏览器预览 + PNG 编码器
  // 注意: updateImageRawData 接受的是 *编码后* 的图像文件 (PNG/JPEG 等),
  // SDK/宿主内部解码并转 4-bit 灰度 —— 直接发原始像素字节会因无法识别
  // 图像格式而 sendFailed (模拟器: "image format could not be determined")
  const screen = setupScreen()

  // 5. 帧循环: tick → 合成 → 串行发送
  let lastHash = -1

  while (true) {
    const t0 = Date.now()

    if (!inputManager.isForeground()) {
      await sleep(300)
      continue
    }

    const input = inputManager.getLastInput()
    inputManager.clearInput()

    tickGame(game, input)
    const fb = composeFrame(game)
    screen.draw(fb)

    // 帧去重: 菜单等静态画面不重复发送, 省 BLE 带宽
    const hash = hashFrame(fb)
    if (hash !== lastHash) {
      try {
        const png = await screen.encodePng(fb)
        const status = await withTimeout(
          bridge.updateImageRawData(
            new ImageRawDataUpdate({
              containerID: SCREEN_ID,
              containerName: SCREEN_NAME,
              imageData: png,
            }),
          ),
          BLE_TIMEOUT_MS,
        )
        if (status === 'success') {
          lastHash = hash
        } else {
          console.warn('[UnicornDash] updateImageRawData:', status)
        }
      } catch (e) {
        console.warn('[UnicornDash] frame send failed/timeout, retry next tick', e)
      }
    }

    // 死亡时持久化高分 (与其他 bridge 调用串行)
    if (game.justDied) {
      game.justDied = false
      try {
        await bridge.setLocalStorage(HS_KEY, String(game.highScore))
      } catch {
        // 存储失败忽略
      }
    }

    // 帧间隔控制: PLAYING 限速, 其他状态快速轮询输入
    const elapsed = Date.now() - t0
    const waitMs = game.state === GameState.PLAYING
      ? Math.max(80, MIN_FRAME_MS - elapsed)
      : 120
    await sleep(waitMs)
  }
}

// ============================================================
// 辅助
// ============================================================

function sleep(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms))
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('ble timeout')), ms)),
  ])
}

/** 采样哈希 (每 16 字节取 1 个, FNV-1a 简化) */
function hashFrame(fb: Uint8Array): number {
  let h = 2166136261
  for (let i = 0; i < fb.length; i += 16) {
    h ^= fb[i]
    h = Math.imul(h, 16777619)
  }
  return h
}

/**
 * 屏幕输出:
 * - draw():      浏览器预览, 4-bit framebuffer 画成绿色像素 (2x CSS 放大)
 * - encodePng(): 离屏灰度 canvas → PNG 字节, 供 updateImageRawData 发送。
 *               灰度 RGB = v*17, 宿主转 4-bit 时 round(v*17/255*15)=v 无损还原
 */
function setupScreen() {
  const canvas = document.getElementById('preview') as HTMLCanvasElement | null
  const ctx = canvas?.getContext('2d') ?? null
  const img = ctx ? ctx.createImageData(FB_W, FB_H) : null

  const encCanvas = document.createElement('canvas')
  encCanvas.width = FB_W
  encCanvas.height = FB_H
  const encCtx = encCanvas.getContext('2d')
  const encImg = encCtx ? encCtx.createImageData(FB_W, FB_H) : null

  return {
    draw(fb: Uint8Array) {
      if (!ctx || !img) return
      const d = img.data
      for (let i = 0; i < fb.length; i++) {
        const v = fb[i] * 17         // 0-15 → 0-255
        const o = i * 4
        d[o] = Math.floor(v * 0.24)  // R — 近似 G2 绿 #3CFA44
        d[o + 1] = v                 // G
        d[o + 2] = Math.floor(v * 0.27) // B
        d[o + 3] = fb[i] > 0 ? 255 : 40
      }
      ctx.putImageData(img, 0, 0)
    },

    async encodePng(fb: Uint8Array): Promise<Uint8Array> {
      if (!encCtx || !encImg) throw new Error('encode canvas unavailable')
      const d = encImg.data
      for (let i = 0; i < fb.length; i++) {
        const v = fb[i] * 17
        const o = i * 4
        d[o] = v
        d[o + 1] = v
        d[o + 2] = v
        d[o + 3] = 255
      }
      encCtx.putImageData(encImg, 0, 0)
      const blob = await new Promise<Blob | null>(resolve =>
        encCanvas.toBlob(resolve, 'image/png'),
      )
      if (!blob) throw new Error('png encode failed')
      return new Uint8Array(await blob.arrayBuffer())
    },
  }
}

// 启动
main().catch(err => {
  console.error('[UnicornDash] Fatal error:', err)
})
