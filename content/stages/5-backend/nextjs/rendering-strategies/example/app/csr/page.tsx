import Clock from "./Clock";

// The page shell is static. The time is fetched by the browser after hydration.
export default function ClientPage() {
  return (
    <main>
      <h1>CSR</h1>
      <Clock />
    </main>
  );
}
