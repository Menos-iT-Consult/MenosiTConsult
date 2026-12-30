import '../staff/staff.css';
import './recruiter.css';

export const metadata = {
  title: { absolute: 'Recruiter Portal — Menos iT Consult' },
  robots: { index: false, follow: false },
};

export default function RecruiterLayout({ children }) {
  return <div className="staff-portal-root">{children}</div>;
}
