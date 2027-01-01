import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

/** True only before first paint (set by the inline head script) when motion is welcome. */
export const hasMotion = (): boolean => document.documentElement.classList.contains('motion');

let lenis: Lenis | null = null;

export function initScroll(): void {
  if (!hasMotion() || lenis) return;

  lenis = new Lenis({
    autoRaf: false,
    lerp: 0.1,
    wheelMultiplier: 0.95,
    smoothWheel: true,
    syncTouch: false,
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis?.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
}

export function lockScroll(lock: boolean): void {
  document.documentElement.classList.toggle('modal-open', lock);
  if (lock) lenis?.stop();
  else lenis?.start();
}

/** Smooth-scroll same-page hash links, leaving the URL hash in place. */
function wireAnchors(): void {
  document.addEventListener('click', (e) => {
    const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
    if (!link) return;
    if (link.target === '_blank' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    let url: URL;
    try {
      url = new URL(link.href, location.href);
    } catch {
      return;
    }
    if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
    const target = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!target) return;
    e.preventDefault();
    if (lenis && hasMotion()) {
      lenis.scrollTo(target, { duration: 1.2 });
    } else {
      target.scrollIntoView({ behavior: hasMotion() ? 'smooth' : 'auto', block: 'start' });
    }
    if (history.replaceState) history.replaceState(null, '', url.hash);
  });
}

/* ---------------------------------------------------------------- Sound -- */

let audio: AudioContext | null = null;
let soundOn = true;
try {
  const saved = sessionStorage.getItem('io-sound');
  soundOn = saved !== 'off';
} catch {
  /* private mode: sound starts on */
}

export function getAudioContext(): AudioContext | null {
  if (!soundOn) return null;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audio ??= new Ctor();
    if (audio.state === 'suspended') void audio.resume();
    return audio;
  } catch {
    return null;
  }
}

function syncSoundUI(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(soundOn));
    const label = btn.querySelector<HTMLElement>('[data-sound-label]');
    if (label) label.textContent = soundOn ? 'Sound on' : 'Sound off';
  });
}

export function isSoundOn(): boolean {
  return soundOn;
}

export function setSound(on: boolean): void {
  soundOn = on;
  try {
    sessionStorage.setItem('io-sound', on ? 'on' : 'off');
  } catch {
    /* ignore */
  }
  syncSoundUI();
}

/** A short terminal key click for switching ASCII characters. */
export function keyclick(vol = 1): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const t = ctx.currentTime + 0.01;

    const out = ctx.createGain();
    out.gain.value = 0.22 * vol;
    out.connect(ctx.destination);

    // Two tiny detuned ticks: a carrier drop plus a papery noise burst.
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(940, t);
    osc.frequency.exponentialRampToValueAtTime(310, t + 0.045);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.9, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    osc.connect(env);
    env.connect(out);

    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nEnv = ctx.createGain();
    nEnv.gain.value = 0.34;
    noise.connect(nEnv);
    nEnv.connect(out);

    osc.start(t);
    osc.stop(t + 0.09);
    noise.start(t);
  } catch {
    /* audio is a bonus, never a blocker */
  }
}

/* --------------------------------------------------------- Header + menu -- */

export function initBase(): void {
  initScroll();
  syncSoundUI();
  wireAnchors();

  // Unlock Web Audio automatically on the first user gesture when sound is on
  const unlockAudio = (): void => {
    if (!soundOn) return;
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'running') {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    }
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });

  const head = document.querySelector<HTMLElement>('[data-head]');
  const menuBtn = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const menu = document.querySelector<HTMLElement>('[data-menu]');
  const menuLabel = menuBtn?.querySelector<HTMLElement>('[data-menu-label]');
  let menuOpen = false;
  let menuTl: gsap.core.Timeline | null = null;

  // Sound toggles (header; footer has a mirror if present)
  document.querySelectorAll<HTMLButtonElement>('[data-sound-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = !soundOn;
      setSound(next);
      if (next) keyclick(0.75);
    });
  });

  const refreshHeader = (): void => {
    if (!head) return;
    const y = window.scrollY;
    head.classList.toggle('is-solid', y > 24 || menuOpen);
  };
  refreshHeader();

  const setMenu = (open: boolean): void => {
    if (!menu || !menuBtn) return;
    menuOpen = open;
    menuBtn.setAttribute('aria-expanded', String(open));
    if (menuLabel) menuLabel.textContent = open ? 'Close' : 'Menu';
    head?.classList.remove('is-hidden');
    refreshHeader();
    menuTl?.kill();
    if (open) {
      lockScroll(true);
      menu.hidden = false;
      const links = menu.querySelectorAll<HTMLElement>('[data-menu-link]');
      menuTl = gsap
        .timeline()
        .fromTo(menu, { yPercent: -100 }, { yPercent: 0, duration: 0.6, ease: 'power3.inOut' })
        .fromTo(links, { y: 34, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.55, stagger: 0.05, ease: 'power3.out' }, '-=0.28');
    } else {
      menuTl = gsap.to(menu, {
        yPercent: -100,
        duration: 0.45,
        ease: 'power3.inOut',
        onComplete: () => {
          menu.hidden = true;
          gsap.set(menu, { clearProps: 'transform' });
          lockScroll(false);
        },
      });
    }
  };

  menuBtn?.addEventListener('click', () => setMenu(!menuOpen));
  menu?.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
    a.addEventListener('click', () => {
      if (menuOpen) setMenu(false);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuOpen) {
      setMenu(false);
      menuBtn?.focus();
    }
  });

  // Collapse the menu if the viewport grows into the desktop header.
  const desktop = window.matchMedia('(min-width: 901px)');
  desktop.addEventListener('change', (e) => {
    if (e.matches && menuOpen) {
      if (menuTl) menuTl.kill();
      if (menu) {
        menu.hidden = true;
        gsap.set(menu, { clearProps: 'transform' });
      }
      menuOpen = false;
      menuBtn?.setAttribute('aria-expanded', 'false');
      if (menuLabel) menuLabel.textContent = 'Menu';
      lockScroll(false);
      refreshHeader();
    }
  });

  if (hasMotion() && head) {
    ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        const y = self.scroll();
        const pinned = document.documentElement.classList.contains('hero-pinned');
        head.classList.toggle('is-solid', y > 24 || menuOpen);
        if (menuOpen || pinned) {
          head.classList.remove('is-hidden');
          return;
        }
        head.classList.toggle('is-hidden', y > 260 && self.direction > 0);
      },
    });
  }
}

export { gsap, ScrollTrigger };
