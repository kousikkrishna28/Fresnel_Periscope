/**
 * Responsive 16:9 Canvas Viewport System
 *
 * Maintains a fixed 1280x720 logical coordinate space while scaling
 * cleanly to any desktop or mobile screen with high-DPI support.
 */

export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;
export const ASPECT_RATIO = LOGICAL_WIDTH / LOGICAL_HEIGHT;

export class Viewport {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} container
   * @param {{ maxDpr?: number }} [options]
   */
  constructor(canvas, container, options = {}) {
    this.canvas = canvas;
    this.container = container;
    this.maxDpr = options.maxDpr ?? 2;

    this.cssWidth = LOGICAL_WIDTH;
    this.cssHeight = LOGICAL_HEIGHT;
    this.dpr = 1;
    this.scaleX = 1;
    this.scaleY = 1;

    this.resizeObserver = null;
    this.handleResize = () => this.resize();
  }

  /**
   * Bind resize listeners and compute initial canvas dimensions.
   */
  init() {
    this.resize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);

    if (typeof ResizeObserver !== 'undefined' && this.container) {
      this.resizeObserver = new ResizeObserver(this.handleResize);
      this.resizeObserver.observe(this.container);
    }
  }

  /**
   * Recompute 16:9 CSS display bounds and high-DPI backing buffer dimensions.
   */
  resize() {
    const availWidth = Math.max(
      1,
      this.container ? this.container.clientWidth : window.innerWidth
    );
    const availHeight = Math.max(
      1,
      this.container ? this.container.clientHeight : window.innerHeight
    );

    let targetWidth = availWidth;
    let targetHeight = targetWidth / ASPECT_RATIO;

    if (targetHeight > availHeight) {
      targetHeight = availHeight;
      targetWidth = targetHeight * ASPECT_RATIO;
    }

    this.cssWidth = Math.max(1, Math.floor(targetWidth));
    this.cssHeight = Math.max(1, Math.floor(targetHeight));
    this.dpr = Math.min(Math.max(window.devicePixelRatio || 1, 1), this.maxDpr);

    this.canvas.style.width = `${this.cssWidth}px`;
    this.canvas.style.height = `${this.cssHeight}px`;

    this.canvas.width = Math.max(1, Math.round(this.cssWidth * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.cssHeight * this.dpr));

    this.scaleX = this.canvas.width / LOGICAL_WIDTH;
    this.scaleY = this.canvas.height / LOGICAL_HEIGHT;
  }

  /**
   * Configure the 2D context so all subsequent draw calls use 1280x720 logical coordinates.
   * @param {CanvasRenderingContext2D} ctx
   */
  beginFrame(ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);
  }

  /**
   * Convert screen client coordinates into 1280x720 logical game coordinates.
   * @param {number} clientX
   * @param {number} clientY
   * @returns {{ x: number, y: number }}
   */
  screenToLogical(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const safeW = rect.width || 1;
    const safeH = rect.height || 1;
    const x = ((clientX - rect.left) / safeW) * LOGICAL_WIDTH;
    const y = ((clientY - rect.top) / safeH) * LOGICAL_HEIGHT;
    return { x, y };
  }

  /**
   * Remove resize listeners and observers cleanly.
   */
  destroy() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }
}
