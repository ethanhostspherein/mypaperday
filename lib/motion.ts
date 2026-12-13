import type { Transition, Variants } from 'motion/react';

/**
 * MyPaperDay's motion vocabulary for Motion (Framer Motion). Same curves as the CSS tokens.
 * House rules: nothing overshoots or bounces; exits are quicker than entrances;
 * reduced motion is handled globally by <MotionConfig reducedMotion="user"> in MotionRoot.
 */
export const ease = {
  out: [0.16, 1, 0.3, 1] as const,
  in: [0.4, 0, 1, 1] as const,
  settle: [0.22, 1, 0.36, 1] as const,
  gravity: [0.55, 0, 0.85, 0.35] as const,
};

export const t = {
  quick: { duration: 0.15, ease: ease.out } satisfies Transition,
  base: { duration: 0.24, ease: ease.out } satisfies Transition,
  slow: { duration: 0.4, ease: ease.out } satisfies Transition,
  exit: { duration: 0.15, ease: ease.in } satisfies Transition,
  /** a critically damped spring: physical, interruptible, no bounce */
  spring: { type: 'spring', bounce: 0, duration: 0.45 } satisfies Transition,
  /** layout moves (notes gliding between layouts) */
  layout: { type: 'spring', bounce: 0, duration: 0.55 } satisfies Transition,
};

/** Popovers and menus: scale up from their anchor. */
export const pop: Variants = {
  hidden: { opacity: 0, scale: 0.94, y: -6, transition: t.exit },
  shown: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.2, ease: ease.out } },
};

/** Dialogs: rise and settle. */
export const dialog: Variants = {
  hidden: { opacity: 0, scale: 0.97, y: 10, transition: t.exit },
  shown: { opacity: 1, scale: 1, y: 0, transition: t.base },
};

export const fade: Variants = {
  hidden: { opacity: 0, transition: t.exit },
  shown: { opacity: 1, transition: t.base },
};

/** A note slapped onto paper: drops in tilted, lands flat at its own angle. */
export const slap = (r = 0): Variants => ({
  hidden: { opacity: 0, y: -18, scale: 1.1, rotate: r + 6 },
  shown: { opacity: 1, y: 0, scale: 1, rotate: r, transition: { duration: 0.38, ease: ease.out } },
});

/** Children that arrive one after another. */
export const stagger = (gap = 0.035, delay = 0): Variants => ({
  hidden: {},
  shown: { transition: { staggerChildren: gap, delayChildren: delay } },
});
