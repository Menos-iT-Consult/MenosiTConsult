import '../academy/portal.css';
import PortalShell from '../academy/PortalShell';

export const metadata = {
  title: 'MITA Instructor Portal',
  robots: { index: false, follow: false },
};

export default function InstructorLayout({ children }) {
  return <PortalShell portal="instructor">{children}</PortalShell>;
}
