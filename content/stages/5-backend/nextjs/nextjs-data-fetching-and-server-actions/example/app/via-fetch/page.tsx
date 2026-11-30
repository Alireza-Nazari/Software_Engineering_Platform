import { connection } from "next/server";
import type { Note } from "../../lib/store";

// Fetching your own API from a Server Component works, but it is a detour:
// the server calls itself over HTTP. LAB_URL says where that server listens.
export default async function ViaFetch() {
  await connection();
  const base = process.env.LAB_URL ?? "http://127.0.0.1:3120";
  const response = await fetch(`${base}/api/notes`);
  if (!response.ok) throw new Error(`Notes API answered ${response.status}`);
  const notes = (await response.json()) as Note[];
  return (
    <main>
      <h1>Via fetch</h1>
      <p data-marker="count">{notes.length} notes from the API</p>
    </main>
  );
}
