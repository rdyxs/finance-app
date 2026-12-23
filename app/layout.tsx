import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'FINANCE',
  description: 'Aplikasi Management Keuangan',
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
