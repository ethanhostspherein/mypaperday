'use client';
import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'a[href], textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';

const visible = (el: HTMLElement) => !el.closest('[inert]') && (el.offsetParent !== null || getComputedStyle(el).position === 'fixed');
const focusables = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(visible);

/**
 * Makes everything outside the dialog inert: the page's own <header> and <main>.
 * A dialog rendered inside one of them (the day card sits in <main>) keeps its own branch live:
 * every sibling on the way up to that landmark goes inert instead of the landmark itself.
 */
function inertOutside(box: HTMLElement) {
  const marked: HTMLElement[] = [];
  const mark = (el: Element) => {
    if (!(el instanceof HTMLElement) || el.inert || el.contains(box)) return;
    el.inert = true;
    marked.push(el);
  };
  // only the page landmarks, not a <header> inside a card or a dialog
  const landmarks = [...document.querySelectorAll<HTMLElement>('header, main')].filter(el => !el.parentElement?.closest('header, main, [role="dialog"]'));
  for (const land of landmarks) {
    if (!land.contains(box)) { mark(land); continue; }
    for (let node: HTMLElement | null = box; node && node !== land; node = node.parentElement) {
      const parent: HTMLElement | null = node.parentElement;
      if (!parent) break;
      for (const sib of parent.children) if (sib !== node) mark(sib);
    }
  }
  return () => marked.forEach(el => { el.inert = false; });
}

/**
 * The shared behaviour of a modal dialog:
 * focuses the first control (or `initialFocus`) when it opens, keeps Tab inside it,
 * makes the page behind it inert, closes on Esc (only when it is the top dialog),
 * and hands focus back to whatever opened it.
 */
export function useDialog(
  ref: RefObject<HTMLElement | null>,
  { open = true, onClose, initialFocus, returnFocus }: {
    open?: boolean; onClose: () => void;
    /** what takes focus on open, instead of the first control */
    initialFocus?: () => HTMLElement | null | undefined;
    /** where focus goes back to if the control that opened it is gone (or was disabled) */
    returnFocus?: () => HTMLElement | null | undefined;
  },
) {
  const close = useRef(onClose);
  const first = useRef(initialFocus);
  const back = useRef(returnFocus);
  useEffect(() => { close.current = onClose; first.current = initialFocus; back.current = returnFocus; });

  useEffect(() => {
    if (!open) return;
    const box = ref.current;
    if (!box) return;
    const opener = document.activeElement as HTMLElement | null;
    const release = inertOutside(box);

    // the first control, unless something inside already took focus (autoFocus)
    if (!box.contains(document.activeElement)) {
      const target = first.current?.() ?? focusables(box)[0] ?? box;
      if (target === box && !box.hasAttribute('tabindex')) box.tabIndex = -1;
      target.focus({ preventScroll: true });
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      // only the dialog on top reacts: a later one in the page (the note editor) handles its own keys
      const modals = [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')].filter(el => el.isConnected);
      const top = modals[modals.length - 1];
      if (top && top !== box && !box.contains(top)) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const f = focusables(box);
      if (!f.length) { e.preventDefault(); return; }
      const a = f[0], z = f[f.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === a || !box.contains(at))) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && (at === z || !box.contains(at))) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      release();
      const to = opener?.isConnected && opener !== document.body && !(opener as HTMLButtonElement).disabled ? opener : back.current?.();
      to?.focus({ preventScroll: true });
    };
  }, [open, ref]);
}
