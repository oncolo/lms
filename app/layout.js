import './globals.css';
import { user } from '@/lib/auth';
import { logout } from './actions';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import AppChrome from './components/AppChrome';
import { MotionProvider } from './components/ThemeMotion';
import { Plus_Jakarta_Sans, Noto_Sans_Ethiopic } from 'next/font/google';

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400','600','700','800'], display: 'swap', variable: '--font-jakarta' });
const ethiopic = Noto_Sans_Ethiopic({ subsets: ['ethiopic'], weight: ['400','600','700'], display: 'swap', variable: '--font-ethiopic' });

export const metadata = {
  title: 'Universal Online Learning System | Training & Business Consultancy',
  description:
    'Automated self-paced online training, video curriculum, continuous assessment (20/20/20/40), business consultancy, and QR-verified digital certification by Universal Training & Business Consultancy Service Company (Addis Ababa, Ethiopia).',
};

const themeScript = `(function(){try{var t=localStorage.getItem('universal-theme');if(!t&&window.matchMedia('(prefers-color-scheme:dark)').matches)t='dark';document.documentElement.setAttribute('data-theme',t||'light');}catch(e){}})();`;

export default async function RootLayout({ children }) {
  const currentUser = await user();
  const logoutSlot = currentUser ? (
    <form action={logout} style={{ margin: 0 }}>
      <button type="submit" className="btn btn-ghost btn-sm" suppressHydrationWarning>Sign out</button>
    </form>
  ) : null;

  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${ethiopic.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppChrome navbar={<Navbar user={currentUser} logoutSlot={logoutSlot} />} footer={<Footer />}>
          <MotionProvider>{children}</MotionProvider>
        </AppChrome>
      </body>
    </html>
  );
}
