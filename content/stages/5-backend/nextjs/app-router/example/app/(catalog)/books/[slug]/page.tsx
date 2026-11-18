import { notFound } from "next/navigation";
import { books } from "../_data/books";

export default async function BookPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const book = books.find((candidate) => candidate.slug === slug);
  if (!book) notFound();
  return <h1>{book.title}</h1>;
}
