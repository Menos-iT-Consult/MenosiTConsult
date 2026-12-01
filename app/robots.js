import { headers } from 'next/headers';

const { robotsConfig } = require('../lib/seo');

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function robots() {
  const requestHeaders = await headers();
  return robotsConfig(requestHeaders.get('host') || '');
}
