import Link from "next/link";

export default function Home() {
  return (
    <main>
      <h1>Rendering lab</h1>
      <ul>
        <li><Link href="/ssg">SSG: built once</Link></li>
        <li><Link href="/ssr">SSR: built on every request</Link></li>
        <li><Link href="/isr">ISR: rebuilt in the background</Link></li>
        <li><Link href="/csr">CSR: filled in by the browser</Link></li>
        <li><Link href="/products/1">Products: static with generateStaticParams</Link></li>
      </ul>
    </main>
  );
}
