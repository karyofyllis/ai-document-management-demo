import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  output: "standalone",
  // Native canvas + pdf.js render thumbnails in the worker; never bundle them
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
}

export default nextConfig
