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

function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}
function kapital(s) { return String(s || '').toUpperCase() }
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
function labelToko(t) {
  return kodeTokoOf(t) + ' - ' + kapital(t.nama || t.nama_toko || t.name || `Toko ${t.id}`)
}
const BRANDING_DEFAULT = { logo: '', logoImg: '', judul: 'FINANCE', keterangan: 'Aplikasi Management Keuangan' }
function migrasiBranding(b) {
  const hasil = { ...BRANDING_DEFAULT, ...(b || {}) }
  if (hasil.judul === 'APK KUG' || !hasil.judul) hasil.judul = 'FINANCE'
  if (hasil.keterangan === 'Kelola keuangan dengan gampang' || !hasil.keterangan) hasil.keterangan = 'Aplikasi Management Keuangan'
  return hasil
}

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [tokos, setTokos] = useState<any[]>([])
  const [tokoId, setTokoId] = useState<any>(null)
  const [menu, setMenu] = useState(() => {
    try { return localStorage.getItem('menu_terpilih') || 'dashboard' } catch { return 'dashboard' }
  })
  const [showSidebar, setShowSidebar] = useState(false)
  const [showProfile, setShowProfile] = useState(false)
  const [showCalendar, setShowCalendar] = useState(false)
  const [showCalc, setShowCalc] = useState(false)
  const [showToko, setShowToko] = useState(false)
  const [dashboardKey, setDashboardKey] = useState(0)
  const [showExitConfirm, setShowExitConfirm] = useState(false)
  const [transaksiKey, setTransaksiKey] = useState(0)
  const menuRef = useRef(menu)
  menuRef.current = menu
  const [branding, setBranding] = useState(BRANDING_DEFAULT)
  const fileLogoRef = useRef<any>(null)
  const [calBulan, setCalBulan] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [calTanggal, setCalTanggal] = useState(() => new Date().toISOString().slice(0, 10))
  const [memoDue, setMemoDue] = useState<string[]>([])
  const [calcDisplay, setCalcDisplay] = useState('0')
  const [calcPrev, setCalcPrev] = useState<number | null>(null)
  const [calcOp, setCalcOp] = useState<string | null>(null)
  const [calcBaru, setCalcBaru] = useState(true)

  // BARU: Ganti Password Sendiri + Pemakaian MB di Profile
  const [showGantiPass, setShowGantiPass] = useState(false)
  const [passLama, setPassLama] = useState('')
  const [passBaru, setPassBaru] = useState('')
  const [passBaru2, setPassBaru2] = useState('')
  const [lagiGantiPass, setLagiGantiPass] = useState(false)
  const [pemakaianProfileMB, setPemakaianProfileMB] = useState(0)
  const [limitProfileMB, setLimitProfileMB] = useState<any>(null)
  const pemakaianProfilePenuh = limitProfileMB != null && pemakaianProfileMB >= limitProfileMB

  const toko = tokos.find(t => String(t.id) === String(tokoId)) || null

  function isAdminUser(u: any) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)

  const allowedMenus = normalizeMenus(user?.allowed_menus)
  function punyaAkses(menuId: string) {
    if (isAdmin) return true
    return !!allowedMenus[menuId]
  }
  function menuBisaUbah(menuId: string) {
    if (isAdmin) return true
    const perms = allowedMenus[menuId] || []
    return perms.includes('add') || perms.includes('edit') || perms.includes('delete')
  }
  const isReadOnly = !isAdmin && !menuBisaUbah('transaksi')
  const allowedTokos = (user?.allowed_tokos || []).map((x: any) => String(x))
  const tokosTerlihat = isAdmin ? tokos : tokos.filter((t: any) => allowedTokos.includes(String(t.id)))
  function bolehAksesTokoId(id: any) {
    if (isAdmin) return true
    return allowedTokos.includes(String(id))
  }
  function blokKalauReadOnly() {
    if (isReadOnly) { alert('Akun Anda hanya dapat melihat saja. Anda tidak dapat menambah / mengubah / menghapus. Silakan hubungi admin apabila ingin diubah.'); return true }
    return false
  }

  function updateFavicon(logoImg: string, judul: string) {
    document.title = judul || 'FINANCE'
    document.querySelectorAll("link[rel~='icon'], link[rel='apple-touch-icon'], link[rel='shortcut icon']").forEach(el => el.remove())
    if (!logoImg) return
    const link = document.createElement('link')
    link.rel = 'icon'
    link.type = 'image/png'
    link.href = logoImg.startsWith('data:') ? logoImg : `${logoImg}?v=${Date.now()}`
    document.head.appendChild(link)
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem('app_branding')
      if (saved) {
        const b = JSON.parse(saved)
        const merged = migrasiBranding(b)
        try { localStorage.setItem('app_branding', JSON.stringify(merged)) } catch {}
        setBranding(merged)
        updateFavicon(merged.logoImg || '', merged.judul || 'FINANCE')
      } else {
        try { localStorage.setItem('app_branding', JSON.stringify(BRANDING_DEFAULT)) } catch {}
        setBranding(BRANDING_DEFAULT)
        document.title = 'FINANCE'
      }
    } catch { document.title = 'FINANCE' }
  }, [])

  useEffect(() => {
    function onBrandingUpdated() {
      try {
        const saved = localStorage.getItem('app_branding')
        if (saved) {
          const b = JSON.parse(saved)
          const merged = migrasiBranding(b)
          setBranding(merged)
          updateFavicon(merged.logoImg || '', merged.judul || 'FINANCE')
        }
      } catch {}
    }
    window.addEventListener('branding-updated', onBrandingUpdated)
    return () => window.removeEventListener('branding-updated', onBrandingUpdated)
  }, [])

  async function ambilProfilFresh(u: any) {
    if (!u) return u
    try {
      const { data } = await supabase.from('app_users').select('*').eq('id', u.id).maybeSingle()
      if (!data) return u
      const akses = data.allowed_tokos || data.toko_ids || []
      const listAkses = Array.isArray(akses) ? akses : (typeof akses === 'string' ? (() => { try { return JSON.parse(akses) } catch { return [akses] } })() : [])
      const merged = {
        ...u,
        ...data,
        allowed_tokos: listAkses,
        allowed_menus: data.allowed_menus || u.allowed_menus || {},
        max_tokos: data.max_tokos ?? data.limit_toko ?? u.max_tokos ?? null,
        max_users: data.max_users ?? data.limit_user ?? u.max_users ?? null,
      }
      try { localStorage.setItem('user', JSON.stringify(merged)) } catch {}
      return merged
    } catch { return u }
  }

  async function loadTokos() {
    const { data } = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (data) setTokos(data)
  }

  useEffect(() => {
    async function init() {
      try {
        const saved = localStorage.getItem('user')
        if (saved) {
          const u = JSON.parse(saved)
          const fresh = await ambilProfilFresh(u)
          setUser(fresh)
          if (fresh.toko_login_id) setTokoId(fresh.toko_login_id)
          else if (localStorage.getItem('toko_terpilih')) setTokoId(localStorage.getItem('toko_terpilih'))
        }
      } catch {}
      setLoadingUser(false)
      loadTokos()
    }
    init()
  }, [])

  useEffect(() => {
    if (!user?.id) return
    let stop = false
    async function cekSesi() {
      try {
        const { data } = await supabase.from('app_users').select('session_token').eq('id', user.id).maybeSingle()
        if (stop || !data) return
        let tokenLokal = null
        try { tokenLokal = JSON.parse(localStorage.getItem('user') || '{}')?.session_token } catch {}
        if (data.session_token && tokenLokal && data.session_token !== tokenLokal) {
          alert('Akun Anda login di device lain. Anda akan logout dari device ini.')
          try { localStorage.removeItem('user'); localStorage.removeItem('toko_terpilih') } catch {}
          setUser(null)
        }
      } catch {}
    }
    cekSesi()
    const timer = setInterval(cekSesi, 10000)
    return () => { stop = true; clearInterval(timer) }
  }, [user?.id])

  // BARU: Hitung Pemakaian MB untuk Profile - hanya toko yang sedang dipakai
  async function hitungPemakaianProfile() {
    try {
      if (!tokoId) { setPemakaianProfileMB(0); setLimitProfileMB(null); return }
      const t = tokos.find(x => String(x.id) === String(tokoId))
      setLimitProfileMB(t?.max_storage_mb ?? t?.limit_mb ?? null)
      let totalByte = 0
      for (const [jamak, tunggal] of [['transaksis', 'transaksi'], ['memos', 'memo'], ['akuns', 'akun'], ['kategoris', 'kategori']]) {
        let res = await supabase.from(jamak).select('*').eq('toko_id', tokoId)
        if (res.error && tunggal) res = await supabase.from(tunggal).select('*').eq('toko_id', tokoId)
        if (!res.error && res.data) res.data.forEach((row: any) => { totalByte += JSON.stringify(row).length })
      }
      setPemakaianProfileMB(Math.round((totalByte / (1024 * 1024)) * 10) / 10)
    } catch {}
  }
  useEffect(() => { if (tokoId) hitungPemakaianProfile() }, [tokoId])

  // BARU: Ganti Password Sendiri
  async function gantiPasswordSendiri() {
    if (!passLama.trim()) return alert('Password Lama belum diisi')
    if (!passBaru.trim()) return alert('Password Baru belum diisi')
    if (passBaru.trim().length < 4) return alert('Password Baru minimal 4 karakter')
    if (passBaru.trim() !== passBaru2.trim()) return alert('Ulangi Password Baru tidak sama dengan Password Baru')
    if (passBaru.trim() === passLama.trim()) return alert('Password Baru harus beda dengan Password Lama')
    setLagiGantiPass(true)
    try {
      const { data: dataUser, error: errAmbil } = await supabase.from('app_users').select('password,pass,kata_sandi').eq('id', user.id).maybeSingle()
      if (errAmbil) throw new Error(errAmbil.message)
      const passBenar = dataUser?.password ?? dataUser?.pass ?? dataUser?.kata_sandi ?? ''
      if (String(passBenar) !== String(passLama.trim())) { alert('Password Lama salah. Coba lagi.'); setLagiGantiPass(false); return }
      const { error: errUpdate } = await supabase.from('app_users').update({ password: passBaru.trim(), pass: passBaru.trim() }).eq('id', user.id)
      if (errUpdate) throw new Error(errUpdate.message)
      try {
        const ingat = JSON.parse(localStorage.getItem('login_remember') || 'null')
        if (ingat) { ingat.password = passBaru.trim(); localStorage.setItem('login_remember', JSON.stringify(ingat)) }
      } catch {}
      alert('Password berhasil diganti. Silakan login lagi dengan password baru kalau logout.')
      setShowGantiPass(false)
      setPassLama(''); setPassBaru(''); setPassBaru2('')
    } catch (err: any) { alert('Gagal ganti password: ' + (err.message || err)) }
    setLagiGantiPass(false)
  }

  const allowExitRef = useRef(false)
  useEffect(() => {
    function onBeforeUnload(e: any) {
      if (allowExitRef.current) return
      if (user && menuRef.current !== 'dashboard') {
        e.preventDefault()
        e.returnValue = ''
        return ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [user, menu])

  // ===== PERINGATAN BACK HP — AKTIF SEJAK AWAL DASHBOARD, TERMASUK SETELAH REFRESH =====
  useEffect(() => {
    if (!user) return
    function kunciBack() { try { window.history.pushState({ apkKug: 2 }, '') } catch {} }
    kunciBack()
    const t = setTimeout(kunciBack, 300)
    window.addEventListener('load', kunciBack)
    window.addEventListener('focus', kunciBack)
    function tahanBack() {
      if (allowExitRef.current) return
      setShowExitConfirm(true)
      try { window.history.pushState({ apkKug: 2 }, '') } catch {}
    }
    window.addEventListener('popstate', tahanBack)
    return () => {
      clearTimeout(t)
      window.removeEventListener('load', kunciBack)
      window.removeEventListener('focus', kunciBack)
      window.removeEventListener('popstate', tahanBack)
    }
  }, [user])

  function batalKeluar() {
    setShowExitConfirm(false)
    try { window.history.pushState({ apkKug: 2 }, '') } catch {}
  }
  function yakinKeluar() {
    setShowExitConfirm(false)
    allowExitRef.current = true
    try { window.history.back(); setTimeout(() => { try { window.history.back() } catch {} }, 100) } catch {}
  }

  async function pindahMenu(next: string) {
    if (next === 'kelolauser' && !isAdmin) { alert('Hanya admin yang dapat membuka Kelola Pengguna.'); return }
    if (next !== 'dashboard' && next !== 'kelolauser' && !punyaAkses(next)) {
      alert('Anda tidak memiliki hak akses untuk menu tersebut. Hak akses diatur di Kelola Pengguna.')
      return
    }
    if (next === 'dashboard') await loadTokos()
    setMenu(next)
    try { localStorage.setItem('menu_terpilih', next) } catch {}
    setShowSidebar(false)
    setShowProfile(false)
    setShowCalendar(false)
    setShowCalc(false)
    setShowToko(false)
    if (next === 'dashboard') setDashboardKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function klikHome() {
    await loadTokos()
    setMenu('dashboard')
    try { localStorage.setItem('menu_terpilih', 'dashboard') } catch {}
    setShowSidebar(false)
    setShowProfile(false)
    setShowCalendar(false)
    setShowCalc(false)
    setShowToko(false)
    setDashboardKey(k => k + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function klikTambahHeader() {
    if (blokKalauReadOnly()) return
    if (menu === 'dashboard') {
      window.dispatchEvent(new Event('dashboard-tambah-transaksi'))
    } else {
      setMenu('dashboard')
      try { localStorage.setItem('menu_terpilih', 'dashboard') } catch {}
      setShowSidebar(false)
      setShowProfile(false)
      setShowCalendar(false)
      setShowCalc(false)
      setShowToko(false)
      setDashboardKey(k => k + 1)
      setTimeout(() => {
        window.dispatchEvent(new Event('dashboard-tambah-transaksi'))
      }, 150)
    }
  }

  function pilihToko(id: any) {
    if (!bolehAksesTokoId(id)) { alert('Anda tidak memiliki akses ke toko tersebut.'); return }
    setTokoId(id)
    try { localStorage.setItem('toko_terpilih', String(id)) } catch {}
    setShowToko(false)
    setDashboardKey(k => k + 1)
  }

  function logout() {
    try {
      localStorage.removeItem('user')
      localStorage.removeItem('toko_terpilih')
      localStorage.removeItem('menu_terpilih')
      // JANGAN hapus login_remember di sini - biar Ingat Saya tetap jalan
    } catch {}
    setUser(null)
    setMenu('dashboard')
  }

  function hitungKalender() {
    const y = calBulan.y
    const m = calBulan.m
    const pertama = new Date(y, m, 1)
    const hariPertama = pertama.getDay()
    const jumlahHari = new Date(y, m + 1, 0).getDate()
    const sel = []
    let baris: any[] = []
    for (let i = 0; i < hariPertama; i++) baris.push(null)
    for (let d = 1; d <= jumlahHari; d++) {
      baris.push(d)
      if (baris.length === 7) { sel.push(baris); baris = [] }
    }
    if (baris.length) { while (baris.length < 7) baris.push(null); sel.push(baris) }
    return sel
  }

  function tekanCalc(v: string) {
    if (v === 'C') { setCalcDisplay('0'); setCalcPrev(null); setCalcOp(null); setCalcBaru(true); return }
    if (v === '=') {
      if (calcPrev == null || !calcOp) return
      const cur = parseFloat(calcDisplay.replace(/,/g, '')) || 0
      let hasil = cur
      if (calcOp === '+') hasil = calcPrev + cur
      if (calcOp === '-') hasil = calcPrev - cur
      if (calcOp === 'x') hasil = calcPrev * cur
      if (calcOp === '÷') hasil = cur === 0 ? 0 : calcPrev / cur
      setCalcDisplay(String(hasil)); setCalcPrev(null); setCalcOp(null); setCalcBaru(true)
      return
    }
    if (['+', '-', 'x', '÷'].includes(v)) {
      setCalcPrev(parseFloat(calcDisplay.replace(/,/g, '')) || 0)
      setCalcOp(v); setCalcBaru(true); return
    }
    if (calcBaru) { setCalcDisplay(v === '.' ? '0.' : v); setCalcBaru(false) }
    else setCalcDisplay(prev => prev === '0' && v !== '.' ? v : prev + v)
  }

  if (loadingUser) return <div style={{ padding: 20, textAlign: 'center' }}>Memuat...</div>

  if (!user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', padding: 16 }}>
        <div style={{ width: '100%', maxWidth: 400 }}>
          <div style={{ textAlign: 'center', marginBottom: 16 }}>
            {branding.logoImg ? (
              <img src={branding.logoImg} alt="Logo" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: '50%', border: '3px solid #fff', boxShadow: '0 4px 16px rgba(0,0,0,0.15)', background: '#fff' }} />
            ) : (
              <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#2563eb', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, margin: '0 auto', boxShadow: '0 4px 16px rgba(37,99,235,0.35)', border: '3px solid #fff' }}>👤</div>
            )}
            <div style={{ fontWeight: '900', fontSize: 22, color: '#2563eb', textTransform: 'uppercase', letterSpacing: 2, marginTop: 10 }}>
              {branding.judul || 'FINANCE'}
            </div>
            <div style={{ fontSize: 13, color: '#666', marginTop: 2 }}>
              {branding.keterangan || 'Aplikasi Management Keuangan'}
            </div>
          </div>
          <Login onLogin={async (u: any) => { const fresh = await ambilProfilFresh(u); setUser(fresh); if (fresh.toko_login_id) setTokoId(fresh.toko_login_id) }} onLoginSuccess={async (u: any) => { const fresh = await ambilProfilFresh(u); setUser(fresh) }} />
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 40, background: '#fff', borderBottom: '1px solid #eee', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
        <button onClick={() => setShowSidebar(true)} title="Menu" style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer', fontSize: 16, flexShrink: 0 }}>☰</button>
        <button onClick={klikHome} title="Dashboard" style={{ width: 36, height: 36, borderRadius: 8, border: 'none', background: menu === 'dashboard' ? '#2563eb' : '#f3f4f6', fontSize: 18, cursor: 'pointer', flexShrink: 0 }}>📊</button>
        {menuBisaUbah('transaksi') && <button onClick={klikTambahHeader} title="Tambah Transaksi" style={{ width: 40, height: 40, borderRadius: '50%', border: 'none', background: '#2563eb', color: '#fff', fontSize: 26, fontWeight: '900', lineHeight: 1, cursor: 'pointer', boxShadow: '0 2px 8px rgba(37,99,235,0.4)', flexShrink: 0 }}>+</button>}
        <div style={{ flex: 1 }} />
        <button onClick={() => { setShowCalc(true); setShowCalendar(false); setShowProfile(false); setShowToko(false) }} title="Kalkulator" style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontSize: 18, cursor: 'pointer', flexShrink: 0 }}>🧮</button>
        <button onClick={() => { setShowCalendar(true); setShowCalc(false); setShowProfile(false); setShowToko(false) }} title="Kalender" style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontSize: 18, cursor: 'pointer', flexShrink: 0 }}>📅</button>
        <button onClick={() => { setShowToko(!showToko); setShowProfile(false); setShowCalendar(false); setShowCalc(false) }} title={toko ? labelToko(toko) : 'Pilih Toko'} style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #ddd', background: showToko ? '#eef2ff' : '#fff', cursor: 'pointer', fontSize: 18, flexShrink: 0 }}>🏪</button>
        <button onClick={() => { setShowProfile(!showProfile); setShowGantiPass(false); setShowToko(false); setShowCalendar(false); setShowCalc(false) }} title="Profil" style={{ width: 36, height: 36, borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontSize: 18, cursor: 'pointer', flexShrink: 0 }}>👤</button>
      </div>

      {showToko && (
        <div style={{ position: 'fixed', top: 56, right: 12, width: 240, background: '#fff', borderRadius: 12, padding: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', border: '1px solid #eee', zIndex: 60 }}>
          <div style={{ fontSize: 12, fontWeight: 'bold', color: '#888', padding: '4px 8px' }}>PILIH TOKO</div>
          {tokosTerlihat.length === 0 && <div style={{ padding: '8px', fontSize: 13, color: '#888' }}>Belum ada toko.</div>}
          {tokosTerlihat.map((t: any) => {
            const aktif = String(t.id) === String(tokoId)
            return (
              <button key={t.id} onClick={() => pilihToko(t.id)} style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 8px', borderRadius: 8, border: 'none', background: aktif ? '#eef2ff' : '#fff', color: aktif ? '#2563eb' : '#000', fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'left', cursor: 'pointer' }}>
                <span>{labelToko(t)}</span>
                {aktif && <span>✓</span>}
              </button>
            )
          })}
          {punyaAkses('toko') && <button onClick={() => { pindahMenu('toko'); setShowToko(false) }} style={{ width: '100%', padding: '10px 8px', borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer', marginTop: 6 }}>⚙️ Kelola Toko</button>}
        </div>
      )}

      {showProfile && (
        <div style={{ position: 'fixed', top: 56, right: 12, width: 280, background: '#fff', borderRadius: 12, padding: 12, boxShadow: '0 8px 24px rgba(0,0,0,0.2)', border: '1px solid #eee', zIndex: 60 }}>
          <b style={{ textTransform: 'uppercase' }}>{String(user.nama || user.email || '').toUpperCase()}</b>
          <div style={{ fontSize: 12, color: '#888' }}>Toko: {toko ? labelToko(toko) : '-'}</div>
          <div style={{ fontSize: 12, color: '#888' }}>Akses Menu: {isAdmin ? 'ADMIN - Semua Menu' : (Object.keys(allowedMenus).join(', ') || 'Tidak ada')}</div>

          <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, padding: 10, marginTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ fontSize: 12 }}>💾 Pemakaian Data Toko</b>
              <button onClick={hitungPemakaianProfile} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 14 }} title="Refresh">↻</button>
            </div>
            <div style={{ fontSize: 13, fontWeight: '900', marginTop: 4, color: pemakaianProfilePenuh ? '#dc2626' : '#111' }}>
              {pemakaianProfileMB.toFixed(1)} MB {limitProfileMB != null ? `/ ${limitProfileMB} MB` : '/ ∞ (Tanpa Batas)'}
            </div>
            {limitProfileMB != null ? (
              <>
                <div style={{ height: 6, background: '#dbeafe', borderRadius: 99, overflow: 'hidden', marginTop: 6 }}>
                  <div style={{ width: Math.min(100, Math.round((pemakaianProfileMB / limitProfileMB) * 100)) + '%', height: '100%', background: pemakaianProfilePenuh ? '#dc2626' : (pemakaianProfileMB >= limitProfileMB * 0.8 ? '#f59e0b' : '#2563eb') }} />
                </div>
                <div style={{ fontSize: 11, color: pemakaianProfilePenuh ? '#dc2626' : '#666', marginTop: 4, fontWeight: pemakaianProfilePenuh ? 'bold' : 'normal' }}>
                  {pemakaianProfilePenuh ? '⚠ Kapasitas PENUH - Hubungi Admin' : `Sisa ${(limitProfileMB - pemakaianProfileMB).toFixed(1)} MB (${Math.min(100, Math.round((pemakaianProfileMB / limitProfileMB) * 100))}%)`}
                </div>
              </>
            ) : (
              <div style={{ fontSize: 11, color: '#666', marginTop: 4 }}>Toko ini tanpa batas kapasitas.</div>
            )}
            <div style={{ fontSize: 10, color: '#888', marginTop: 4 }}>Dihitung dari Transaksi + Memo + Akun + Kategori toko ini.</div>
          </div>

          {!showGantiPass && (
            <button onClick={() => { setShowGantiPass(true); setPassLama(''); setPassBaru(''); setPassBaru2('') }} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>🔑 Ganti Password Sendiri</button>
          )}

          {showGantiPass && (
            <div style={{ background: '#f3f4f6', borderRadius: 8, padding: 10, marginTop: 10 }}>
              <b style={{ fontSize: 13 }}>Ganti Password</b>
              <label style={{ display: 'block', fontSize: 11, fontWeight: 'bold', marginTop: 8 }}>Password Lama</label>
              <input type="password" value={passLama} onChange={e => setPassLama(e.target.value)} placeholder="" style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #ddd', marginTop: 3, boxSizing: 'border-box' }} />
              <label style={{ display: 'block', fontSize: 11, fontWeight: 'bold', marginTop: 8 }}>Password Baru</label>
              <input type="password" value={passBaru} onChange={e => setPassBaru(e.target.value)} placeholder="Minimal 4 karakter" style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #ddd', marginTop: 3, boxSizing: 'border-box' }} />
              <label style={{ display: 'block', fontSize: 11, fontWeight: 'bold', marginTop: 8 }}>Ulangi Password Baru</label>
              <input type="password" value={passBaru2} onChange={e => setPassBaru2(e.target.value)} placeholder="" style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #ddd', marginTop: 3, boxSizing: 'border-box' }} />
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                <button onClick={gantiPasswordSendiri} disabled={lagiGantiPass} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: lagiGantiPass ? '#93c5fd' : '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{lagiGantiPass ? 'Menyimpan...' : 'Simpan'}</button>
                <button onClick={() => setShowGantiPass(false)} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
              </div>
            </div>
          )}

          <button onClick={logout} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', cursor: 'pointer', marginTop: 10 }}>🚪 Logout</button>
          <button onClick={() => { setShowProfile(false); setShowGantiPass(false) }} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer', marginTop: 6 }}>Tutup</button>
        </div>
      )}

      {showSidebar && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70 }}>
          <div onClick={() => setShowSidebar(false)} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)' }} />
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 260, background: '#fff', padding: 16, display: 'flex', flexDirection: 'column', gap: 6, overflow: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b style={{ color: '#2563eb', textTransform: 'uppercase' }}>{branding.judul}</b>
              <button onClick={() => setShowSidebar(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 18 }}>✕</button>
            </div>
            <div style={{ fontSize: 12, color: '#888' }}>{String(user.nama || '').toUpperCase()} • {toko ? labelToko(toko) : 'Semua Toko'}</div>
            <button onClick={() => pindahMenu('dashboard')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'dashboard' ? '#2563eb' : '#f3f4f6', color: menu === 'dashboard' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏠 Dashboard</button>
            {punyaAkses('transaksi') && <button onClick={() => { setShowSidebar(false); klikTambahHeader() }} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#f3f4f6', color: '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>💸 Transaksi</button>}
            {punyaAkses('memo') && <button onClick={() => pindahMenu('memo')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'memo' ? '#2563eb' : '#f3f4f6', color: menu === 'memo' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📝 Memo</button>}
            {punyaAkses('akun') && <button onClick={() => pindahMenu('akun')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'akun' ? '#2563eb' : '#f3f4f6', color: menu === 'akun' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏦 Akun</button>}
            {punyaAkses('kategori') && <button onClick={() => pindahMenu('kategori')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'kategori' ? '#2563eb' : '#f3f4f6', color: menu === 'kategori' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📂 Kategori</button>}
            {punyaAkses('laporan') && <button onClick={() => pindahMenu('laporan')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'laporan' ? '#2563eb' : '#f3f4f6', color: menu === 'laporan' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📊 Laporan</button>}
            {punyaAkses('toko') && <button onClick={() => pindahMenu('toko')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'toko' ? '#2563eb' : '#f3f4f6', color: menu === 'toko' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏪 Toko</button>}
            {isAdmin && <button onClick={() => pindahMenu('kelolauser')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'kelolauser' ? '#2563eb' : '#f3f4f6', color: menu === 'kelolauser' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>👥 User</button>}
            <button onClick={logout} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer', marginTop: 16 }}>🚪 Logout</button>
          </div>
        </div>
      )}

      {showCalendar && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 16, width: '100%', maxWidth: 340 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button onClick={() => setCalBulan(p => ({ y: p.m === 0 ? p.y - 1 : p.y, m: p.m === 0 ? 11 : p.m - 1 }))} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 18 }}>‹</button>
              <b>{new Date(calBulan.y, calBulan.m, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</b>
              <button onClick={() => setCalBulan(p => ({ y: p.m === 11 ? p.y + 1 : p.y, m: p.m === 11 ? 0 : p.m + 1 }))} style={{ border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 18 }}>›</button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center', fontSize: 12, fontWeight: 'bold', color: '#888', marginTop: 8 }}>
              <span>Min</span><span>Sen</span><span>Sel</span><span>Rab</span><span>Kam</span><span>Jum</span><span>Sab</span>
            </div>
            {hitungKalender().map((baris, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center' }}>
                {baris.map((d: any, j: number) => {
                  const tgl = d ? `${calBulan.y}-${String(calBulan.m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}` : ''
                  const aktif = tgl === calTanggal
                  return <button key={j} disabled={!d} onClick={() => setCalTanggal(tgl)} style={{ padding: 8, borderRadius: 8, border: 'none', background: aktif ? '#2563eb' : 'transparent', color: aktif ? '#fff' : '#000', cursor: d ? 'pointer' : 'default' }}>{d || ''}</button>
                })}
              </div>
            ))}
            <button onClick={() => setShowCalendar(false)} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Tutup</button>
          </div>
        </div>
      )}

      {showCalc && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 16, width: '100%', maxWidth: 300 }}>
            <div style={{ textAlign: 'right', fontSize: 28, fontWeight: 'bold', padding: 10, background: '#f3f4f6', borderRadius: 8 }}>{calcDisplay}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, marginTop: 8 }}>
              {['C', '÷', 'x', '-', '7', '8', '9', '+', '4', '5', '6', '=', '1', '2', '3', '.', '0', '00', '', ''].map((b, i) => (
                <button key={i} disabled={!b} onClick={() => tekanCalc(b)} style={{ padding: 12, borderRadius: 8, border: 'none', background: b === '=' ? '#2563eb' : '#f3f4f6', color: b === '=' ? '#fff' : '#000', fontWeight: 'bold', cursor: 'pointer' }}>{b}</button>
              ))}
            </div>
            <button onClick={() => setShowCalc(false)} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Tutup</button>
          </div>
        </div>
      )}

      {showExitConfirm && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.4)', padding: 16 }}>
          <div style={{ background: '#fff', borderRadius: 12, padding: 16, width: '100%', maxWidth: 320, textAlign: 'center' }}>
            <b>Apakah Anda yakin ingin keluar?</b>
            <div style={{ fontSize: 13, color: '#666', marginTop: 6 }}>Data yang belum disimpan akan hilang.</div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button onClick={batalKeluar} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#f3f4f6', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
              <button onClick={yakinKeluar} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Keluar</button>
            </div>
          </div>
        </div>
      )}

      {menu === 'dashboard' && <Dashboard key={dashboardKey} user={user} tokoId={tokoId} toko={toko} onMenu={pindahMenu} readOnly={!menuBisaUbah('transaksi')} />}
      {menu === 'transaksi' && <Transaksi key={transaksiKey} user={user} tokoId={tokoId} toko={toko} readOnly={!menuBisaUbah('transaksi')} />}
      {menu === 'memo' && <Memo user={user} tokoId={tokoId} toko={toko} readOnly={!menuBisaUbah('memo')} />}
      {menu === 'akun' && <Akun user={user} tokoId={tokoId} toko={toko} readOnly={!menuBisaUbah('akun')} />}
      {menu === 'kategori' && <Kategori user={user} tokoId={tokoId} toko={toko} readOnly={!menuBisaUbah('kategori')} />}
      {menu === 'laporan' && <LaporanInline user={user} tokoId={tokoId} toko={toko} />}
      {menu === 'toko' && <KelolaToko user={user} tokoId={tokoId} toko={toko} onPilihToko={pilihToko} onTokoChanged={loadTokos} readOnly={!menuBisaUbah('toko')} />}
      {menu === 'kelolauser' && isAdmin && <KelolaUser user={user} tokoId={tokoId} toko={toko} />}
    </div>
  )
}

