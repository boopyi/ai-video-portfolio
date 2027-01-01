/**
 * ASCII Fire Easter Egg — Drop-In Module
 *
 * Pinned to the bottom of the page (`#ascii-fire-canvas`, 80vh, pointer-events: none).
 * Only charges when scrolled to the bottom and shaking the mouse fast (> 4.2 px/ms)
 * over the bottom 35% of the viewport, spawning falling sparks that ignite and spread
 * outward across the bottom edge for a 30-second steady burn (fading over the last 4s).
 */

import { getAudioContext, isSoundOn } from './core';
import { asset } from '../lib/url';

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  ch: string;
}

class FluidSolver {
  public cols = 100;
  public rows = 30;
  public size = 3000;
  public u = new Float32Array(0);
  public v = new Float32Array(0);
  public uPrev = new Float32Array(0);
  public vPrev = new Float32Array(0);
  public d = new Float32Array(0);
  public dPrev = new Float32Array(0);
  public curl = new Float32Array(0);
  public p = new Float32Array(0);
  public div = new Float32Array(0);
  public activeEnergy = 0;

  constructor(cols: number, rows: number) {
    this.init(cols, rows);
  }

  public init(cols: number, rows: number): void {
    this.cols = cols;
    this.rows = rows;
    this.size = cols * rows;
    this.u = new Float32Array(this.size);
    this.v = new Float32Array(this.size);
    this.uPrev = new Float32Array(this.size);
    this.vPrev = new Float32Array(this.size);
    this.d = new Float32Array(this.size);
    this.dPrev = new Float32Array(this.size);
    this.curl = new Float32Array(this.size);
    this.p = new Float32Array(this.size);
    this.div = new Float32Array(this.size);
    this.activeEnergy = 0;
  }

