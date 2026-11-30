"use server";

import { revalidatePath } from "next/cache";
import { insertNote, removeNote } from "../lib/store";
import { validateText, type FormState } from "../lib/validate";

// Used with useActionState, so the first argument is the previous state.
export async function saveNote(_previous: FormState, formData: FormData): Promise<FormState> {
  const result = validateText(formData.get("text"));
  if ("error" in result) return { ok: false, error: result.error };
  await insertNote(result.text);
  revalidatePath("/");
  return { ok: true, error: null };
}

// Used as <form action={deleteNote.bind(null, id)}>; bind fills in the id.
export async function deleteNote(id: number): Promise<void> {
  await removeNote(id);
  revalidatePath("/");
}
