"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../src/supabase'
import Login from '../src/screens/Login'
import Dashboard from '../src/screens/Dashboard'
import Transaksi from '../src/screens/Transaksi'
import Memo from '../src/screens/Memo'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import KelolaToko from '../src/screens/KelolaToko'
import KelolaUser from '../src/screens/KelolaUser'

const ALL_MENUS = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
  { id: 'transaksi', label: 'Transaksi', icon: '💸' },
  { id: 'memo', label: 'Memo', icon: '📅' },
  { id: 'akun', label: 'Akun', icon: '🧮' },
  { id: 'kategori', label: 'Kategori', icon: '📂' },
  { id: 'laporan', label: 'Laporan', icon: '📊' },
  { id: 'toko', label: 'Kelola Toko', icon: '🏪' },
  { id: 'user', label: 'Kelola User', icon: '👤' },
]

function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}
function isAdminUser(u) {
  if (!u) return false
  return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
}

export default function Home() {
  const [user, setUser] = useState(null)
  const [menu, setMenu] = useState('dashboard')
  const [tokos, setTokos] = useState([])
  const [tokoId, setTokoId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showDrawer, setShowDrawer] = useState(false)

  async function refreshUser(saved) {
    if (!saved?.id) return null
    const { data } = await supabase.from('app_users').select('*').eq('id', saved.id).single()
    if (data) {
      setUser(data)
      localStorage.setItem('user', JSON.stringify(data))
      return data
    }
    return saved
  }

  async function loadTokos(userData) {
    let t = await supabase.from('tokos').select('*').eq('is_active', true).order('created_at', { ascending: false })
    if (t.error) t = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    let list = t.data || []
    if (!isAdminUser(userData)) {
      const boleh = (userData?.allowed_tokos || []).map(x => String(x))
      list = list.filter(x => boleh.includes(String(x.id)))
    } else {
      list = list.filter(x => x.is_active !== false)
    }
    setTokos(list)
    if (list.length > 0) {
      if (!tokoId || !list.find(x => String(x.id) === String(tokoId))) setTokoId(list[0].id)
    } else setTokoId(null)
    return list
  }

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('user') || 'null')
    if (saved) {
      setUser(saved)
      refreshUser(saved).then(u => loadTokos(u || saved)).finally(() => setLoading(false))
    } else setLoading(false)
  }, [])

  const allowedMenus = normalizeMenus(user?.allowed_menus)
  function punyaAkses(menuId) {
    if (isAdminUser(user)) return true
    if (menuId === 'dashboard' || menuId === 'laporan') return true
    const perms = allowedMenus[menuId] || []
    return perms.includes('read')
  }
  const visibleMenus = ALL_MENUS.filter(m => punyaAkses(m.id))
  function permsUntuk(menuId) {
    if (isAdminUser(user)) return ['read', 'add', 'edit', 'delete']
    return allowedMenus[menuId] || []
  }

  function pindahMenu(id) {
    if (id === 'dashboard' || id === 'laporan') { setMenu(id); setShowDrawer(false); return }
    if (!punyaAkses(id)) { alert('Kamu tidak punya akses ke menu ini'); return }
    setMenu(id); setShowDrawer(false)
  }

  useEffect(() => {
    if (!user || menu === 'dashboard' || menu === 'laporan') return
    if (!punyaAkses(menu)) setMenu('dashboard')
  }, [user, menu])

  function handleLogin(u) {
    setUser(u)
    localStorage.setItem('user', JSON.stringify(u))
    loadTokos(u)
    setMenu('dashboard')
  }
  function handleLogout() {
    setUser(null); setMenu('dashboard'); setTokoId(null); setShowDrawer(false)
    localStorage.removeItem('user')
  }
  function handlePilihToko(t) {
    if (!isAdminUser(user)) {
      const boleh = (user?.allowed_tokos || []).map(x => String(x))
      if (!boleh.includes(String(t.id))) return alert('Kamu tidak punya akses ke toko ini')
    }
    setTokoId(t.id)
    setMenu('dashboard'); setShowDrawer(false)
  }

  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Memuat...</div>
  if (!user) return <Login onLogin={handleLogin} />

  const tokoAktif = tokos.find(t => String(t.id) === String(tokoId))
  const tanggalHariIni = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5', paddingBottom: 16 }}>
      {/* === HEADER ATAS - CONTOH BOSS === */}
      <div style={{ background: '#fff', padding: '10px 12px', display: 'flex', gap: 8, alignItems: 'center', position: 'sticky', top: 0, zIndex: 20, borderBottom: '1px solid #eee', overflowX: 'auto' }}>
        <button onClick={() => setShowDrawer(true)} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: '#fff', fontSize: 22, cursor: 'pointer' }}>☰</button>
        <button onClick={() => pindahMenu('dashboard')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: menu === 'dashboard' ? '#eef2ff' : '#fff', fontSize: 22, cursor: 'pointer' }}>🏠</button>
        {permsUntuk('transaksi').includes('add') && (
          <button onClick={() => pindahMenu('transaksi')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: 'none', background: '#2563eb', color: '#fff', fontSize: 26, fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 4px 12px rgba(37,99,235,0.4)' }}>+</button>
        )}
        {punyaAkses('toko') && (
          <button onClick={() => pindahMenu('toko')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: menu === 'toko' ? '#eef2ff' : '#fff', fontSize: 22, cursor: 'pointer' }}>🏪</button>
        )}
        {punyaAkses('memo') && (
          <button onClick={() => pindahMenu('memo')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: menu === 'memo' ? '#eef2ff' : '#fff', fontSize: 22, cursor: 'pointer' }}>📅</button>
        )}
        {punyaAkses('akun') && (
          <button onClick={() => pindahMenu('akun')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: menu === 'akun' ? '#eef2ff' : '#fff', fontSize: 22, cursor: 'pointer' }}>🧮</button>
        )}
        {punyaAkses('user') && (
          <button onClick={() => pindahMenu('user')} style={{ minWidth: 52, height: 52, borderRadius: 12, border: '1px solid #ddd', background: menu === 'user' ? '#eef2ff' : '#fff', fontSize: 22, cursor: 'pointer' }}>👤</button>
        )}
      </div>

      {/* === KARTU TOKO + USER + TANGGAL === */}
      <div style={{ margin: '12px 12px 0', background: '#fff', border: '2px solid #111', borderRadius: 12, padding: '14px 16px' }}>
        <div style={{ fontSize: 24, fontWeight: '900', textTransform: 'uppercase', lineHeight: 1.2 }}>{tokoAktif ? tokoAktif.nama : 'Belum ada toko yang bisa diakses'}</div>
        <div style={{ marginTop: 6, fontSize: 16, fontWeight: 'bold' }}>
          <span style={{ color: '#2563eb', textTransform: 'uppercase' }}>{user?.email || user?.nama || '-'}</span>
          <span style={{ color: '#aaa', margin: '0 8px' }}>•</span>
          <span>{tanggalHariIni}</span>
        </div>
      </div>

      {/* === DRAWER ☰ === */}
      {showDrawer && (
        <div onClick={() => setShowDrawer(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 30 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 260, height: '100%', background: '#fff', padding: 16, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <b>Menu</b>
              <button onClick={() => setShowDrawer(false)} style={{ border: 'none', background: '#eee', padding: '6px 10px', borderRadius: 8, cursor: 'pointer' }}>✕</button>
            </div>
            {visibleMenus.map(m => (
              <button key={m.id} onClick={() => { pindahMenu(m.id); setShowDrawer(false) }} style={{ display: 'flex', gap: 10, alignItems: 'center', width: '100%', textAlign: 'left', padding: '12px', border: 'none', borderBottom: '1px solid #f0f0f0', background: menu === m.id ? '#eef2ff' : '#fff', fontSize: 14, fontWeight: menu === m.id ? 'bold' : 'normal', cursor: 'pointer' }}>
                <span style={{ fontSize: 20 }}>{m.icon}</span> {m.label}
              </button>
            ))}
            <button onClick={handleLogout} style={{ width: '100%', marginTop: 16, padding: 12, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#dc2626', fontWeight: 'bold', cursor: 'pointer' }}>Logout</button>
          </div>
        </div>
      )}

      {tokos.length === 0 && (
        <div style={{ margin: 16, background: '#fff', padding: 16, borderRadius: 10, textAlign: 'center', color: '#888', fontSize: 13 }}>
          Kamu belum diberi akses ke toko manapun.<br />Minta admin centang toko kamu di Kelola User.
        </div>
      )}

      {menu === 'dashboard' && <Dashboard user={user} tokoId={tokoId} toko={tokoAktif} onPindah={pindahMenu} visibleMenus={visibleMenus} />}
      {menu === 'transaksi' && tokos.length > 0 && <Transaksi user={user} tokoId={tokoId} toko={tokoAktif} perms={permsUntuk('transaksi')} />}
      {menu === 'memo' && tokos.length > 0 && <Memo user={user} tokoId={tokoId} toko={tokoAktif} perms={permsUntuk('memo')} />}
      {menu === 'akun' && tokos.length > 0 && <Akun user={user} tokoId={tokoId} toko={tokoAktif} perms={permsUntuk('akun')} />}
      {menu === 'kategori' && tokos.length > 0 && <Kategori user={user} tokoId={tokoId} toko={tokoAktif} perms={permsUntuk('kategori')} />}
      {menu === 'laporan' && <Dashboard user={user} tokoId={tokoId} toko={tokoAktif} onPindah={pindahMenu} visibleMenus={visibleMenus} />}
      {menu === 'toko' && <KelolaToko user={user} tokoId={tokoId} toko={tokoAktif} onPilihToko={handlePilihToko} onTokoChanged={() => loadTokos(user)} />}
      {menu === 'user' && <KelolaUser user={user} tokoId={tokoId} toko={tokoAktif} />}
    </div>
  )
}
