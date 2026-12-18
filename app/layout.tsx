import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Keuangan Toko',
  description: 'Aplikasi keuangan toko',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, padding: 0, background: '#f3f4f6', fontFamily: 'sans-serif' }}>
        {/* HEADER DI SINI UDAH NGGAK ADA NAMA USER LAGI */}
        {/* Header toko + menu sekarang dipegang sama page.tsx aja, biar nggak dobel */}
        {children}
      </body>
    </html>
  )
}
