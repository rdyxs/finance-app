"use client"
import { useState, useEffect, useRef } from 'react'
import { supabase } from '../supabase'

function normalisasi(s) { return String(s ?? '').trim().toLowerCase() }

export default function Login({ onLogin, onLoginSuccess }) {
  const [nama, setNama] = useState('')
  const [password, setPassword] = useState('')
  const [kodeToko, setKodeToko] = useState('')
  const [tokoDitemukan, setTokoDitemukan] = useState(null)
  const [mencariToko, setMencariToko] = useState(false)
  const [lihatPassword, setLihatPassword] = useState(false)
  const [ingatSaya, setIngatSaya] = useState(true)
  const [loading, setLoading] = useState(false)
  const debounceRef = useRef(null)
  // Penanda load selesai - biar simpan tidak nimpa data lama dengan yang kosong
  const sudahLoadIngatSaya = useRef(false)

  // Load Ingat Saya - isi ulang Nama + Kata Sandi + Kode Toko yang terakhir
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('login_remember') || 'null')
      if (saved) {
        setNama(saved.nama || '')
        setPassword(saved.password || '')
        setKodeToko(saved.kodeToko || '')
        setIngatSaya(true)
        if (saved.kodeToko) cariToko(saved.kodeToko)
      }
    } catch {}
    // Setelah load selesai, baru boleh simpan. Jeda 100ms biar state sudah keisi dulu.
    setTimeout(() => { sudahLoadIngatSaya.current = true }, 100)
    // eslint-disable-next-line
  }, [])

  // Simpan Ingat Saya tiap ketik - TAPI jangan jalan sebelum load selesai
  useEffect(() => {
    // Kalau belum selesai load, jangan simpan - nanti data lama ketimpa kosong
    if (!sudahLoadIngatSaya.current) return
    try {
      if (ingatSaya) localStorage.setItem('login_remember', JSON.stringify({ nama, password, kodeToko }))
      else localStorage.removeItem('login_remember')
    } catch {}
  }, [nama, password, kodeToko, ingatSaya])

  async function cariToko(kode) {
    const kodeBersih = String(kode || '').replace(/[^0-9]/g, '').slice(0, 3)
    if (!kodeBersih) { setTokoDitemukan(null); return }
    setMencariToko(true)
    try {
      const { data } = await supabase.from('tokos').select('*')
      const list = data || []
      const ketemu = list.find(t => String(t.kode_toko || '').padStart(3, '0') === kodeBersih.padStart(3, '0'))
        || list.find(t => String(t.id).padStart(3, '0') === kodeBersih.padStart(3, '0'))
      setTokoDitemukan(ketemu || null)
    } catch { setTokoDitemukan(null) }
    setMencariToko(false)
  }

  function onKodeTokoChange(v) {
    const bersih = String(v || '').replace(/[^0-9]/g, '').slice(0, 3)
    setKodeToko(bersih)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => cariToko(bersih), 300)
  }

  async function handleLogin(e) {
    if (e) e.preventDefault()
    if (loading) return
    if (!nama.trim()) return alert('Nama Pengguna belum diisi')
    if (!password.trim()) return alert('Kata Sandi belum diisi')
    if (!kodeToko.trim()) return alert('Kode Toko belum diisi')

    setLoading(true)
    try {
      // Cari user by nama dulu, lalu email
      let user = null
      let { data: byNama } = await supabase.from('app_users').select('*').ilike('nama', nama.trim()).maybeSingle()
      if (byNama) user = byNama
      if (!user) {
        let { data: byEmail } = await supabase.from('app_users').select('*').ilike('email', nama.trim()).maybeSingle()
        if (byEmail) user = byEmail
      }
      if (!user) {
        const { data: semua } = await supabase.from('app_users').select('*')
        user = (semua || []).find(u => normalisasi(u.nama) === normalisasi(nama) || normalisasi(u.email) === normalisasi(nama)) || null
      }
      if (!user) { alert('Nama Pengguna tidak ditemukan'); setLoading(false); return }

      // Cek password - dari kolom password / pass / kata_sandi
      const passBenar = user.password ?? user.pass ?? user.kata_sandi ?? ''
      if (String(passBenar) !== String(password)) { alert('Kata Sandi salah'); setLoading(false); return }

      const isAdmin = normalisasi(user.nama) === 'admin' || normalisasi(user.email) === 'admin'
      const kode = kodeToko.padStart(3, '0')

      // Cari toko dari kode
      const { data: tokos } = await supabase.from('tokos').select('*')
      const listToko = tokos || []
      const tokoPilih = listToko.find(t => String(t.kode_toko || '').padStart(3, '0') === kode)
        || listToko.find(t => String(t.id).padStart(3, '0') === kode)
      if (!tokoPilih && kode !== '000') { alert('Kode Toko tidak ditemukan'); setLoading(false); return }

      // Aturan Kode Toko
      if (isAdmin && kode !== '000') { alert('Admin wajib pakai Kode Toko 000 (SEMUA TOKO)'); setLoading(false); return }
      if (!isAdmin && kode === '000') { alert('User biasa tidak boleh pakai Kode Toko 000. Pakai kode toko Anda, misal 001 / 002.'); setLoading(false); return }

      // Cek akses toko untuk user biasa
      if (!isAdmin) {
        const akses = user.allowed_tokos ?? user.toko_ids ?? []
        const listAkses = Array.isArray(akses) ? akses.map(x => String(x)) : []
        const boleh = listAkses.includes(String(tokoPilih.id)) || listAkses.includes(kode) || listAkses.includes(String(tokoPilih.kode_toko || ''))
        if (listAkses.length > 0 && !boleh) { alert('Anda tidak punya akses ke toko ini. Hubungi Admin.'); setLoading(false); return }
      }

      // Buat session_token baru - device lama akan ketahuan token-nya sudah beda lalu auto logout
      const tokenBaru = (typeof crypto !== 'undefined' && crypto.randomUUID)
        ? crypto.randomUUID()
        : String(Date.now()) + '-' + Math.random().toString(36).slice(2)

      // BARU: 1x update saja - session_token + last_login_at barengan, biar tidak tabrakan
      const { error: errToken } = await supabase.from('app_users').update({
        session_token: tokenBaru,
        last_login_at: new Date().toISOString(),
      }).eq('id', user.id)
      // Kalau kolom session_token / last_login_at belum ada (SQL belum dijalankan), login tetap jalan
      if (errToken) console.warn('session_token / last_login_at belum ada, jalankan SQL ALTER TABLE:', errToken.message)

      // Simpan Ingat Saya dengan nilai TERAKHIR pas berhasil login
      try {
        if (ingatSaya) {
          localStorage.setItem('login_remember', JSON.stringify({
            nama: nama.trim(),
            password: password,
            kodeToko: kodeToko.trim(),
            terakhir_update: new Date().toISOString(),
          }))
        } else {
          localStorage.removeItem('login_remember')
        }
      } catch {}

      const userLogin = { ...user, session_token: tokenBaru, last_login_at: new Date().toISOString(), toko_login_id: isAdmin ? null : tokoPilih.id, toko_login_kode: kode }
      try {
        localStorage.setItem('user', JSON.stringify(userLogin))
        if (!isAdmin) localStorage.setItem('toko_terpilih', String(tokoPilih.id))
        else localStorage.removeItem('toko_terpilih')
      } catch {}

      if (onLogin) onLogin(userLogin)
      if (onLoginSuccess) onLoginSuccess(userLogin)
    } catch (err) {
      alert('Login gagal: ' + (err.message || err))
    }
    setLoading(false)
  }

  return (
    <div style={{ width: '100%' }}>
      <form onSubmit={handleLogin} style={{ background: '#fff', padding: 20, borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
        <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginBottom: 6 }}>Nama Pengguna</label>
        <input
          value={nama}
          onChange={e => setNama(e.target.value)}
          placeholder=""
          autoComplete="username"
          style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #ddd', marginBottom: 14, boxSizing: 'border-box', fontSize: 15 }}
        />

        <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginBottom: 6 }}>Kata Sandi</label>
        <div style={{ position: 'relative', marginBottom: 14 }}>
          <input
            type={lihatPassword ? 'text' : 'password'}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder=""
            autoComplete="current-password"
            style={{ width: '100%', padding: '12px 44px 12px 14px', borderRadius: 10, border: '1px solid #ddd', boxSizing: 'border-box', fontSize: 15 }}
          />
          <button type="button" onClick={() => setLihatPassword(v => !v)} style={{ position: 'absolute', right: 8, top: '50%', transform: 'translateY(-50%)', border: 'none', background: 'transparent', cursor: 'pointer', fontSize: 16 }}>
            {lihatPassword ? '🙈' : '👁️'}
          </button>
        </div>

        <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginBottom: 6 }}>Kode Toko</label>
        <input
          value={kodeToko}
          onChange={e => onKodeTokoChange(e.target.value)}
          placeholder="___"
          inputMode="numeric"
          autoComplete="off"
          style={{ width: '100%', padding: '12px 14px', borderRadius: 10, border: '1px solid #ddd', marginBottom: 12, boxSizing: 'border-box', fontSize: 18, fontWeight: '900', textAlign: 'center', letterSpacing: 6 }}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#eef2ff', padding: '10px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: '600', marginBottom: 14 }}>
          <input type="checkbox" checked={ingatSaya} onChange={e => setIngatSaya(e.target.checked)} style={{ width: 18, height: 18 }} />
          Ingat Saya — Ingat Nama, Kata Sandi &amp; Kode Toko
        </label>

        <button type="submit" disabled={loading} style={{ width: '100%', padding: 13, borderRadius: 10, border: 'none', background: loading ? '#93c5fd' : '#2563eb', color: '#fff', fontWeight: '900', fontSize: 15, cursor: 'pointer' }}>
          {loading ? 'MEMPROSES...' : 'MASUK →'}
        </button>
      </form>
    </div>
  )
}
