import { gsap, ScrollTrigger, hasMotion } from './core';

/**
 * Declarative scroll reveals. Nothing is hidden in CSS: the initial state is only
 * applied here, and only when motion is on. Reduced motion and no-JS keep everything visible.
 */
export function initReveals(scope: ParentNode = document): void {
  if (!hasMotion()) return;

  scope.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el) => {
    const delay = parseFloat(el.dataset.revealDelay ?? '0') || 0;
    gsap.set(el, { y: 26, autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () =>
        gsap.to(el, {
          y: 0,
          autoAlpha: 1,
          duration: 0.9,
          delay,
          ease: 'power3.out',
          overwrite: true,
        }),
    });
  });

  scope.querySelectorAll<HTMLElement>('[data-lines]').forEach((group) => {
    const lines = Array.from(group.querySelectorAll<HTMLElement>('.ln-in'));
    if (!lines.length) return;
    gsap.set(lines, { yPercent: 110 });
    ScrollTrigger.create({
      trigger: group,
      start: 'top 88%',
      once: true,
      onEnter: () =>
        gsap.to(lines, {
          yPercent: 0,
          duration: 1.1,
          ease: 'power4.out',
          stagger: 0.075,
          overwrite: true,
        }),
    });
  });
}

/**
 * Scroll-linked tool ticker. Time-based loops never stop, which reads as noise
 * at rest and never lets a low-power device idle. Tying x to the element's
 * travel through the viewport keeps the motion but makes it stop the instant
 * the page does. The track holds two copies of its sequence, so a half-width
 * shift loops without a seam.
 */
export function initDrift(scope: ParentNode = document): void {
  if (!hasMotion()) return;

  scope.querySelectorAll<HTMLElement>('.ticker-track').forEach((track) => {
    const trigger = track.closest<HTMLElement>('.ticker') ?? track;
    gsap.fromTo(
      track,
      { xPercent: -4 },
      {
        xPercent: -46,
        ease: 'none',
        scrollTrigger: {
          trigger,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
          invalidateOnRefresh: true,
        },
      },
    );
  });
}
