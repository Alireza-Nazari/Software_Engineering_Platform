import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { books, getBook } from "@/lib/books";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return books.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const book = getBook(slug);
  if (!book) return { title: "Book not found", robots: { index: false } };
  return {
    title: book.title,
    description: book.blurb,
    alternates: { canonical: `/books/${book.slug}` },
    openGraph: { title: book.title, description: book.blurb, type: "article" },
  };
}

export default async function BookPage({ params }: Props) {
  const { slug } = await params;
  const book = getBook(slug);
  if (!book) notFound();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    author: { "@type": "Person", name: book.author },
  };
  return (
    <article>
      <h1>{book.title}</h1>
      <p>{book.blurb}</p>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
    </article>
  );
}