function LaporanInline({ user, tokoId, toko }: any) {
  const [trx, setTrx] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const tokoIdNum = tokoId ? Number(tokoId) : null
  useEffect(() => {
    async function load() {
      const isAdminL = String(user?.nama || '').toLowerCase() === 'admin' || String(user?.email || '').toLowerCase() === 'admin'
      const boleh = isAdminL || (user?.allowed_tokos || []).map((x: any) => String(x)).includes(String(tokoIdNum))
      if (!tokoIdNum || !boleh) { setTrx([]); setLoading(false); return }
      setLoading(true)
      const { data: akuns } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum)
      setTrx(akuns || [])
      setLoading(false)
    }
    load()
  }, [tokoId])
  if (loading) return <div style={{ padding: 16 }}>Memuat laporan...</div>
  return (
    <div style={{ padding: 16, paddingBottom: 80 }}>
      <b>Laporan — {toko ? labelToko(toko) : '-'}</b>
      <div style={{ fontSize: 13, color: '#666', marginTop: 8 }}>Jumlah data: {trx.length}</div>
      {trx.map((a: any) => (
        <div key={a.id} style={{ background: '#fff', padding: 10, borderRadius: 8, marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
          <span>{a.nama || a.name}</span>
          <b>{Number(a.saldo || 0).toLocaleString('id-ID')}</b>
        </div>
      ))}
      {trx.length === 0 && <div style={{ color: '#888', fontSize: 13, marginTop: 8 }}>Belum ada data laporan untuk toko ini.</div>}
    </div>
  )
}
