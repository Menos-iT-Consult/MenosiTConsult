import './staff.css';

export const metadata = {
  title: { absolute: 'Staff Portal — Menos iT Consult' },
  robots: { index: false, follow: false },
};

export default function StaffLayout({ children }) {
  return <div className="staff-portal-root">{children}</div>;
}
