// Print the variables Next.js would load for a given mode, without starting Next.js.
// Usage: node scripts/show-env.mjs development|production|test
import nextEnv from "@next/env";

const mode = process.argv[2] ?? "development";
const isDev = mode === "development";
nextEnv.loadEnvConfig(process.cwd(), isDev, console);

for (const name of ["STORE_NAME", "NEXT_PUBLIC_SHOP_URL", "SHOP_FEED", "PAYMENT_KEY"]) {
  console.log(`${name}=${process.env[name]}`);
}
