/**
 * Icon by name for config-driven UI (nav, empty states). Renders statically from .astro
 * files (no client JS). In React islands, import the specific lucide icon directly instead
 * so bundles stay small. Owner: foundation.
 */
import {
  ArrowLeft,
  ArrowRight,
  BookA,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleHelp,
  ClipboardCheck,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  FlaskConical,
  FolderKanban,
  Gauge,
  GitBranch,
  Info,
  Layers,
  LayoutDashboard,
  Library,
  Lightbulb,
  ListChecks,
  Map,
  Menu,
  Monitor,
  Moon,
  NotebookPen,
  Palette,
  PanelLeft,
  PencilLine,
  Search,
  Settings,
  Shapes,
  Sparkles,
  SquareTerminal,
  Sun,
  Target,
  TriangleAlert,
  Waypoints,
  WifiOff,
  X,
  type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  ArrowLeft, ArrowRight, BookA, BookOpen, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck,
  CircleHelp, ClipboardCheck, Clock, Compass, Download, ExternalLink, FileText, FlaskConical, FolderKanban,
  Gauge, GitBranch, Info, Layers, LayoutDashboard, Library, Lightbulb, ListChecks, Map, Menu, Monitor, Moon,
  NotebookPen, Palette, PanelLeft, PencilLine, Search, Settings, Shapes, Sparkles, SquareTerminal, Sun,
  Target, TriangleAlert, Waypoints, WifiOff, X,
};

export interface IconProps {
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
  /** Accessible label; omit for decorative icons (aria-hidden). */
  label?: string;
}

export default function Icon({ name, size = 16, strokeWidth = 1.75, className, label }: IconProps) {
  const Cmp = ICONS[name] ?? CircleHelp;
  return <Cmp size={size} strokeWidth={strokeWidth} className={className} aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined} />;
}

export const ICON_NAMES = Object.keys(ICONS);
