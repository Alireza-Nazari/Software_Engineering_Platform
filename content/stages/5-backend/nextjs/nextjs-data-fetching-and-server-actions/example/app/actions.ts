"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "../lib/auth";
import { insertNote, removeNote } from "../lib/store";
import { validateText, type FormState } from "../lib/validate";

// Used with useActionState, so the first argument is the previous state.
export async function saveNote(_previous: FormState, formData: FormData): Promise<FormState> {
  await requireUser(); // authenticate first (a stub in this lab)
  const result = validateText(formData.get("text"));
  if ("error" in result) return { ok: false, error: result.error };
  await insertNote(result.text);
  revalidatePath("/");
  return { ok: true, error: null };
}

// Used as <form action={deleteNote.bind(null, id)}>; bind fills in the id.
// The id comes back from the browser, so check it at run time, not just in the type.
export async function deleteNote(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  // Authorization is left out on purpose: lab notes have no owner. A real app
  // would also check that this user may delete this record before removing it.
  await removeNote(id);
  revalidatePath("/");
}
