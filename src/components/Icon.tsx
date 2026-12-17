import React from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Delete,
  FileDown,
  KeyRound,
  List,
  LogOut,
  Moon,
  PenLine,
  Repeat,
  Search,
  Settings,
  StickyNote,
  Sun,
  Tag,
  Target,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';

const ICONS = {
  pen: PenLine,
  list: List,
  month: BarChart3,
  gear: Settings,
  down: ChevronDown,
  left: ChevronLeft,
  right: ChevronRight,
  back: Delete,
  cal: Calendar,
  note: StickyNote,
  search: Search,
  check: Check,
  book: BookOpen,
  tag: Tag,
  target: Target,
  repeat: Repeat,
  users: Users,
  user: User,
  file: FileDown,
  sun: Sun,
  moon: Moon,
  out: LogOut,
  key: KeyRound,
  x: X,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

interface IconProps {
  name: IconName;
  size?: number;
}

export const Icon: React.FC<IconProps> = ({ name, size = 20 }) => {
  const Component = ICONS[name];
  return (
    <Component
      className="i"
      size={size}
      strokeWidth={1.9}
      aria-hidden="true"
      focusable="false"
    />
  );
};
