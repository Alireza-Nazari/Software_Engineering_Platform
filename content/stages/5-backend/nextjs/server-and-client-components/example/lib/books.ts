import "server-only";

// Everything in this file runs only on the server. The marker string below
// lets check-bundles.mjs prove it never reaches the browser bundle.
export const SERVER_MARKER = "SERVER_ONLY_MARKER_41c7";

export type Book = { slug: string; title: string; likes: number };

const books: Book[] = [
  { slug: "moon", title: "Moon Atlas", likes: 3 },
  { slug: "rivers", title: "River Maps", likes: 5 },
];

export async function getBooks(): Promise<Book[]> {
  // A real app would query a database here; the credentials would stay on the server.
  return books;
}
