export type Book = { slug: string; title: string; author: string; blurb: string };

export const books: Book[] = [
  { slug: "moon-atlas", title: "Moon Atlas", author: "Rana Ito", blurb: "A map of every crater, drawn by hand." },
  { slug: "river-notes", title: "River Notes", author: "Tomas Vale", blurb: "Twelve rivers, one walking season." },
];

export function getBook(slug: string): Book | undefined {
  return books.find((b) => b.slug === slug);
}
