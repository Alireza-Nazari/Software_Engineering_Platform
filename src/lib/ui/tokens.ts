/**
 * Parses src/styles/tokens.css into { light, dark } maps of hex color tokens. Pure; used by
 * the /design page (via ?raw import) and the design-system tests (via fs). Owner: foundation.
 */
export interface ThemeTokens {
  light: Record<string, string>;
  dark: Record<string, string>;
}

function block(css: string, selectorStart: string): string {
  const i = css.indexOf(selectorStart);
  if (i < 0) return '';
  const open = css.indexOf('{', i);
  let depth = 0;
  for (let j = open; j < css.length; j++) {
    if (css[j] === '{') depth++;
    else if (css[j] === '}' && --depth === 0) return css.slice(open + 1, j);
  }
  return '';
}

function hexVars(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) out[m[1]!] = m[2]!.toLowerCase();
  return out;
}

export function parseTokens(css: string): ThemeTokens {
  return {
    light: hexVars(block(css, ":root,\n:root[data-theme='light']")),
    dark: hexVars(block(css, ":root[data-theme='dark']")),
  };
}

/** Every custom property declared anywhere (name -> first raw value), for the token tables. */
export function allTokens(css: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)) if (!(m[1]! in out)) out[m[1]!] = m[2]!.trim();
  return out;
}

export const STAGE_TOKENS = Array.from({ length: 10 }, (_, i) => `stage-${i}`);
export const SEMANTIC_TOKENS = ['info', 'success', 'warning', 'danger', 'design', 'confused'];
export const NEUTRAL_TOKENS = ['bg', 'surface', 'surface-2', 'surface-3', 'border', 'border-strong', 'fg', 'fg-muted', 'fg-subtle', 'fg-faint'];
