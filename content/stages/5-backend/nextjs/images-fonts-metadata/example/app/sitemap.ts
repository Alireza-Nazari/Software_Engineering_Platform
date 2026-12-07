import type { MetadataRoute } from "next";
import { books } from "@/lib/books";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://books.example.com";
  return [
    { url: base, lastModified: "2026-12-01" },
    ...books.map((b) => ({ url: `${base}/books/${b.slug}`, lastModified: "2026-12-01" })),
  ];
}
