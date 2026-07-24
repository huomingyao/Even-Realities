// ============================================================
// Dino Dash G2 - 像素 framebuffer 渲染器
// 输出 288x144 的 4-bit 灰度像素 (每字节 0-15), 供 image 容器显示
// 逻辑画面 128x64 (Arduboy 原生) 2x 放大 = 256x128, 居中放置
// ============================================================

import {
  Game, GameState,
  LW, LH, PLAYER_X,
} from './types'
import {
  Sprite,
  LOGO_DINO, DINO, DINO_MASK,
  CACTUS, CACTUS_MASK, CLOUD,
  BG_A, BG_B, MOON,
  STAR_ANIM, STAR_ITEM, STAR_ITEM_MASK,
  FONT_3X5, FONT_W, FONT_H, FONT_SPACING,
} from './sprites'

/** 16x16 精灵的绘制 y 偏移 (底部对齐) */
const SPRITE_OFFSET = 15

// ---- 物理 (framebuffer) 尺寸: image 容器上限 288x144 ----
export const FB_W = 288
export const FB_H = 144

// ---- 逻辑画面 2x 放大后的摆放偏移 (居中) ----
const SCALE = 2
const OX = Math.floor((FB_W - LW * SCALE) / 2)   // 16
const OY = Math.floor((FB_H - LH * SCALE) / 2)   // 8

// ---- 灰度亮度 (G2 16 级绿, 黑色 = 透明) ----
const V_FULL = 15   // 主角/障碍物/文字
const V_MOON = 14
const V_PARTICLE = 12
const V_UI = 12     // 菜单/GAME OVER 文字
const V_SKYSTAR = 10
const V_CLOUD = 8   // 云朵 (比远山稍亮)
const V_FAR = 6     // 远山 (灰度层次)

// ---- 天空星星位置, 相位由 game.starPhase 驱动 ----
const SKY_STARS: ReadonlyArray<readonly [number, number]> = [
  [2, 13], [23, 3], [27, 24], [42, 7], [59, 16],
  [77, 8], [92, 21], [109, 9], [116, 17],
]

// ---- 云朵位置 (固定x, 随帧数缓慢左移) ----
const CLOUD_POSITIONS: ReadonlyArray<readonly [number, number]> = [
  [10, 6], [55, 14], [95, 4],
]

// ============================================================
// 绘制原语
// ============================================================

/** 写一个逻辑像素 (2x2 物理像素块), 自动裁剪 */
function setLPx(fb: Uint8Array, x: number, y: number, v: number): void {
  if (x < 0 || x >= LW || y < 0 || y >= LH) return
  const px = OX + x * SCALE
  const py = OY + y * SCALE
  const i0 = py * FB_W + px
  const i1 = i0 + FB_W
  fb[i0] = v
  fb[i0 + 1] = v
  fb[i1] = v
  fb[i1 + 1] = v
}

/** 绘制精灵: px=1 处写亮度 v */
function blit(fb: Uint8Array, sp: Sprite, x: number, y: number, v: number): void {
  for (let sy = 0; sy < sp.h; sy++) {
    for (let sx = 0; sx < sp.w; sx++) {
      if (sp.px[sy * sp.w + sx]) setLPx(fb, x + sx, y + sy, v)
    }
  }
}

/** 绘制遮罩: px=1 处清 0 (透明 = 镂空背景) */
function blitMask(fb: Uint8Array, sp: Sprite, x: number, y: number): void {
  blit(fb, sp, x, y, 0)
}

/** 3x5 像素字体文本 */
function text(fb: Uint8Array, x: number, y: number, s: string, v: number): void {
  let cx = x
  for (const ch of s.toUpperCase()) {
    const glyph = FONT_3X5[ch] ?? FONT_3X5[' ']
    for (let r = 0; r < FONT_H; r++) {
      const bits = glyph[r]
      for (let c = 0; c < FONT_W; c++) {
        if ((bits >> (FONT_W - 1 - c)) & 1) setLPx(fb, cx + c, y + r, v)
      }
    }
    cx += FONT_W + FONT_SPACING
  }
}

/** 文本宽度 (用于居中) */
function textW(s: string): number {
  return s.length * (FONT_W + FONT_SPACING) - FONT_SPACING
}

function pad8(n: number): string {
  return String(Math.min(n, 99999999)).padStart(8, '0')
}

// ============================================================
// 图层渲染
// ============================================================

/** 背景层 1: 月亮 + 闪烁星 + 云朵 */
function renderSky(fb: Uint8Array, game: Game): void {
  blit(fb, MOON, 12, 4, V_MOON)
  for (let i = 0; i < SKY_STARS.length; i++) {
    const [sx, sy] = SKY_STARS[i]
    const frame = (game.starPhase + i) % STAR_ANIM.length
    blit(fb, STAR_ANIM[frame], sx, sy, V_SKYSTAR)
  }
  // 云朵 (缓慢左移, 出屏后回卷)
  for (let i = 0; i < CLOUD_POSITIONS.length; i++) {
    const [baseX, cy] = CLOUD_POSITIONS[i]
    const offset = Math.floor(game.frame / 3)
    const cx = ((baseX - offset) % (LW + 24) + LW + 24) % (LW + 24) - 12
    blit(fb, CLOUD, cx, cy, V_CLOUD)
  }
}

