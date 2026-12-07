// Static, but a cached copy older than 3 seconds is rebuilt in the background.
export const revalidate = 3;

export default function RevalidatedPage() {
  return (
    <main>
      <h1>ISR</h1>
      <p data-marker="time">Rendered at {new Date().toISOString()}</p>
    </main>
  );
}
