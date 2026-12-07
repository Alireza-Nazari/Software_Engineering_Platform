"use client";

import { useActionState } from "react";
import { saveNote } from "../actions";

export default function NoteForm() {
  const [state, formAction, pending] = useActionState(saveNote, { ok: false, error: null });
  return (
    <form action={formAction}>
      <input name="text" placeholder="New note" />
      <button type="submit" disabled={pending}>{pending ? "Saving..." : "Add"}</button>
      {state.error && <p role="alert">{state.error}</p>}
    </form>
  );
}
