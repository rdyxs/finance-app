"use client"
import { useState, useEffect, useMemo, useRef } from 'react'
import { supabase } from '../src/supabase'
import Dashboard from '../src/screens/Dashboard'
import Memo from '../src/screens/Memo'
import Transaksi from '../src/screens/Transaksi'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import KelolaToko from '../src/screens/KelolaToko'
import KelolaUser from '../src/screens/KelolaUser'
import Login from '../src/screens/Login'

function normalizeMenus(raw: any) {
  if (!raw) return {}
  if (Array.isArray(raw)) { const o: any = {}; raw.forEach((m: string) => { o[m] = ['read'] }); return o }
  return raw || {}
}
function isAdminUser(u: any) {
  if (!u) return false
  return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
}
function menuKey(id: string) { return id === 'kelolauser' ? 'user' : id }

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [tokos, setTokos] = useState<any[]>([])
  const [tokoId, setTokoId] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')
  const [showSidebar, setShowSidebar] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [showCalc, setShowCalc] = useState(false)
  const [showToko, setShowToko] = useState(false)
  const [dashboardKey, setDashboardKey] = useState(0)
  const [branding, setBranding] = useState({ logo: '', logoImg: '', judul: 'APK KUG', keterangan: 'Kelola keuangan dengan gampang' })
  const [editLogoImg, setEditLogoImg] = useState('')
  const [editJudul, setEditJudul] = useState('APK KUG')
  const [editKet, setEditKet] = useState('Kelola keuangan dengan gampang')
  const fileLogoRef = useRef<any>(null)
  const [calBulan, setCalBulan] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [calTanggal, setCalTanggal] = useState(() => new Date().toISOString().slice(0, 10))
  const [memoDue, setMemoDue] = useState<string[]>([])
  const [calcDisplay, setCalcDisplay] = useState('0')
  const [calcPrev, setCalcPrev] = useState<number | null>(null)
  const [calcOp, setCalcOp] = useState<string | null>(null)
  const [calcBaru, setCalcBaru] = useState(true)

  const toko = tokos.find(t => String(t.id) === String(tokoId)) || null

  const allowedMenus = normalizeMenus(user?.allowed_menus)
  function punyaAkses(id: string) {
    if (isAdminUser(user)) return true
    if (id === 'dashboard' || id === 'laporan') return true
    const perms = allowedMenus[menuKey(id)] || []
    return perms.includes('read')
  }
  function permsUntuk(id: string) {
    if (isAdminUser(user)) return ['read', 'add', 'edit', 'delete']
    return allowedMenus[menuKey(id)] || []
  }
  const visibleMenus = [
    { id: 'dashboard', label: 'Dashboard', icon: '🏠' },
    { id: 'transaksi', label: 'Transaksi', icon: '💸' },
    { id: 'memo', label: 'Memo', icon: '📝' },
    { id: 'akun', label: 'Akun', icon: '🏦' },
    { id: 'kategori', label: 'Kategori', icon: '📂' },
    { id: 'laporan', label: 'Laporan', icon: '📊' },
    { id: 'toko', label: 'Kelola Toko', icon: '🏪' },
    { id: 'user', label: 'Kelola User', icon: '👤' },
  ].filter(m => punyaAkses(m.id))

  function updateFavicon(logoImg: string, judul: string) {
    document.title = judul
    document.querySelectorAll("link[rel~='icon'], link[rel='apple-touch-icon'], link[rel='shortcut icon']").forEach(el => el.remove())
    if (!logoImg) return
    const link = document.createElement('link')
    link.rel = 'icon'; link.type = 'image/png'
    link.href = logoImg.startsWith('data:') ? logoImg : `${logoImg}?v=${Date.now()}`
    document.head.appendChild(link)
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('app_branding')
      if (saved) {
        const b = JSON.parse(saved)
        const merged = { logo: '', logoImg: '', judul: 'APK KUG', keterangan: '', ...b }
        setBranding(merged)
        setEditLogoImg(merged.logoImg || ''); setEditJudul(merged.judul || 'APK KUG'); setEditKet(merged.keterangan || '')
      }
      const savedToko = localStorage.getItem('toko_terpilih')
      if (savedToko) setTokoId(savedToko)
    } catch {}
    cekUser()
  }, [])

  useEffect(() => {
    const judul = branding.judul || 'APK KUG'
    updateFavicon(branding.logoImg, judul)
    const t1 = setTimeout(() => updateFavicon(branding.logoImg, judul), 100)
    const t2 = setTimeout(() => updateFavicon(branding.logoImg, judul), 500)
    return () => { clearTimeout(t1); clearTimeout(t2) }
  }, [branding])

  useEffect(() => { if (tokoId) loadMemoDue() }, [tokoId])

  async function loadMemoDue() {
    const { data } = await supabase.from('memos').select('jatuh_tempo').eq('toko_id', Number(tokoId))
    setMemoDue((data || []).map((m: any) => m.jatuh_tempo).filter(Boolean))
  }

  // === FIX AKSES: selalu ambil user dari app_users, bukan dari auth ===
  async function fetchAppUser(saved: any) {
    if (!saved) return null
    try {
      // 1. Coba pake id dulu
      if (saved.id) {
        const { data } = await supabase.from('app_users').select('*').eq('id', saved.id).single()
        if (data) { try { localStorage.setItem('user', JSON.stringify(data)) } catch {}; return data }
      }
      // 2. Coba pake email persis
      if (saved.email) {
        const { data } = await supabase.from('app_users').select('*').eq('email', saved.email).single()
        if (data) { try { localStorage.setItem('user', JSON.stringify(data)) } catch {}; return data }
      }
      // 3. Coba pake nama persis
      if (saved.nama) {
        const { data } = await supabase.from('app_users').select('*').eq('nama', saved.nama).single()
        if (data) { try { localStorage.setItem('user', JSON.stringify(data)) } catch {}; return data }
      }
      // 4. Fallback ilike (soalnya login kadang pake huruf besar/kecil beda)
      if (saved.email) {
        const { data } = await supabase.from('app_users').select('*').ilike('email', saved.email).single()
        if (data) { try { localStorage.setItem('user', JSON.stringify(data)) } catch {}; return data }
      }
      if (saved.nama) {
        const { data } = await supabase.from('app_users').select('*').ilike('nama', saved.nama).single()
        if (data) { try { localStorage.setItem('user', JSON.stringify(data)) } catch {}; return data }
      }
    } catch (e) { console.log('fetchAppUser error', e) }
    return saved
  }
  async function refreshUserFromDB(saved: any) { return fetchAppUser(saved) }

  async function cekUser() {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('user') : null
      if (saved) {
        const u = JSON.parse(saved)
        const fresh = await fetchAppUser(u)
        console.log('USER LOGIN:', fresh)
        setUser(fresh); loadTokos(fresh); return
      }
    } catch {}
    const { data } = await supabase.auth.getUser()
    if (data?.user) {
      const fresh = await fetchAppUser(data.user)
      console.log('USER LOGIN (dari auth):', fresh)
      setUser(fresh); loadTokos(fresh)
    } else setLoadingUser(false)
  }

  async function handleLoginSuccess(u: any) {
    const fresh = await fetchAppUser(u)
    console.log('USER LOGIN:', fresh)
    if (fresh) {
      setUser(fresh)
      try { localStorage.setItem('user', JSON.stringify(fresh)) } catch {}
    } else if (u) {
      setUser(u)
      try { localStorage.setItem('user', JSON.stringify(u)) } catch {}
    }
    loadTokos(fresh || u)
  }

  async function loadTokos(userData?: any) {
    const u = userData || user
    const { data } = await supabase.from('tokos').select('*').order('nama', { ascending: true })
    let list = data || []
    console.log('TOKOS DB:', list, 'ALLOWED_TOKOS USER:', u?.allowed_tokos, 'ALLOWED_MENUS:', u?.allowed_menus)
    if (!isAdminUser(u) && u) {
      // Kalau allowed_tokos belum ke-load (undefined), jangan filter dulu biar nggak dibilang "nggak ada toko"
      if (Array.isArray(u.allowed_tokos)) {
        const boleh = u.allowed_tokos.map((x: any) => String(x))
        list = list.filter((t: any) => boleh.includes(String(t.id)))
      }
    } else if (u && isAdminUser(u)) {
      list = list.filter((t: any) => t.is_active !== false)
    }
    setTokos(list)
    try {
      const savedToko = localStorage.getItem('toko_terpilih')
      if (savedToko && list.some((t: any) => String(t.id) === String(savedToko))) setTokoId(savedToko)
      else if (list.length > 0) { setTokoId(list[0].id); try { localStorage.setItem('toko_terpilih', String(list[0].id)) } catch {} }
      else setTokoId(null)
    } catch { if (list.length > 0 && !tokoId) setTokoId(list[0].id) }
    setLoadingUser(false)
  }

  function pilihToko(id: any) {
    if (!isAdminUser(user)) {
      const boleh = (user?.allowed_tokos || []).map((x: any) => String(x))
      if (!boleh.includes(String(id))) return alert('Kamu tidak punya akses ke toko ini')
    }
    setTokoId(id)
    try { localStorage.setItem('toko_terpilih', String(id)) } catch {}
    setShowToko(false)
  }

  async function logout() {
    if (!confirm('Yakin logout?')) return
    try { localStorage.removeItem('user'); localStorage.removeItem('toko_terpilih') } catch {}
    await supabase.auth.signOut()
    setUser(null); setMenu('dashboard'); setShowProfile(false)
  }

  async function pindahMenu(next: string) {
    if (next !== 'dashboard' && next !== 'laporan' && !punyaAkses(next)) return alert('Kamu tidak punya akses ke menu ini')
    if (next === 'dashboard') await loadTokos()
    setMenu(next); setShowSidebar(false); setShowProfile(false); setShowCalendar(false); setShowCalc(false); setShowToko(false)
    if (next === 'dashboard') setDashboardKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function klikHome() {
    await loadTokos(); setMenu('dashboard'); setShowSidebar(false); setShowProfile(false); setShowCalendar(false); setShowCalc(false); setShowToko(false); setDashboardKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function klikTambahHeader() {
    if (!permsUntuk('transaksi').includes('add')) return alert('Kamu tidak punya akses Tambah Transaksi')
    if (menu === 'dashboard') window.dispatchEvent(new Event('dashboard-tambah-transaksi'))
    else pindahMenu('transaksi')
  }

  function uploadLogo(e: any) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) return alert('Pilih file gambar ya, Boss (JPG / PNG)')
    if (file.size > 2 * 1024 * 1024) return alert('Gambarnya kegedean, Boss. Max 2MB aja.')
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const max = 512; let w = img.width, h = img.height
        if (w > max || h > max) { const ratio = Math.min(max / w, max / h); w = Math.round(w * ratio); h = Math.round(h * ratio) }
        const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h
        const ctx = canvas.getContext('2d'); ctx?.drawImage(img, 0, 0, w, h)
        setEditLogoImg(canvas.toDataURL('image/png'))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file); e.target.value = ''
  }
  function hapusLogoImg() { setEditLogoImg(''); if (fileLogoRef.current) fileLogoRef.current.value = '' }

  async function simpanBranding() {
    const b = { logo: '', logoImg: editLogoImg || '', judul: editJudul.trim() || 'APK KUG', keterangan: editKet.trim() }
    setBranding(b)
    try { localStorage.setItem('app_branding', JSON.stringify(b)) } catch {}
    updateFavicon(b.logoImg, b.judul)
    try { localStorage.removeItem('user') } catch {}
    await supabase.auth.signOut()
    setUser(null); setMenu('dashboard'); setShowProfile(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function TampilLogo({ size = 64, radius = 12 }: any) {
    if (branding.logoImg) return <img src={branding.logoImg} alt="Logo" style={{ width: size, height: size, objectFit: 'contain', borderRadius: radius }} />
    return <div style={{ width: size, height: size, borderRadius: radius, background: '#eef2ff', color: '#2563eb', fontSize: size * 0.5, fontWeight: '900', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(branding.judul || 'A').slice(0, 1)}</div>
  }
  function TampilLogoEdit({ size = 64 }: any) {
    if (editLogoImg) return <img src={editLogoImg} alt="Logo" style={{ width: size, height: size, objectFit: 'contain', borderRadius: 12 }} />
    return <div style={{ width: size, height: size, borderRadius: 12, background: '#eef2ff', color: '#2563eb', fontSize: size * 0.5, fontWeight: '900', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{(editJudul || 'A').slice(0, 1)}</div>
  }

  function calcTekan(v: string) {
    if (v === 'C') { setCalcDisplay('0'); setCalcPrev(null); setCalcOp(null); setCalcBaru(true); return }
    if (v === '⌫') { setCalcDisplay(prev => prev.length <= 1 ? '0' : prev.slice(0, -1)); return }
    if (v === '.') { if (!calcDisplay.includes('.')) setCalcDisplay(calcDisplay + '.'); return }
    if (['+', '-', '×', '÷'].includes(v)) {
      const cur = parseFloat(calcDisplay.replace(/,/g, '')) || 0
      if (calcPrev !== null && calcOp && !calcBaru) { const hasil = hitung(calcPrev, cur, calcOp); setCalcPrev(hasil); setCalcDisplay(String(hasil)) }
      else setCalcPrev(cur)
      setCalcOp(v); setCalcBaru(true); return
    }
    if (v === '=') {
      if (calcPrev === null || !calcOp) return
      const cur = parseFloat(calcDisplay.replace(/,/g, '')) || 0
      const hasil = hitung(calcPrev, cur, calcOp)
      setCalcDisplay(String(hasil)); setCalcPrev(null); setCalcOp(null); setCalcBaru(true); return
    }
    if (calcBaru) { setCalcDisplay(v); setCalcBaru(false) }
    else setCalcDisplay(prev => prev === '0' ? v : prev + v)
  }
  function hitung(a: number, b: number, op: string) {
    if (op === '+') return a + b
    if (op === '-') return a - b
    if (op === '×') return a * b
    if (op === '÷') return b === 0 ? 0 : a / b
    return b
  }

  const calCells = useMemo(() => {
    const first = new Date(calBulan.y, calBulan.m, 1)
    const startDay = first.getDay()
    const daysInMonth = new Date(calBulan.y, calBulan.m + 1, 0).getDate()
    const cells: any[] = []
    for (let i = 0; i < startDay; i++) cells.push(null)
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(calBulan.y, calBulan.m, d))
    return cells
  }, [calBulan])
  const namaBulan = new Date(calBulan.y, calBulan.m, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
  const hariIniStr = new Date().toISOString().slice(0, 10)

  if (loadingUser) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontSize: 14, color: '#888' }}>Loading...</div>
  if (!user) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: '#f3f4f6' }}>
      <div style={{ width: '100%', maxWidth: 360, textAlign: 'center' }}>
        <TampilLogo size={72} />
        <h2 style={{ color: '#2563eb', margin: '8px 0 2px', textTransform: 'uppercase', lineHeight: 1.1 }}>{branding.judul}</h2>
        <p style={{ color: '#666', fontSize: 13, margin: '0 0 12px' }}>{branding.keterangan}</p>
        <Login onLogin={handleLoginSuccess} onLoginSuccess={handleLoginSuccess} />
      </div>
    </div>
  )

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', paddingBottom: 70 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: '#fff', borderBottom: '1px solid #eee', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button onClick={() => setShowSidebar(true)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>☰</button>
          <button onClick={klikHome} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: menu === 'dashboard' ? '#eef2ff' : '#fff', fontWeight: 'bold', cursor: 'pointer' }}>🏠</button>
          <button onClick={klikTambahHeader} title="Tambah Transaksi" style={{ padding: '8px 14px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontSize: 22, fontWeight: '900', lineHeight: 1, cursor: 'pointer', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' }}>+</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', position: 'relative' }}>
          <button onClick={() => { setShowToko(!showToko); setShowProfile(false); setShowCalendar(false); setShowCalc(false) }} title={toko ? (toko.nama || toko.nama_toko || toko.name) : 'Pilih Toko'} style={{ padding: '8px 10px', borderRadius: 8, border: showToko ? '2px solid #2563eb' : '1px solid #ddd', background: showToko ? '#eef2ff' : '#fff', fontSize: 18, cursor: 'pointer' }}>🏪</button>
          {showToko && (
            <div style={{ position: 'absolute', top: 44, right: 0, width: 240, background: '#fff', borderRadius: 12, padding: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', border: '1px solid #eee', zIndex: 60 }}>
              <div style={{ fontSize: 12, fontWeight: 'bold', color: '#888', padding: '4px 8px' }}>PILIH TOKO</div>
              {tokos.length === 0 && <div style={{ padding: '8px', fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
              {tokos.map((t: any) => {
                const aktif = String(t.id) === String(tokoId)
                return <button key={t.id} onClick={() => pilihToko(t.id)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 8px', borderRadius: 8, border: 'none', background: aktif ? '#eef2ff' : '#fff', color: aktif ? '#2563eb' : '#000', fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'left', cursor: 'pointer' }}><span>{t.nama || t.nama_toko || t.name}</span>{aktif && <span>✓</span>}</button>
              })}
              {punyaAkses('toko') && <button onClick={() => { pindahMenu('toko'); setShowToko(false) }} style={{ width: '100%', padding: '10px 8px', borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer', marginTop: 6 }}>⚙️ Kelola Toko</button>}
            </div>
          )}
          <button onClick={() => { setShowCalendar(true); setShowCalc(false); setShowProfile(false); setShowToko(false) }} title="Kalender" style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontSize: 18, cursor: 'pointer' }}>📅</button>
          <button onClick={() => { setShowCalc(true); setShowCalendar(false); setShowProfile(false); setShowToko(false) }} title="Kalkulator" style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontSize: 18, cursor: 'pointer' }}>🧮</button>
          <button onClick={() => { setShowProfile(true); setShowCalendar(false); setShowCalc(false); setShowToko(false) }} title="Profile" style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#eef2ff', fontSize: 18, cursor: 'pointer' }}>👤</button>
        </div>
      </header>
      {showToko && <div onClick={() => setShowToko(false)} style={{ position: 'fixed', inset: 0, zIndex: 40 }} />}

      {showProfile && (
        <div onClick={() => setShowProfile(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: 60, right: 12, width: 320, maxWidth: 'calc(100vw - 24px)', background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', maxHeight: 'calc(100vh - 80px)', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>Profile</b><button onClick={() => setShowProfile(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button></div>
            <div style={{ textAlign: 'center', margin: '12px 0' }}><TampilLogoEdit size={64} /><div style={{ fontWeight: 'bold', textTransform: 'uppercase', marginTop: 4 }}>{user?.nama || user?.username || user?.name || user?.email || 'ADMIN'}</div><div style={{ fontSize: 12, color: '#888' }}>{user?.email || ''}</div></div>
            <b style={{ fontSize: 13 }}>Tampilan Login</b>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Logo Gambar (upload)</label>
            <input ref={fileLogoRef} type="file" accept="image/*" onChange={uploadLogo} style={{ display: 'none' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button onClick={() => fileLogoRef.current?.click()} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px dashed #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer' }}>📷 {editLogoImg ? 'Ganti Gambar Logo' : 'Upload Gambar Logo'}</button>
              {editLogoImg && <button onClick={hapusLogoImg} style={{ padding: 10, borderRadius: 8, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕ Hapus Gambar</button>}
            </div>
            <div style={{ fontSize: 11, color: '#888', marginTop: 4 }}>JPG / PNG, max 2MB.</div>
            <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', marginTop: 8 }}>Judul Logo</label>
            <input value={editJudul} onChange={e => setEditJudul(e.target.value)} placeholder="APK KUG" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
            <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Keterangan di bawahnya</label>
            <textarea value={editKet} onChange={e => setEditKet(e.target.value)} placeholder="Kelola keuangan dengan gampang" rows={2} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '4px 0', boxSizing: 'border-box', fontSize: 14 }} />
            <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 10, textAlign: 'center', marginTop: 8 }}><TampilLogoEdit size={48} /><div style={{ fontWeight: 'bold', textTransform: 'uppercase', color: '#2563eb' }}>{editJudul}</div><div style={{ fontSize: 12, color: '#666' }}>{editKet}</div><div style={{ fontSize: 11, color: '#888' }}>↑ Preview di layar login</div></div>
            <button onClick={simpanBranding} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>Simpan Tampilan Login</button>
            <button onClick={logout} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>🚪 Logout</button>
          </div>
        </div>
      )}

      {showCalendar && (
        <div onClick={() => setShowCalendar(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: 60, right: 12, width: 320, maxWidth: 'calc(100vw - 24px)', background: '#fff', borderRadius: 12, padding: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b>📅 Kalender</b><button onClick={() => setShowCalendar(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button></div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
              <button onClick={() => setCalBulan(prev => prev.m === 0 ? { y: prev.y - 1, m: 11 } : { y: prev.y, m: prev.m - 1 })} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>‹</button>
              <b style={{ textTransform: 'capitalize' }}>{namaBulan}</b>
              <button onClick={() => setCalBulan(prev => prev.m === 11 ? { y: prev.y + 1, m: 0 } : { y: prev.y, m: prev.m + 1 })} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>›</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginTop: 10, textAlign: 'center', fontSize: 11, fontWeight: 'bold', color: '#888' }}>{['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(h => <div key={h}>{h}</div>)}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, marginTop: 4 }}>
              {calCells.map((d, i) => {
                if (!d) return <div key={i} />
                const key = d.toISOString().slice(0, 10)
                const isToday = key === hariIniStr
                const isSelected = key === calTanggal
                const adaJatuhTempo = memoDue.includes(key)
                return <button key={i} onClick={() => setCalTanggal(key)} style={{ padding: '8px 0', borderRadius: 8, border: 'none', background: isSelected ? '#2563eb' : isToday ? '#fef9c3' : '#f3f4f6', color: isSelected ? '#fff' : '#000', fontWeight: isToday || isSelected ? 'bold' : 'normal', cursor: 'pointer', position: 'relative' }}>{d.getDate()}{adaJatuhTempo && <span style={{ position: 'absolute', bottom: 2, left: '50%', transform: 'translateX(-50%)', width: 6, height: 6, borderRadius: '50%', background: '#dc2626' }} />}</button>
              })}
            </div>
            <div style={{ fontSize: 12, color: '#666', marginTop: 10 }}>Dipilih: <b>{new Date(calTanggal + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b></div>
            <div style={{ fontSize: 11, color: '#888' }}>🔴 = Ada memo jatuh tempo di tanggal itu</div>
            <button onClick={() => { setShowCalendar(false); pindahMenu('memo') }} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>Lihat Memo</button>
          </div>
        </div>
      )}

      {showCalc && (
        <div onClick={() => setShowCalc(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{ position: 'absolute', top: 60, right: 12, width: 300, maxWidth: 'calc(100vw - 24px)', background: '#ffffff', borderRadius: 16, padding: 16, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', border: '1px solid #e5e7eb' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><b style={{ color: '#111827' }}>🧮 Kalkulator</b><button onClick={() => setShowCalc(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button></div>
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '16px 12px', textAlign: 'right', fontSize: 32, fontWeight: '900', color: '#111827', marginTop: 12, overflow: 'hidden', minHeight: 48 }}>{Number(calcDisplay).toLocaleString('id-ID', { maximumFractionDigits: 10 })}</div>
            {calcOp && <div style={{ textAlign: 'right', fontSize: 13, color: '#64748b', marginTop: 4 }}>{calcPrev} {calcOp}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 12 }}>
              {['C', '⌫', '÷', '×', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '=', '0', '00', '.', '='].map((b, idx) => {
                const isOp = ['÷', '×', '-', '+'].includes(b); const isEq = b === '='; const isClear = b === 'C'
                return <button key={idx} onClick={() => calcTekan(b)} style={{ padding: 14, borderRadius: 12, border: '1px solid #e2e8f0', background: isClear ? '#fee2e2' : isEq ? '#2563eb' : isOp ? '#dbeafe' : '#ffffff', color: isEq ? '#fff' : isOp ? '#1d4ed8' : isClear ? '#991b1b' : '#111827', fontSize: 18, fontWeight: 'bold', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>{b}</button>
              })}
            </div>
          </div>
        </div>
      )}

      {showSidebar && (
        <div onClick={() => setShowSidebar(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 260, height: '100%', background: '#fff', padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}><b style={{ color: '#2563eb' }}>Menu</b><button onClick={() => setShowSidebar(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => pindahMenu('dashboard')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'dashboard' ? '#2563eb' : '#f3f4f6', color: menu === 'dashboard' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏠 Dashboard</button>
              {punyaAkses('transaksi') && <button onClick={() => pindahMenu('transaksi')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'transaksi' ? '#2563eb' : '#f3f4f6', color: menu === 'transaksi' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>💸 Transaksi</button>}
              {punyaAkses('memo') && <button onClick={() => pindahMenu('memo')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'memo' ? '#2563eb' : '#f3f4f6', color: menu === 'memo' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📝 Memo</button>}
              {punyaAkses('akun') && <button onClick={() => pindahMenu('akun')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'akun' ? '#2563eb' : '#f3f4f6', color: menu === 'akun' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏦 Akun</button>}
              {punyaAkses('kategori') && <button onClick={() => pindahMenu('kategori')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'kategori' ? '#2563eb' : '#f3f4f6', color: menu === 'kategori' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📂 Kategori</button>}
              <button onClick={() => pindahMenu('laporan')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'laporan' ? '#2563eb' : '#f3f4f6', color: menu === 'laporan' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📊 Laporan</button>
              {punyaAkses('toko') && <button onClick={() => pindahMenu('toko')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'toko' ? '#2563eb' : '#f3f4f6', color: menu === 'toko' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏪 Toko</button>}
              {punyaAkses('kelolauser') && <button onClick={() => pindahMenu('kelolauser')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'kelolauser' ? '#2563eb' : '#f3f4f6', color: menu === 'kelolauser' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>👥 User</button>}
              <button onClick={logout} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer', marginTop: 16 }}>🚪 Logout</button>
            </div>
          </div>
        </div>
      )}

      {menu === 'dashboard' && <Dashboard key={dashboardKey} user={user} tokoId={tokoId} toko={toko} onMenu={pindahMenu} visibleMenus={visibleMenus} perms={permsUntuk} />}
      {menu === 'transaksi' && <Transaksi user={user} tokoId={tokoId} toko={toko} perms={permsUntuk('transaksi')} />}
      {menu === 'memo' && <Memo user={user} tokoId={tokoId} toko={toko} perms={permsUntuk('memo')} />}
      {menu === 'akun' && <Akun user={user} tokoId={tokoId} toko={toko} perms={permsUntuk('akun')} />}
      {menu === 'kategori' && <Kategori user={user} tokoId={tokoId} toko={toko} perms={permsUntuk('kategori')} />}
      {menu === 'laporan' && <LaporanInline tokoId={tokoId} toko={toko} />}
      {menu === 'toko' && <KelolaToko user={user} tokoId={tokoId} toko={toko} onPilihToko={pilihToko} onTokoChanged={loadTokos} />}
      {menu === 'kelolauser' && <KelolaUser user={user} tokoId={tokoId} toko={toko} />}

      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', background: '#fff', borderTop: '1px solid #eee', zIndex: 50 }}>
        {punyaAkses('transaksi') && <button onClick={() => pindahMenu('transaksi')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'transaksi' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>💸<br />Transaksi</button>}
        {punyaAkses('memo') && <button onClick={() => pindahMenu('memo')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'memo' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>📝<br />Memo</button>}
        {punyaAkses('akun') && <button onClick={() => pindahMenu('akun')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'akun' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>🏦<br />Akun</button>}
        {punyaAkses('kategori') && <button onClick={() => pindahMenu('kategori')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'kategori' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>📂<br />Kategori</button>}
        <button onClick={() => pindahMenu('laporan')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'laporan' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>📊<br />Laporan</button>
      </div>
    </div>
  )
}

function LaporanInline({ tokoId, toko }: any) {
  const [trx, setTrx] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const tokoIdNum = tokoId ? Number(tokoId) : null
  useEffect(() => {
    async function load() {
      if (!tokoIdNum) { setTrx([]); setLoading(false); return }
      setLoading(true)
      const { data: akuns } = await supabase.from('akuns').select('id').eq('toko_id', tokoIdNum)
      const ids = (akuns || []).map((a: any) => a.id)
      if (ids.length === 0) { setTrx([]); setLoading(false); return }
      const { data } = await supabase.from('transaksis').select('*').in('akun_id', ids).order('tanggal', { ascending: false })
      setTrx(data || []); setLoading(false)
    }
    load()
  }, [tokoId])
  function nilai(t: any) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  const masuk = trx.filter(t => String(t.jenis).toLowerCase() === 'masuk').reduce((s, t) => s + nilai(t), 0)
  const keluar = trx.filter(t => String(t.jenis).toLowerCase() === 'keluar').reduce((s, t) => s + nilai(t), 0)
  const fmt = (n: number) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <b style={{ color: '#2563eb', fontSize: 16 }}>Laporan {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <div style={{ flex: 1, background: '#dcfce7', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Masuk</div><b>{fmt(masuk)}</b></div>
        <div style={{ flex: 1, background: '#fee2e2', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Keluar</div><b>{fmt(keluar)}</b></div>
        <div style={{ flex: 1, background: '#fef9c3', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Selisih</div><b>{fmt(masuk - keluar)}</b></div>
      </div>
      {loading && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
      {!loading && trx.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 12 }}>Belum ada transaksi.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {trx.map((t: any) => (
          <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between' }}>
            <div><b>{t.keterangan || '-'}</b><div style={{ fontSize: 11, color: '#888' }}>{t.tanggal}</div></div>
            <b style={{ color: String(t.jenis).toLowerCase() === 'masuk' ? '#16a34a' : '#dc2626' }}>{String(t.jenis).toLowerCase() === 'masuk' ? '+' : '-'} {fmt(nilai(t))}</b>
          </div>
        ))}
      </div>
    </div>
  )
}
