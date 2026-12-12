// Fixed 1280x720 stage layout: HUD strip on top, maze board left, side
// panel (minimap, objective, legend) right. Rendering, HUD and mouse input
// all read these numbers so they can never disagree about where a cell is.

export const STAGE_W = 1280;
export const STAGE_H = 720;

export const HUD_RECT = { x: 0, y: 0, w: STAGE_W, h: 78 };
export const BOARD_RECT = { x: 22, y: 96, w: 884, h: 602 };
export const PANEL_RECT = { x: 924, y: 96, w: 334, h: 602 };
export const MINIMAP_RECT = { x: 944, y: 140, w: 294, h: 252 };

/** Pixel geometry for a cols x rows maze centred inside the board rect. */
export function boardGeometry(cols, rows) {
  const cell = Math.min(BOARD_RECT.w / cols, BOARD_RECT.h / rows);
  const w = cell * cols;
  const h = cell * rows;
  return {
    cell,
    ox: BOARD_RECT.x + (BOARD_RECT.w - w) / 2,
    oy: BOARD_RECT.y + (BOARD_RECT.h - h) / 2,
    w,
    h,
  };
}

/** Centre pixel of a cell (fractional cell coords allowed, for actors). */
export function cellCenter(geo, x, y) {
  return { px: geo.ox + (x + 0.5) * geo.cell, py: geo.oy + (y + 0.5) * geo.cell };
}

/** Which cell a stage pixel falls in, or null outside the board. */
export function pixelToCell(geo, cols, rows, px, py) {
  const x = Math.floor((px - geo.ox) / geo.cell);
  const y = Math.floor((py - geo.oy) / geo.cell);
  if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
  return { x, y };
}
