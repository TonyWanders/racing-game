// Ember Coast Grand Prix — keyboard and mouse input.
// One job: turn keys and clicks into one input object the race reads.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.canvas = canvas;
    this.clicks = [];
    this.mouse = { x: 0, y: 0 };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
    });
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  // Driving input: arrows or WASD, Space to drift, Shift for boost-free brake.
  drive() {
    const up = this.down('arrowup', 'w');
    const dn = this.down('arrowdown', 's');
    const left = this.down('arrowleft', 'a');
    const right = this.down('arrowright', 'd');
    return {
      throttle: up,
      brake: dn,
      steer: (left ? -1 : 0) + (right ? 1 : 0),
      drift: this.down(' ', 'space'),
    };
  }

  consumeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  pressed(...names) {
    const hit = this.down(...names);
    if (hit) names.forEach((n) => this.keys.delete(n));
    return hit;
  }
}