  public splat(
    nx: number,
    ny: number,
    fx: number,
    fy: number,
    density: number,
    radiusCells: number,
  ): void {
    const cx = nx * this.cols;
    const cy = ny * this.rows;
    const r2 = radiusCells * radiusCells;
    const minX = Math.max(1, Math.floor(cx - radiusCells - 1));
    const maxX = Math.min(this.cols - 2, Math.ceil(cx + radiusCells + 1));
    const minY = Math.max(1, Math.floor(cy - radiusCells - 1));
    const maxY = Math.min(this.rows - 2, Math.ceil(cy + radiusCells + 1));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > r2) continue;
        const w = Math.exp(-dist2 / (r2 * 0.45));
        const i = y * this.cols + x;
        this.u[i] = Math.max(-4, Math.min(4, this.u[i] + fx * w));
        this.v[i] = Math.max(-4, Math.min(4, this.v[i] + fy * w));
        this.d[i] = Math.min(1.5, this.d[i] + density * w);
      }
    }
    this.activeEnergy = 1;
  }

  public applyBuoyancyAndVorticity(dt: number, buoyancy: number, vorticity: number): void {
    const w = this.cols;
    const h = this.rows;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        this.v[i] -= this.d[i] * buoyancy * dt * 1.8;
        this.curl[i] =
          0.5 * (this.v[i + 1] - this.v[i - 1] - (this.u[i + w] - this.u[i - w]));
      }
    }
    for (let y = 2; y < h - 2; y++) {
      const row = y * w;
      for (let x = 2; x < w - 2; x++) {
        const i = row + x;
        const dwx = Math.abs(this.curl[i + 1]) - Math.abs(this.curl[i - 1]);
        const dwy = Math.abs(this.curl[i + w]) - Math.abs(this.curl[i - w]);
        const len = Math.sqrt(dwx * dwx + dwy * dwy) + 1e-5;
        this.u[i] += (dwy / len) * this.curl[i] * vorticity * dt * 0.12;
        this.v[i] -= (dwx / len) * this.curl[i] * vorticity * dt * 0.12;
      }
    }
  }

  public advect(
    field: Float32Array,
    fieldPrev: Float32Array,
    u: Float32Array,
    v: Float32Array,
    dt: number,
    dissipation: number,
  ): number {
    const w = this.cols;
    const h = this.rows;
    // Resolution-independent advection speed so fullsized screens never overshoot or flicker
    const dt0x = dt * 42;
    const dt0y = dt * 22;
    let maxVal = 0;

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        let px = x - dt0x * u[i];
        let py = y - dt0y * v[i];
        if (px < 0.5) px = 0.5;
        if (px > w - 1.5) px = w - 1.5;
        if (py < 0.5) py = 0.5;
        if (py > h - 1.5) py = h - 1.5;

        const i0 = Math.floor(px);
        const i1 = i0 + 1;
        const j0 = Math.floor(py);
        const j1 = j0 + 1;
        const s1 = px - i0;
        const s0 = 1 - s1;
        const t1 = py - j0;
        const t0 = 1 - t1;

        const val =
          dissipation *
          (s0 * (t0 * fieldPrev[j0 * w + i0] + t1 * fieldPrev[j1 * w + i0]) +
            s1 * (t0 * fieldPrev[j0 * w + i1] + t1 * fieldPrev[j1 * w + i1]));
        field[i] = val;
        if (val > maxVal) maxVal = val;
      }
    }
    return maxVal;
  }

  public project(iterations = 10): void {
    const w = this.cols;
    const h = this.rows;
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        this.div[i] =
          -0.5 * (this.u[i + 1] - this.u[i - 1] + this.v[i + w] - this.v[i - w]);
        this.p[i] = 0;
      }
    }
    for (let k = 0; k < iterations; k++) {
      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          this.p[i] =
            (this.div[i] +
              this.p[i - 1] +
              this.p[i + 1] +
              this.p[i - w] +
              this.p[i + w]) *
            0.25;
        }
      }
    }
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        this.u[i] -= 0.5 * (this.p[i + 1] - this.p[i - 1]);
        this.v[i] -= 0.5 * (this.p[i + w] - this.p[i - w]);
      }
    }
  }

  public step(dt: number, buoyancy: number, vorticity: number, dissipation: number): void {
    this.applyBuoyancyAndVorticity(dt, buoyancy, vorticity);
    this.uPrev.set(this.u);
    this.vPrev.set(this.v);
    this.advect(this.u, this.uPrev, this.uPrev, this.vPrev, dt, 0.99);
    this.advect(this.v, this.vPrev, this.uPrev, this.vPrev, dt, 0.99);
    this.project(10);
    this.dPrev.set(this.d);
    this.activeEnergy = this.advect(this.d, this.dPrev, this.u, this.v, dt, dissipation);
  }
}

class FireAudio {
  private ctx: AudioContext | null = null;
  private scratchBuf: AudioBuffer | null = null;
  private igniteBuf: AudioBuffer | null = null;
  private loopBuf: AudioBuffer | null = null;
  private loading = false;
  private loaded = false;

  private loopSource: AudioBufferSourceNode | null = null;
  private fireMaster: GainNode | null = null;
  private fireFilter: BiquadFilterNode | null = null;

  private scratchSource: AudioBufferSourceNode | null = null;
  private scratchGain: GainNode | null = null;
  private scratchFilter: BiquadFilterNode | null = null;

