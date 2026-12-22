"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

function kapital(s) { return String(s || '').toUpperCase() }

export default function Login({ onLogin, onLoginSuccess }) {
  const [nama, setNama] = useState('')
  const [password, setPassword] = useState('')
  const [kodeToko, setKodeToko] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tokoKetemu, setTokoKetemu] = useState(null)
  const [cariToko, setCariToko] = useState(false)
  const [ingatSaya, setIngatSaya] = useState(false)

  // isAdminNama sudah tidak dipakai lagi - keterangan bawah dihapus
  // const isAdminNama = nama.trim().toLowerCase() === 'admin'

  useEffect(() => {
    try {
      const saved = localStorage.getItem('login_remember')
      if (saved) {
        const d = JSON.parse(saved)
        if (d.ingatSaya) {
          setNama(kapital(d.nama || ''))
          setPassword(d.password || '')
          setKodeToko(d.kodeToko || '')
          setIngatSaya(true)
        }
      }
    } catch {}
  }, [])

  // BARU: Kalau Ingat Saya dicentang, setiap Nama / Kata Sandi / Kode Toko berubah, langsung simpan yang terakhir
  // Jadi: ketik WARUNG1234 -> langsung terekam, tidak perlu klik MASUK dulu, pas refresh tetap WARUNG1234
  useEffect(() => {
    if (!ingatSaya) return
    if (!nama && !password && !kodeToko) return
    try {
      localStorage.setItem('login_remember', JSON.stringify({ ingatSaya: true, nama: kapital(nama.trim()), password: password, kodeToko: kodeToko }))
    } catch {}
  }, [nama, password, kodeToko, ingatSaya])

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

  // === PERBAIKAN: Cari pengguna tidak peduli besar-kecil ===
  // ADMIN, Admin, admin semua dianggap sama.
  async function cariUser(namaCari) {
    // 1. Coba cari dengan nama (tidak peduli besar-kecil)
    const r1 = await supabase.from('app_users').select('*').ilike('nama', namaCari).maybeSingle()
    if (r1.data) return r1.data
    // 2. Coba cari dengan email (tidak peduli besar-kecil)
    const r2 = await supabase.from('app_users').select('*').ilike('email', namaCari).maybeSingle()
    if (r2.data) return r2.data
    // 3. Cadangan: ambil semua lalu bandingkan dengan huruf kecil
    const r3 = await supabase.from('app_users').select('*')
    const semua = r3.data || []
    return semua.find(u => String(u.nama || '').toLowerCase() === namaCari.toLowerCase() || String(u.email || '').toLowerCase() === namaCari.toLowerCase()) || null
  }

  async function handleLogin(e) {
    if (e) e.preventDefault()
    const kode = kodeToko.trim()
    const namaBersih = kapital(nama.trim())
    if (!namaBersih) return alert('Silakan isi Nama Pengguna terlebih dahulu.')
    if (!password) return alert('Silakan isi Kata Sandi terlebih dahulu.')
    if (!kode) return alert('Silakan isi Kode Toko terlebih dahulu. Admin isi 000, pengguna biasa isi 001 / 002 / dst.')

    const isAdmin = namaBersih.toLowerCase() === 'admin'
    if (isAdmin && kode !== '000') return alert('Admin menggunakan Kode Toko 000. Kode 000 berarti SEMUA TOKO.')
    if (!isAdmin && kode === '000') return alert('Kode 000 khusus untuk ADMIN. Pengguna biasa isi 001 / 002 / dst sesuai tokonya.')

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
        if (!toko) { alert('Kode Toko ' + kode + ' tidak ditemukan. Silakan periksa kembali.'); setLoading(false); return }
      }

      // Cari pengguna - tidak peduli besar-kecil
      const userData = await cariUser(namaBersih)
      if (!userData) { alert('Pengguna ' + namaBersih + ' tidak ditemukan.'); setLoading(false); return }

      const passDb = userData.password || userData.pass || userData.kata_sandi || ''
      if (String(passDb) !== String(password)) { alert('Kata sandi salah.'); setLoading(false); return }

      if (!isAdmin) {
        const akses = userData.allowed_tokos || userData.toko_ids || []
        const aksesStr = (Array.isArray(akses) ? akses : []).map((x) => String(x))
        if (!aksesStr.includes(String(toko.id))) {
          alert('Pengguna ' + namaBersih + ' bukan pengguna Toko ' + kode + ' - ' + kapital(toko.nama || '') + '. Silakan minta admin untuk mendaftarkan terlebih dahulu di Kelola Toko / Kelola Pengguna.');
          setLoading(false)
          return
        }
      }

      try {
        if (ingatSaya) {
          localStorage.setItem('login_remember', JSON.stringify({ ingatSaya: true, nama: namaBersih, password: password, kodeToko: kode }))
        } else {
          localStorage.removeItem('login_remember')
        }
      } catch {}

      const userFinal = {
        ...userData,
        allowed_tokos: userData.allowed_tokos || [],
        toko_login_id: isAdmin ? null : toko.id,
        toko_login_kode: kode,
        toko_login_nama: isAdmin ? 'SEMUA TOKO' : kapital(toko.nama || ''),
      }
      try {
        localStorage.setItem('user', JSON.stringify(userFinal))
        if (!isAdmin) localStorage.setItem('toko_terpilih', String(toko.id))
        else localStorage.removeItem('toko_terpilih')
      } catch {}
      if (onLogin) onLogin(userFinal)
      if (onLoginSuccess) onLoginSuccess(userFinal)
    } catch (err) {
      alert('Masuk gagal: ' + (err?.message || err))
    }
    setLoading(false)
  }

  // namaTokoPreview sudah tidak dipakai lagi - keterangan di bawah input dihapus
  // const namaTokoPreview = tokoKetemu ? kapital(tokoKetemu.nama || tokoKetemu.nama_toko || tokoKetemu.name || '') : ''

  return (
    <form onSubmit={handleLogin} style={{ background: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 4px 16px rgba(0,0,0,0.1)', textAlign: 'left' }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Nama Pengguna</label>
      <input
        value={nama}
        onChange={(e) => setNama(kapital(e.target.value))}
        placeholder="ADMIN / ABC"
        autoCapitalize="characters"
        style={{ width: '100%', padding: 12, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 15, textTransform: 'uppercase' }}
      />

      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Kata Sandi</label>
      <div style={{ position: 'relative' }}>
        <input
          type={showPass ? 'text' : 'password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••"
          style={{ width: '100%', padding: 12, paddingRight: 44, borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 15 }}
        />
        <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 6, top: 10, padding: '6px 8px', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16 }}>{showPass ? '🙈' : '👁️'}</button>
      </div>

      <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold', color: '#333' }}>Kode Toko</label>
      <input
        value={kodeToko}
        onChange={(e) => setKodeToko(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        inputMode="numeric"
        placeholder="001"
        style={{ width: '100%', padding: '14px 12px', borderRadius: 10, border: '1px solid #ddd', margin: '6px 0 12px', boxSizing: 'border-box', fontSize: 20, fontWeight: '900', letterSpacing: 4, textAlign: 'center' }}
      />
      {/* BARU: Keterangan saat input Kode Toko DIHAPUS TOTAL - Mencari toko... / ✓ 000 - SEMUA TOKO / ✓ 001 - Nama Toko / ✕ Nomor toko tidak ditemukan / Admin isi 000... */}

      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: 'bold', color: '#333', cursor: 'pointer', background: '#f0f7ff', padding: '10px 12px', borderRadius: 8, marginBottom: 12 }}>
        <input
          type="checkbox"
          checked={ingatSaya}
          onChange={e => {
            const centang = e.target.checked
            setIngatSaya(centang)
            // BARU: Kalau dimatikan, hapus simpanan. Kalau dicentang, langsung simpan yang terakhir.
            try {
              if (!centang) localStorage.removeItem('login_remember')
              else localStorage.setItem('login_remember', JSON.stringify({ ingatSaya: true, nama: kapital(nama.trim()), password: password, kodeToko: kodeToko }))
            } catch {}
          }}
          style={{ width: 18, height: 18, cursor: 'pointer' }}
        />
        Ingat Saya — Ingat Nama, Kata Sandi &amp; Kode Toko
      </label>

      <button type="submit" disabled={loading} style={{ width: '100%', padding: 14, borderRadius: 10, border: 'none', background: loading ? '#93c5fd' : '#2563eb', color: '#fff', fontWeight: 'bold', fontSize: 16, cursor: 'pointer' }}>
        {loading ? 'Masuk...' : 'MASUK →'}
      </button>

      {/* BARU: Keterangan paling bawah DIHAPUS TOTAL - Admin: Nomor Toko isi 000 = Semua Toko / Masuk menggunakan Nomor Toko... */}
    </form>
  )
}
