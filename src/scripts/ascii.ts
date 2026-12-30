import { gsap, hasMotion } from './core';

/**
 * The ASCII renderer behind the hero artwork (two hands reaching), the footer
 * band and the 404. A canvas samples a still (or a word) down to a character
 * grid, then draws it with JetBrains Mono. One GSAP ticker drives everything:
 * there is no rAF loop. Reduced motion (or a static stage) draws one frame and
 * never starts the ticker.
 *
 * In wave mode the pointer does two things: it bends the glyphs under a soft
 * wake, and every so often it drops an expanding ripple ring that travels
 * across the drawing and fades (a click or tap drops a heavier one). The rings
 * live in the same GSAP ticker and respect visibility, pause and reduced motion.
 */

export type AsciiVariant = 'light' | 'dark' | 'signal';

export interface AsciiOptions {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  variant: AsciiVariant;
  /** CSS px width to column count. Sensible ranges keep glyphs legible. */
  targetCols: (w: number, h: number) => number;
  /** cover (default) crops the artwork; contain keeps it whole; bleed fills width edge-to-edge while keeping height visible. */
  fit?: 'cover' | 'contain' | 'bleed';
  sources?: string[];
  text?: string;
  /** Gentle idle wave so the artwork breathes. Off for the 404. */
  wave?: boolean;
  /** Scroll-driven convergence: 'offscreen' enters from outside viewport; 'gentle' closes a small gap. */
  converge?: 'offscreen' | 'gentle' | false;
  /** Pointer wake, ripples (wave mode) or impulses (scatter mode). */
  interactive?: boolean;
  /** 404 mode: pointer impulses push glyphs and they settle back. */
  scatter?: boolean;
  frameRate?: number;
}

interface Ripple {
  x: number;
  y: number;
  /** Normalized cursor travel direction at spawn, so rings drift with the stroke. */
  dirX: number;
  dirY: number;
  /** Seconds since the ring was dropped. */
  age: number;
  life: number;
  strength: number;
  /** CSS px per second the ring travels outward. */
  speed: number;
  /** Wavelength of the ring packet, CSS px. */
  wave: number;
}

const RAMP = ' .:-=+*#%@';
const MAX_RIPPLES = 6;
const RIPPLE_LIFE = 2.0;
const RIPPLE_GAP_MS = 180;
const RIPPLE_MIN_TRAVEL = 64;
const RIPPLE_STRENGTH = 0.42;
const CLICK_STRENGTH = 0.68;

const PALETTES: Record<AsciiVariant, string[]> = {
  light: ['#0000ff', '#ff3932', '#08080a', '#c41c16'],
  dark: ['#a9a9ff', '#ff3932', '#f2f1ec', '#6f6fff'],
  signal: ['#a9a9ff', '#ff3932', '#f2f1ec', '#6f6fff'],
};

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const hash01 = (r: number, c: number): number => {
  let h = (r * 73856093) ^ (c * 19349663);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967295;
};

export class AsciiCanvas {
  private readonly o: AsciiOptions;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly reduce: boolean;
  private readonly fit: 'cover' | 'contain' | 'bleed';

  private cols = 0;
  private rows = 0;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private fs = 10;
  private charW = 6;
  private lineH = 8.6;
  private padY = 0;
  private splitCol = 0;
  private drawnW = 0;
  private converge = 0;
  private targetConverge = 0;

  /** 0 = blank, 1..9 = index into RAMP. */
  private ch = new Uint8Array(0);
  /** 0 = unset, 1..4 = palette index + 1. */
  private col = new Uint8Array(0);
  /** 404 scatter displacement, CSS px. */
  private sdx = new Float32Array(0);
  private sdy = new Float32Array(0);
  private scatterEnergy = 0;

  /** Pointer ripples (wave mode): expanding rings that travel across the glyphs. */
  private ripples: Ripple[] = [];
  /** Per-frame lift from the hover wake and every live ripple, CSS px. */
  private rdx = new Float32Array(0);
  private rdy = new Float32Array(0);
  /** Per-frame glyph-density shift from the ripples (crests thicken, troughs thin). */
  private rden = new Float32Array(0);
  private fieldDirty = false;
  private lastSpawnX = 0;
  private lastSpawnY = 0;
  private lastSpawnAt = -1;

  private images = new Map<string, HTMLImageElement>();
  private pending = new Map<string, Promise<HTMLImageElement>>();
  private currentImg: HTMLImageElement | null = null;
  private currentText: string | null = null;
  private currentSource = 0;

