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

  const isAdminNama = nama.trim().toLowerCase() === 'admin'

  // === Cari nama toko, KECUALI kalau 000 (admin) ===
  useEffect(() => {
    const kode = kodeToko.trim()
    if (!kode) { setTokoKetemu(null); return }
    if (kode === '000') { setTokoKetemu({ id: 'all', nama: 'SEMUA TOKO (ADMIN)' }); return }
    const t = setTimeout(() => cariNamaToko(kode), 300)
    return () => clearTimeout(t)
  }, [kodeToko])

  async function cariNamaToko(kode) {
    setCariToko(true)
    try {
      const r1 = await supabase.from('tokos').select('*').eq('kode_toko', kode).maybeSingle()
      if (r1.data) { setTokoKetemu(r1.data); setCariToko(false); return }
      const r2 = await supabase.from('tokos').select('*').order('id', { ascending: true })
      const semua = r2.data || []
      const ketemu = semua.find((t) => {
        const dariId = String(t.id).padStart(3, '0')
        const dariKode = String(t.kode_toko || '').padStart(3, '0')
        return dariId === kode.padStart(3, '0') || dariKode === kode.padStart(3, '0')
      })
      setTokoKetemu(ketemu || null)
    } catch { setTokoKetemu(null) }
    setCariToko(false)
  }

  async function handleLogin(e) {
    if (e) e.preventDefault()
    const kode = kodeToko.trim()
    const namaBersih = nama.trim()
    if (!kode) return alert('Isi Nomor Toko dulu ya, Boss. Admin isi 000, user biasa isi 001 / 002 / dst.')
    if (!namaBersih) return alert('Isi Nama User dulu ya, Boss.')
    if (!password) return alert('Isi Password dulu ya, Boss.')

    const isAdmin = namaBersih.toLowerCase() === 'admin'

    // === ADMIN: kode HARUS 000, nggak perlu cari toko ===
    if (isAdmin && kode !== '000') {
      return alert('Admin pake Nomor Toko 000 ya, Boss. 000 itu artinya SEMUA TOKO.')
    }
    // === USER BIASA: nggak boleh pake 000 ===
    if (!isAdmin && kode === '000') {
      return alert('Nomor 000 itu khusus ADMIN, Boss. User biasa isi 001 / 002 / dst sesuai tokonya.')
    }

    setLoading(true)
    try {
      let toko = null
      if (!isAdmin) {
        toko = tokoKetemu
        if (!toko || (toko.id !== 'all' && String(toko.kode_toko || '').padStart(3, '0') !== kode.padStart(3, '0') && String(toko.id).padStart(3, '0') !== kode.padStart(3, '0'))) {
          const r = await supabase.from('tokos').select('*').order('id', { ascending: true })
          const semua = r.data || []
          toko = semua.find((t) => String(t.id).padStart(3, '0') === kode.padStart(3, '0') || String(t.kode_toko || '').padStart(3, '0') === kode.padStart(3, '0'))
        }
        if (!toko) { alert('Nomor Toko ' + kode + ' nggak ketemu, Boss. Cek lagi ya.'); setLoading(false); return }
      }

      const { data: userData, error: errUser } = await supabase.from('app_users').select('*').eq('nama', namaBersih).maybeSingle()
      if (errUser || !userData) { alert('User ' + namaBersih + ' nggak ketemu.'); setLoading(false); return }

      const passDb = userData.password || userData.pass || userData.kata_sandi || ''
      if (String(passDb) !== String(password)) { alert('Password salah, Boss.'); setLoading(false); return }

      // User biasa HARUS punya akses ke toko itu. Admin bebas.
      if (!isAdmin) {
        const akses = userData.allowed_tokos || userData.toko_ids || []
        const aksesStr = (Array.isArray(akses) ? akses : []).map((x) => String(x))
        if (!aksesStr.includes(String(toko.id))) {
          alert('User ' + namaBersih + ' bukan user Toko ' + kode + ' - ' + (toko.nama || '') + ', Boss. Minta admin daftarin dulu di Kelola Toko / Kelola User.');
          setLoading(false)
          return
        }
      }

      const userFinal = {
        ...userData,
        allowed_tokos: userData.allowed_tokos || [],
        toko_login_id: isAdmin ? null : toko.id,
        toko_login_kode: kode,
        toko_login_nama: isAdmin ? 'SEMUA TOKO' : toko.nama,
      }
      try {
        localStorage.setItem('user', JSON.stringify(userFinal))
        // Admin: jangan kunci ke 1 toko, biar bisa pilih semua. User biasa: kunci ke tokonya.
        if (!isAdmin) localStorage.setItem('toko_terpilih', String(toko.id))
        else localStorage.removeItem('toko_terpilih')
      } catch {}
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
          : kodeToko === '000' ? <span style={{ color: '#2563eb', fontWeight: 'bold' }}>✓ 000 - SEMUA TOKO (ADMIN)</span>
          : kodeToko && tokoKetemu ? <span style={{ color: '#16a34a', fontWeight: 'bold' }}>✓ {kodeToko.padStart(3, '0')} - {namaTokoPreview.toUpperCase()}</span>
          : kodeToko ? <span style={{ color: '#dc2626' }}>✕ Nomor toko nggak ketemu</span>
          : <span style={{ color: '#888' }}>Admin isi 000 • User isi 001 / 002 / dst</span>}
      </div>

      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Nama User</label>
      <input
        value={nama}
        onChange={(e) => setNama(e.target.value)}
        placeholder="ADMIN / ABC"
        autoCapitalize="characters"
        style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 15, textTransform: 'uppercase' }}
      />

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
        {isAdminNama ? 'Admin: Nomor Toko isi 000 = Semua Toko' : 'Login pake Nomor Toko. Contoh: Toko 001, User ABC'}
      </div>
    </form>
  )
}
