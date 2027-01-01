import type { Metadata, Viewport } from 'next';
import './globals.css';
export const metadata: Metadata = { title: { default: 'Džematski IS', template: '%s · Džematski IS' }, robots: { index: false, follow: false }, appleWebApp: { capable: true, title: 'Džemat', statusBarStyle: 'black-translucent' }, icons: { icon: '/ikona-192.png', apple: '/ikona-180.png' } };
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b5d44', interactiveWidget: 'resizes-content' };
export default function Korijen({ children }: { children: React.ReactNode }) { return <html lang="bs"><body>{children}</body></html>; }
