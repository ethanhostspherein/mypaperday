import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  Newspaper,
  ArrowDownWideNarrow, ArrowRightLeft, Bell, BookOpen, CalendarDays, Camera, Check, ChevronLeft as ChevL,
  ChevronRight as ChevR, LayoutGrid, ListChecks, Pause, Pencil, Pin, Play, Plus, Printer, Repeat, Search,
  SlidersHorizontal, Star, Timer, X,
} from 'lucide-react';

/**
 * Lucide icons under MyPaperDay's names. 16px and decorative by default: the button that holds
 * an icon carries the label. Pass width/height (or size) to change the size.
 */
const icon = (I: LucideIcon, extra?: Partial<LucideProps>) => {
  const C = ({ width, height, size, ...p }: LucideProps) => <I size={size ?? width ?? height ?? 16} aria-hidden strokeWidth={2} {...extra} {...p} />;
  C.displayName = I.displayName;
  return C;
};

export const CalendarIcon = icon(CalendarDays);
export const BookIcon = icon(BookOpen);
export const PinIcon = icon(Pin);
export const TimerIcon = icon(Timer);
export const PaperIcon = icon(Newspaper);
export const SearchIcon = icon(Search);
export const PlusIcon = icon(Plus);
export const ChevronLeft = icon(ChevL);
export const ChevronRight = icon(ChevR);
export const CheckIcon = icon(Check, { strokeWidth: 3 });
export const PencilIcon = icon(Pencil);
export const PlayIcon = icon(Play, { fill: 'currentColor' });
export const PauseIcon = icon(Pause, { fill: 'currentColor' });
export const GridIcon = icon(LayoutGrid);
export const SortIcon = icon(ArrowDownWideNarrow);
export const CloseIcon = icon(X);
export const CameraIcon = icon(Camera);
export const SlidersIcon = icon(SlidersHorizontal);
export const PrintIcon = icon(Printer);
export const RepeatIcon = icon(Repeat);
export const BellIcon = icon(Bell);
export const StepsIcon = icon(ListChecks);
export const MoveIcon = icon(ArrowRightLeft);
export const StarIcon = icon(Star);

/** The little red kitchen timer used for focus. */
export const TomatoTimer = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="21" r="17" fill="#e0e0dc" />
    <circle cx="20" cy="21" r="14" fill="url(#tt)" />
    <rect x="11" y="19.5" width="18" height="3" rx="1.5" fill="#fff" opacity=".9" />
    <path d="M17 4.5h6l-1 3h-4z" fill="#3c6b3f" />
    <defs>
      <radialGradient id="tt" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ff7a5c" /><stop offset="1" stop-color="#d63a1f" /></radialGradient>
    </defs>
  </svg>
);

export const Logo = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="3" y="6" width="26" height="23" rx="6" fill="#e8553d" />
    <path d="M7 25l6-7 4 4 3-3 5 6z" fill="#fff" />
    <circle cx="22" cy="13" r="2.5" fill="#ffd9a8" />
    <rect x="9" y="3" width="3" height="7" rx="1.5" fill="#2a241d" />
    <rect x="20" y="3" width="3" height="7" rx="1.5" fill="#2a241d" />
  </svg>
);
