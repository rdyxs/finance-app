import './globals.css'

// JUDUL DI SINI CUMA JUDUL AWAL AJA - NANTI DITIMPA SAMA JUDUL DARI PROFILE (page.tsx)
// Jangan dikunci judulnya di sini dengan cara lain, biar tab bisa keganti pas Boss Simpan
export const metadata = {
  title: 'APK KUG',
  description: 'Kelola keuangan dengan gampang',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body style={{ margin: 0, padding: 0 }}>{children}</body>
    </html>
  )
}
