export type FormState = { ok: boolean; error: string | null };

// Server-side check. Never trust the browser to have run it.
export function validateText(value: FormDataEntryValue | null): { text: string } | { error: string } {
  if (typeof value !== "string") return { error: "Text is required." };
  const text = value.trim();
  if (text.length === 0) return { error: "Text is required." };
  if (text.length > 80) return { error: "Keep it to 80 characters or fewer." };
  return { text };
}
