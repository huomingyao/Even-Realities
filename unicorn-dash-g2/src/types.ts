// ============================================================
// Dino Dash G2 - 游戏类型定义
// 逻辑坐标系与 Arduboy 一致: 128x64, 渲染时 2x 放大
// 恐龙精灵 20x24 来自 Chrome Dino3 Arduboy 版
// ============================================================

/** 游戏状态枚举 */
export enum GameState {
  MENU = 'MENU',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
}

/** 输入类型 */
export enum InputType {
  NONE = 'NONE',
  JUMP = 'JUMP',
  START = 'START',
  MENU_DOWN = 'MENU_DOWN',
}

/** 障碍物类型: 仙人掌 = 障碍, 星星 = 奖励 */
export type ObstacleType = 'cactus' | 'star'

/** 游戏对象 (仙人掌/星星), 坐标 = 精灵底部基准点 */
export interface GameObject {
  x: number
  /** 脚底 y 坐标 */
  y: number
  type: ObstacleType
}

/** 玩家 (恐龙), X 固定, 只玩跳跃 */
export interface Player {
  /** 脚底 y 坐标 (地面 = GROUND) */
  y: number
  /** 跳跃弧线索引, -1 = 在地面 */
  jumpFrame: number
  onGround: boolean
  /** 跑动动画帧 0-2 */
  runFrame: number
}

/** 粒子 (吃星星后的拖尾) */
export interface Particle {
  x: number
  y: number
  life: number
  lifeCount: number
}

/** 游戏主状态 */
export interface Game {
  state: GameState
  player: Player
  /** 3 个槽位: 仙人掌/星星混合 */
  objects: GameObject[]
  /** 24 个拖尾粒子 (与原版一致) */
  particles: Particle[]
  score: number
  highScore: number
  /** 全局帧计数 (PLAYING 中每 tick +1) */
  frame: number
  /** 远山滚动偏移 0-23 */
  bgFar: number
  /** 近景滚动偏移 0-23 */
  bgNear: number
  /** 天空星星闪烁相位 0-4 */
  starPhase: number
  /** 星星奖励拖尾剩余帧数 */
  bonusTicks: number
  /** 本 tick 刚死亡 (main 用来触发高分保存) */
  justDied: boolean
}

// ============================================================
// 游戏常量 (逻辑坐标 128x64, 与 Arduboy 原版一致)
// ============================================================

/** 逻辑画面宽度 */
export const LW = 128
/** 逻辑画面高度 */
export const LH = 64
/** 地面 y (恐龙脚底), 同原版独角兽 GROUND_HEIGHT */
export const GROUND = 46
/** 玩家固定 X (精灵左缘) */
export const PLAYER_X = 24
/** 恐龙精灵尺寸 (与原版独角兽相同) */
export const DINO_W = 16
export const DINO_H = 16
/** 仙人掌精灵尺寸 (与原版幽灵相同) */
export const CACTUS_W = 16
export const CACTUS_H = 16
/** 障碍物左移速度 (px/帧) — 低帧率适配 (~2.5 FPS) */
export const OBSTACLE_SPEED = 6
/** 跳跃弧线表: 相对地面的 y 偏移, 9 帧完成一次跳跃 */
export const JUMP_OFFSETS = [0, -7, -12, -15, -16, -15, -12, -7, 0]
/** 仙人掌重生距离范围 (屏幕右缘之外 px) */
export const CACTUS_DIST_MIN = 40
export const CACTUS_DIST_MAX = 170
/** 星星重生距离范围 */
export const STAR_DIST_MIN = 150
export const STAR_DIST_MAX = 300
/** 星星基准 y (需要跳起才吃得到) */
export const STAR_Y = 24
/** 吃星星加分 */
export const STAR_SCORE = 50
/** 奖励拖尾持续帧数 */
export const BONUS_DURATION = 12
