import type { ReactNode } from "react";
import Link from "next/link";
import CatalogNote from "./CatalogNote";

export default function BooksLayout({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Book catalog">
      <p>Catalog shelf</p>
      <Link href="/books">All books</Link>
      <CatalogNote />
      {children}
    </section>
  );
}
