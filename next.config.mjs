/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  eslint: { ignoreDuringBuilds: true },
  outputFileTracingIncludes: {
    '/api/academy/admin/students/[id]/certificate': [
      './public/assets/academy/certificate.pdf',
    ],
  },
};

export default nextConfig;
