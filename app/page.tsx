"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../../src/supabase'
import Login from '../../src/screens/Login'
import Dashboard from '../../src/screens/Dashboard'
import Transaksi from '../../src/screens/Transaksi'
import Memo from '../../src/screens/Memo'
import Akun from '../../src/screens/Akun'
import Kategori from '../../src/screens/Kategori'
import KelolaToko from '../../src/screens/KelolaToko'
import KelolaUser from '../../src/screens/KelolaUser'

// Definisi semua menu - ini yang difilter nanti
const ALL_MENUS = [
  { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
  { id: 'transaksi', label: 'Transaksi', icon: '💳' },
  { id: 'memo', label: 'Memo', icon: '📝' },
  { id: 'akun', label: 'Akun', icon: '💰' },
  { id: 'kategori', label: 'Kategori', icon: '📂' },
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

  // === LOAD USER DARI LOCALSTORAGE + REFRESH DARI DATABASE BIAR AKSES TERBARU ===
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
    // === KUNCI 1: TOKO DIFILTER SESUAI AKSES USER ===
    // Admin: semua toko aktif. User biasa: cuma toko yang dicentang di Kelola User
    if (!isAdminUser(userData)) {
      const boleh = (userData?.allowed_tokos || []).map(x => String(x))
      list = list.filter(x => boleh.includes(String(x.id)))
    } else {
      list = list.filter(x => x.is_active !== false)
    }
    setTokos(list)
    // Kalau toko yang lagi dipilih ternyata nggak boleh diakses lagi, pindah ke toko pertama yang boleh
    if (list.length > 0) {
      if (!tokoId || !list.find(x => String(x.id) === String(tokoId))) {
        setTokoId(list[0].id)
      }
    } else {
      setTokoId(null)
    }
    return list
  }

  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem('user') || 'null')
    if (saved) {
      setUser(saved)
      refreshUser(saved).then(u => loadTokos(u || saved)).finally(() => setLoading(false))
    } else setLoading(false)
  }, [])

  // === KUNCI 2: MENU BAWAH DIFILTER SESUAI AKSES ===
  // Admin: semua menu. User biasa: cuma menu yang dicentang + punya Lihat
  const allowedMenus = normalizeMenus(user?.allowed_menus)
  const visibleMenus = isAdminUser(user)
    ? ALL_MENUS
    : ALL_MENUS.filter(m => {
        if (m.id === 'dashboard') return true // Dashboard selalu keliatan, isinya cuma link
        const perms = allowedMenus[m.id] || []
        return perms.includes('read')
      })

  // === KUNCI 3: KALAU USER MAKSA MASUK MENU YANG NGGAK PUNYA AKSES, DITOLAK ===
  function pindahMenu(id) {
    if (id === 'dashboard') { setMenu(id); return }
    if (isAdminUser(user)) { setMenu(id); return }
    const perms = allowedMenus[id] || []
    if (!perms.includes('read')) {
      alert('Kamu tidak punya akses ke menu ini')
      return
    }
    setMenu(id)
  }

  // Kalau menu yang lagi dibuka ternyata aksesnya dicabut, tendang ke Dashboard
  useEffect(() => {
    if (!user || menu === 'dashboard') return
    if (isAdminUser(user)) return
    const perms = allowedMenus[menu] || []
    if (!perms.includes('read')) setMenu('dashboard')
  }, [user, menu])

  function handleLogin(u) {
    setUser(u)
    localStorage.setItem('user', JSON.stringify(u))
    loadTokos(u)
    setMenu('dashboard')
  }
  function handleLogout() {
    setUser(null); setMenu('dashboard'); setTokoId(null)
    localStorage.removeItem('user')
  }
  function handlePilihToko(t) {
    // Cek lagi: toko ini boleh diakses user ini nggak?
    if (!isAdminUser(user)) {
      const boleh = (user?.allowed_tokos || []).map(x => String(x))
      if (!boleh.includes(String(t.id))) return alert('Kamu tidak punya akses ke toko ini')
    }
    setTokoId(t.id)
    setMenu('dashboard')
  }

  if (loading) return <div style={{ padding: 20, textAlign: 'center' }}>Memuat...</div>
  if (!user) return <Login onLogin={handleLogin} />

  const tokoAktif = tokos.find(t => String(t.id) === String(tokoId))

  // User ini boleh ngapain di menu yang lagi dibuka? Buat dikirim ke tiap screen
  function permsUntuk(menuId) {
    if (isAdminUser(user)) return ['read', 'add', 'edit', 'delete']
    return allowedMenus[menuId] || []
  }

  return (
    <div style={{ paddingBottom: 70, minHeight: '100vh', background: '#f5f5f5' }}>
      {/* Header - toko aktif */}
      <div style={{ background: '#2563eb', color: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 10 }}>
        <b>UangKas</b>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
          <span>{tokoAktif ? tokoAktif.nama : 'Belum ada toko yang bisa diakses'}</span>
          <button onClick={handleLogout} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: 'rgba(255,255,255,0.2)', color: '#fff', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>Logout</button>
        </div>
      </div>

      {/* Kalau user nggak punya akses toko sama sekali, kasih tau, jangan tampilin data toko orang */}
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
      {menu === 'toko' && <KelolaToko user={user} tokoId={tokoId} toko={tokoAktif} onPilihToko={handlePilihToko} onTokoChanged={() => loadTokos(user)} />}
      {menu === 'user' && <KelolaUser user={user} tokoId={tokoId} toko={tokoAktif} />}

      {/* === MENU BAWAH - CUMA YANG BOLEH AJA YANG MUNCUL === */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '1px solid #eee', display: 'flex', justifyContent: 'space-around', padding: '8px 0', zIndex: 10, overflowX: 'auto' }}>
        {visibleMenus.map(m => (
          <button key={m.id} onClick={() => pindahMenu(m.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: menu === m.id ? '#2563eb' : '#888', fontWeight: menu === m.id ? 'bold' : 'normal', minWidth: 60 }}>
            <div style={{ fontSize: 20 }}>{m.icon}</div>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  )
}
