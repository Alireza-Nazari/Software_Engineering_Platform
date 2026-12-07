import { connection } from "next/server";

// connection() waits for a real request, so this page is rendered per request
// and reads the variable when the server runs, not when it was built.
export default async function Stock() {
  await connection();
  return <p>Stock region: {process.env.STOCK_REGION ?? "not set"}</p>;
}
