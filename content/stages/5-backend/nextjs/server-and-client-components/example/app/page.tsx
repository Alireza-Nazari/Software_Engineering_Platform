import { getBooks } from "../lib/books";
import LikeButton from "../components/LikeButton";
import Panel from "../components/Panel";
import Notes from "../components/Notes";

// No "use client" at the top: this page is a server component, so it may be async.
export default async function HomePage() {
  const books = await getBooks();
  return (
    <>
      <h1>Reading room</h1>
      <ul>
        {books.map((book) => (
          <li key={book.slug}>
            {book.title} <LikeButton initial={book.likes} />
          </li>
        ))}
      </ul>
      <Panel title="notes">
        <Notes />
      </Panel>
    </>
  );
}
