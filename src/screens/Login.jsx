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
    const userInput = username.trim().toLowerCase()
    const passInput = password.trim()
    if (!userInput) return setErr('Username belum diisi')
    if (!passInput) return setErr('Password belum diisi')
    setLoading(true)
    try {
      // 1. COBA SUPABASE AUTH DULU - INI YANG DULU BISA LOGIN
      // Username admin = email admin@local.com di Auth
      const emailCoba = userInput.includes('@') ? userInput : `${userInput}@local.com`
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: emailCoba,
        password: passInput
      })
      if (!authError && authData.user) {
        const u = { id: authData.user.id, nama: authData.user.user_metadata?.nama || userInput, username: userInput, email: authData.user.email || '' }
        try { if (remember) localStorage.setItem('user', JSON.stringify(u)) } catch {}
        if (onLogin) onLogin(u)
        if (onLoginSuccess) onLoginSuccess(u)
        setLoading(false)
        return
      }
      console.log('AUTH GAGAL:', authError?.message)

      // 2. KALAU AUTH GAGAL, BARU COBA TABEL users (KALAU RLS NGE-BLOCK, INI AKAN KOSONG, JADI JANGAN LANGSUNG NYERAH)
      const { data: listUser, error: listError } = await supabase.from('users').select('*').ilike('username', userInput)
      console.log('TABEL users:', listUser, 'error:', listError)
      const userData = (listUser || [])[0] || null
      if (userData) {
        const passDB = String(userData.password || '').trim()
        if (passDB === passInput || passDB === '') {
          const u = { id: userData.id, nama: userData.nama || userData.username, username: userData.username, email: userData.email || '', role: userData.role || 'admin' }
          try { if (remember) localStorage.setItem('user', JSON.stringify(u)) } catch {}
          if (onLogin) onLogin(u)
          if (onLoginSuccess) onLoginSuccess(u)
          setLoading(false)
          return
        }
        setErr(`Password salah untuk "${userData.username}".`)
        setLoading(false)
        return
      }

      // 3. KALAU 2-2NYA GAGAL, KEMUNGKINAN RLS NGE-BLOCK / USER AUTH KEHAPUS
      setErr(`Gagal login. Auth: ${authError?.message || 'gagal'}. Tabel users ke-block RLS / user kehapus. Jalankan SQL di bawah, Boss.`)
    } catch (e2) {
      console.log('LOGIN ERROR', e2)
      setErr('Gagal login, cek koneksi. Buka Console (F12) buat lihat error-nya.')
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
