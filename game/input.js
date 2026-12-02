// input.js — keyboard + mouse, in one place. The game reads a snapshot each
// frame; edge-triggered actions (dash, start, restart) are consumed once.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pointer = { x: 640, y: 360, active: false, down: false };
    this._dashQueued = false;
    this._enterQueued = false;
    this._restartQueued = false;
    this._canvas = canvas;
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (e.code === 'Space') this._dashQueued = true;
      if (e.key === 'Enter') this._enterQueued = true;
      if (e.key === 'r' || e.key === 'R') this._restartQueued = true;
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    };
    this._onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 1280;
      this.pointer.y = ((e.clientY - rect.top) / rect.height) * 720;
      this.pointer.active = true;
    };
    this._onDown = (e) => {
      this._onMove(e);
      this.pointer.down = true;
      this._dashQueued = true;
    };
    this._onUp = () => { this.pointer.down = false; };
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointerup', this._onUp);
  }

  held(...names) { return names.some((n) => this.keys.has(n)); }

  consumeDash() {
    const q = this._dashQueued;
    this._dashQueued = false;
    return q;
  }

  consumeEnter() {
    const q = this._enterQueued;
    this._enterQueued = false;
    return q;
  }

  consumeRestart() {
    const q = this._restartQueued;
    this._restartQueued = false;
    return q;
  }

  // Steering: keys win over the mouse when keys are held; otherwise the
  // spark-bot eases toward the pointer.
  steerVector() {
    let x = 0, y = 0;
    if (this.held('ArrowLeft', 'a')) x -= 1;
    if (this.held('ArrowRight', 'd')) x += 1;
    if (this.held('ArrowUp', 'w')) y -= 1;
    if (this.held('ArrowDown', 's')) y += 1;
    if (x !== 0 || y !== 0) {
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len, mode: 'keys' };
    }
    return { x: 0, y: 0, mode: 'pointer' };
  }
}
