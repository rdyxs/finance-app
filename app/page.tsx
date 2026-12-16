"use client"
import { useState } from 'react'
import Login from '../src/pages/Login'
import Dashboard from '../src/pages/Dashboard'
import Transaksi from '../src/pages/Transaksi'
import Akun from '../src/pages/Akun'
import Kategori from '../src/pages/Kategori'
import Memo from '../src/pages/Memo'
import KelolaToko from '../src/pages/KelolaToko'
import KelolaUser from '../src/pages/KelolaUser'

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')

  if (!user) return <Login onLogin={(u) => setUser(u)} />

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', overflowX: 'hidden' }}>
      <div style={{ background: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10, flexWrap: 'wrap', gap: 8 }}>
        <b style={{ cursor: 'pointer' }} onClick={() => setMenu('dashboard')}>💰 Finance App</b>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {menu !== 'dashboard' && <button onClick={() => setMenu('dashboard')} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>← Dashboard</button>}
          <button onClick={() => { setUser(null); setMenu('dashboard') }} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#fee' }}>Logout</button>
        </div>
      </div>

      {menu === 'dashboard' && <Dashboard user={user} onMenu={setMenu} />}
      {menu === 'transaksi' && <Transaksi />}
      {menu === 'akun' && <Akun />}
      {menu === 'kategori' && <Kategori />}
      {menu === 'memo' && <Memo />}
      {menu === 'toko' && <KelolaToko />}
      {menu === 'user' && <KelolaUser />}
    </div>
  )
}
