import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'APK KUG',
  description: 'Kelola keuangan dengan gampang',
  // MATIIN ICON BAWAAN NEXT.JS - BIAR FAVICON DIATUR DARI page.tsx AJA, BUKAN DARI app/icon.png
  icons: null,
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="id">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  )
}
