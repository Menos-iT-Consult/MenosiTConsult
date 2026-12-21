import CareerApplicationForm from '../../CareerApplicationForm';

export const metadata = {
  title: 'Apply for a role',
  description: 'Submit your job or internship application to Menos iT Consult.',
  robots: { index: false, follow: true },
};

export default async function CareerApplicationPage({ params }) {
  const { id } = await params;
  return <CareerApplicationForm postingId={id} />;
}
