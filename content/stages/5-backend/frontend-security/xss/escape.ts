// Helpers used by xss_lab.ts in the same folder.

// Turn the five characters that HTML treats as syntax into entities.
// The ampersand must come first, or the entities we add would be escaped again.
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#x27;");
}

// A crude test: did the attacker's text reach the page as live markup?
// It only looks for the exact payload. A real scanner would parse the HTML.
export function payloadIsLive(html: string, payload: string): boolean {
  return html.includes(payload);
}
