/**
 * The icon set available by name to Astro components (rendered into /icons.svg). Add an
 * icon here (foundation) when a config or page needs it; React islands import lucide-react
 * icons directly instead. Owner: foundation.
 */
import {
  ArrowLeft, ArrowRight, BookA, BookOpen, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleHelp,
  ClipboardCheck, Clock, Compass, Download, ExternalLink, FileText, FlaskConical, FolderKanban, Gauge, GitBranch,
  Info, Layers, LayoutDashboard, Library, Lightbulb, ListChecks, Map, Menu, Monitor, Moon, NotebookPen, Palette,
  PanelLeft, PencilLine, Search, Settings, Shapes, Sparkles, SquareTerminal, Sun, Target, TriangleAlert, Waypoints,
  WifiOff, X, type LucideIcon,
} from 'lucide-react';

export const ICONS: Record<string, LucideIcon> = {
  ArrowLeft, ArrowRight, BookA, BookOpen, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleHelp,
  ClipboardCheck, Clock, Compass, Download, ExternalLink, FileText, FlaskConical, FolderKanban, Gauge, GitBranch,
  Info, Layers, LayoutDashboard, Library, Lightbulb, ListChecks, Map, Menu, Monitor, Moon, NotebookPen, Palette,
  PanelLeft, PencilLine, Search, Settings, Shapes, Sparkles, SquareTerminal, Sun, Target, TriangleAlert, Waypoints,
  WifiOff, X,
};
export const ICON_NAMES = Object.keys(ICONS);
