// input.js — keyboard (arrows / WASD) plus the on-screen touch buttons.
// One shared state object; the game loop reads it every frame.
export function createInput(els, onStart, onNext) {
  const state = { up: false, down: false, left: false, right: false };
  const keys = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right'
  };
  window.addEventListener('keydown', (e) => {
    if (keys[e.code]) {
      state[keys[e.code]] = true;
      e.preventDefault();
    }
    if (e.code === 'Enter') {
      if (!els.titleScreen.classList.contains('hidden')) onStart();
      else if (!els.finishScreen.classList.contains('hidden')) onNext();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (keys[e.code]) state[keys[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    state.up = state.down = state.left = state.right = false;
  });
  const bindHold = (el, name) => {
    const on = (e) => { e.preventDefault(); state[name] = true; };
    const off = (e) => { e.preventDefault(); state[name] = false; };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointerleave', off);
    el.addEventListener('pointercancel', off);
  };
  bindHold(els.btnUp, 'up');
  bindHold(els.btnDown, 'down');
  bindHold(els.btnLeft, 'left');
  bindHold(els.btnRight, 'right');
  els.btnStart.addEventListener('click', onStart);
  els.btnNext.addEventListener('click', onNext);
  // Drop focus after a click so Space/Enter never re-fires a button mid-race.
  els.btnStart.addEventListener('click', () => els.btnStart.blur());
  els.btnNext.addEventListener('click', () => els.btnNext.blur());
  return state;
}
