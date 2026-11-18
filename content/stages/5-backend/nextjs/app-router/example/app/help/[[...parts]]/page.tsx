export default async function HelpPage({
  params,
}: {
  params: Promise<{ parts?: string[] }>;
}) {
  const { parts = [] } = await params;
  return <h1>{parts.length === 0 ? "Help home" : parts.join(" / ")}</h1>;
}
