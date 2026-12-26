'use client';

import { ReactNode } from 'react';
import { SessionProvider } from 'next-auth/react';
import { UserProvider } from '../context/UserContext';
import { DarkModeProvider } from '@/context/DarkModeContext';
import Navbar from '@/components/Navbar';
import PWARegister from '@/components/PWARegister';
import './globals.css';

interface RootLayoutProps {
  children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html lang="en">
      <head>
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#166534" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content="QMQBank" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <link rel="apple-touch-icon" href="/qmqbank_favicon_256x256.png" />
        {/* Preload logo as image */}
        <link rel="preload" href="/qmqbank_logo.svg" as="image" />
      </head>
      <body>
        <PWARegister />
        <SessionProvider>
          <UserProvider>
            <DarkModeProvider>
              <Navbar />
              <main>{children}</main>
            </DarkModeProvider>
          </UserProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
