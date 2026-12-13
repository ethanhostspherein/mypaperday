'use client';
import { MotionConfig } from 'motion/react';

/** Every Motion animation honours the system's Reduce Motion setting. */
export function MotionRoot({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
