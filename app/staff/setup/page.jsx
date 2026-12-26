import StaffSetup from '../ui/StaffSetup';

export default async function StaffSetupPage({ searchParams }) {
  const params = await searchParams;
  return <StaffSetup token={typeof params?.token === 'string' ? params.token : ''} />;
}