  private ensureContext(): AudioContext | null {
    if (!isSoundOn()) return null;
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.loaded = false;
      this.loading = false;
      this.loopSource = null;
      this.fireMaster = null;
      this.fireFilter = null;
      this.scratchSource = null;
      this.scratchGain = null;
      this.scratchFilter = null;
    }
    if (!this.loaded && !this.loading) {
      void this.preload(ctx);
    }
    return ctx;
  }

  private async loadBuffer(ctx: AudioContext, relPath: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(asset(relPath));
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  public async preload(ctx?: AudioContext): Promise<void> {
    const target = ctx ?? this.ctx;
    if (!target || this.loading || this.loaded) return;
    this.loading = true;
    const [scratch, ignite, loop] = await Promise.all([
      this.loadBuffer(target, 'audio/spark-scratch.mp3'),
      this.loadBuffer(target, 'audio/fire-ignite.mp3'),
      this.loadBuffer(target, 'audio/fire-loop.mp3'),
    ]);
    if (this.ctx === target) {
      this.scratchBuf = scratch;
      this.igniteBuf = ignite;
      this.loopBuf = loop;
      this.loaded = true;
    }
    this.loading = false;
  }

  private ensureFireLoop(ctx: AudioContext): void {
    if (this.loopSource || !this.loopBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.loopBuf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 4600;

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 18;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.12;

    src.connect(filter);
    filter.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);
    src.start(0, Math.random() * Math.max(0.1, this.loopBuf.duration - 2));

    this.loopSource = src;
    this.fireFilter = filter;
    this.fireMaster = master;
  }

  private ensureScratchLoop(ctx: AudioContext): void {
    if (this.scratchSource || !this.scratchBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.scratchBuf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2400;
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.value = 0.0001;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);

    this.scratchSource = src;
    this.scratchFilter = filter;
    this.scratchGain = gain;
  }

  /** Continuous friction/spark scratch loop modulated smoothly by mouse shake energy. */
  public updateScratch(energy: number): void {
    if (!isSoundOn() || energy <= 0.01) {
      if (this.scratchGain && this.ctx) {
        this.scratchGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.045);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.ensureScratchLoop(ctx);
    if (!this.scratchGain || !this.scratchFilter || !this.scratchSource) return;

    const t = ctx.currentTime;
    const e = Math.min(1, energy);
    this.scratchGain.gain.setTargetAtTime(0.0001 + e * 0.58, t, 0.035);
    this.scratchFilter.frequency.setTargetAtTime(1800 + e * 2600, t, 0.05);
    this.scratchSource.playbackRate.setTargetAtTime(0.92 + e * 0.38, t, 0.06);
  }

  /** Real short fire ignition whoosh when flames catch. */
  public playIgnition(): void {
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running' || !this.igniteBuf) return;

    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.igniteBuf;
    src.playbackRate.value = 0.96 + Math.random() * 0.08;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.95, t);

    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(t);
  }

  /** Smoothly modulate the real crackling campfire loop while burning, muffling as you scroll away. */
  public updateFire(level: number, swirl: number, proximity: number): void {
    if (!isSoundOn()) {
      if (this.fireMaster && this.ctx) {
        this.fireMaster.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
      }
      return;
    }

    if (level <= 0.005) {
      if (this.fireMaster && this.ctx) {
        this.fireMaster.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.22);
      }
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;
    this.ensureFireLoop(ctx);
    if (!this.fireMaster || !this.fireFilter) return;

    const t = ctx.currentTime;
    const clampedLevel = Math.min(1, level);
    const swirlBoost = Math.min(1, swirl) * proximity;
    const prox = Math.max(0, Math.min(1, proximity));
    const proxCurve = prox * prox;

    // Louder flame bed up close, smoothly attenuated & muffled as you scroll up
    const distanceVol = 0.14 + 0.86 * prox;
    const targetGain = 0.0001 + clampedLevel * distanceVol * (1.25 + swirlBoost * 0.45);

    // Muffle high crackles via lowpass filter: ~5200Hz up close -> 220Hz muffled when scrolled far up
    const baseFreq = 220 + proxCurve * (3000 + clampedLevel * 2200) + swirlBoost * 2400;

    this.fireMaster.gain.setTargetAtTime(targetGain, t, 0.14);
    this.fireFilter.frequency.setTargetAtTime(baseFreq, t, 0.14);
  }
}

