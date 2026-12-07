import type { NextConfig } from "next";

const config: NextConfig = {
  // Set BUILD_STANDALONE=1 to get a self-contained server in .next/standalone
  output: process.env.BUILD_STANDALONE ? "standalone" : undefined,
};

export default config;
