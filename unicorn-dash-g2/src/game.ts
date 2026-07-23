// ============================================================
// Unicorn Dash G2 - 游戏核心逻辑 (帧同步)
// 每次渲染帧发送完成后推进 1 tick, 帧率由 BLE 传输自然限速
// 物理参数针对 ~2.5 FPS 调校 (原版 60 FPS 等效手感)
// ============================================================

import {
  GameState, InputType,
  Game, GameObject,
  LW, GROUND, PLAYER_X,
  OBSTACLE_SPEED, JUMP_OFFSETS,
  GHOST_DIST_MIN, GHOST_DIST_MAX,
  STAR_DIST_MIN, STAR_DIST_MAX,
  STAR_Y, STAR_SCORE, BONUS_DURATION,
} from './types'

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

/** 创建初始游戏状态 (菜单) */
export function createGame(highScore: number = 0): Game {
  return {
    state: GameState.MENU,
    player: createPlayer(),
    objects: [],
    particles: [],
    score: 0,
    highScore,
    frame: 0,
    bgFar: 0,
    bgNear: 0,
    starPhase: 0,
    bonusTicks: 0,
    justDied: false,
  }
}

function createPlayer() {
  return { y: GROUND, jumpFrame: -1, onGround: true, runFrame: 0 }
}

/** 开始一局新游戏 (保留高分) */
export function startRun(game: Game): void {
  game.state = GameState.PLAYING
  game.player = createPlayer()
  game.score = 0
  game.frame = 0
  game.bonusTicks = 0
  game.justDied = false

  // 3 个对象槽位 (与原版一致): 2 幽灵 + 1 星星, 初始分布在屏幕右侧远处
  game.objects = [
    { x: LW + randInt(GHOST_DIST_MIN, GHOST_DIST_MAX), y: GROUND, type: 'ghost' },
    { x: LW + randInt(GHOST_DIST_MIN + 80, GHOST_DIST_MAX + 120), y: GROUND, type: 'ghost' },
    { x: LW + randInt(STAR_DIST_MIN, STAR_DIST_MAX), y: STAR_Y, type: 'star' },
  ]

  // 24 个拖尾粒子
  game.particles = []
  for (let i = 0; i < 24; i++) {
    game.particles.push({ x: 0, y: 0, life: 0, lifeCount: 0 })
  }
}

/** 推进 1 tick */
export function tickGame(game: Game, input: InputType): void {
  switch (game.state) {
    case GameState.MENU:
      if (input === InputType.JUMP || input === InputType.START) startRun(game)
      break
    case GameState.PLAYING:
      tickPlaying(game, input)
      break
    case GameState.GAME_OVER:
      // frame 继续走, 驱动 "TAP" 提示闪烁
      game.frame++
      if (input === InputType.JUMP || input === InputType.START) startRun(game)
      break
  }
}

// ------------------------------------------------------------
// PLAYING 主逻辑
// ------------------------------------------------------------

function tickPlaying(game: Game, input: InputType): void {
  game.frame++
  const p = game.player

  // ---- 1. 输入: 跳跃 ----
  if ((input === InputType.JUMP || input === InputType.START) && p.onGround) {
    p.onGround = false
    p.jumpFrame = 0
  }

  // ---- 2. 跳跃弧线推进 ----
  if (!p.onGround) {
    p.jumpFrame++
    if (p.jumpFrame >= JUMP_OFFSETS.length - 1) {
      p.jumpFrame = -1
      p.onGround = true
      p.y = GROUND
    } else {
      p.y = GROUND + JUMP_OFFSETS[p.jumpFrame]
    }
  }

  // ---- 3. 跑动动画 (地面时每 2 帧换一帧, 跳跃时定格第 0 帧) ----
  if (p.onGround) {
    if (game.frame % 2 === 0) p.runFrame = (p.runFrame + 1) % 3
  } else {
    p.runFrame = 0
  }

  // ---- 4. 背景视差滚动 (远 2px/帧, 近 4px/帧, tile 宽 24) ----
  game.bgFar = (game.bgFar + 2) % 24
  game.bgNear = (game.bgNear + 4) % 24

  // ---- 5. 天空星星闪烁 (每 4 帧换相位) ----
  if (game.frame % 4 === 0) {
    game.starPhase = (game.starPhase + 1) % 5
  }

  // ---- 6. 障碍物移动 + 出屏重生 ----
  for (const obj of game.objects) {
    obj.x -= OBSTACLE_SPEED
    if (obj.x < -16) {
      resetObject(obj)
    }
  }

  // ---- 7. 碰撞检测 (AABB, 碰撞箱与原版一致) ----
  // 独角兽碰撞箱: (x+4, y-9, 7x8); 对象碰撞箱: (x+4, y-8, 8x8)
  const ux = PLAYER_X + 4
  const uy = p.y - 9
  for (const obj of game.objects) {
    const ox = obj.x + 4
    const oy = obj.y - 8
    const hit = ux < ox + 8 && ux + 7 > ox && uy < oy + 8 && uy + 8 > oy
    if (!hit) continue

    if (obj.type === 'ghost') {
      game.state = GameState.GAME_OVER
      if (game.score > game.highScore) {
        game.highScore = game.score
      }
      game.justDied = true
      return
    } else {
      game.score += STAR_SCORE
      if (game.bonusTicks <= 0) resetParticles(game)
      game.bonusTicks = BONUS_DURATION
      resetObject(obj)
    }
  }

  // ---- 8. 奖励拖尾粒子 ----
  if (game.bonusTicks > 0) {
    game.bonusTicks--
    tickParticles(game)
  }

  // ---- 9. 计分 (每 tick +1) ----
  game.score++
}

/** 对象出屏后在屏幕右侧随机距离重生 (原版 objectReset 的简化) */
function resetObject(obj: GameObject): void {
  if (obj.type === 'ghost') {
    obj.x = LW + randInt(GHOST_DIST_MIN, GHOST_DIST_MAX)
    // 35% 概率悬浮 (低空飘过, 不跳也能躲过; 地面幽灵必须跳)
    obj.y = Math.random() < 0.35 ? GROUND - randInt(6, 14) : GROUND
  } else {
    obj.x = LW + randInt(STAR_DIST_MIN, STAR_DIST_MAX)
    obj.y = STAR_Y
  }
}

// ------------------------------------------------------------
// 粒子系统 (移植原版: 奖励期间从独角兽位置向左飘)
// ------------------------------------------------------------

function resetParticles(game: Game): void {
  for (const pt of game.particles) {
    pt.life = 0
    pt.lifeCount = 0
    pt.x = PLAYER_X + 4
    pt.y = game.player.y - 3
  }
}

function tickParticles(game: Game): void {
  for (const pt of game.particles) {
    pt.x -= 2
    if (pt.lifeCount > pt.life) {
      pt.life = 4 + randInt(0, 8)
      pt.lifeCount = 0
      pt.y = game.player.y - 3 + (Math.random() < 0.5 ? -randInt(0, 4) : randInt(0, 4))
      pt.x = PLAYER_X + 4
    } else {
      pt.lifeCount++
    }
  }
}
