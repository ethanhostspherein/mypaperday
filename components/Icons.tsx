import type { LucideIcon, LucideProps } from 'lucide-react';
import {
  Newspaper,
  ArrowDownWideNarrow, ArrowRightLeft, Bell, BookOpen, CalendarDays, Camera, Check, ChevronLeft as ChevL,
  ChevronRight as ChevR, LayoutGrid, ListChecks, Pause, Pencil, Pin, Play, Plus, Printer, Repeat, Search,
  SlidersHorizontal, Star, Timer, X, Sun, Hourglass, PanelsTopLeft, Mic, Paperclip, Droplet, Share2, Stamp, NotebookPen,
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
export const SunIcon = icon(Sun);
export const HourglassIcon = icon(Hourglass);
export const DeskIcon = icon(PanelsTopLeft);
export const MicIcon = icon(Mic);
export const ClipIcon = icon(Paperclip);
export const DropIcon = icon(Droplet);
export const ShareIcon = icon(Share2);
export const StampIcon = icon(Stamp);
export const JournalIcon = icon(NotebookPen);

/** A small hourglass in a wooden frame: the focus timer's mark. */
export const HourglassMark = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
    <rect x="8" y="4" width="24" height="4" rx="1.5" fill="#7a5a3a" />
    <rect x="8" y="32" width="24" height="4" rx="1.5" fill="#7a5a3a" />
    <path d="M12 8c0 7 7 9 7 12s-7 5-7 12h16c0-7-7-9-7-12s7-5 7-12z" fill="#fffdf8" stroke="#2a2620" strokeWidth="1.6" />
    <path d="M15 12h10l-5 6z" fill="#e9a23b" />
    <path d="M20 26c-3 1-5 3-5.6 5h11.2c-.6-2-2.6-4-5.6-5z" fill="#e9a23b" />
  </svg>
);

/** A desk calendar page with a marigold paper clip: the MyPaperDay mark. */
export const Logo = () => (
  <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
    <rect x="4" y="7" width="24" height="21" rx="3.5" fill="#fffdf8" stroke="#1f5a63" strokeWidth="2.2" />
    <path d="M4 13.5h24" stroke="#1f5a63" strokeWidth="2.2" />
    <path d="M10 4v6M22 4v6" stroke="#2a2620" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M18.5 17.5v6.2a2.3 2.3 0 0 0 4.6 0v-7.4a3.6 3.6 0 0 0-7.2 0v6.4" fill="none" stroke="#e9a23b" strokeWidth="2" strokeLinecap="round" />
  </svg>
);
