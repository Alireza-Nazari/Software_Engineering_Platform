import Link from "next/link";
import { books } from "./_data/books";

export default function BooksPage() {
  return (
    <>
      <h1>Books</h1>
      <ul>
        {books.map((book) => (
          <li key={book.slug}>
            <Link href={`/books/${book.slug}`}>{book.title}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
