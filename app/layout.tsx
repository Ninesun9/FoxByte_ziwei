import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Bazi Workbench',
  description: 'Professional Ziwei chart workbench',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
