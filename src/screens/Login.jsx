"use client"
import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin, onLoginSuccess }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin')
  const [remember, setRemember] = useState(true)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  async function handleSubmit(e) {
    e?.preventDefault()
    setErr('')
    const userInput = username.trim().toLowerCase()
    const passInput = password.trim()
    if (!userInput) return setErr('Username belum diisi')
    if (!passInput) return setErr('Password belum diisi')
    setLoading(true)
    try {
      // TABEL YANG BENER: app_users, KOLOMNYA: nama / email, BUKAN username
      // Login pake nama ATAU email, dua-duanya bisa (admin = nama-nya, admin = email-nya)
      const { data: listUser, error: listError } = await supabase
        .from('app_users')
        .select('*')
        .or(`nama.ilike.${userInput},email.ilike.${userInput}`)

      console.log('LOGIN app_users:', listUser, 'error:', listError)

      const userData = (listUser || [])[0] || null
      if (!userData) {
        setErr(`"${username.trim()}" nggak ketemu di app_users. Jalankan SQL matiin RLS di atas dulu, Boss.`)
        setLoading(false)
        return
      }

      // DI DATABASE: password = admin, YANG BOSS KETIK JUGA admin -> COCOK
      if (String(userData.password || '').trim() !== passInput) {
        setErr(`Password salah untuk "${userData.nama}". Di database password-nya "${userData.password}".`)
        setLoading(false)
        return
      }

      const u = {
        id: userData.id,
        nama: userData.nama,
        username: userData.nama,
        email: userData.email || '',
        role: userData.role || 'admin',
        toko_id: userData.toko_id
      }
      try {
        if (remember) localStorage.setItem('user', JSON.stringify(u))
        else localStorage.removeItem('user')
      } catch {}
      if (onLogin) onLogin(u)
      if (onLoginSuccess) onLoginSuccess(u)
    } catch (e2) {
      console.log('LOGIN ERROR', e2)
      setErr('Gagal login, cek koneksi / Supabase.')
    }
    setLoading(false)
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
    </form>
  )
}
