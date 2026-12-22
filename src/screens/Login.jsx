"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin, onLoginSuccess }) {
  const [kodeToko, setKodeToko] = useState('')
  const [nama, setNama] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tokoKetemu, setTokoKetemu] = useState(null)
  const [cariToko, setCariToko] = useState(false)

  // === Cari nama toko begitu kode diketik, misal 001 -> TOKO ABC ===
  useEffect(() => {
    const kode = kodeToko.trim()
    if (kode.length < 1) { setTokoKetemu(null); return }
    const t = setTimeout(() => cariNamaToko(kode), 300)
    return () => clearTimeout(t)
  }, [kodeToko])

  async function cariNamaToko(kode) {
    setCariToko(true)
    try {
      // 1. Coba cari by kolom kode_toko (kalau udah Boss tambahin di Supabase)
      const r1 = await supabase.from('tokos').select('*').eq('kode_toko', kode).maybeSingle()
      if (r1.data) { setTokoKetemu(r1.data); setCariToko(false); return }

      // 2. Kalau kolom kode_toko belum ada / belum keisi, fallback: cari by ID yang di-padding jadi 001, 002
      // Contoh: toko id 3 -> 003
      const r2 = await supabase.from('tokos').select('*').order('id', { ascending: true })
      const semua = r2.data || []
      const ketemu = semua.find((t) => {
        const dariId = String(t.id).padStart(3, '0')
        const dariKode = String(t.kode_toko || '').padStart(3, '0')
        return dariId === kode.padStart(3, '0') || dariKode === kode.padStart(3, '0')
      })
      setTokoKetemu(ketemu || null)
    } catch {
      setTokoKetemu(null)
    }
    setCariToko(false)
  }

  async function handleLogin(e) {
    if (e) e.preventDefault()
    const kode = kodeToko.trim()
    const namaBersih = nama.trim()
    if (!kode) return alert('Isi Nomor Toko dulu ya, Boss. Contoh: 001')
    if (!namaBersih) return alert('Isi Nama User dulu ya, Boss.')
    if (!password) return alert('Isi Password dulu ya, Boss.')

    setLoading(true)
    try {
      // 1. Cari tokonya dulu
      let toko = tokoKetemu
      if (!toko || String(toko.kode_toko || '').padStart(3, '0') !== kode.padStart(3, '0')) {
        await cariNamaToko(kode)
        // Ambil ulang biar fresh
        const r = await supabase.from('tokos').select('*').order('id', { ascending: true })
        const semua = r.data || []
        toko = semua.find((t) => String(t.id).padStart(3, '0') === kode.padStart(3, '0') || String(t.kode_toko || '').padStart(3, '0') === kode.padStart(3, '0'))
      }
      if (!toko) { alert('Nomor Toko ' + kode + ' nggak ketemu, Boss. Cek lagi ya.'); setLoading(false); return }

      // 2. Cari user di app_users
      const { data: userData, error: errUser } = await supabase.from('app_users').select('*').eq('nama', namaBersih).maybeSingle()
      if (errUser || !userData) { alert('User ' + namaBersih + ' nggak ketemu.'); setLoading(false); return }

      // 3. Cek password (sesuaikan sama yang Boss pake: password / pass / kata_sandi)
      const passDb = userData.password || userData.pass || userData.kata_sandi || ''
      if (String(passDb) !== String(password)) { alert('Password salah, Boss.'); setLoading(false); return }

      // 4. Cek admin boleh masuk toko manapun, user biasa HARUS punya akses ke toko ini
      const isAdmin = String(userData.nama || '').toLowerCase() === 'admin' || String(userData.email || '').toLowerCase() === 'admin'
      const akses = userData.allowed_tokos || userData.toko_ids || []
      const aksesStr = (Array.isArray(akses) ? akses : []).map((x) => String(x))
      if (!isAdmin && !aksesStr.includes(String(toko.id))) {
        alert('User ' + namaBersih + ' bukan user Toko ' + kode + ' - ' + (toko.nama || '') + ', Boss. Minta admin daftarin dulu di Kelola Toko.');
        setLoading(false)
        return
      }

      // 5. Berhasil - kirim user + toko yang dipilih ke page.tsx
      const userFinal = { ...userData, allowed_tokos: isAdmin ? aksesStr : aksesStr, toko_login_id: toko.id, toko_login_kode: kode, toko_login_nama: toko.nama }
      try { localStorage.setItem('user', JSON.stringify(userFinal)); localStorage.setItem('toko_terpilih', String(toko.id)) } catch {}
      if (onLogin) onLogin(userFinal)
      if (onLoginSuccess) onLoginSuccess(userFinal)
    } catch (err) {
      alert('Login gagal: ' + (err?.message || err))
    }
    setLoading(false)
  }

  const namaTokoPreview = tokoKetemu ? (tokoKetemu.nama || tokoKetemu.nama_toko || tokoKetemu.name) : ''

  return (
    <form onSubmit={handleLogin} style={{ background: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 4px 16px rgba(0,0,0,0.1)', textAlign: 'left' }}>
      {/* === NOMOR TOKO === */}
      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Nomor Toko</label>
      <input
        value={kodeToko}
        onChange={(e) => setKodeToko(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        inputMode="numeric"
        placeholder="001"
        style={{ width: '100%', padding: '14px 12px', borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 2px', boxSizing: 'border-box', fontSize: 20, fontWeight: '900', letterSpacing: 4, textAlign: 'center' }}
      />
      <div style={{ minHeight: 20, fontSize: 12, marginBottom: 8, textAlign: 'center' }}>
        {cariToko ? <span style={{ color: '#888' }}>Mencari toko...</span>
          : kodeToko && tokoKetemu ? <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ {kodeToko.padStart(3, '0')} - {namaTokoPreview.toUpperCase()}</span>
          : kodeToko ? <span style={{ color: '#dc2626' }}>✕ Nomor toko nggak ketemu</span>
          : <span style={{ color: '#888' }}>Contoh: 001 = TOKO ABC, 002 = TOKO XYZ</span>}
      </div>

      {/* === NAMA USER === */}
      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Nama User</label>
      <input
        value={nama}
        onChange={(e) => setNama(e.target.value)}
        placeholder="ABC"
        autoCapitalize="characters"
        style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 15, textTransform: 'uppercase' }}
      />

      {/* === PASSWORD === */}
      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Password</label>
      <div style={{ position: 'relative' }}>
        <input
          type={showPass ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••"
          style={{ width: '100%', padding: 12, paddingRight: 44, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 16px', boxSizing: 'border-box', fontSize: 15 }}
        />
        <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 6, top: 10, padding: '6px 8px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16 }}>{showPass ? '🙈' : '👁️'}</button>
      </div>

      <button type="submit" disabled={loading} style={{ width: '100%', padding: 14, borderRadius: 10, border: 'none', background: loading ? '#93c5fd' : '#2563eb', color: '#fff', fontWeight: 'bold', fontSize: 16, cursor: 'pointer' }}>
        {loading ? 'Masuk...' : 'MASUK →'}
      </button>

      <div style={{ fontSize: 11, color: '#888', textAlign: 'center', marginTop: 10 }}>
        Login pake Nomor Toko. Contoh: Toko 001, User ABC
      </div>
    </form>
  )
}
