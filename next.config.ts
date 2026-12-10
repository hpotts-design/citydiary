import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // drei's <Html> labels create their own React roots; strict mode's dev-only
  // double mount makes them unmount mid-render and lose labels. Off until drei fixes it.
  reactStrictMode: false,
};

export default nextConfig;
