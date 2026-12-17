"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../src/supabase'
import Login from '../src/screens/Login'
import Dashboard from '../src/screens/Dashboard'
import Transaksi from '../src/screens/Transaksi'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import Memo from '../src/screens/Memo'
import KelolaToko from '../src/screens/KelolaToko'
import KelolaUser from '../src/screens/KelolaUser'

const ALL_MENUS = [
  { id: 'dashboard', label: '🏠 Dashboard' },
  { id: 'transaksi', label: '🧾 Transaksi' },
  { id: 'memo', label: '📝 Memo' },
  { id: 'akun', label: '💳 Akun' },
  { id: 'kategori', label: '📂 Kategori' },
  { id: 'toko', label: '🏪 Kelola Toko' },
  { id: 'user', label: '👥 Kelola User' },
]

export default function Home() {
  const [user, setUser] = useState(null)
  const [menu, setMenu] = useState('dashboard')
  const [loading, setLoading] = useState(true)
  const [tokos, setTokos] = useState([])
  const [tokoAktif, setTokoAktif] = useState('')
  const [showMenu, setShowMenu] = useState(false)

  useEffect(() => {
    const s = localStorage.getItem('finance_user')
    if (s) { try { setUser(JSON.parse(s)) } catch {} }
    const t = localStorage.getItem('finance_toko')
    if (t) setTokoAktif(t)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user) return
    async function loadTokos() {
      let r = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
      if (r.error) {
        const r2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
        r = r2
      }
      let list = r.data || []
      list = list.filter(x => x.is_active !== false)
      if (user.allowed_tokos && user.allowed_tokos.length > 0) {
        list = list.filter(x => user.allowed_tokos.map(v => String(v)).includes(String(x.id)))
      }
      setTokos(list)
      if (!tokoAktif && list.length > 0) {
        setTokoAktif(String(list[0].id))
        localStorage.setItem('finance_toko', String(list[0].id))
      }
    }
    loadTokos()
  }, [user])

  function handleLogout() { setUser(null); setMenu('dashboard'); localStorage.removeItem('finance_user') }
  function gantiToko(id) {
    setTokoAktif(id)
    localStorage.setItem('finance_toko', id)
    setMenu('dashboard')
  }

  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Loading...</div>
  if (!user) return <Login onLogin={(u) => setUser(u)} />

  const can = (m) => {
    if (m === 'dashboard') return true
    const a = user.allowed_menus
    if (!a) return false
    if (Array.isArray(a)) return a.includes(m)
    return !!(a[m] && a[m].includes('read'))
  }
  const menuAkses = ALL_MENUS.filter(m => can(m.id))
  const tokoObj = tokos.find(x => String(x.id) === String(tokoAktif))
  const namaToko = tokoObj ? (tokoObj.nama || tokoObj.nama_toko || tokoObj.name) : 'Pilih Toko'

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', overflowX: 'hidden' }}>
      {/* HEADER - FIXED, NGGAK IKUT SCROLL, NGGAK KEGULUNG */}
      <div style={{ background: '#fff', padding: '10px 12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, gap: 6, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', flexWrap: 'nowrap', overflow: 'visible' }}>
        {/* KIRI: MENU + TOKO */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 1, minWidth: 0, position: 'relative' }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button onClick={() => setShowMenu(!showMenu)} style={{ padding: '8px 10px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', whiteSpace: 'nowrap', fontSize: 13 }}>☰ Menu ▾</button>
            {showMenu && (
              <div style={{ position: 'absolute', left: 0, top: '115%', background: '#fff', border: '1px solid #eee', borderRadius: 10, boxShadow: '0 6px 20px rgba(0,0,0,0.15)', minWidth: 180, overflow: 'hidden', zIndex: 110 }}>
                {menuAkses.map(m => (
                  <button key={m.id} onClick={() => { setMenu(m.id); setShowMenu(false) }} style={{ display: 'block', width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: menu === m.id ? '#eef2ff' : '#fff', fontWeight: menu === m.id ? 'bold' : 'normal', cursor: 'pointer' }}>{m.label}</button>
                ))}
              </div>
            )}
          </div>
          <select value={tokoAktif} onChange={e => gantiToko(e.target.value)} style={{ padding: '8px 6px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: '800', fontSize: 13, maxWidth: 130, cursor: 'pointer', textOverflow: 'ellipsis', whiteSpace: 'nowrap', overflow: 'hidden' }}>
            {tokos.length === 0 && <option value="">Pilih Toko</option>}
            {tokos.map(t => (
              <option key={t.id} value={t.id}>{t.nama || t.nama_toko || t.name}</option>
            ))}
          </select>
        </div>

        {/* KANAN: DASHBOARD + LOGOUT - NGGAK BOLEH KEGULUNG */}
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0 }}>
          {menu !== 'dashboard' && <button onClick={() => setMenu('dashboard')} style={{ padding: '8px 10px', borderRadius: 8, border: 'none', background: '#facc15', color: '#422006', fontWeight: 'bold', whiteSpace: 'nowrap', fontSize: 13 }}>← Dashboard</button>}
          <button onClick={handleLogout} style={{ padding: '8px 10px', borderRadius: 8, border: 'none', background: '#fee', whiteSpace: 'nowrap', fontSize: 13 }}>Logout</button>
        </div>
      </div>

      {/* PEMBATAS BIAR KONTEN NGGAK KETUTUP HEADER FIXED */}
      <div style={{ height: 56 }} />
      <div style={{ fontSize: 12, color: '#888', padding: '8px 16px 0' }}>Toko aktif: <b style={{ color: '#1d4ed8' }}>{namaToko}</b> • User: {user.nama}</div>

      {menu === 'dashboard' && <Dashboard user={user} onMenu={setMenu} tokoId={tokoAktif} toko={tokoObj} />}
      {menu === 'transaksi' && can('transaksi') && <Transaksi user={user} tokoId={tokoAktif} toko={tokoObj} />}
      {menu === 'memo' && can('memo') && <Memo user={user} tokoId={tokoAktif} toko={tokoObj} />}
      {menu === 'akun' && can('akun') && <Akun onMenu={setMenu} user={user} tokoId={tokoAktif} toko={tokoObj} />}
      {menu === 'kategori' && can('kategori') && <Kategori onMenu={setMenu} user={user} tokoId={tokoAktif} toko={tokoObj} />}
      {menu === 'toko' && can('toko') && <KelolaToko currentUser={user} onMenu={setMenu} />}
      {menu === 'user' && can('user') && <KelolaUser currentUser={user} onMenu={setMenu} />}
      {!can(menu) && <div style={{ padding: 20, textAlign: 'center' }}>⛔ Kamu nggak punya akses ke menu ini</div>}
    </div>
  )
}