export function initAsciiFireEasterEgg(): void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('ascii-fire-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const RAMP = ' .:-=+*#%@';
  const EMBER_CHARS = ['*', '.', '•', '°', '+'];
  const embers: Ember[] = [];

  const config = {
    cellW: 9.5,
    cellH: 15,
    fontSize: 12.5,
    brushSize: 2.2,
    dissipation: 0.962,
    vorticity: 28,
    buoyancy: 3.35,
  };

  const state = {
    cols: 100,
    rows: 30,
    bottomFire: false,
    flameIntensity: 0,
  };

  // Friction ignition & burn state
  let lastX: number | null = null;
  let lastY: number | null = null;
  let lastMoveTime = performance.now();
  let mouseHeat = 0;
  const IGNITE_THRESHOLD = 0.85;
  const BURN_DURATION_MS = 30000;
  let burnUntil = 0;

  // Fire spread state
  let fireOriginX: number | null = null;
  let fireSpread = 0;
  let sparkHitCount = 0;
  let lastCursorXNorm = 0.5;

  function isScrolledToBottom(): boolean {
    const scrollBottom = window.scrollY + window.innerHeight;
    return scrollBottom >= document.documentElement.scrollHeight - 40;
  }

  function sampleInferno(t: number, speed: number): string {
    const k = Math.min(1, t * 0.92 + speed * 0.2);
    if (k < 0.2) {
      const p = k / 0.2;
      return `rgba(${Math.floor(70 + p * 100)},${Math.floor(12 + p * 18)},${Math.floor(6 + p * 6)},${Math.min(1, t * 2.2)})`;
    } else if (k < 0.48) {
      const p = (k - 0.2) / 0.28;
      return `rgba(${Math.floor(170 + p * 80)},${Math.floor(30 + p * 75)},${Math.floor(12 + p * 8)},0.92)`;
    } else if (k < 0.76) {
      const p = (k - 0.48) / 0.28;
      return `rgba(250,${Math.floor(105 + p * 115)},${Math.floor(20 + p * 25)},0.96)`;
    } else {
      const p = (k - 0.76) / 0.24;
      return `rgba(255,${Math.floor(220 + p * 35)},${Math.floor(45 + p * 195)},1)`;
    }
  }

  const solver = new FluidSolver(100, 30);
  const fireAudio = new FireAudio();
  let wasBurning = false;
  let swirlEnergy = 0;
  let scratchEnergy = 0;

  // Preload SFX buffers on first user gesture so scratch/fire play with zero latency
  const warmAudio = (): void => {
    const ctx = getAudioContext();
    if (ctx) {
      void fireAudio.preload(ctx);
      window.removeEventListener('pointerdown', warmAudio);
      window.removeEventListener('keydown', warmAudio);
      window.removeEventListener('touchstart', warmAudio);
    }
  };
  window.addEventListener('pointerdown', warmAudio, { passive: true });
  window.addEventListener('keydown', warmAudio, { passive: true });
  window.addEventListener('touchstart', warmAudio, { passive: true });

  function resize(): void {
    const w = canvas!.clientWidth || window.innerWidth;
    const h = canvas!.clientHeight || Math.floor(window.innerHeight * 0.8);
    state.cols = Math.max(40, Math.min(180, Math.floor(w / config.cellW)));
    state.rows = Math.max(24, Math.min(80, Math.floor(h / config.cellH)));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas!.width = Math.floor(w * dpr);
    canvas!.height = Math.floor(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    solver.init(state.cols, state.rows);
  }

  const contactEmail = document.querySelector<HTMLElement>('.contact-email');

  window.addEventListener('pointermove', (e: PointerEvent) => {
    const now = performance.now();
    const dt = Math.max(8, now - lastMoveTime);

    if (lastX !== null && lastY !== null) {
      const dist = Math.hypot(e.clientX - lastX, e.clientY - lastY);
      const speed = dist / dt;
      const canvasRect = canvas.getBoundingClientRect();
      const emailTop = contactEmail ? contactEmail.getBoundingClientRect().top : Infinity;
      const sparkTopY = Number.isFinite(emailTop)
        ? Math.max(canvasRect.top, Math.min(window.innerHeight * 0.65, emailTop - 20))
        : window.innerHeight * 0.42;
      const overBottom = e.clientY >= sparkTopY;
      const nx = (e.clientX - canvasRect.left) / Math.max(1, canvasRect.width);
      const ny = (e.clientY - canvasRect.top) / Math.max(1, canvasRect.height);
      lastCursorXNorm = Math.max(0.05, Math.min(0.95, nx));

      // Pure force emitter while burning (zero density added)
      if (state.bottomFire && nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        solver.splat(nx, ny, dx * 0.28, dy * 0.28, 0, config.brushSize * 2.5);
        swirlEnergy = Math.min(1, swirlEnergy + Math.min(0.35, speed * 0.06));
      }

      if (isScrolledToBottom() && overBottom && speed > 4.2) {
        mouseHeat = Math.min(1.6, mouseHeat + (speed - 4.2) * 0.018);
        scratchEnergy = Math.min(1, scratchEnergy + 0.22 + Math.min(0.45, (speed - 4.2) * 0.07));

        if (Math.random() < 0.78 && embers.length < 48) {
          embers.push({
            x: nx + (Math.random() - 0.5) * 0.015,
            y: ny + (Math.random() - 0.5) * 0.015,
            vx: (e.clientX - lastX) * 0.0025 + (Math.random() - 0.5) * 0.09,
            vy: -(0.04 + Math.random() * 0.08),
            gravity: 0.85 + Math.random() * 0.35,
            life: 1.35 + Math.random() * 0.35,
            ch: EMBER_CHARS[Math.floor(Math.random() * EMBER_CHARS.length)],
          });
        }
      }
    }

    lastX = e.clientX;
    lastY = e.clientY;
    lastMoveTime = now;
  });

  function render(dt: number): void {
    const w = canvas!.clientWidth || window.innerWidth;
    const h = canvas!.clientHeight || Math.floor(window.innerHeight * 0.8);
    ctx!.clearRect(0, 0, w, h);

    if (solver.activeEnergy < 0.03 && embers.length === 0) return;

    const cols = state.cols;
    const rows = state.rows;
    const cellW = w / cols;
    const cellH = h / rows;

    ctx!.font = `600 ${config.fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;
    ctx!.textAlign = 'center';
    ctx!.textBaseline = 'middle';

    for (let y = 0; y < rows; y++) {
      const py = y * cellH + cellH * 0.5;
      const rowOff = y * cols;
      const heightT = y / Math.max(1, rows - 1);
      const heightFade = Math.pow(heightT, 1.35);
      const charScale = 0.45 + 0.55 * heightT;
      for (let x = 0; x < cols; x++) {
        const i = rowOff + x;
        const dens = solver.d[i] * (0.18 + 0.92 * heightFade);
        if (dens < 0.035) continue;
        const speed = Math.hypot(solver.u[i], solver.v[i]);
        const rawIdx = Math.min(1, dens * charScale + speed * 0.14);
        const ci = Math.min(RAMP.length - 1, Math.floor(rawIdx * RAMP.length));
        const ch = RAMP[ci];
        if (ch !== ' ') {
          ctx!.fillStyle = sampleInferno(Math.min(1, dens), speed);
          ctx!.fillText(ch, x * cellW + cellW * 0.5, py);
        }
      }
    }

    if (state.bottomFire && embers.length < 48 && Math.random() < 0.25 * state.flameIntensity) {
      embers.push({
        x: Math.random(),
        y: 0.96,
        vx: (Math.random() - 0.5) * 0.05,
        vy: -(0.14 + Math.random() * 0.2),
        gravity: 0.12,
        life: 0.95,
        ch: EMBER_CHARS[Math.floor(Math.random() * EMBER_CHARS.length)],
      });
    }

    for (let i = embers.length - 1; i >= 0; i--) {
      const em = embers[i];
      em.vy += (em.gravity || 0) * dt;
      em.x += em.vx * dt;
      em.y += em.vy * dt;
      em.life -= dt * 0.85;
      if (em.y >= 0.96 && (em.gravity || 0) > 0.3 && isScrolledToBottom()) {
        sparkHitCount++;
        if (fireOriginX === null) {
          fireOriginX = Math.max(0.05, Math.min(0.95, em.x));
        }
        if (sparkHitCount >= 4 && burnUntil <= performance.now()) {
          burnUntil = performance.now() + BURN_DURATION_MS;
          fireSpread = Math.max(fireSpread, 0.035);
        }
        embers.splice(i, 1);
        continue;
      }
      if (em.life <= 0 || em.y < 0 || em.y > 1.02) {
        embers.splice(i, 1);
        continue;
      }
      ctx!.fillStyle = `rgba(255, ${Math.floor(170 + em.life * 85)}, ${Math.floor(60 + em.life * 100)}, ${em.life})`;
      ctx!.fillText(em.ch, em.x * w, em.y * h);
    }
  }

  let lastTime = performance.now();
  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = Math.min(0.033, Math.max(0.008, (now - lastTime) * 0.001));
    lastTime = now;

    const coolingRate = isScrolledToBottom() ? 0.28 : 0.9;
    mouseHeat = Math.max(0, mouseHeat - dt * coolingRate);

    if (isScrolledToBottom() && mouseHeat > IGNITE_THRESHOLD) {
      if (burnUntil <= now) {
        fireOriginX = fireOriginX !== null ? fireOriginX : lastCursorXNorm;
        fireSpread = Math.max(fireSpread, 0.035);
      }
      burnUntil = Math.max(burnUntil, now + BURN_DURATION_MS);
    }
    const isBurning = now < burnUntil;
    if (isBurning && !wasBurning) {
      fireAudio.playIgnition();
    }
    wasBurning = isBurning;
    swirlEnergy = Math.max(0, swirlEnergy - dt * 2.4);
    scratchEnergy = Math.max(0, scratchEnergy - dt * 5.2);
    fireAudio.updateScratch(isScrolledToBottom() ? scratchEnergy : 0);

    if (isBurning) {
      state.bottomFire = true;
      const remaining = Math.min(1, (burnUntil - now) / 4000);
      state.flameIntensity = 0.28 * remaining;
      fireSpread = Math.min(1.05, fireSpread + dt * 0.18);
      const distFromBottom = Math.max(
        0,
        document.documentElement.scrollHeight - (window.scrollY + window.innerHeight),
      );
      const proximity = Math.max(
        0,
        Math.min(1, 1 - distFromBottom / Math.max(700, window.innerHeight * 2.2)),
      );
      fireAudio.updateFire(
        remaining * (0.45 + 0.55 * Math.min(1, fireSpread)),
        swirlEnergy,
        proximity,
      );
    } else {
      state.bottomFire = false;
      state.flameIntensity = 0;
      fireOriginX = null;
      fireSpread = 0;
      sparkHitCount = 0;
      fireAudio.updateFire(0, 0, 0);
    }

    if (state.bottomFire) {
      const t = now * 0.001;
      const intensity = state.flameIntensity;
      const origin = fireOriginX !== null ? fireOriginX : 0.5;
      const minX = Math.max(0, origin - fireSpread);
      const maxX = Math.min(1, origin + fireSpread);
      const jets = Math.max(22, Math.ceil(state.cols / 3.4));
      const rad = Math.max(config.brushSize * 1.15, (state.cols / jets) * 1.65);
      for (let j = 0; j < jets; j++) {
        const nx = j / (jets - 1);
        if (nx < minX || nx > maxX) continue;
        // Organic non-repeating spatial waves keyed to normalized X (prevents marching stripes on wide screens)
        const n1 = Math.sin(t * 2.1 + nx * 13.7);
        const n2 = Math.cos(t * 3.4 - nx * 23.3 + 1.1);
        const n3 = Math.sin(t * 5.2 + nx * 41.1 + 2.7);
        const flicker = 0.64 + 0.36 * (0.5 + 0.28 * n1 + 0.14 * n2 + 0.08 * n3);
        const distFromOrigin = Math.abs(nx - origin);
        const edgeFade = fireSpread >= 1.0 ? 1 : Math.min(1, (fireSpread - distFromOrigin) / 0.08);
        const localIntensity = intensity * (0.35 + 0.65 * edgeFade);
        solver.splat(
          nx,
          0.96,
          (n1 * 0.22 + n2 * 0.14) * localIntensity,
          -(0.45 + flicker * 0.48) * localIntensity,
          (0.15 + flicker * 0.11) * localIntensity,
          rad,
        );
      }
    }

    if (state.bottomFire || solver.activeEnergy >= 0.03 || embers.length > 0) {
      solver.step(dt, config.buoyancy, config.vorticity, config.dissipation);
      render(dt);
    } else {
      const w = canvas!.clientWidth || window.innerWidth;
      const h = canvas!.clientHeight || Math.floor(window.innerHeight * 0.8);
      ctx!.clearRect(0, 0, w, h);
    }
  }

  window.addEventListener('resize', resize);
  if (document.readyState === 'complete') {
    resize();
    requestAnimationFrame(animate);
  } else {
    window.addEventListener('load', () => {
      resize();
      requestAnimationFrame(animate);
    });
  }
}
