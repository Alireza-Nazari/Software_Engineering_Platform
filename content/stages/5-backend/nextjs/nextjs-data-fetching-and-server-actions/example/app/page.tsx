import { deleteNote } from "./actions";
import { listNotes } from "../lib/store";
import NoteForm from "./ui/NoteForm";

// No request-time API here, so this page is built once and stored.
// The actions call revalidatePath("/") to throw that stored copy away.
export default async function Home() {
  const notes = await listNotes();
  return (
    <main>
      <h1>Notes</h1>
      <p data-marker="built">Built at {new Date().toISOString()}</p>
      <ul>
        {notes.map((note) => (
          <li key={note.id}>
            {note.text}
            <form action={deleteNote.bind(null, note.id)}>
              <button type="submit">Delete</button>
            </form>
          </li>
        ))}
      </ul>
      <NoteForm />
    </main>
  );
}
