"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../src/supabase'
import Dashboard from '../src/screens/Dashboard'
import Memo from '../src/screens/Memo'

function kapital(s: any) { return String(s || '').toUpperCase() }

export default function Page() {
  const [user, setUser] = useState<any>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [loadingLogin, setLoadingLogin] = useState(false)
  const [tokos, setTokos] = useState<any[]>([])
  const [tokoId, setTokoId] = useState<any>(null)
  const [tokoAktif, setTokoAktif] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')
  const [loadingToko, setLoadingToko] = useState(true)

  // ===== PERINGATAN BACK HP — AKTIF SEJAK AWAL APLIKASI DIBUKA =====
  const [showPeringatanBack, setShowPeringatanBack] = useState(false)
  const [mauKeluarBeneran, setMauKeluarBeneran] = useState(false)

  useEffect(() => {
    function kunciBack() { window.history.pushState({ blokBack: true }, '', window.location.href) }
    kunciBack()
    const t = setTimeout(kunciBack, 300)
    window.addEventListener('load', kunciBack)
    window.addEventListener('focus', kunciBack)
    function tahanBack() {
      if (mauKeluarBeneran) return
      setShowPeringatanBack(true)
      window.history.pushState({ blokBack: true }, '', window.location.href)
    }
    window.addEventListener('popstate', tahanBack)
    return () => {
      clearTimeout(t)
      window.removeEventListener('load', kunciBack)
      window.removeEventListener('focus', kunciBack)
      window.removeEventListener('popstate', tahanBack)
    }
  }, [mauKeluarBeneran])

  useEffect(() => {
    function tanyaKeluar(e: any) { e.preventDefault(); e.returnValue = ''; return '' }
    window.addEventListener('beforeunload', tanyaKeluar)
    return () => window.removeEventListener('beforeunload', tanyaKeluar)
  }, [])

  function batalKeluar() {
    setShowPeringatanBack(false)
    window.history.pushState({ blokBack: true }, '', window.location.href)
  }
  function yakinKeluar() {
    setShowPeringatanBack(false)
    setMauKeluarBeneran(true)
    setTimeout(() => { window.history.back() }, 80)
  }
  const modalBackApp = showPeringatanBack ? (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 14, padding: 20, maxWidth: 360, width: '100%', textAlign: 'center' }}>
        <div style={{ fontSize: 36 }}>⚠️</div>
        <b style={{ fontSize: 17, display: 'block', marginTop: 6 }}>Apakah Anda yakin ingin keluar?</b>
        <div style={{ fontSize: 14, color: '#555', marginTop: 6, lineHeight: 1.5 }}>Data yang belum disimpan akan hilang.</div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={batalKeluar} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          <button onClick={yakinKeluar} style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: '#fee2e2', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
        </div>
      </div>
    </div>
  ) : null

  // ===== CEK LOGIN TERSIMPAN =====
  useEffect(() => {
    const saved = localStorage.getItem('user_login')
    if (saved) {
      try { setUser(JSON.parse(saved)) } catch (e) { localStorage.removeItem('user_login') }
    }
  }, [])

  // ===== LOAD DAFTAR TOKO SETELAH LOGIN =====
  async function loadTokos(userAktif: any) {
    setLoadingToko(true)
    const isAdmin = String(userAktif?.nama || '').toLowerCase() === 'admin' || String(userAktif?.email || '').toLowerCase() === 'admin'
    let q: any = supabase.from('tokos').select('*').order('created_at', { ascending: true })
    if (!isAdmin && userAktif?.allowed_tokos?.length > 0) {
      q = q.in('id', userAktif.allowed_tokos.map((x: any) => Number(x)))
    }
    const { data, error } = await q
    if (!error) setTokos(data || [])
    else setTokos([])
    setLoadingToko(false)
  }
  useEffect(() => {
    if (user) loadTokos(user)
    else { setTokos([]); setTokoId(null); setTokoAktif(null) }
  }, [user])

  async function handleLogin(e: any) {
    e?.preventDefault()
    setLoginError('')
    if (!email.trim() || !password.trim()) { setLoginError('Email dan password wajib diisi.'); return }
    setLoadingLogin(true)
    const { data, error } = await supabase.from('users').select('*').eq('email', email.trim().toLowerCase()).single()
    if (error || !data) { setLoginError('Email tidak ditemukan.'); setLoadingLogin(false); return }
    if (String(data.password || '') !== String(password)) { setLoginError('Password salah.'); setLoadingLogin(false); return }
    const userBaru = { id: data.id, nama: data.nama || data.name || data.email, email: data.email, allowed_tokos: data.allowed_tokos || data.toko_ids || [] }
    setUser(userBaru)
    localStorage.setItem('user_login', JSON.stringify(userBaru))
    setLoadingLogin(false)
  }
  function handleLogout() {
    setUser(null)
    localStorage.removeItem('user_login')
    setTokoId(null); setTokoAktif(null); setMenu('dashboard')
  }
  function pilihToko(t: any) {
    setTokoId(t.id)
    setTokoAktif(t)
    setMenu('dashboard')
  }
  function kembaliKeDaftarToko() {
    setTokoId(null); setTokoAktif(null); setMenu('dashboard')
  }
  function bukaTambahDariHeader() {
    window.dispatchEvent(new CustomEvent('dashboard-tambah-transaksi'))
  }

  // ===== HALAMAN LOGIN =====
  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: '#f1f5f9' }}>
        {modalBackApp}
        <form onSubmit={handleLogin} style={{ background: '#fff', padding: 24, borderRadius: 14, width: '100%', maxWidth: 380, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 28, fontWeight: '900', color: '#2563eb' }}>FINANCE</div>
            <div style={{ fontSize: 13, color: '#888' }}>Silakan masuk untuk melanjutkan</div>
          </div>
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Email</label>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" autoComplete="email" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', marginTop: -8 }} />
          <label style={{ fontSize: 13, fontWeight: 'bold' }}>Password</label>
          <div style={{ display: 'flex', gap: 8, marginTop: -8 }}>
            <input type={showPassword ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
            <button type="button" onClick={() => setShowPassword(v => !v)} style={{ padding: '0 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>{showPassword ? '🙈' : '👁️'}</button>
          </div>
          {loginError && <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold', background: '#fee2e2', padding: '8px 10px', borderRadius: 8 }}>{loginError}</div>}
          <button disabled={loadingLogin} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{loadingLogin ? 'Memproses...' : 'Masuk'}</button>
        </form>
      </div>
    )
  }

  // ===== PILIH TOKO =====
  if (!tokoId) {
    return (
      <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
        {modalBackApp}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 19, fontWeight: '900' }}>PILIH TOKO</div>
            <div style={{ fontSize: 14, color: '#2563eb', fontWeight: 'bold', textTransform: 'uppercase' }}>{kapital(user.nama)}</div>
          </div>
          <button onClick={handleLogout} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#fee2e2', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
        </div>
        {loadingToko && <div style={{ textAlign: 'center', color: '#888', padding: 20 }}>Memuat toko...</div>}
        {!loadingToko && tokos.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10 }}>Tidak ada toko untuk akun ini.</div>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {tokos.map((t: any) => (
            <button key={t.id} onClick={() => pilihToko(t)} style={{ textAlign: 'left', padding: 16, borderRadius: 12, border: '1px solid #000', background: '#fff', cursor: 'pointer' }}>
              <div style={{ fontSize: 17, fontWeight: '900', color: '#2563eb', textTransform: 'uppercase' }}>{kapital(t.nama)}</div>
              <div style={{ fontSize: 13, color: '#888', marginTop: 2 }}>Kode: {String(t.kode_toko || t.id).padStart(3, '0')} • Klik untuk buka Dashboard</div>
            </button>
          ))}
        </div>
      </div>
    )
  }

  // ===== MENU BAWAH =====
  const menuItems = [
    { key: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { key: 'memo', label: 'Memo', icon: '📝' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', paddingBottom: 80 }}>
      {modalBackApp}
      <div style={{ background: '#2563eb', color: '#fff', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100 }}>
        <button onClick={kembaliKeDaftarToko} style={{ background: 'transparent', border: 'none', color: '#fff', fontSize: 20, cursor: 'pointer' }}>←</button>
        <b style={{ fontSize: 15, textTransform: 'uppercase' }}>{kapital(tokoAktif?.nama || '')}</b>
        <button onClick={bukaTambahDariHeader} title="Tambah Transaksi" style={{ background: '#fff', border: 'none', color: '#2563eb', fontSize: 20, fontWeight: '900', width: 32, height: 32, borderRadius: '50%', cursor: 'pointer' }}>+</button>
      </div>

      {menu === 'dashboard' && <Dashboard user={user} tokoId={tokoId} toko={tokoAktif} onMenu={setMenu} />}
      {menu === 'memo' && <Memo user={user} tokoId={tokoId} toko={tokoAktif} onMenu={setMenu} />}

      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, background: '#fff', borderTop: '1px solid #ddd', display: 'flex', zIndex: 100 }}>
        {menuItems.map(m => (
          <button key={m.key} onClick={() => setMenu(m.key)} style={{ flex: 1, padding: '10px 4px', border: 'none', background: menu === m.key ? '#eef2ff' : '#fff', color: menu === m.key ? '#2563eb' : '#666', fontWeight: menu === m.key ? 'bold' : 'normal', cursor: 'pointer', fontSize: 13 }}>
            <div style={{ fontSize: 20 }}>{m.icon}</div>
            {m.label}
          </button>
        ))}
      </div>
    </div>
  )
}
