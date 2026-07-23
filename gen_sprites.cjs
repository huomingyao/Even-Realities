// 从 Arduboy .ino 自动生成 sprites.ts, 保证位图数据 100% 一致
const fs = require('fs');
const ino = fs.readFileSync('unicorn-dash/src/unicorn_dash.ino', 'utf8');

function getIno(name) {
  const re = new RegExp('const byte ' + name + '\\[\\] PROGMEM = \\{([\\s\\S]*?)\\};');
  const m = ino.match(re);
  if (!m) throw new Error('not found: ' + name);
  return (m[1].match(/0x[0-9a-fA-F]+/g) || []).map(Number);
}

function fmt(data, perLine = 16) {
  const lines = [];
  for (let i = 0; i < data.length; i += perLine) {
    lines.push('  ' + data.slice(i, i + perLine).map(v => '0x' + v.toString(16).padStart(2, '0')).join(', ') + ',');
  }
  return lines.join('\n');
}

const header = `// ============================================================
// Unicorn Dash G2 - 像素精灵库
// 位图数据 1:1 移植自 Arduboy 原版 unicorn_dash.ino (PROGMEM)
// 本文件数据段由 gen_sprites.cjs 自动提取生成, 勿手工编辑
// Arduboy 格式: 列优先, 每字节 8 个垂直像素, bit0 = 最上方像素
// 布局: 先第一字节行的所有列, 再第二字节行 (与 Arduboy2.drawBitmap 一致)
// ============================================================

export interface Sprite {
  w: number
  h: number
  /** w*h 数组, 0 或 1 */
  px: Uint8Array
}

/** 解码 Arduboy 垂直字节列位图 */
function decode(data: number[], w: number, h: number): Sprite {
  const px = new Uint8Array(w * h)
  const rowBytes = Math.ceil(h / 8)
  for (let rb = 0; rb < rowBytes; rb++) {
    for (let col = 0; col < w; col++) {
      const byte = data[rb * w + col] ?? 0
      for (let bit = 0; bit < 8; bit++) {
        const y = rb * 8 + bit
        if (y < h && ((byte >> bit) & 1) !== 0) {
          px[y * w + col] = 1
        }
      }
    }
  }
  return { w, h, px }
}
`;

const singles = [
  ['spriteLogoA', 'LOGO_A_DATA', 'Logo 独角兽图案 50x58'],
  ['spriteLogoB', 'LOGO_B_DATA', '"UNICORN DASH" 文字 36x11'],
  ['spriteBackgroundA', 'BG_A_DATA', '远山 24x36'],
  ['spriteBackgroundB', 'BG_B_DATA', '近景剪影 24x24'],
  ['spriteMoon', 'MOON_DATA', '月亮 16x16'],
  ['spriteStar', 'STAR_ITEM_DATA', '收集星星 16x16'],
  ['spriteStarMask', 'STAR_ITEM_MASK_DATA', '收集星星遮罩'],
  ['spriteGhost', 'GHOST_DATA', '幽灵 16x16'],
  ['spriteGhostMask', 'GHOST_MASK_DATA', '幽灵遮罩'],
];

const frameArrays = [
  [['spriteStar_0', 'spriteStar_1', 'spriteStar_2', 'spriteStar_3', 'spriteStar_4'], 'STAR_ANIM_DATA', '天空闪烁星星 8x8 x 5帧'],
  [['spriteUnicorn_0', 'spriteUnicorn_1', 'spriteUnicorn_2'], 'UNICORN_DATA', '独角兽 16x16 x 3帧'],
  [['spriteUnicornMask_0', 'spriteUnicornMask_1', 'spriteUnicornMask_2'], 'UNICORN_MASK_DATA', '独角兽遮罩 x 3帧'],
];

let out = header + '\n';
for (const [inoName, tsName, comment] of singles) {
  const data = getIno(inoName);
  out += `\n// ${comment}\nconst ${tsName} = [\n${fmt(data)}\n]\n`;
}
for (const [inoNames, tsName, comment] of frameArrays) {
  out += `\n// ${comment}\nconst ${tsName}: number[][] = [\n`;
  for (const inoName of inoNames) {
    out += `  [\n${fmt(getIno(inoName))}\n  ],\n`;
  }
  out += `]\n`;
}

out += `
// ------------------------------------------------------------
// 解码后的精灵实例
// ------------------------------------------------------------
export const LOGO_A = decode(LOGO_A_DATA, 50, 58)
export const LOGO_B = decode(LOGO_B_DATA, 36, 11)
export const BG_A = decode(BG_A_DATA, 24, 36)
export const BG_B = decode(BG_B_DATA, 24, 24)
export const MOON = decode(MOON_DATA, 16, 16)
export const STAR_ANIM = STAR_ANIM_DATA.map(d => decode(d, 8, 8))
export const UNICORN = UNICORN_DATA.map(d => decode(d, 16, 16))
export const UNICORN_MASK = UNICORN_MASK_DATA.map(d => decode(d, 16, 16))
export const STAR_ITEM = decode(STAR_ITEM_DATA, 16, 16)
export const STAR_ITEM_MASK = decode(STAR_ITEM_MASK_DATA, 16, 16)
export const GHOST = decode(GHOST_DATA, 16, 16)
export const GHOST_MASK = decode(GHOST_MASK_DATA, 16, 16)

// ------------------------------------------------------------
// 3x5 像素字体 (每字符 5 行, 每行 3bit, bit2 = 左列)
// ------------------------------------------------------------
export const FONT_3X5: Record<string, number[]> = {
  '0': [7, 5, 5, 5, 7],
  '1': [2, 6, 2, 2, 7],
  '2': [7, 1, 7, 4, 7],
  '3': [7, 1, 7, 1, 7],
  '4': [5, 5, 7, 1, 1],
  '5': [7, 4, 7, 1, 7],
  '6': [7, 4, 7, 5, 7],
  '7': [7, 1, 1, 1, 1],
  '8': [7, 5, 7, 5, 7],
  '9': [7, 5, 7, 1, 7],
  'A': [2, 5, 7, 5, 5],
  'C': [3, 4, 4, 4, 3],
  'D': [6, 5, 5, 5, 6],
  'E': [7, 4, 7, 4, 7],
  'G': [3, 4, 5, 5, 3],
  'H': [5, 5, 7, 5, 5],
  'I': [7, 2, 2, 2, 7],
  'M': [5, 7, 7, 5, 5],
  'O': [2, 5, 5, 5, 2],
  'P': [6, 5, 6, 4, 4],
  'R': [6, 5, 6, 5, 5],
  'S': [3, 4, 2, 1, 6],
  'T': [7, 2, 2, 2, 2],
  'V': [5, 5, 5, 5, 2],
  ':': [0, 2, 0, 2, 0],
  ' ': [0, 0, 0, 0, 0],
}
export const FONT_W = 3
export const FONT_H = 5
export const FONT_SPACING = 1
`;

fs.writeFileSync('unicorn-dash-g2/src/sprites.ts', out);
console.log('sprites.ts generated,', out.length, 'chars');

// 自检
for (const [inoName] of singles) {
  console.log(inoName, getIno(inoName).length, 'bytes');
}
