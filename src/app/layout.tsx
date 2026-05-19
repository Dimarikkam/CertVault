import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: 'CertVault',
  description: 'Безопасное хранение и управление цифровыми сертификатами.',
  icons: { icon: '/favicon.ico' },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=PT+Sans:wght@700&display=swap" rel="stylesheet" />
      </head>
      <body
        className="font-body antialiased"
        style={{
          backgroundColor: '#E6EDFF',
          minHeight: '100vh',
          margin: 0,
        }}
      >
        <noscript>
          <div style={{ padding: '2rem', textAlign: 'center', color: '#1a237e' }}>
            Для работы приложения включите JavaScript.
          </div>
        </noscript>
        <div style={{ minHeight: '100vh' }}>
          {children}
        </div>
        <Toaster />
      </body>
    </html>
  );
}
