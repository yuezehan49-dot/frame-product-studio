import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  title: 'Frame 商品图 Agent · 让商品，自带好场景',
  description: '上传一张商品图，用对话创作专属商品场景。',
  icons: { icon: '/favicon.svg' },
};
export default function RootLayout({children}: {children: React.ReactNode}) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
