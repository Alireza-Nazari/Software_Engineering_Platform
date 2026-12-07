import "server-only";

const required = ["STORE_NAME", "PAYMENT_KEY"] as const;

// Read and check every server variable in one place.
export function readEnv(source: Record<string, string | undefined> = process.env) {
  const missing = required.filter((name) => !source[name]);
  if (missing.length > 0) {
    throw new Error(`Missing environment variables: ${missing.join(", ")}`);
  }
  return { storeName: source.STORE_NAME!, paymentKey: source.PAYMENT_KEY! };
}
