/**
 * Reusable Notification & Warning Queue System (Logic & State Only)
 *
 * Manages timed gameplay notifications (sentry alerts, shadow proximity,
 * puzzle completion, door feedback, exit unlocks, objective updates) with
 * configurable priority, duration, deduplication, smooth fade-in/out weights,
 * and bounded stacking so messages never obscure each other or the playfield.
 */

export const NOTIFICATION_PRIORITIES = Object.freeze({
  LOW: 1,
  NORMAL: 2,
  HIGH: 3,
  CRITICAL: 4,
});

export const NOTIFICATION_TYPES = Object.freeze({
  SENTRY: 'sentry',
  SHADOW: 'shadow',
  PUZZLE: 'puzzle',
  DOOR: 'door',
  EXIT: 'exit',
  OBJECTIVE: 'objective',
});

export const DEFAULT_NOTIFICATION_CONFIG = Object.freeze({
  duration: 2.8,
  priority: NOTIFICATION_PRIORITIES.NORMAL,
  tone: 'info', // 'info' | 'cyan' | 'gold' | 'warning' | 'danger' | 'success'
  fadeInDuration: 0.16,
  fadeOutDuration: 0.28,
});

export class NotificationSystem {
  /**
   * @param {{ maxVisible?: number }} [options]
   */
  constructor(options = {}) {
    this.maxVisible = Math.max(1, Number(options.maxVisible) || 3);
    this.items = [];
    this.nextSeq = 1;
  }

  clear() {
    this.items.length = 0;
  }

  /**
   * Queue or refresh a notification.
   * Notifications with the same dedupeKey update in place cleanly instead of stacking duplicates.
   *
   * @param {{
   *   text: string,
   *   type?: string,
   *   tone?: 'info' | 'cyan' | 'gold' | 'warning' | 'danger' | 'success',
   *   duration?: number,
   *   priority?: number,
   *   dedupeKey?: string,
   * }} config
   * @returns {number} Notification sequence id
   */
  notify(config) {
    const text = String(config?.text ?? '').trim();
    if (!text) {
      return 0;
    }

    const duration = Math.max(0.4, Number(config.duration ?? DEFAULT_NOTIFICATION_CONFIG.duration));
    const priority = Number(config.priority ?? DEFAULT_NOTIFICATION_CONFIG.priority);
    const tone = config.tone ?? DEFAULT_NOTIFICATION_CONFIG.tone;
    const type = config.type ?? 'info';
    const dedupeKey = config.dedupeKey ? String(config.dedupeKey) : null;

    if (dedupeKey) {
      const existing = this.items.find((item) => item.dedupeKey === dedupeKey);
      if (existing) {
        existing.text = text;
        existing.type = type;
        existing.tone = tone;
        existing.priority = priority;
        existing.duration = duration;
        existing.age = Math.min(existing.age, DEFAULT_NOTIFICATION_CONFIG.fadeInDuration);
        existing.seq = this.nextSeq++;
        this.#sortAndCap();
        return existing.id;
      }
    }

    const entry = {
      id: this.nextSeq,
      seq: this.nextSeq,
      text,
      type,
      tone,
      priority,
      duration,
      dedupeKey,
      age: 0,
      opacity: 0,
    };
    this.nextSeq += 1;
    this.items.push(entry);
    this.#sortAndCap();
    return entry.id;
  }

  /**
   * Advance lifetimes and compute smooth fade-in / fade-out opacity weights.
   * @param {number} dt
   */
  update(dt) {
    if (dt <= 0 || this.items.length === 0) {
      return;
    }

    const fadeIn = DEFAULT_NOTIFICATION_CONFIG.fadeInDuration;
    const fadeOut = DEFAULT_NOTIFICATION_CONFIG.fadeOutDuration;

    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      const item = this.items[i];
      item.age += dt;
      if (item.age >= item.duration) {
        this.items.splice(i, 1);
        continue;
      }

      const remaining = item.duration - item.age;
      const inWeight = fadeIn > 0 ? Math.min(1, item.age / fadeIn) : 1;
      const outWeight = fadeOut > 0 ? Math.min(1, remaining / fadeOut) : 1;
      item.opacity = Math.min(inWeight, outWeight);
    }
  }

  #sortAndCap() {
    this.items.sort((a, b) => {
      if (b.priority !== a.priority) {
        return b.priority - a.priority;
      }
      return b.seq - a.seq;
    });

    if (this.items.length > this.maxVisible) {
      this.items.length = this.maxVisible;
    }
  }

  /**
   * Return ordered active notifications with current opacity weights.
   */
  getVisible() {
    return this.items.map((item) => ({
      id: item.id,
      text: item.text,
      type: item.type,
      tone: item.tone,
      priority: item.priority,
      age: item.age,
      duration: item.duration,
      opacity: item.opacity > 0 ? item.opacity : 0.15,
    }));
  }

  getSnapshot() {
    return this.getVisible();
  }
}
