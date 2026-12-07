import type { NextConfig } from "next";

const config: NextConfig = {
  images: {
    remotePatterns: [new URL("https://covers.example.com/art/**")],
  },
};

export default config;
