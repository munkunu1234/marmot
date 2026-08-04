import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow other devices on the local network (phones, etc.) to use HMR
  allowedDevOrigins: ["192.168.0.46"],
};

export default nextConfig;
