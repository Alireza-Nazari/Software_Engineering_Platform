import type { ReactNode } from "react";
import Link from "next/link";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header>
          <p>Reading room</p>
          <nav aria-label="Main">
            <Link href="/">Home</Link>{" | "}
            <Link href="/books">Books</Link>{" | "}
            <Link href="/help">Help</Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
