/**
 * Tile Management Module
 *
 * Parses structured character/numeric tile grids with a configurable tileSize,
 * manages tile queries, validates connectivity, and extracts merged AABB
 * colliders for wall and solid obstacle tiles.
 */

import { LOGICAL_WIDTH, LOGICAL_HEIGHT } from '../core/viewport.js';

export const TILE_TYPES = Object.freeze({
  FLOOR: 'FLOOR',
  WALL: 'WALL',
  DOORWAY: 'DOORWAY',
  DECORATIVE_FLOOR: 'DECORATIVE_FLOOR',
  OBSTACLE: 'OBSTACLE',
  STAIRCASE: 'STAIRCASE',
});

export const TILE_CHAR_MAP = Object.freeze({
  '.': TILE_TYPES.FLOOR,
  '#': TILE_TYPES.WALL,
  D: TILE_TYPES.DOORWAY,
  ',': TILE_TYPES.DECORATIVE_FLOOR,
  O: TILE_TYPES.OBSTACLE,
  S: TILE_TYPES.STAIRCASE,
});

const SOLID_TILE_TYPES = new Set([TILE_TYPES.WALL, TILE_TYPES.OBSTACLE]);

export class TileMap {
  /**
   * @param {{
   *   layout: string[],
   *   tileSize?: number,
   *   originX?: number,
   *   originY?: number,
   * }} config
   */
  constructor(config) {
    this.tileSize = Math.max(16, config.tileSize ?? 40);
    this.rows = config.layout.length;
    this.cols = this.rows > 0 ? config.layout[0].length : 0;

    this.pixelWidth = this.cols * this.tileSize;
    this.pixelHeight = this.rows * this.tileSize;

    // Automatically center map inside 1280x720 if a custom tileSize produces smaller bounds
    this.originX =
      config.originX ?? Math.floor((LOGICAL_WIDTH - this.pixelWidth) / 2);
    this.originY =
      config.originY ?? Math.floor((LOGICAL_HEIGHT - this.pixelHeight) / 2);

    this.grid = this.#parseLayout(config.layout);
  }

  #parseLayout(layout) {
    const grid = [];
    for (let row = 0; row < this.rows; row += 1) {
      const line = layout[row] ?? '';
      const rowData = [];
      for (let col = 0; col < this.cols; col += 1) {
        const ch = line[col] ?? '#';
        rowData.push(TILE_CHAR_MAP[ch] ?? TILE_TYPES.WALL);
      }
      grid.push(rowData);
    }
    return grid;
  }

  /**
   * Return the tile type at (col, row), treating out-of-bounds as WALL.
   * @param {number} col
   * @param {number} row
   * @returns {string}
   */
  getTile(col, row) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return TILE_TYPES.WALL;
    }
    return this.grid[row][col];
  }

  /**
   * Update a tile dynamically (e.g., future door opening/closing).
   * @param {number} col
   * @param {number} row
   * @param {string} tileType
   */
  setTile(col, row, tileType) {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) {
      return false;
    }
    this.grid[row][col] = tileType;
    return true;
  }

  /**
   * Check whether a tile blocks movement.
   * @param {number} col
   * @param {number} row
   * @returns {boolean}
   */
  isSolid(col, row) {
    return SOLID_TILE_TYPES.has(this.getTile(col, row));
  }

  /**
   * Check whether a tile is walkable (FLOOR, DOORWAY, DECORATIVE_FLOOR, STAIRCASE).
   * @param {number} col
   * @param {number} row
   * @returns {boolean}
   */
  isWalkable(col, row) {
    return !this.isSolid(col, row);
  }

  /**
   * Convert logical pixel coordinates to grid tile indices.
   * @param {number} x
   * @param {number} y
   * @returns {{ col: number, row: number }}
   */
  worldToTile(x, y) {
    return {
      col: Math.floor((x - this.originX) / this.tileSize),
      row: Math.floor((y - this.originY) / this.tileSize),
    };
  }

  /**
   * Convert grid tile indices to center logical pixel coordinates.
   * @param {number} col
   * @param {number} row
   * @returns {{ x: number, y: number }}
   */
  tileToWorldCenter(col, row) {
    return {
      x: this.originX + col * this.tileSize + this.tileSize / 2,
      y: this.originY + row * this.tileSize + this.tileSize / 2,
    };
  }

  /**
   * Extract merged AABB solid colliders from WALL and OBSTACLE tiles.
   * Merges contiguous horizontal runs per row to reduce collider count and avoid edge seams.
   * @returns {Array<{ id: string, x: number, y: number, width: number, height: number, label: string }>}
   */
  extractColliders() {
    const colliders = [];

    for (let row = 0; row < this.rows; row += 1) {
      let col = 0;
      while (col < this.cols) {
        const type = this.grid[row][col];
        if (!SOLID_TILE_TYPES.has(type)) {
          col += 1;
          continue;
        }

        const startCol = col;
        while (col < this.cols && this.grid[row][col] === type) {
          col += 1;
        }

        const span = col - startCol;
        colliders.push({
          id: `${type.toLowerCase()}-${row}-${startCol}`,
          x: this.originX + startCol * this.tileSize,
          y: this.originY + row * this.tileSize,
          width: span * this.tileSize,
          height: this.tileSize,
          label: type,
        });
      }
    }

    return colliders;
  }

  /**
   * Breadth-first reachability check between two tile coordinates (4-connected).
   * Useful for automated layout validation.
   * @param {{ col: number, row: number }} start
   * @param {{ col: number, row: number }} target
   * @returns {boolean}
   */
  isReachable(start, target) {
    if (!this.isWalkable(start.col, start.row) || !this.isWalkable(target.col, target.row)) {
      return false;
    }

    const visited = new Set([`${start.col},${start.row}`]);
    const queue = [start];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    while (queue.length > 0) {
      const curr = queue.shift();
      if (curr.col === target.col && curr.row === target.row) {
        return true;
      }

      for (const [dx, dy] of dirs) {
        const nc = curr.col + dx;
        const nr = curr.row + dy;
        const key = `${nc},${nr}`;
        if (!visited.has(key) && this.isWalkable(nc, nr)) {
          visited.add(key);
          queue.push({ col: nc, row: nr });
        }
      }
    }

    return false;
  }
}
