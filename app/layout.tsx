import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'CrumbTrail',
  description: 'Your New York food diary, built as a 3D city.',
};

export const viewport: Viewport = {
  themeColor: '#DCE9F7',
  colorScheme: 'light',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
