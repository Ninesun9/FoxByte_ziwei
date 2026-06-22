import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '紫微斗数 · 星盘工作台',
  description: '遵循倪海厦《天纪》体系的紫微斗数排盘与解读工作台',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
