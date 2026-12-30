import { gsap, ScrollTrigger, hasMotion, initScroll, lockScroll } from '../scripts/core';
import { initReveals, initDrift } from '../scripts/reveal';
import { initAsciiAll } from '../scripts/ascii';

/**
 * Home orchestration. One clock: Lenis + ScrollTrigger + all tweens run from the
 * GSAP ticker. The hero artwork, footer artwork and 404 each draw themselves and
 * register their own ticker callback.
 */

/**
 * The contact sheet marquee on the blue band: slowly drifts all archive prints
 * horizontally in a seamless loop, pauses smoothly on hover/focus, and opens any
 * clicked print directly in the full-size lightbox.
 */
function initSheet(): void {
  const stage = document.querySelector<HTMLElement>('[data-sheet-stage]');
  const track = document.querySelector<HTMLElement>('[data-sheet-track]');
  if (!stage || !track) return;

  let marquee: gsap.core.Tween | null = null;
  let hovered = false;
  let lbOpen = false;

  const syncSpeed = (): void => {
    if (!marquee) return;
    gsap.to(marquee, {
      timeScale: hovered || lbOpen ? 0 : 1,
      duration: hovered || lbOpen ? 0.45 : 0.65,
      ease: 'power2.out',
      overwrite: true,
    });
  };

  if (hasMotion()) {
    marquee = gsap.to(track, {
      xPercent: -50,
      duration: 210,
      ease: 'none',
      repeat: -1,
    });

    stage.addEventListener('pointerenter', () => {
      hovered = true;
      syncSpeed();
    });
    stage.addEventListener('pointerleave', () => {
      hovered = false;
      syncSpeed();
    });
    stage.addEventListener('focusin', () => {
      hovered = true;
      syncSpeed();
    });
    stage.addEventListener('focusout', () => {
      hovered = false;
      syncSpeed();
    });
  }

  /* ---------------------------------------------- Direct image lightbox -- */
  const dlg = document.querySelector<HTMLDialogElement>('[data-sheet-lb]');
  if (!dlg) return;

  // Canonical list of unique prints (first sequence only, in archive order).
  const firstSeq = track.querySelector<HTMLElement>('.sheet-seq');
  const cards = firstSeq
    ? Array.from(firstSeq.querySelectorAll<HTMLButtonElement>('[data-sheet-open]'))
    : [];
  if (!cards.length) return;

  const img = dlg.querySelector<HTMLImageElement>('[data-lb-img]')!;
  const imgPair = dlg.querySelector<HTMLImageElement>('[data-lb-img-pair]')!;
  const frame = dlg.querySelector<HTMLElement>('[data-lb-frame]')!;
  const titleEl = dlg.querySelector<HTMLElement>('[data-lb-title]')!;
  const subEl = dlg.querySelector<HTMLElement>('[data-lb-sub]')!;
  const catEl = dlg.querySelector<HTMLElement>('[data-lb-cat]')!;
  const posEl = dlg.querySelector<HTMLElement>('[data-lb-pos]')!;
  const closeBtn = dlg.querySelector<HTMLButtonElement>('[data-lb-close]')!;
  const prevBtn = dlg.querySelector<HTMLButtonElement>('[data-lb-prev]')!;
  const nextBtn = dlg.querySelector<HTMLButtonElement>('[data-lb-next]')!;
  const archiveTotal = dlg.dataset.total ?? String(cards.length);
  const motionOk = hasMotion();

  let idx = 0;
  let lastTrigger: HTMLButtonElement | null = null;

  const animateIn = (): void => {
    if (!motionOk) return;
    gsap.killTweensOf([frame, img]);
    gsap.fromTo(
      frame,
      { clipPath: 'inset(9% 12% 9% 12%)', y: 22, opacity: 0.35 },
      {
        clipPath: 'inset(0% 0% 0% 0%)',
        y: 0,
        opacity: 1,
        duration: 0.55,
        ease: 'power3.out',
        clearProps: 'clipPath,transform,opacity',
      },
    );
    gsap.fromTo(
      img,
      { filter: 'blur(10px)', scale: 1.05 },
      {
        filter: 'blur(0px)',
        scale: 1,
        duration: 0.5,
        ease: 'power3.out',
        clearProps: 'filter,transform',
      },
    );
  };

  const show = (i: number, animate = true): void => {
    idx = (i + cards.length) % cards.length;
    const d = cards[idx].dataset;
    img.src = d.lbSrc ?? '';
    img.alt = d.lbAlt ?? '';
    const pairSrc = d.lbPairSrc ?? '';
    const isPair = !!pairSrc;
    frame.classList.toggle('is-pair', isPair);
    if (isPair) {
      imgPair.src = pairSrc;
      imgPair.hidden = false;
    } else {
      imgPair.removeAttribute('src');
      imgPair.hidden = true;
    }
    if (d.lbW && d.lbH) {
      img.width = Number(d.lbW);
      img.height = Number(d.lbH);
    }
    titleEl.textContent = d.lbTitle ?? '';
    const n = String(Number(d.lbN)).padStart(2, '0');
    subEl.textContent = `Print ${n} / ${archiveTotal} / ${d.lbCat ?? ''}`;
    catEl.textContent = `${d.lbCat ?? ''} / ${n}`;
    posEl.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    if (animate) animateIn();
  };

  const nativeDialog = typeof dlg.showModal === 'function' && typeof dlg.close === 'function';

  const open = (btn: HTMLButtonElement): void => {
    const targetIdx = Number(btn.dataset.lbIdx ?? '0') || 0;
    lastTrigger = btn;
    lbOpen = true;
    syncSpeed();
    if (nativeDialog) {
      dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
      closeBtn.focus({ preventScroll: true });
    }
    lockScroll(true);
    show(targetIdx, false);
    animateIn();
  };

  const finishClose = (): void => {
    img.removeAttribute('src');
    imgPair.removeAttribute('src');
    imgPair.hidden = true;
    frame.classList.remove('is-pair');
    gsap.killTweensOf([frame, img]);
    gsap.set([frame, img], { clearProps: 'clipPath,transform,opacity,filter,scale' });
    lockScroll(false);
    lbOpen = false;
    syncSpeed();
    lastTrigger?.focus({ preventScroll: true });
  };

  const close = (): void => {
    if (!dlg.hasAttribute('open')) return;
    if (nativeDialog) {
      dlg.close();
    } else {
      dlg.removeAttribute('open');
      finishClose();
    }
  };

  track.addEventListener('click', (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('[data-sheet-open]');
    if (btn) open(btn);
  });

  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', () => show(idx - 1));
  nextBtn.addEventListener('click', () => show(idx + 1));
  dlg.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    if (t === dlg || t?.classList.contains('lb-stage')) close();
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      close();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      show(idx - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      show(idx + 1);
    }
  });
  dlg.addEventListener('close', finishClose);
}

