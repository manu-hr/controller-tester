// Duck game view: <canvas> playfield, score bar and start / round-over messages.
// Rules live in src/game/engine.ts (pure); this file only draws and handles DOM.
//
// Canvas basics: unlike the SVG diagram, a canvas is a bitmap. Each frame we clear
// it and paint everything again, like a game loop in any language.
import {
  accuracy,
  FLASH_MS,
  gameInput,
  newGame,
  SKY,
  tick,
  WORLD,
  type Duck,
  type GameEvent,
  type GameState,
} from '../game/engine';
import type { Snapshot } from '../gamepad/state';

export interface GameView {
  el: HTMLElement;
  /** Feed one controller frame. `now` is performance.now() in ms. */
  frame(snap: Snapshot, now: number): void;
  /** Call when the view is shown again, so the pause is not counted as game time. */
  resume(): void;
}

export interface GameHandlers {
  onEvent(event: GameEvent): void;
}

// ---------- Best score (localStorage, guarded: storage can be blocked) ----------

const BEST_KEY = 'controller-tester:duck-best';

function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number): void {
  try {
    localStorage.setItem(BEST_KEY, String(n));
  } catch {
    // Not saved; the best score just won't survive a reload.
  }
}

// ---------- Colours from the theme (no new colours) ----------

interface Palette {
  bg: string;
  shell: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  pressed: string;
  ok: string;
  fontDisplay: string;
}

function readPalette(from: Element): Palette {
  const css = getComputedStyle(from);
  const v = (name: string): string => css.getPropertyValue(name).trim();
  return {
    bg: v('--bg'),
    shell: v('--shell'),
    ink: v('--ink'),
    muted: v('--muted'),
    line: v('--line'),
    accent: v('--accent'),
    pressed: v('--pressed'),
    ok: v('--ok'),
    fontDisplay: v('--font-display'),
  };
}

