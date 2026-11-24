const ids = ["1", "2", "3"];

// Build one static page for each id listed here.
export function generateStaticParams() {
  return ids.map((id) => ({ id }));
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <main>
      <h1>Product {id}</h1>
      <p data-marker="time">Rendered at {new Date().toISOString()}</p>
    </main>
  );
}
