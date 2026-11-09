/**
 * App-shell behavior, vanilla and delegated (no framework JS on content pages):
 *   - theme menu (Light / Dark / System), persisted via src/lib/prefs
 *   - sidebar collapse (desktop) and drawer (mobile) with focus management and Esc
 *   - curriculum tree toggles
 *   - code-block Copy buttons
 *   - keyboard: "[" toggles the sidebar
 * Loaded once by AppShell. Owner: foundation.
 */
import { setThemePref, getThemePref, type ThemePref } from '../lib/prefs';
import { SITE } from '../config/site';

const root = document.documentElement;
const desktop = () => matchMedia('(min-width: 1024px)').matches;

// ---------------------------------------------------------------- sidebar + drawer
const sidebar = document.getElementById('app-sidebar');
const toggles = () => document.querySelectorAll<HTMLButtonElement>('[data-sidebar-toggle]');
let lastFocus: HTMLElement | null = null;

function syncToggleState() {
  const expanded = desktop() ? root.dataset.sidebar !== 'collapsed' : root.dataset.drawer === 'open';
  toggles().forEach((b) => b.setAttribute('aria-expanded', String(expanded)));
  if (sidebar) {
    if (!desktop() && root.dataset.drawer !== 'open') sidebar.setAttribute('inert', '');
    else if (desktop() && root.dataset.sidebar === 'collapsed') sidebar.setAttribute('inert', '');
    else sidebar.removeAttribute('inert');
  }
}

function openDrawer() {
  lastFocus = document.activeElement as HTMLElement | null;
  root.dataset.drawer = 'open';
  syncToggleState();
  requestAnimationFrame(() => sidebar?.querySelector<HTMLElement>('[aria-current="page"], a, button')?.focus());
}
function closeDrawer() {
  if (root.dataset.drawer !== 'open') return;
  delete root.dataset.drawer;
  syncToggleState();
  lastFocus?.focus();
}
function toggleSidebar() {
  if (desktop()) {
    const collapsed = root.dataset.sidebar !== 'collapsed';
    root.dataset.sidebar = collapsed ? 'collapsed' : 'expanded';
    try {
      localStorage.setItem(SITE.storage.sidebar, root.dataset.sidebar);
    } catch {
      /* private mode */
    }
    syncToggleState();
  } else if (root.dataset.drawer === 'open') closeDrawer();
  else openDrawer();
}

matchMedia('(min-width: 1024px)').addEventListener('change', () => {
  delete root.dataset.drawer;
  syncToggleState();
});
syncToggleState();

// Keep the current item visible in the sidebar.
const current = sidebar?.querySelector<HTMLElement>('.tree [aria-current="page"]') ?? sidebar?.querySelector<HTMLElement>('[data-current="true"]');
const scroller = sidebar?.querySelector<HTMLElement>('[data-sidebar-scroll]');
if (current && scroller) {
  const top = current.offsetTop - scroller.clientHeight / 3;
  if (top > 0) scroller.scrollTop = top;
}

// ---------------------------------------------------------------- theme menu
function closeThemeMenus(except?: Element) {
  document.querySelectorAll<HTMLElement>('[data-theme-menu]').forEach((m) => {
    if (m === except) return;
    m.querySelector('[data-theme-list]')?.setAttribute('hidden', '');
    m.querySelector('[data-theme-trigger]')?.setAttribute('aria-expanded', 'false');
  });
}
function openThemeMenu(menu: HTMLElement) {
  const list = menu.querySelector<HTMLElement>('[data-theme-list]');
  if (!list) return;
  const pref = getThemePref();
  list.querySelectorAll<HTMLElement>('[data-theme-value]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.themeValue === pref)));
  list.removeAttribute('hidden');
  menu.querySelector('[data-theme-trigger]')?.setAttribute('aria-expanded', 'true');
  (list.querySelector<HTMLElement>('[aria-checked="true"]') ?? list.querySelector<HTMLElement>('[role="menuitemradio"]'))?.focus();
}

// ---------------------------------------------------------------- delegated clicks
document.addEventListener('click', async (e) => {
  const t = e.target as HTMLElement;
  if (t.closest('[data-sidebar-toggle]')) return toggleSidebar();
  if (t.closest('[data-drawer-close]')) return closeDrawer();
  if (!desktop() && root.dataset.drawer === 'open' && t.closest('#app-sidebar a')) closeDrawer();

  const tree = t.closest<HTMLButtonElement>('[data-tree-toggle]');
  if (tree) {
    const el = document.getElementById(tree.getAttribute('aria-controls') ?? '');
    const open = tree.getAttribute('aria-expanded') !== 'true';
    tree.setAttribute('aria-expanded', String(open));
    el?.toggleAttribute('hidden', !open);
    return;
  }

  const trigger = t.closest<HTMLElement>('[data-theme-trigger]');
  if (trigger) {
    const menu = trigger.closest<HTMLElement>('[data-theme-menu]')!;
    const isOpen = trigger.getAttribute('aria-expanded') === 'true';
    closeThemeMenus();
    if (!isOpen) openThemeMenu(menu);
    return;
  }
  const choice = t.closest<HTMLElement>('[data-theme-value]');
  if (choice) {
    setThemePref(choice.dataset.themeValue as ThemePref);
    closeThemeMenus();
    choice.closest('[data-theme-menu]')?.querySelector<HTMLElement>('[data-theme-trigger]')?.focus();
    return;
  }
  if (!t.closest('[data-theme-menu]')) closeThemeMenus();

  const copy = t.closest<HTMLButtonElement>('[data-copy]');
  if (copy) {
    const block = copy.closest('.code-block');
    const code = block?.querySelector('pre code') ?? block?.querySelector('pre');
    const text = (copy.dataset.copyText ?? code?.textContent ?? '').replace(/\n$/, '');
    try {
      await navigator.clipboard.writeText(text);
      const label = copy.querySelector('[data-copy-label]');
      copy.dataset.copied = 'true';
      if (label) label.textContent = 'Copied';
      setTimeout(() => {
        copy.dataset.copied = 'false';
        if (label) label.textContent = 'Copy';
      }, 1600);
    } catch {
      copy.dataset.copied = 'false';
    }
  }
});

// ---------------------------------------------------------------- keyboard
document.addEventListener('keydown', (e) => {
  const target = e.target as HTMLElement;
  const typing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
  if (e.key === 'Escape') {
    if (document.querySelector('[data-theme-list]:not([hidden])')) {
      const open = document.querySelector('[data-theme-list]:not([hidden])')!.closest<HTMLElement>('[data-theme-menu]');
      closeThemeMenus();
      open?.querySelector<HTMLElement>('[data-theme-trigger]')?.focus();
      return;
    }
    closeDrawer();
  }
  // Roving focus inside the theme menu.
  const item = target.closest<HTMLElement>('[role="menuitemradio"]');
  if (item && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End')) {
    e.preventDefault();
    const items = [...item.parentElement!.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
    const i = items.indexOf(item);
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }
  if (e.key === 'Tab' && root.dataset.drawer === 'open' && sidebar && !desktop()) {
    const focusables = [...sidebar.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter((el) => el.offsetParent !== null);
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last?.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first?.focus();
    }
  }
  if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '[') {
    e.preventDefault();
    toggleSidebar();
  }
});
