import { Banner } from "./components/Banner";

// No dynamic API is used, so Next.js renders this page once, at build time.
// process.env.STORE_NAME is read then and baked into the HTML.
export default function Home() {
  return (
    <main>
      <h1>{process.env.STORE_NAME}</h1>
      <Banner />
    </main>
  );
}
