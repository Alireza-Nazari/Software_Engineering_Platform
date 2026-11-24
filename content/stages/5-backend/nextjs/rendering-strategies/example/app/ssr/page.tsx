import { connection } from "next/server";

// connection() waits for a real request, so this page cannot be built ahead of time.
export default async function DynamicPage() {
  await connection();
  return (
    <main>
      <h1>SSR</h1>
      <p data-marker="time">Rendered at {new Date().toISOString()}</p>
    </main>
  );
}
