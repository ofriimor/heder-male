import type { Metadata, Viewport } from 'next';
import '@fontsource/secular-one/hebrew-400.css';
import '@fontsource/secular-one/latin-400.css';
import '@fontsource/assistant/hebrew-400.css';
import '@fontsource/assistant/hebrew-600.css';
import '@fontsource/assistant/hebrew-700.css';
import '@fontsource/assistant/latin-400.css';
import '@fontsource/assistant/latin-600.css';
import '@fontsource/assistant/latin-700.css';
import '@fontsource/wix-madefor-text/latin-400.css';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'מל"א · מרחב למידה אחר', template: '%s · מל"א' },
  description: 'חדר מל"א — חטיבת הביניים איש שלום, כפר יונה',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'מל"א', statusBarStyle: 'default' },
  openGraph: { images: ['/og.png'], title: 'מל"א · מרחב למידה אחר' },
};
export const viewport: Viewport = { themeColor: '#12354e', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" suppressHydrationWarning>
      <head>
        {/* Before first paint: skip the opening animation on a plain reload; never restore a mid-page scroll. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var n=performance.getEntriesByType('navigation')[0];if(n&&n.type==='reload')document.documentElement.classList.add('no-splash');if('scrollRestoration' in history)history.scrollRestoration='manual'}catch(e){}",
          }}
        />
      </head>
      <body className="min-h-screen font-sans">{children}</body>
    </html>
  );
}
