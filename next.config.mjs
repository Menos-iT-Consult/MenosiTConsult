import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: path.join(path.dirname(fileURLToPath(import.meta.url)), 'backend', '.env') });

/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  outputFileTracingIncludes: {
    '/*': ['./backend/data/**'],
    '/api/academy/admin/students/[id]/certificate': [
      './public/assets/academy/academy-certificate.pdf',
    ],
    '/api/academy/admin/students/[id]/certificate/regenerate': [
      './public/assets/academy/academy-certificate.pdf',
    ],
  },
};

export default nextConfig;
