"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../src/supabase'
import Dashboard from '../src/screens/Dashboard'
import Transaksi from '../src/screens/Transaksi'
import Memo from '../src/screens/Memo'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import KelolaToko from '../src/screens/KelolaToko'
import KelolaUser from '../src/screens/KelolaUser'

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')
  const [nama, setNama] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')

  useEffect(() => {
    const saved = localStorage.getItem('user')
    if (saved) {
      try { setUser(JSON.parse(saved)) } catch {}
    }
  }, [])

  function can(key: string) {
    if (!user) return false
    if (user.role === 'owner' || user.role === 'admin') return true
    return (user.allowed_menus || []).includes(key)
  }

  async function handleLogin(e: any) {
    e.preventDefault()
    setLoginError('')
    if (!nama.trim() || !password.trim()) { setLoginError('Nama & Password wajib'); return }
    const { data, error } = await supabase.from('app_users').select('*').eq('nama', nama.trim()).eq('password', password.trim()).maybeSingle()
    if (error || !data) { setLoginError('Nama / Password salah'); return }
    setUser(data)
    localStorage.setItem('user', JSON.stringify(data))
    setMenu('dashboard')
  }

  function logout() {
    setUser(null)
    localStorage.removeItem('user')
    setNama(''); setPassword('')
  }

  // Belum login
  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', padding: 16 }}>
        <form onSubmit={handleLogin} style={{ background: '#fff', padding: 24, borderRadius: 12, width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2 style={{ margin: 0, textAlign: 'center' }}>🔐 Login</h2>
          <input placeholder="Nama" value={nama} onChange={e => setNama(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          {loginError && <div style={{ color: 'red', fontSize: 13, textAlign: 'center' }}>{loginError}</div>}
          <button style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>Masuk</button>
        </form>
      </div>
    )
  }

  const menuBtn = (key: string, label: string) => (
    <button key={key} onClick={() => setMenu(key)} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: menu === key ? '#111' : '#e5e7eb', color: menu === key ? '#fff' : '#111', fontWeight: 'bold', whiteSpace: 'nowrap' }}>{label}</button>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6' }}>
      {/* HEADER */}
      <div style={{ background: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', position: 'sticky', top: 0, zIndex: 10 }}>
        <div>
          <b>👋 Halo, {user.nama}</b>
          <div style={{ fontSize: 12, color: '#888' }}>{user.email || ''}</div>
        </div>
        <button onClick={logout} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#fee', fontWeight: 'bold' }}>Keluar</button>
      </div>

      {/* MENU */}
      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: 12 }}>
        {can('dashboard') && menuBtn('dashboard', '📊 Dashboard')}
        {can('transaksi') && menuBtn('transaksi', '💸 Transaksi')}
        {can('memo') && menuBtn('memo', '📝 Memo')}
        {can('akun') && menuBtn('akun', '💳 Akun')}
        {can('kategori') && menuBtn('kategori', '📂 Kategori')}
        {can('toko') && menuBtn('toko', '🏪 Kelola Toko')}
        {can('user') && menuBtn('user', '👥 Kelola User')}
      </div>

      {/* TOMBOL KEMBALI KE DASHBOARD - KUNING */}
      {menu !== 'dashboard' && can('dashboard') && (
        <div style={{ padding: '0 16px 8px' }}>
          <button onClick={() => setMenu('dashboard')} style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#facc15', color: '#422006', fontWeight: 'bold' }}>← Dashboard</button>
        </div>
      )}

      {/* ISI */}
      <div style={{ paddingBottom: 24 }}>
        {menu === 'dashboard' && can('dashboard') && <Dashboard currentUser={user} onMenu={setMenu} />}
        {menu === 'transaksi' && can('transaksi') && <Transaksi currentUser={user} />}
        {menu === 'memo' && can('memo') && <Memo currentUser={user} />}
        {menu === 'akun' && can('akun') && <Akun currentUser={user} onMenu={setMenu} />}
        {menu === 'kategori' && can('kategori') && <Kategori currentUser={user} onMenu={setMenu} />}
        {menu === 'toko' && can('toko') && <KelolaToko currentUser={user} onMenu={setMenu} />}
        {menu === 'user' && can('user') && <KelolaUser currentUser={user} onMenu={setMenu} />}
      </div>
    </div>
  )
}
