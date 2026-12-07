import { connection } from "next/server";
import { countNotes, listNotes } from "../../lib/store";

async function timed(work: () => Promise<unknown>): Promise<number> {
  const start = performance.now();
  await work();
  return Math.round(performance.now() - start);
}

export default async function Waterfall() {
  await connection();

  // Sequential: the second call waits for the first, so the times add up.
  const sequentialMs = await timed(async () => {
    await listNotes();
    await countNotes();
  });

  // Parallel: both calls start now, so the total is the slowest one.
  const parallelMs = await timed(async () => {
    await Promise.all([listNotes(), countNotes()]);
  });

  return (
    <main>
      <h1>Waterfall</h1>
      <p data-marker="sequential">Sequential took {sequentialMs} ms</p>
      <p data-marker="parallel">Parallel took {parallelMs} ms</p>
    </main>
  );
}
