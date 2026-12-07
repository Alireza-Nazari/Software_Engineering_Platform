// No dynamic API and no revalidate setting, so Next.js renders this page once, at build time.
export default function StaticPage() {
  return (
    <main>
      <h1>SSG</h1>
      <p data-marker="time">Rendered at {new Date().toISOString()}</p>
    </main>
  );
}
