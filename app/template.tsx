'use client';
import { motion } from 'motion/react';
import { ease } from '@/lib/motion';

/**
 * Re-mounts on every route change, so each view arrives with a short, quiet entrance:
 * a small rise with a slight zoom that settles. It ends at identity, which Motion writes as
 * `transform: none`, so nothing is left behind to trap position:fixed children (the mobile day card).
 * Reduced motion: MotionRoot drops the transform and only the fade plays.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6, scale: 1.018 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: ease.out }}
      className="origin-top"
    >
      {children}
    </motion.div>
  );
}