/** 背景层 2: 远山 (24x36 tile @ y=28, 灰色慢速滚动) */
function renderFarMountains(fb: Uint8Array, game: Game): void {
  for (let i = 0; i <= 6; i++) {
    blit(fb, BG_A, i * 24 - game.bgFar, 28, V_FAR)
  }
}

/** 背景层 3: 沙漠地面剪影 (24x24 tile @ y=41, 清黑镂空遮挡远山) */
function renderNearGround(fb: Uint8Array, game: Game): void {
  for (let i = 0; i <= 6; i++) {
    blitMask(fb, BG_B, i * 24 - game.bgNear, 41)
  }
}

/** 障碍物: 先遮罩镂空, 再画本体 */
function renderObjects(fb: Uint8Array, game: Game): void {
  for (const obj of game.objects) {
    const dy = obj.y - SPRITE_OFFSET
    if (obj.type === 'cactus') {
      blitMask(fb, CACTUS_MASK, obj.x, dy)
      blit(fb, CACTUS, obj.x, dy, V_FULL)
    } else {
      blitMask(fb, STAR_ITEM_MASK, obj.x, dy)
      blit(fb, STAR_ITEM, obj.x, dy, V_FULL)
    }
  }
}

/** 恐龙: 3 帧跑动动画 / 跳跃定格 */
function renderDino(fb: Uint8Array, game: Game): void {
  const dy = game.player.y - SPRITE_OFFSET
  blitMask(fb, DINO_MASK[game.player.runFrame], PLAYER_X, dy)
  blit(fb, DINO[game.player.runFrame], PLAYER_X, dy, V_FULL)
}

/** 奖励拖尾粒子 */
function renderParticles(fb: Uint8Array, game: Game): void {
  if (game.bonusTicks <= 0) return
  for (const pt of game.particles) {
    setLPx(fb, pt.x, pt.y, V_PARTICLE)
  }
}

/** 游戏内分数: 右上角 8 位, 破纪录时带 HI 前缀 */
function renderScore(fb: Uint8Array, game: Game): void {
  const s = pad8(game.score)
  text(fb, LW - textW(s) - 2, 2, s, V_FULL)
  if (game.score > game.highScore) {
    text(fb, LW - textW(s) - 2 - textW('HI') - 4, 2, 'HI', V_FULL)
  }
}

// ============================================================
// 场景合成
// ============================================================

/** 菜单: 恐龙 logo + 高分 + 开始提示 */
function composeMenu(fb: Uint8Array, game: Game): void {
  // 恐龙 logo 居中偏上 (20x24 精灵)
  const logoX = Math.floor((LW - 20) / 2)
  blit(fb, LOGO_DINO, logoX, 2, V_FULL)

  // "DINO DASH" 标题文字
  const title = 'DINO DASH'
  text(fb, Math.floor((LW - textW(title)) / 2), 30, title, V_FULL)

  // 高分
  const hi = 'HI ' + game.highScore
  text(fb, Math.floor((LW - textW(hi)) / 2), 40, hi, V_UI)

  // 开始提示
  const hint = 'TAP TO START'
  text(fb, Math.floor((LW - textW(hint)) / 2), 54, hint, V_UI)
}

/** 游戏进行中 */
function composePlaying(fb: Uint8Array, game: Game): void {
  renderSky(fb, game)
  renderFarMountains(fb, game)
  renderNearGround(fb, game)
  renderObjects(fb, game)
  renderDino(fb, game)
  renderParticles(fb, game)
  renderScore(fb, game)
}

/** 游戏结束: 场景定格 + 结算 */
function composeGameOver(fb: Uint8Array, game: Game): void {
  renderSky(fb, game)
  renderObjects(fb, game)
  renderDino(fb, game)

  const go = 'GAME OVER'
  text(fb, Math.floor((LW - textW(go)) / 2), 14, go, V_FULL)

  const sc = 'SCORE ' + pad8(game.score)
  text(fb, Math.floor((LW - textW(sc)) / 2), 26, sc, V_UI)

  const hi = 'HI ' + pad8(game.highScore)
  text(fb, Math.floor((LW - textW(hi)) / 2), 34, hi, V_UI)

  if ((game.frame >> 2) % 2 === 0) {
    const tap = 'TAP TO RETRY'
    text(fb, Math.floor((LW - textW(tap)) / 2), 54, tap, V_UI)
  }
}

/**
 * 合成一帧: 返回 288x144 的 4-bit 灰度像素 (0-15/字节)
 */
export function composeFrame(game: Game): Uint8Array {
  const fb = new Uint8Array(FB_W * FB_H)
  switch (game.state) {
    case GameState.MENU:
      composeMenu(fb, game)
      break
    case GameState.PLAYING:
      composePlaying(fb, game)
      break
    case GameState.GAME_OVER:
      composeGameOver(fb, game)
      break
  }
  return fb
}
