import { readEnv } from "@/lib/env";

export function GET() {
  const env = readEnv();
  return Response.json({
    storeName: env.storeName,
    hasPaymentKey: env.paymentKey.length > 0,
    region: process.env.STOCK_REGION ?? null,
  });
}
