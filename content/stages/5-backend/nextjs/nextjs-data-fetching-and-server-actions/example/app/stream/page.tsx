import { Suspense } from "react";
import { connection } from "next/server";
import { listNotes } from "../../lib/store";

async function SlowList() {
  const notes = await listNotes();
  return <p data-marker="count">{notes.length} notes loaded</p>;
}

export default async function Stream() {
  await connection();
  return (
    <main>
      <h1>Stream</h1>
      <p>This heading arrives first.</p>
      <Suspense fallback={<p>Loading notes...</p>}>
        <SlowList />
      </Suspense>
    </main>
  );
}
