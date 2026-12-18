"use client"
import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin, onLoginSuccess }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  async function handleSubmit(e) {
    e?.preventDefault()
    setErr('')
    if (!username.trim()) return setErr('Username belum diisi')
    if (!password) return setErr('Password belum diisi')
    setLoading(true)
    try {
      // COBA LOGIN LEWAT TABEL USERS DULU (USERNAME / PASSWORD BIASA)
      const { data: userData, error: userError } = await supabase
        .from('users')
        .select('*')
        .eq('username', username.trim())
        .single()

      if (!userError && userData) {
        if (String(userData.password) === String(password)) {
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
          setErr('Password salah')
          setLoading(false)
          return
        }
      }

      // KALAU NGGAK KETEMU DI TABEL USERS, COBA SUPABASE AUTH
      const { data, error } = await supabase.auth.signInWithPassword({
        email: username.includes('@') ? username.trim() : `${username.trim()}@local.com`,
        password: password
      })
      if (error) {
        setErr('Username / Password salah')
        setLoading(false)
        return
      }
      const u = data.user ? { id: data.user.id, nama: data.user.user_metadata?.nama || username.trim(), username: username.trim(), email: data.user.email || '' } : null
      if (u) {
        try { if (remember) localStorage.setItem('user', JSON.stringify(u)) } catch {}
        if (onLogin) onLogin(u)
        if (onLoginSuccess) onLoginSuccess(u)
      }
    } catch (e2) {
      setErr('Gagal login, coba lagi')
    }
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} style={{ background: '#fff', padding: 20, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
      {/* JUDUL FINANCE APP + EMOJI UDAH DIHAPUS - JUDULNYA CUMA DARI PAGE.TSX (APK KUG) */}
      <input value={username} onChange={e => setUsername(e.target.value)} placeholder="Username" autoComplete="username" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14, boxSizing: 'border-box' }} />
      <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" autoComplete="current-password" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14, boxSizing: 'border-box' }} />
      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}>
        <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ width: 18, height: 18 }} /> Ingat saya / Remember me
      </label>
      {err && <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 'bold' }}>{err}</div>}
      <button disabled={loading} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold', cursor: loading ? 'wait' : 'pointer' }}>{loading ? 'Loading...' : 'Login'}</button>
    </form>
  )
}
