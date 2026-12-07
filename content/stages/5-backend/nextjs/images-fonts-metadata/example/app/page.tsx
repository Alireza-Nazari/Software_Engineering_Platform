import Image from "next/image";
import Link from "next/link";
import { books } from "@/lib/books";

export default function Home() {
  return (
    <main>
      <h1>Page Turner</h1>
      <Image
        src="/moon-atlas.png"
        alt="Moon Atlas cover: a blue-green gradient"
        width={1200}
        height={800}
        sizes="(max-width: 768px) 100vw, 33vw"
        preload
      />
      <ul>
        {books.map((b) => (
          <li key={b.slug}>
            <Link href={`/books/${b.slug}`}>{b.title}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
