/**
 * Small helpers shared by the review islands (Quiz, Exercises, Flashcards, review page,
 * assessments). OWNER: review.
 */
import { useEffect, useState } from 'react';
import './review.css';
import './review-app.css';

/** Trusted, build-time HTML (lesson content) — never learner text. */
export function Html({ html, className, as = 'div', id }: { html: string; className?: string; as?: 'div' | 'span'; id?: string }) {
  const Tag = as;
  return <Tag id={id} className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Lazily loads the learner database module (keeps Dexie out of pages that never touch it). */
export const loadDb = () => import('../../lib/db');
export const loadSrsStore = () => import('../../lib/srs/store');

/** Re-renders when the deck changes anywhere on the page (review page, lesson panel, dashboard). */
export function useDeckVersion(): number {
  const [v, setV] = useState(0);
  useEffect(() => {
    const on = () => setV((x) => x + 1);
    window.addEventListener('sea:deck-changed', on);
    return () => window.removeEventListener('sea:deck-changed', on);
  }, []);
  return v;
}

/** True when the user asked the OS for reduced motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Safe localStorage wrappers (private mode, blocked storage). */
export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function writeLocal(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}

/** True when focus is in a text field, so single-key shortcuts must not fire. */
export function isTyping(e: KeyboardEvent): boolean {
  const t = e.target as HTMLElement | null;
  if (!t) return false;
  const tag = t.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t.isContentEditable;
}
