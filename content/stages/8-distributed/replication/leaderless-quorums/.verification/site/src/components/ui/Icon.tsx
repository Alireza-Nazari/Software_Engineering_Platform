/**
 * Icon by name for Astro components and config-driven UI (nav, empty states). Renders a
 * tiny <svg><use href="/icons.svg#i-Name"/></svg> referencing the build-time sprite
 * (src/pages/icons.svg.ts), so pages stay small. Unknown names fall back to CircleHelp.
 * In React islands import the specific lucide-react icon instead. Owner: foundation.
 */
import { ICONS, ICON_NAMES } from './icon-set';

export interface IconProps {
  name: string;
  size?: number;
  className?: string;
  /** Accessible label; omit for decorative icons (aria-hidden). */
  label?: string;
}

const BASE = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

export default function Icon({ name, size = 16, className, label }: IconProps) {
  const id = name in ICONS ? name : 'CircleHelp';
  return (
    <svg width={size} height={size} className={className ? `icon ${className}` : 'icon'} aria-hidden={label ? undefined : true} aria-label={label} role={label ? 'img' : undefined} focusable="false">
      <use href={`${BASE}icons.svg#i-${id}`} />
    </svg>
  );
}

export { ICON_NAMES };
