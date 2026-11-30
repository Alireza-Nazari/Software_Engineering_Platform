export type Note = { id: number; text: string };

// One list per server process. globalThis keeps it shared by pages and actions.
const globals = globalThis as { __notes?: Note[]; __nextId?: number };
globals.__notes ??= [
  { id: 1, text: "Buy milk" },
  { id: 2, text: "Read the Next.js docs" },
];
globals.__nextId ??= 3;

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Pretend each call is a 300 ms trip to a database.
export async function listNotes(): Promise<Note[]> {
  await sleep(300);
  return [...globals.__notes!];
}

export async function countNotes(): Promise<number> {
  await sleep(300);
  return globals.__notes!.length;
}

export async function insertNote(text: string): Promise<Note> {
  await sleep(100);
  const note = { id: globals.__nextId!++, text };
  globals.__notes!.push(note);
  return note;
}

export async function removeNote(id: number): Promise<void> {
  await sleep(100);
  globals.__notes = globals.__notes!.filter((note) => note.id !== id);
}
