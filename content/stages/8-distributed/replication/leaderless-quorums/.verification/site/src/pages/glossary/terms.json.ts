/**
 * Glossary terms for the Cmd-K palette (term, slug, aliases, short plain-text definition).
 * Prerendered to /glossary/terms.json and fetched on the palette's first open. Owner: discover.
 */
import { getGlossary } from '../../lib/glossary/data';
import { toQuickTerms } from '../../lib/glossary';

export async function GET() {
  const { entries } = await getGlossary();
  return new Response(JSON.stringify(toQuickTerms(entries)), { headers: { 'Content-Type': 'application/json' } });
}