/**
 * Live silent video previews on desktop fine-pointer hover for film cards, plus
 * subtle scroll parallax on the Resort Hotel Ad companion prints.
 */
function initFilmPreviews(): void {
  if (!hasMotion()) return;

  if (window.matchMedia('(pointer: fine)').matches) {
    document.querySelectorAll<HTMLElement>('[data-preview-trigger]').forEach((trigger) => {
      const video = trigger.querySelector<HTMLVideoElement>('video[data-preview-src]');
      if (!video) return;

      const start = (): void => {
        const src = video.dataset.previewSrc;
        if (src && !video.getAttribute('src')) {
          video.src = src;
        }
        const p = video.play();
        if (p && typeof p.then === 'function') {
          p.then(() => trigger.classList.add('is-previewing')).catch(() => {});
        } else {
          trigger.classList.add('is-previewing');
        }
      };

      const stop = (): void => {
        trigger.classList.remove('is-previewing');
        video.pause();
      };

      trigger.addEventListener('pointerenter', start);
      trigger.addEventListener('pointerleave', stop);
      trigger.addEventListener('focus', start);
      trigger.addEventListener('blur', stop);
    });
  }

  // Subtle counter-drift on the two Resort Hotel Ad companion print wrappers.
  const prints = Array.from(document.querySelectorAll<HTMLElement>('[data-film-print]'));
  prints.forEach((el, i) => {
    gsap.fromTo(
      el,
      { y: i === 0 ? 18 : -14 },
      {
        y: i === 0 ? -18 : 16,
        ease: 'none',
        scrollTrigger: {
          trigger: el.closest('.film-feature') ?? el,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      },
    );
  });
}

export function initHero(): void {
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  initScroll();

  if (!hero) {
    initReveals();
    initDrift();
    initSheet();
    return;
  }
  const doc = document.documentElement;

  // Start the hero ASCII stage (hands artwork, wave + pointer ripples) right away.
  const heroAsciiInstances = initAsciiAll(hero);

  // Static path: reduced motion and no-motion browsers keep every line visible.
  if (!hasMotion()) {
    initReveals();
    initDrift();
    initSheet();
    return;
  }

  // Desktop (>= 900px): pin the hero while the hands glide in from offscreen until they touch.
  // Mobile (< 900px): keep both hands immediately visible at rest and converge smoothly on scroll
  // without pinning the phone screen.
  if (heroAsciiInstances[0]) {
    const inst = heroAsciiInstances[0];
    const mm = gsap.matchMedia();

    mm.add('(min-width: 900px)', () => {
      inst.setConvergeMode('offscreen');
      inst.setConverge(0);
      doc.classList.add('hero-pinned');
      const st = ScrollTrigger.create({
        trigger: hero,
        start: 'top top',
        end: () => `+=${Math.round(window.innerHeight * 1.15)}`,
        pin: true,
        pinSpacing: true,
        scrub: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onToggle: (self) => {
          doc.classList.toggle('hero-pinned', self.isActive || self.progress < 1);
        },
        onUpdate: (self) => {
          const touchProgress = Math.min(1, self.progress / 0.88);
          inst.setConverge(touchProgress);
          doc.classList.toggle('hero-pinned', self.progress < 1);
        },
      });
      return () => {
        st.kill();
        doc.classList.remove('hero-pinned');
      };
    });

    mm.add('(max-width: 899px)', () => {
      doc.classList.remove('hero-pinned');
      inst.setConvergeMode('gentle');
      inst.setConverge(0);
      const st = ScrollTrigger.create({
        trigger: hero,
        start: 'top top',
        end: 'bottom 35%',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          inst.setConverge(self.progress);
        },
      });
      return () => {
        st.kill();
      };
    });
  }

  initReveals();
  initDrift();
  initSheet();
  initFilmPreviews();

  const lines = Array.from(hero.querySelectorAll<HTMLElement>('[data-hero-line]'));
  const fades = Array.from(hero.querySelectorAll<HTMLElement>('[data-hero-in]'));

  gsap.set(lines, { yPercent: 112 });
  gsap.set(fades, { y: 16, autoAlpha: 0 });

  const intro = (): void => {
    gsap
      .timeline({ defaults: { ease: 'power4.out' } })
      .to(fades, { y: 0, autoAlpha: 1, duration: 0.75, stagger: 0.065 }, 0.02)
      .to(lines, { yPercent: 0, duration: 1.1, stagger: 0.085 }, 0.05);
  };

  /* ----------------------------------------------------------- loader -- */
  const loader = document.querySelector<HTMLElement>('[data-loader-ui]');
  const loaderActive = doc.classList.contains('loading') && loader;

  if (loaderActive && loader) {
    const num = loader.querySelector<HTMLElement>('[data-loader-num]');
    const bar = loader.querySelector<HTMLElement>('[data-loader-bar]');
    const c = { v: 0 };
    if (bar) gsap.set(bar, { scaleX: 0 });

    // Short counter (about 0.6 s), then the curtain lifts while the hero intro
    // is already rising underneath, so no blank paper shows mid-reveal.
    gsap
      .timeline()
      .to(
        c,
        {
          v: 100,
          duration: 0.56,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (num) num.textContent = String(Math.round(c.v)).padStart(2, '0');
          },
        },
        0,
      )
      .to(bar, { scaleX: 1, duration: 0.56, ease: 'power2.inOut' }, 0)
      .add(() => {
        try {
          sessionStorage.setItem('io-seen', '1');
        } catch {
          /* ignore */
        }
        intro();
      }, 0.6)
      .to(loader, { yPercent: -100, duration: 0.46, ease: 'power4.inOut' }, 0.6)
      .add(() => {
        doc.classList.remove('loading');
      }, 1.06);
  } else {
    doc.classList.remove('loading');
    intro();
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(() => ScrollTrigger.refresh()).catch(() => {});
  }
}