  private ready = false;
  /** One frame, no ticker: reduced motion, or a wave-less, pointer-less stage. */
  private still = false;
  private visible = true;
  private reveal = 1;
  private pointerActive = false;
  private pointerStrength = 0;
  private pointerInitialized = false;
  /** Target pointer coordinates (CSS px). */
  private tx = 0;
  private ty = 0;
  /** Smoothed pointer coordinates (CSS px) so the wake glides fluidly. */
  private px = 0;
  private py = 0;
  /** Smoothed pointer velocity (CSS px/s), so the wake flows with the cursor. */
  private vx = 0;
  private vy = 0;
  private lastMoveAt = 0;
  private lastDraw = -1;
  private lastTime = 0;
  private frameInterval = 1 / 30;

  private ro: ResizeObserver | null = null;
  private io: IntersectionObserver | null = null;
  private near: IntersectionObserver | null = null;
  private preparing = false;

  constructor(options: AsciiOptions) {
    this.o = options;
    this.ctx = options.canvas.getContext('2d');
    this.reduce = !hasMotion();
    this.fit = options.fit ?? 'cover';
    this.frameInterval = 1 / (options.frameRate ?? 30);
    void this.init();
  }

  private init(): void {
    this.measure(true);

    const isText = !!this.o.text;
    if (!isText && !this.o.sources?.length) return;

    // Visibility: only draw while the stage is on screen (ticker skips otherwise).
    this.io = new IntersectionObserver(
      (entries) => {
        this.visible = entries[0]?.isIntersecting ?? true;
        if (this.visible && this.still && this.ready) this.draw(this.lastTime);
      },
      { threshold: 0.01 },
    );
    this.io.observe(this.o.stage);

    this.ro = new ResizeObserver(() => {
      const changed = this.measure(false);
      if (!changed || !this.ready) return;
      if (this.still) this.draw(this.lastTime);
      else if (this.o.scatter) this.scatterEnergy = 1;
    });
    this.ro.observe(this.o.stage);

    // The source image is only fetched once the stage is within reach of the
    // viewport, so a footer band far below the fold never competes with the hero.
    this.near = new IntersectionObserver(
      (entries, obs) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        obs.disconnect();
        this.near = null;
        void this.prepare(isText);
      },
      { rootMargin: '600px 0px' },
    );
    this.near.observe(this.o.stage);
  }

  /** Fetch and sample the artwork, then start painting (or draw one still frame). */
  private async prepare(isText: boolean): Promise<void> {
    if (this.ready || this.preparing) return;
    this.preparing = true;
    // A stage with neither wave nor pointer never changes: paint one frame.
    this.still = this.reduce || (!this.o.wave && !this.o.interactive);

    if (isText) {
      this.currentText = this.o.text ?? '';
      this.buildFromText(this.currentText);
    } else if (this.o.sources?.length) {
      this.currentSource = 0;
      try {
        const img = await this.fetchImage(this.o.sources[0]);
        this.currentImg = img;
        if (!this.cols) this.measure(true);
        if (this.cols) this.buildFromImage(img);
      } catch {
        return; // keep the static fallback in place
      }
    } else {
      return;
    }

    if (!this.cols || !this.rows) return;

    this.ready = true;
    this.reveal = this.still ? 1 : 0;
    this.o.stage.classList.add('is-ready');

    if (this.o.interactive && !this.reduce) {
      const s = this.o.stage;
      s.addEventListener('pointermove', this.onPointerMove);
      s.addEventListener('pointerleave', this.onPointerLeave);
      s.addEventListener('pointercancel', this.onPointerLeave);
      s.addEventListener('pointerdown', this.onPointerDown);
      s.addEventListener('pointerup', this.onPointerUp);
    }

    if (document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (!this.ready) return;
          if (this.measure(true) && this.still) this.draw(this.lastTime);
        })
        .catch(() => {});
    }

    if (this.still) {
      this.draw(0);
    } else {
      gsap.ticker.add(this.tick);
    }
  }

  private fetchImage(src: string): Promise<HTMLImageElement> {
    const cached = this.images.get(src);
    if (cached) return Promise.resolve(cached);
    let p = this.pending.get(src);
    if (!p) {
      p = new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('image failed'));
        img.src = src;
      });
      this.pending.set(src, p);
    }
    return p.then((img) => {
      this.images.set(src, img);
      return img;
    });
  }

  /* ------------------------------------------------------------- sizing -- */

  private measure(force: boolean): boolean {
    const rect = this.o.stage.getBoundingClientRect();
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (!w || !h) return false;
    if (!force && Math.abs(w - this.cssW) <= 2 && Math.abs(h - this.cssH) <= 2) return false;

    this.cssW = w;
    this.cssH = h;
    this.lastDraw = -1;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.o.canvas.width = Math.round(w * this.dpr);
    this.o.canvas.height = Math.round(h * this.dpr);
    this.o.canvas.style.width = `${w}px`;
    this.o.canvas.style.height = `${h}px`;

    const cols = Math.max(10, Math.min(220, Math.round(this.o.targetCols(w, h))));
    this.cols = cols;
    this.charW = w / cols;
    this.fs = this.charW / 0.6;
    this.lineH = this.fs * 0.86;
    this.rows = Math.max(4, Math.floor(h / this.lineH));
    this.padY = (h - this.rows * this.lineH) / 2;

    const n = this.cols * this.rows;
    this.ch = new Uint8Array(n);
    this.col = new Uint8Array(n);
    this.sdx = new Float32Array(n);
    this.sdy = new Float32Array(n);
    this.rdx = new Float32Array(n);
    this.rdy = new Float32Array(n);
    this.rden = new Float32Array(n);
    this.ripples.length = 0;
    this.fieldDirty = false;
    this.scatterEnergy = this.o.scatter ? 1 : 0;

    if (this.currentText) this.buildFromText(this.currentText);
    else if (this.currentImg) this.buildFromImage(this.currentImg);
    return true;
  }

  /* ---------------------------------------------------------- sampling -- */

  private buildFromImage(img: HTMLImageElement): void {
    const { cols, rows } = this;
    if (!cols || !rows) return;
    const tmp = document.createElement('canvas');
    tmp.width = cols;
    tmp.height = rows;
    const t = tmp.getContext('2d', { willReadFrequently: true });
    if (!t) return;
    t.imageSmoothingEnabled = true;
    t.imageSmoothingQuality = 'high';

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const drawImageClosed = (
      sx: number,
      sy: number,
      sw: number,
      sh: number,
      dx: number,
      dy: number,
      dw: number,
      dh: number,
    ): void => {
      if (this.o.converge) {
        // Close the native ~1.08% fingertip gap in the sampled grid so converge=1
        // touches at handShift=0 without pulling the outer arm ends off the edges.
        const splitSrc = sx + sw * 0.503;
        const splitDst = dx + dw * 0.503;
        const closeSrc = sw * 0.006;
        // Left half: sample shifted slightly left in source so fingertip reaches seam
        t.drawImage(
          img,
          sx,
          sy,
          splitSrc - sx - closeSrc,
          sh,
          dx,
          dy,
          splitDst - dx,
          dh,
        );
        // Right half: sample shifted slightly right in source so fingertip reaches seam
        t.drawImage(
          img,
          splitSrc + closeSrc,
          sy,
          sx + sw - (splitSrc + closeSrc),
          sh,
          splitDst,
          dy,
          dx + dw - splitDst,
          dh,
        );
      } else {
        t.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      }
    };

    if (this.fit === 'bleed') {
      // Fill 100% of stage width (+2% edge bleed so arm cut-ends never show)
      // while capping height so the full hands stay visible vertically.
      const w = this.cssW;
      const h = this.cssH;
      const drawW = w * 1.02;
      const drawH = Math.min(drawW * (ih / iw), h * 1.06);
      const dw = drawW / this.charW;
      const dh = drawH / this.lineH;
      const dx = (w - drawW) / 2 / this.charW;
      const dy = (h - drawH) / 2 / this.lineH;
      this.drawnW = drawW;
      this.splitCol = Math.round(dx + dw * 0.503);
      drawImageClosed(0, 0, iw, ih, dx, dy, dw, dh);
    } else if (this.fit === 'contain') {
      // Keep the whole drawing inside the grid at its own aspect: scale to the
      // stage's shorter side and centre it in the character cells.
      const w = this.cssW;
      const h = this.cssH;
      const scale = Math.min(w / iw, h / ih);
      const dw = (iw * scale) / this.charW;
      const dh = (ih * scale) / this.lineH;
      const dx = (w - iw * scale) / 2 / this.charW;
      const dy = (h - ih * scale) / 2 / this.lineH;
      this.drawnW = iw * scale;
      this.splitCol = Math.round(dx + dw * 0.503);
      drawImageClosed(0, 0, iw, ih, dx, dy, dw, dh);
    } else {
      const dstRatio = cols / rows;
      const srcRatio = iw / ih;
      let sx = 0;
      let sy = 0;
      let sw = iw;
      let sh = ih;
      if (srcRatio > dstRatio) {
        sw = ih * dstRatio;
        sx = (iw - sw) / 2;
      } else {
        sh = iw / dstRatio;
        sy = (ih - sh) * 0.42;
      }
      this.drawnW = this.cssW;
      this.splitCol = Math.round(cols * 0.503);
      drawImageClosed(sx, sy, sw, sh, 0, 0, cols, rows);
    }
    const data = t.getImageData(0, 0, cols, rows).data;

    const light = this.o.variant === 'light';
    const n = cols * rows;
    this.ch.fill(0);
    this.col.fill(0);
    this.sdx.fill(0);
    this.sdy.fill(0);
    this.ripples.length = 0;

    for (let i = 0; i < n; i++) {
      const p = i * 4;
      const a = data[p + 3] / 255;
      // Transparent ground: let the stage colour show through, no glyph.
      if (a < 0.2) continue;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      // Light stage = ink on paper, so darkness becomes glyph weight.
      // Dark stage = glow on ink, so brightness becomes glyph weight.
      const raw = light ? a * (1 - lum) : a * lum;
      let v = clamp01((raw - 0.1) / 0.74);
      v = Math.pow(v, 0.9);
      const k = v < 0.06 ? 0 : Math.min(9, Math.max(1, Math.round(v * 9)));
      if (!k) continue;

      // The human hand is warm skin, the robot hand is neutral metal: warm
      // pixels stay in the red family, everything else picks up the stage accent.
      const warm = a > 0.5 && r > 55 && r > g * 1.16 && r > b * 1.2;
      let ci: number;
      if (light) ci = warm ? (k >= 7 ? 3 : 1) : k >= 9 ? 2 : 0;
      else ci = warm ? 1 : k >= 8 ? 2 : k >= 5 ? 0 : 3;

      this.ch[i] = k;
      this.col[i] = ci + 1;
    }
    if (!this.ready) {
      this.reveal = this.still ? 1 : 0;
    }
    this.lastDraw = -1;
    if (this.ready && this.still) this.draw(0);
  }

  private buildFromText(text: string): void {
    const { cols, rows } = this;
    if (!cols || !rows) return;
    const tmp = document.createElement('canvas');
    tmp.width = cols;
    tmp.height = rows;
    const t = tmp.getContext('2d', { willReadFrequently: true });
    if (!t) return;

    t.fillStyle = '#000';
    t.fillRect(0, 0, cols, rows);
    let size = Math.floor(rows * 1.05);
    t.font = `900 ${size}px Archivo, "Arial Black", Impact, sans-serif`;
    const measured = t.measureText(text).width || size;
    const target = cols * 0.93;
    if (measured > target) size = Math.max(8, Math.floor(size * (target / measured)));
    t.font = `900 ${size}px Archivo, "Arial Black", Impact, sans-serif`;
    t.textAlign = 'center';
    t.textBaseline = 'middle';
    t.fillStyle = '#fff';
    t.fillText(text, cols / 2, rows * 0.51);

    const data = t.getImageData(0, 0, cols, rows).data;
    const n = cols * rows;
    this.ch.fill(0);
    this.col.fill(0);
    this.sdx.fill(0);
    this.sdy.fill(0);
    this.ripples.length = 0;

    for (let row = 0; row < rows; row++) {
      for (let c = 0; c < cols; c++) {
        const i = row * cols + c;
        if (data[i * 4] < 72) continue;
        const h = (row * 31 + c * 17 + ((row * c) % 7) * 5) % 8;
        this.ch[i] = 2 + h;
        let ci = c < cols * 0.35 ? 0 : c < cols * 0.66 ? 1 : 0;
        if (row < rows * 0.18 && (row + c) % 5 === 0) ci = 2;
        this.col[i] = ci + 1;
      }
    }
    this.reveal = 1;
    this.lastDraw = -1;
    if (this.ready && this.still && this.o.scatter) this.scatterEnergy = 1;
  }

  /** Set scroll convergence progress: 0 = hands apart, 1 = fingertips touching. */
  public setConverge(progress: number): void {
    this.targetConverge = clamp01(progress);
  }

  /** Switch convergence mode (e.g. 'offscreen' on desktop, 'gentle' on mobile). */
  public setConvergeMode(mode: 'offscreen' | 'gentle' | false): void {
    this.o.converge = mode;
    this.lastDraw = -1;
  }

  /* ---------------------------------------------------------- interaction */

  private pointOf(e: PointerEvent): { x: number; y: number } {
    const rect = this.o.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private onPointerMove = (e: PointerEvent): void => {
    const { x, y } = this.pointOf(e);
    const now = performance.now();
    if (!this.pointerInitialized) {
      this.px = x;
      this.py = y;
      this.tx = x;
      this.ty = y;
      this.pointerInitialized = true;
    }
    const dt = this.lastMoveAt > 0 ? Math.max(8, now - this.lastMoveAt) : 0;
    if (dt > 0) {
      // Smoothed cursor velocity drives the flowing wake (capped so a flick
      // across the stage stays silky rather than snapping).
      let mvx = ((x - this.tx) / dt) * 1000;
      let mvy = ((y - this.ty) / dt) * 1000;
      const sp = Math.hypot(mvx, mvy);
      if (sp > 1200) {
        mvx = (mvx / sp) * 1200;
        mvy = (mvy / sp) * 1200;
      }
      this.vx += (mvx - this.vx) * 0.16;
      this.vy += (mvy - this.vy) * 0.16;
    }
    this.lastMoveAt = now;
    this.tx = x;
    this.ty = y;
    this.pointerActive = true;

    if (this.o.scatter) {
      this.px = x;
      this.py = y;
      this.addImpulse(x, y);
      return;
    }
    if (!this.o.wave) return;

    // Ripple trail: drop a gentle ring along the pointer's path, spaced out
    // enough that swells glide into each other without crowding.
    const moved = Math.hypot(x - this.lastSpawnX, y - this.lastSpawnY);
    if (
      this.lastSpawnAt < 0 ||
      (now - this.lastSpawnAt >= RIPPLE_GAP_MS && moved >= RIPPLE_MIN_TRAVEL)
    ) {
      this.spawnRipple(x, y, RIPPLE_STRENGTH);
      this.lastSpawnX = x;
      this.lastSpawnY = y;
      this.lastSpawnAt = now;
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    const { x, y } = this.pointOf(e);
    this.tx = x;
    this.ty = y;
    if (!this.pointerInitialized) {
      this.px = x;
      this.py = y;
      this.pointerInitialized = true;
    }
    this.lastMoveAt = 0;
    this.pointerActive = true;
    if (this.o.scatter) {
      this.px = x;
      this.py = y;
      this.addImpulse(x, y);
      return;
    }
    if (this.o.wave) {
      // A click or tap drops a slightly fuller, still gentle ring.
      this.spawnRipple(x, y, CLICK_STRENGTH);
      this.lastSpawnX = x;
      this.lastSpawnY = y;
      this.lastSpawnAt = performance.now();
    }
  };

  /** Touch and pen release the hover wake; a mouse keeps hovering until leave. */
  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') this.pointerActive = false;
  };

  private onPointerLeave = (): void => {
    this.pointerActive = false;
    this.pointerInitialized = false;
  };

  /** Queue one expanding ring at a stage point (CSS px). */
  private spawnRipple(x: number, y: number, strength: number): void {
    if (!this.cols || !this.rows || !this.rdx.length) return;
    const m = Math.min(this.cssW, this.cssH);
    const vmag = Math.hypot(this.vx, this.vy);
    const dirX = vmag > 25 ? this.vx / vmag : 0;
    const dirY = vmag > 25 ? this.vy / vmag : 0;
    if (this.ripples.length >= MAX_RIPPLES) this.ripples.shift();
    this.ripples.push({
      x,
      y,
      dirX,
      dirY,
      age: 0,
      life: RIPPLE_LIFE,
      strength,
      speed: Math.max(115, m * 0.42),
      wave: Math.max(72, m * 0.32),
    });
  }

  private updateRipples(dt: number): void {
    const list = this.ripples;
    let w = 0;
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      r.age += dt;
      if (r.age < r.life) list[w++] = r;
    }
    list.length = w;
  }

  private addImpulse(px: number, py: number): void {
    if (!this.cols || !this.rows) return;
    const { cols, rows, charW, lineH, padY, fs } = this;
    const R = Math.min(this.cssW, this.cssH) * 0.34 + 28;
    const R2 = R * R;
    const maxDisp = fs * 2.8;
    for (let row = 0; row < rows; row++) {
      const cy = padY + row * lineH + lineH / 2;
      for (let c = 0; c < cols; c++) {
        const i = row * cols + c;
        if (!this.ch[i]) continue;
        const cx = c * charW + charW / 2;
        const dx = cx - px;
        const dy = cy - py;
        const d2 = dx * dx + dy * dy;
        if (d2 > R2) continue;
        const d = Math.sqrt(d2) || 0.001;
        const f = Math.pow(1 - d / R, 1.5);
        let ox = this.sdx[i] + (dx / d) * fs * 2.1 * f + (Math.random() - 0.5) * fs * 0.6 * f;
        let oy = this.sdy[i] + (dy / d) * fs * 2.1 * f + (Math.random() - 0.5) * fs * 0.6 * f;
        const mag = Math.hypot(ox, oy);
        if (mag > maxDisp && mag > 0) {
          ox = (ox / mag) * maxDisp;
          oy = (oy / mag) * maxDisp;
        }
        this.sdx[i] = ox;
        this.sdy[i] = oy;
      }
    }
    this.scatterEnergy = 1;
  }

  /**
   * Per-frame displacement for every glyph in wave mode: a soft lens around
   * the cursor plus an expanding ring packet for each live ripple. Results
   * land in rdx/rdy (CSS px) and rden (glyph-density shift) so the draw pass
   * only adds numbers. When nothing is live the buffers are cleared once.
   */
  private computeField(): void {
    const { cols, rows, ch, charW, lineH, padY, fs, rdx, rdy, rden, cssW, cssH } = this;
    const wake = this.pointerStrength;
    const hasWake = wake > 0.01;
    if (!hasWake && !this.ripples.length) {
      if (this.fieldDirty) {
        rdx.fill(0);
        rdy.fill(0);
        rden.fill(0);
        this.fieldDirty = false;
      }
      return;
    }

    rdx.fill(0);
    rdy.fill(0);
    rden.fill(0);
    let any = false;

    // Soft wake under the cursor: a wide, silky current that glides with the
    // pointer's direction instead of pushing glyphs away aggressively.
    if (hasWake) {
      const R = Math.min(cssW, cssH) * 0.38 + 56;
      const R2 = R * R;
      const c0 = Math.max(0, Math.floor((this.px - R) / charW));
      const c1 = Math.min(cols - 1, Math.ceil((this.px + R) / charW));
      const r0 = Math.max(0, Math.floor((this.py - R - padY) / lineH));
      const r1 = Math.min(rows - 1, Math.ceil((this.py + R - padY) / lineH));
      const amp = fs * 0.28 * wake;
      const vmag = Math.hypot(this.vx, this.vy);
      const flow = Math.min(1, vmag / 850) * fs * 0.72 * wake;
      const fdx = vmag > 1 ? this.vx / vmag : 0;
      const fdy = vmag > 1 ? this.vy / vmag : 0;
      for (let row = r0; row <= r1; row++) {
        const dy = padY + row * lineH + lineH / 2 - this.py;
        for (let c = c0; c <= c1; c++) {
          const i = row * cols + c;
          if (!ch[i]) continue;
          const dx = c * charW + charW / 2 - this.px;
          const d2 = dx * dx + dy * dy;
          if (d2 >= R2) continue;
          const d = Math.sqrt(d2) || 0.001;
          const fall = 1 - d / R;
          const smooth = fall * fall * (3 - 2 * fall);
          const ux = dx / d;
          const uy = dy / d;
          rdx[i] += ux * smooth * amp + fdx * smooth * flow;
          rdy[i] += uy * smooth * amp + fdy * smooth * flow;
          any = true;
        }
      }
    }

    // Ripples: broad, smooth swells that carry the cursor's momentum.
    for (let q = 0; q < this.ripples.length; q++) {
      const rp = this.ripples[q];
      const p = rp.age / rp.life;
      const ramp = Math.min(1, rp.age / 0.28);
      const env = Math.pow(1 - p, 2.2) * ramp * rp.strength;
      if (env <= 0.008) continue;
      const L = rp.wave;
      const omega = (Math.PI * 2) / L;
      const front = rp.age * rp.speed;
      const reach = front + L * 2.5;
      const bx0 = Math.max(0, Math.floor((rp.x - reach) / charW));
      const bx1 = Math.min(cols - 1, Math.ceil((rp.x + reach) / charW));
      const by0 = Math.max(0, Math.floor((rp.y - reach - padY) / lineH));
      const by1 = Math.min(rows - 1, Math.ceil((rp.y + reach - padY) / lineH));
      const gauss = 1 / (L * L * 1.9);
      const aRad = fs * 0.45 * env;
      const aDrift = fs * 0.36 * env;
      const aBob = fs * 0.14 * env;
      const aDen = env * 0.45;
      for (let row = by0; row <= by1; row++) {
        const dy = padY + row * lineH + lineH / 2 - rp.y;
        for (let c = bx0; c <= bx1; c++) {
          const i = row * cols + c;
          if (!ch[i]) continue;
          const dx = c * charW + charW / 2 - rp.x;
          const d = Math.sqrt(dx * dx + dy * dy) || 0.001;
          const off = d - front;
          const q2 = off * off;
          if (q2 > L * L * 6.25) continue;
          const envG = Math.exp(-q2 * gauss);
          const wave = Math.sin(off * omega) * envG;
          const radial = wave * aRad;
          const drift = (0.5 + 0.5 * Math.cos(off * omega)) * envG * aDrift;
          rdx[i] += (dx / d) * radial + rp.dirX * drift;
          rdy[i] += (dy / d) * radial + rp.dirY * drift + wave * aBob;
          rden[i] += wave * aDen;
          any = true;
        }
      }
    }
    this.fieldDirty = any;
  }

  private tick = (time: number, deltaTime: number): void => {
    this.lastTime = time;
    if (!this.ready || !this.visible || document.hidden) return;
    const dt = Math.min(deltaTime / 1000, 0.05);

    this.reveal = Math.min(1, this.reveal + dt / 0.42);
    const pEase = 1 - Math.exp(-dt * 6);
    this.pointerStrength += ((this.pointerActive ? 1 : 0) - this.pointerStrength) * pEase;
    if (this.pointerInitialized) {
      const follow = 1 - Math.exp(-dt * 11);
      this.px += (this.tx - this.px) * follow;
      this.py += (this.ty - this.py) * follow;
    }
    // Cursor velocity relaxes smoothly when the pointer pauses.
    const vd = Math.exp(-dt * 5.2);
    this.vx *= vd;
    this.vy *= vd;

    if (this.o.converge) {
      const cEase = 1 - Math.exp(-dt * 12);
      this.converge += (this.targetConverge - this.converge) * cEase;
    }

    const due = this.lastDraw < 0 || time - this.lastDraw >= this.frameInterval;

    if (this.o.scatter) {
      let energy = 0;
      for (let i = 0; i < this.sdx.length; i++) {
        let x = this.sdx[i];
        let y = this.sdy[i];
        if (x === 0 && y === 0) continue;
        x *= 0.88;
        y *= 0.88;
        if (Math.abs(x) + Math.abs(y) < 0.12) {
          x = 0;
          y = 0;
        } else {
          energy += Math.abs(x) + Math.abs(y);
        }
        this.sdx[i] = x;
        this.sdy[i] = y;
      }
      this.scatterEnergy = energy;
      // Everything has settled and at least one frame has been painted:
      // stop drawing so the 404 is completely still at rest.
      if (energy < 0.05 && this.pointerStrength < 0.01 && this.reveal >= 1 && this.lastDraw >= 0) return;
    }

    if (!due) return;
    const step = this.lastDraw >= 0 ? Math.min(time - this.lastDraw, 0.12) : dt;
    this.lastDraw = time;

    if (!this.o.scatter && this.o.wave) {
      this.updateRipples(step);
      this.computeField();
    }
    this.draw(time, step);
  };

  /* ------------------------------------------------------------ drawing -- */

  private draw(time: number, _dt = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.cols || !this.rows || !this.cssW || !this.cssH) return;

    const pal = PALETTES[this.o.variant];
    const { cols, rows, ch, col, charW, lineH, padY, fs, cssW, cssH, rdx, rdy, rden } = this;
    const light = this.o.variant === 'light';
    const waveOn = !!this.o.wave && !this.reduce;
    const fieldOn = !this.reduce && !this.o.scatter && this.fieldDirty;
    const scatterOn = !!this.o.scatter;
    const convergeOn = !!this.o.converge && !this.reduce && this.splitCol > 0;
    // 'offscreen' starts both hands outside the left/right edges; 'gentle' starts slightly apart.
    // The native fingertip gap is already closed in buildFromImage, so converge = 1 lands at handShift = 0.
    const spread =
      this.o.converge === 'offscreen' ? this.cssW * 0.52 : this.drawnW * 0.048;
    const handShift = convergeOn ? (1 - this.converge) * spread : 0;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.font = `${fs.toFixed(2)}px "JetBrains Mono", ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const revealing = this.reveal < 1;
    const revealCut = this.reveal * 1.2;
    const flick = Math.floor(time * 26);

    for (let ci = 0; ci < pal.length; ci++) {
      let started = false;
      const want = ci + 1;
      for (let row = 0; row < rows; row++) {
        const baseY = padY + row * lineH + lineH / 2;
        for (let c = 0; c < cols; c++) {
          const i = row * cols + c;
          const k = ch[i];
          if (!k || col[i] !== want) continue;

          let chIdx = k;
          if (fieldOn) {
            // Wave crests thicken the glyph, troughs thin it.
            const shifted = k + Math.round(rden[i]);
            chIdx = shifted < 1 ? 1 : shifted > 9 ? 9 : shifted;
          }
          if (revealing && hash01(row, c) > revealCut) {
            chIdx = 2 + ((c * 7 + row * 13 + flick) % 8);
          }

          let x = c * charW + charW / 2;
          let y = baseY;
          if (convergeOn) {
            x += c < this.splitCol ? -handShift : handShift;
          }
          const dens = 0.55 + (k / 9) * 0.6;

          // Idle breathing: a slow, shallow drift so the drawing stays alive.
          if (waveOn) {
            x += Math.cos(time * 1.05 + row * 0.19 - c * 0.17) * fs * 0.13 * dens;
            y +=
              Math.sin(time * 1.35 + c * 0.24 + row * 0.21) * fs * 0.14 * dens +
              Math.sin(time * 0.72 + row * 0.37) * fs * 0.06;
          }

          // Pointer wake + ripples (precomputed once per frame for all glyphs).
          if (fieldOn) {
            x += rdx[i];
            y += rdy[i];
          }

          if (scatterOn) {
            x += this.sdx[i];
            y += this.sdy[i];
          }

          if (x < -charW || x > cssW + charW) continue;

          if (!started) {
            ctx.fillStyle = pal[ci];
            started = true;
          }
          ctx.fillText(RAMP[chIdx], x, y);
        }
      }
    }
  }
}

const instances = new WeakMap<HTMLElement, AsciiCanvas>();

/** Read data attributes from <div data-ascii ...> and start the renderer. */
export function mountAscii(el: HTMLElement): AsciiCanvas | null {
  const existing = instances.get(el);
  if (existing) return existing;
  const canvas = el.querySelector<HTMLCanvasElement>('[data-ascii-canvas]');
  if (!canvas) return null;
  const variant = (el.dataset.variant as AsciiVariant | undefined) ?? 'light';
  const sources = (el.dataset.sources ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const density = parseFloat(el.dataset.density ?? '') || 6.2;
  const mobileCols = parseFloat(el.dataset.mobileCols ?? '') || 0;
  const fps = parseFloat(el.dataset.fps ?? '') || 30;
  const text = el.dataset.text ?? undefined;
  const rawFit = el.dataset.fit;
  const fit: 'cover' | 'contain' | 'bleed' =
    rawFit === 'bleed' ? 'bleed' : rawFit === 'contain' ? 'contain' : 'cover';
  const mode = el.dataset.mode ?? 'image';
  const wave = el.dataset.wave === 'true';
  const rawConverge = el.dataset.converge;
  const converge: 'offscreen' | 'gentle' | false =
    rawConverge === 'offscreen' ? 'offscreen' : rawConverge === 'true' ? 'gentle' : false;
  const scatter = mode === 'scatter';

  const inst = new AsciiCanvas({
    stage: el,
    canvas,
    variant,
    sources: sources.length ? sources : undefined,
    text,
    fit,
    wave,
    converge,
    interactive: mode !== 'static',
    scatter,
    frameRate: fps,
    targetCols: (w) => {
      if (w < 560) return mobileCols || Math.max(28, Math.round(w / (density + 1.9)));
      return Math.min(172, Math.max(24, Math.round(w / density)));
    },
  });
  instances.set(el, inst);
  return inst;
}

export function initAsciiAll(scope: ParentNode = document): AsciiCanvas[] {
  const out: AsciiCanvas[] = [];
  scope.querySelectorAll<HTMLElement>('[data-ascii]').forEach((el) => {
    const inst = mountAscii(el);
    if (inst) out.push(inst);
  });
  return out;
}
