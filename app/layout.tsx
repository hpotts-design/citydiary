import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'CityDiary',
  description: 'Your New York diary as a 3D city: rank food spots, save memories and photos, and compare with friends.',
  applicationName: 'CityDiary',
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