// ---------- Drawing ----------

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Original, generic duck: body, head, beak, flapping wing. Faces the way it flies. */
function drawDuck(ctx: CanvasRenderingContext2D, d: Duck, c: Palette): void {
  const falling = d.state === 'falling';
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.scale(d.vx < 0 ? -1 : 1, 1);
  if (falling) ctx.rotate(Math.PI * 0.85); // tumbles nose-down
  const body = falling ? c.pressed : c.bg; // amber once hit

  // tail
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.lineTo(-32, -10);
  ctx.lineTo(-28, 4);
  ctx.closePath();
  ctx.fill();
  // body + head
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(19, -11, 9, 0, Math.PI * 2);
  ctx.fill();
  // beak
  ctx.fillStyle = falling ? c.bg : c.pressed;
  ctx.beginPath();
  ctx.moveTo(26, -13);
  ctx.lineTo(37, -9);
  ctx.lineTo(26, -6);
  ctx.closePath();
  ctx.fill();
  // eye
  ctx.fillStyle = c.ink;
  ctx.beginPath();
  ctx.arc(21, -13, 2, 0, Math.PI * 2);
  ctx.fill();
  // wing (flaps while flying)
  ctx.fillStyle = c.shell;
  ctx.save();
  ctx.translate(-2, -4);
  ctx.rotate(falling ? 0.8 : Math.sin(d.phase * 4) * 0.7);
  ctx.beginPath();
  ctx.ellipse(-4, -6, 13, 6, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawScene(ctx: CanvasRenderingContext2D, s: GameState, c: Palette, t: number, still: boolean): void {
  // Sky band and ground
  ctx.fillStyle = c.accent;
  ctx.fillRect(0, SKY.top, WORLD.w, SKY.bottom - SKY.top);
  ctx.fillStyle = c.shell;
  ctx.fillRect(0, SKY.bottom, WORLD.w, WORLD.h - SKY.bottom);
  ctx.fillStyle = c.line;
  ctx.fillRect(0, SKY.bottom, WORLD.w, 3);

  // Soft clouds (drift slowly unless reduced motion is on)
  ctx.save();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = c.ink;
  const drift = still ? 0 : (t / 60) % (WORLD.w + 200);
  for (const [x, y, w] of [
    [120, 70, 90],
    [430, 40, 120],
    [690, 110, 80],
  ] as const) {
    const cx = ((x + drift) % (WORLD.w + 200)) - 100;
    ctx.beginPath();
    ctx.ellipse(cx, y, w / 2, w / 6, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + w / 5, y - w / 8, w / 4, w / 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  for (const d of s.ducks) drawDuck(ctx, d, c);

  // Shot feedback: amber ring on hit, small muted ring on miss
  for (const f of s.flashes) {
    const p = f.age / FLASH_MS; // 0..1
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.lineWidth = 3;
    if (f.kind === 'hit') {
      ctx.strokeStyle = c.pressed;
      ctx.beginPath();
      ctx.arc(f.x, f.y, still ? 26 : 12 + p * 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = c.ok;
      ctx.font = `600 20px ${c.fontDisplay}`;
      ctx.textAlign = 'center';
      ctx.fillText('+1', f.x, f.y - 30 - (still ? 0 : p * 16));
    } else {
      ctx.strokeStyle = c.muted;
      ctx.beginPath();
      ctx.arc(f.x, f.y, still ? 10 : 6 + p * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Crosshair (dimmer when no round is running)
  const { x, y } = s.crosshair;
  ctx.save();
  ctx.globalAlpha = s.phase === 'playing' ? 1 : 0.6;
  ctx.strokeStyle = c.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(x, y, 17, 0, Math.PI * 2);
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    ctx.moveTo(x + dx * 10, y + dy * 10);
    ctx.lineTo(x + dx * 25, y + dy * 25);
  }
  ctx.stroke();
  ctx.fillStyle = c.pressed;
  ctx.beginPath();
  ctx.arc(x, y, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- View ----------

export function createGameView(handlers: GameHandlers): GameView {
  const el = document.createElement('section');
  el.className = 'game panel';
  el.setAttribute('aria-labelledby', 'game-title');
  el.innerHTML = `
    <div class="game-head">
      <h2 id="game-title">Duck shoot</h2>
      <dl class="hud">
        <div><dt>Score</dt><dd class="hud-score">0</dd></div>
        <div><dt>Time</dt><dd class="hud-time">60</dd></div>
        <div><dt>Accuracy</dt><dd class="hud-acc">0%</dd></div>
        <div><dt>Best</dt><dd class="hud-best">0</dd></div>
      </dl>
    </div>
    <div class="playfield">
      <canvas aria-label="Duck game playfield"></canvas>
      <div class="overlay" role="status">
        <p class="overlay-title"></p>
        <p class="overlay-text"></p>
        <button type="button" class="btn btn-primary start">Start round</button>
      </div>
    </div>
    <p class="muted game-help">
      Left stick aims. R2 or the bottom face button shoots. Start begins a round.
    </p>`;

  const q = <T extends Element>(sel: string): T => el.querySelector<T>(sel)!;
  const canvas = q<HTMLCanvasElement>('canvas');
  const ctx = canvas.getContext('2d')!;
  const overlay = q<HTMLElement>('.overlay');
  const overlayTitle = q<HTMLElement>('.overlay-title');
  const overlayText = q<HTMLElement>('.overlay-text');
  const hud = {
    score: q<HTMLElement>('.hud-score'),
    time: q<HTMLElement>('.hud-time'),
    acc: q<HTMLElement>('.hud-acc'),
    best: q<HTMLElement>('.hud-best'),
  };

  let state = newGame();
  let best = loadBest();
  let newBest = false;
  let lastNow: number | null = null;
  let clickStart = false; // "Start round" button acts like pressing Start for one frame
  let palette: Palette | null = null;
  let scale = 1;

  q<HTMLButtonElement>('.start').addEventListener('click', () => {
    clickStart = true;
  });

  // Keep the bitmap sharp: match the canvas pixels to its on-screen size × devicePixelRatio.
  const resize = (): void => {
    const w = canvas.clientWidth;
    if (!w) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(((w * WORLD.h) / WORLD.w) * dpr);
    scale = canvas.width / WORLD.w;
  };
  new ResizeObserver(resize).observe(canvas);

  // Write HUD / overlay text only when it changes.
  const last = new Map<string, string>();
  const set = (node: HTMLElement, key: string, text: string): void => {
    if (last.get(key) === text) return;
    last.set(key, text);
    node.textContent = text;
  };

  const updateHud = (): void => {
    set(hud.score, 'score', String(state.score));
    set(hud.time, 'time', String(Math.ceil(state.timeLeft / 1000)));
    set(hud.acc, 'acc', `${accuracy(state)}%`);
    set(hud.best, 'best', String(best));

    const show = state.phase !== 'playing';
    if (overlay.hidden === show) overlay.hidden = !show;
    if (state.phase === 'ready') {
      set(overlayTitle, 'ot', 'Ready?');
      set(overlayText, 'ox', 'Hit as many ducks as you can in 60 seconds. Press Start or R2 to begin.');
    } else if (state.phase === 'over') {
      set(overlayTitle, 'ot', newBest ? `New best: ${state.score}!` : `Round over: ${state.score}`);
      set(
        overlayText,
        'ox',
        `You hit ${state.score} ${state.score === 1 ? 'duck' : 'ducks'} with ${accuracy(state)}% accuracy. ` +
          'Press Start or R2 to play again.',
      );
    }
  };

  updateHud();

  return {
    el,
    resume() {
      lastNow = null;
    },
    frame(snap, now) {
      if (!canvas.width) resize();
      palette ??= readPalette(el);
      const dt = lastNow === null ? 16 : now - lastNow;
      lastNow = now;

      const input = gameInput(snap);
      if (clickStart) {
        input.start = true;
        clickStart = false;
      }
      const result = tick(state, input, dt, Math.random);
      state = result.state;

      for (const ev of result.events) {
        if (ev === 'start') newBest = false;
        if (ev === 'roundOver' && state.score > best) {
          best = state.score;
          newBest = true;
          saveBest(best);
        }
        handlers.onEvent(ev);
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      drawScene(ctx, state, palette, now, reducedMotion.matches);
      updateHud();
    },
  };
}
