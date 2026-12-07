"use client";

export function Banner() {
  // NEXT_PUBLIC_ variables are copied into the browser bundle at build time.
  // Any other variable is undefined here.
  return (
    <p>
      Shop URL: {process.env.NEXT_PUBLIC_SHOP_URL} | Payment key in browser:{" "}
      {String(process.env.PAYMENT_KEY)}
    </p>
  );
}
