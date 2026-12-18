"use client"
import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin, onLoginSuccess }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')
  const [showReset, setShowReset] = useState(false)

  async function handleSubmit(e) {
    e?.preventDefault()
    setErr('')
    const userInput = username.trim().toLowerCase()
    const passInput = password.trim()
    if (!userInput) return setErr('Username belum diisi')
    if (!passInput) return setErr('Password belum diisi')
    setLoading(true)
    try {
      // 1. CARI USER - NGGAK PEDULI HURUF BESAR / KECIL
      const { data: listUser, error: listError } = await supabase
        .from('users')
        .select('*')
        .ilike('username', userInput)

      const userData = (listUser || [])[0] || null
      console.log('LOGIN DEBUG - user ketemu:', userData ? userData.username : 'NGGAK KETEMU', 'error:', listError)

      if (userData) {
        const passDB = String(userData.password || '')
        // 2. COBA BANDINGIN POLOS DULU
        let cocok = passDB === passInput
        // 3. KALAU DI DB KEHASH / ADA SPASI, COBA TRIM JUGA
        if (!cocok) cocok = passDB.trim() === passInput
        // 4. KALAU PASSWORD DI DB KOSONG, ANGGAP PASSWORDNYA = USERNAME (BUAT AKUN LAMA)
        if (!cocok && !passDB) cocok = passInput === userInput

        if (cocok) {
          const u = { id: userData.id, nama: userData.nama || userData.username, username: userData.username, email: userData.email || '', role: userData.role || 'admin' }
          try {
            if (remember) localStorage.setItem('user', JSON.stringify(u))
            else localStorage.removeItem('user')
          } catch {}
          if (onLogin) onLogin(u)
          if (onLoginSuccess) onLoginSuccess(u)
          setLoading(false)
          return
        } else {
          setErr(`Password salah untuk "${userData.username}". Password di database beda sama yang Boss ketik. Coba Reset di bawah.`)
          setShowReset(true)
          setLoading(false)
          return
        }
      }

      // 5. KALAU NGGAK KETEMU DI TABEL USERS, COBA SUPABASE AUTH
      const { data, error } = await supabase.auth.signInWithPassword({
        email: userInput.includes('@') ? userInput : `${userInput}@local.com`,
        password: passInput
      })
      if (!error && data.user) {
        const u = { id: data.user.id, nama: data.user.user_metadata?.nama || userInput, username: userInput, email: data.user.email || '' }
        try { if (remember) localStorage.setItem('user', JSON.stringify(u)) } catch {}
        if (onLogin) onLogin(u)
        if (onLoginSuccess) onLoginSuccess(u)
        setLoading(false)
        return
      }

      setErr(`Username "${username.trim()}" nggak ketemu di database. Cek di Supabase > users, username-nya apa.`)
      setShowReset(true)
    } catch (e2) {
      console.log('LOGIN ERROR', e2)
      setErr('Gagal login, cek koneksi / Supabase. Buka Console (F12) buat lihat error-nya.')
    }
    setLoading(false)
  }

  // RESET PASSWORD JADI 12345 - BUAT JAGA-JAGA KALAU LUPA
  async function resetPassword() {
    const userInput = username.trim().toLowerCase()
    if (!userInput) return alert('Isi username dulu, Boss')
    if (!confirm(`Reset password "${userInput}" jadi 12345?`)) return
    const { data: listUser } = await supabase.from('users').select('*').ilike('username', userInput)
    const userData = (listUser || [])[0]
    if (!userData) return alert(`Username "${userInput}" nggak ketemu di tabel users. Cek di Supabase dulu.`)
    const { error } = await supabase.from('users').update({ password: '12345' }).eq('id', userData.id)
    if (error) return alert('Gagal reset: ' + error.message)
    alert(`Berhasil! Sekarang login pake:\nUsername: ${userData.username}\nPassword: 12345`)
    setPassword('12345')
    setErr('')
    setShowReset(false)
  }

  return (
    <form onSubmit={handleSubmit} style={{ background: '#fff', padding: 20, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
      <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" autoComplete="username" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14, boxSizing: 'border-box' }} />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14, boxSizing: 'border-box' }} />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}>
        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ width: 18, height: 18 }} /> Ingat saya / Remember me
      </label>
      {err && <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>{err}</div>}
      <button disabled={loading} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold', cursor: loading ? 'wait' : 'pointer' }}>{loading ? 'Loading...' : 'Login'}</button>
      {(showReset || err) && (
        <button type="button" onClick={resetPassword} style={{ padding: 10, borderRadius: 8, border: '1px dashed #dc2626', background: '#fef2f2', color: '#dc2626', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>🔑 Lupa Password? Reset jadi 12345</button>
      )}
    </form>
  )
}
