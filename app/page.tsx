"use client"
import { useState, useEffect } from 'react'
import Login from '../src/screens/Login'
import Dashboard from '../src/screens/Dashboard'
import Transaksi from '../src/screens/Transaksi'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import Memo from '../src/screens/Memo'
import KelolaToko from '../src/screens/KelolaToko'
import KelolaUser from '../src/screens/KelolaUser'

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')
  const [loading, setLoading] = useState(true)

  // Kalau refresh, cek apakah udah pernah login, kalau iya langsung masuk
  useEffect(() => {
    const savedUser = localStorage.getItem('finance_user')
    if (savedUser) {
      try { setUser(JSON.parse(savedUser)) } catch {}
    }
    setLoading(false)
  }, [])

  function handleLogout() {
    setUser(null)
    setMenu('dashboard')
    localStorage.removeItem('finance_user')
    // Kalau mau hapus juga password yang ke-save, uncomment baris bawah ini:
    // localStorage.removeItem('finance_saved_login')
  }

  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Loading...</div>
  if (!user) return <Login onLogin={(u) => setUser(u)} />

  const isAdmin = user.role === 'admin'

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', overflowX: 'hidden' }}>
      <div style={{ background: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10, flexWrap: 'wrap', gap: 8 }}>
        <b style={{ cursor: 'pointer' }} onClick={() => setMenu('dashboard')}>💰 Finance App - {user.nama} ({user.role})</b>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {menu !== 'dashboard' && <button onClick={() => setMenu('dashboard')} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>← Dashboard</button>}
          <button onClick={handleLogout} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#fee' }}>Logout</button>
        </div>
      </div>
      {menu === 'dashboard' && <Dashboard user={user} onMenu={setMenu} />}
      {menu === 'transaksi' && <Transaksi />}
      {menu === 'memo' && <Memo />}
      {menu === 'akun' && isAdmin && <Akun />}
      {menu === 'kategori' && isAdmin && <Kategori />}
      {menu === 'toko' && isAdmin && <KelolaToko />}
      {menu === 'user' && isAdmin && <KelolaUser />}
      {!isAdmin && ['akun','kategori','toko','user'].includes(menu) && <div style={{ padding: 20, textAlign: 'center' }}>⛔ Hanya Admin yang bisa buka menu ini</div>}
    </div>
  )
}
