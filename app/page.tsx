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
  const [user, setUser] = useState(null)
  const [menu, setMenu] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const s = localStorage.getItem('finance_user')
    if (s) { try { setUser(JSON.parse(s)) } catch {} }
    setLoading(false)
  }, [])
  function handleLogout() { setUser(null); setMenu('dashboard'); localStorage.removeItem('finance_user') }
  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Loading...</div>
  if (!user) return <Login onLogin={(u) => setUser(u)} />
  const can = (m) => {
    if (m === 'dashboard') return true
    const a = user.allowed_menus
    if (!a) return false
    if (Array.isArray(a)) return a.includes(m)
    return !!(a[m] && a[m].includes('read'))
  }
  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', overflowX: 'hidden' }}>
      <div style={{ background: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10, flexWrap: 'wrap', gap: 8 }}>
        <b style={{ cursor: 'pointer' }} onClick={() => setMenu('dashboard')}>💰 Finance App - {user.nama}</b>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {menu !== 'dashboard' && <button onClick={() => setMenu('dashboard')} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#facc15', color: '#422006', fontWeight: 'bold' }}>← Dashboard</button>}
          <button onClick={handleLogout} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#fee' }}>Logout</button>
        </div>
      </div>
      {menu === 'dashboard' && <Dashboard user={user} onMenu={setMenu} />}
      {menu === 'transaksi' && can('transaksi') && <Transaksi user={user} />}
      {menu === 'memo' && can('memo') && <Memo user={user} />}
      {menu === 'akun' && can('akun') && <Akun onMenu={setMenu} user={user} />}
      {menu === 'kategori' && can('kategori') && <Kategori onMenu={setMenu} user={user} />}
      {menu === 'toko' && can('toko') && <KelolaToko currentUser={user} onMenu={setMenu} />}
      {menu === 'user' && can('user') && <KelolaUser currentUser={user} onMenu={setMenu} />}
      {!can(menu) && <div style={{ padding: 20, textAlign: 'center' }}>⛔ Kamu nggak punya akses ke menu ini</div>}
    </div>
  )
}
