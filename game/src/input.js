// Glacier Cave Rally — keyboard input. Arrow keys or WASD to drive,
// Space to handbrake-drift, R to restart, M to mute, Enter to start the
// race from the title state. The game also starts the audio engine on the
// first key press, which is what browsers require.

export function makeInput() {
  return {
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    restart: false,
    mute: false,
    anyKey: false,
  };
}

export function attachInput(input, onFirstKey) {
  let fired = false;
  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
      e.preventDefault();
    }
    input.anyKey = true;
    if (!fired) {
      fired = true;
      if (onFirstKey) onFirstKey();
    }
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        input.up = true;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        input.down = true;
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        input.left = true;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        input.right = true;
        break;
      case ' ':
        input.handbrake = true;
        break;
      case 'r':
      case 'R':
        input.restart = true;
        break;
      case 'm':
      case 'M':
        input.mute = true;
        break;
      default:
        break;
    }
  };
  const up = (e) => {
    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        input.up = false;
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        input.down = false;
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        input.left = false;
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        input.right = false;
        break;
      case ' ':
        input.handbrake = false;
        break;
      default:
        break;
    }
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  // A click anywhere also wakes the audio, for mouse players.
  window.addEventListener('pointerdown', () => {
    if (!fired) {
      fired = true;
      if (onFirstKey) onFirstKey();
    }
  });
}

// Read the current driving control from the key state.
export function readControl(input) {
  return {
    throttle: input.up ? 1 : input.down ? -1 : 0,
    steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
    handbrake: input.handbrake,
  };
}

export function consumeRestart(input) {
  const r = input.restart;
  input.restart = false;
  return r;
}

export function consumeMute(input) {
  const m = input.mute;
  input.mute = false;
  return m;
}

// The R key also resets the race from the results screen, so a finished
// race never needs the mouse.
export function restartHint() {
  return 'R — restart race';
}
