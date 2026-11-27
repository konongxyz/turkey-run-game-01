// Gobble Dash — keyboard and mouse input, one clear job.
// Keys are edge-triggered (jump/dash fire once per press); held keys
// (duck) stay live while held. Mouse clicks jump in play and press the
// on-screen menu buttons everywhere else.

export class Input {
  constructor(canvas, hooks) {
    this.hooks = hooks; // {onJump, onDash, onDuck, onPause, onMute, onConfirm, onClick}
    this.duckHeld = false;
    this.leftHeld = false;
    this.rightHeld = false;
    this.pointer = { x: 0, y: 0, down: false };
    this.attach(canvas);
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (e.code === 'ArrowDown' || e.code === 'KeyS') this.duckHeld = true;
        return;
      }
      switch (e.code) {
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          this.hooks.onJump();
          break;
        case 'ArrowDown':
        case 'KeyS':
          this.duckHeld = true;
          this.hooks.onDuck(true);
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          this.hooks.onDash();
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.leftHeld = true;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.rightHeld = true;
          break;
        case 'KeyP':
        case 'Escape':
          this.hooks.onPause();
          break;
        case 'KeyM':
          this.hooks.onMute();
          break;
        case 'Enter':
          this.hooks.onConfirm();
          break;
        default:
          break;
      }
    });

    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowDown':
        case 'KeyS':
          this.duckHeld = false;
          this.hooks.onDuck(false);
          break;
        case 'ArrowLeft':
        case 'KeyA':
          this.leftHeld = false;
          break;
        case 'ArrowRight':
        case 'KeyD':
          this.rightHeld = false;
          break;
        default:
          break;
      }
    });

    const toGameCoords = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      };
    };

    canvas.addEventListener('pointerdown', (e) => {
      const p = toGameCoords(e);
      this.pointer = { x: p.x, y: p.y, down: true };
      this.hooks.onClick(p.x, p.y);
    });
    canvas.addEventListener('pointerup', () => {
      this.pointer.down = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      const p = toGameCoords(e);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
    });
    window.addEventListener('blur', () => {
      this.duckHeld = false;
      this.leftHeld = false;
      this.rightHeld = false;
    });
  }
}
