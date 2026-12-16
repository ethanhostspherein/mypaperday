'use client';
import { motion } from 'motion/react';
import { ease } from '@/lib/motion';

/**
 * Re-mounts on every route change, so each view fades in: opacity only, 150ms ease-out. No rise and
 * no zoom: people switch tabs all day, so it should feel instant, and a fade leaves no transform
 * behind to trap position:fixed children (the mobile day card). The cards inside lay themselves
 * down once, on the first load only (.card and html[data-arrived] in styles/base.css).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: ease.out }}>
      {children}
    </motion.div>
  );
}
