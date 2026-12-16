"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin }) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)

  useEffect(() => {
    const saved = localStorage.getItem('finance_saved_login')
    if (saved) {
      try {
        const p = JSON.parse(saved)
        setLoginId(p.loginId || '')
        setPassword(p.password || '')
        setRemember(true)
      } catch {}
    }
  }, [])

  async function handleLogin(e) {
    e.preventDefault()
    const cleanId = loginId.trim().toLowerCase()
    const cleanPass = password.trim()
    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('password', cleanPass)
      .or(`email.eq.${cleanId},nama.eq.${cleanId}`)
      .maybeSingle()

    if (error) { alert('Supabase Error: ' + error.message); return }
    if (!data) { alert('Nama / Email / password salah'); return }

    if (remember) {
      localStorage.setItem('finance_saved_login', JSON.stringify({ loginId: loginId.trim(), password: password.trim() }))
    } else {
      localStorage.removeItem('finance_saved_login')
    }
    // Simpan session biar refresh nggak logout
    localStorage.setItem('finance_user', JSON.stringify(data))
    onLogin(data)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', padding: 16 }}>
      <form onSubmit={handleLogin} style={{ background: '#fff', padding: 24, borderRadius: 12, width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ textAlign: 'center' }}>💰 Finance App</h2>
        <input placeholder="Nama / Email" value={loginId} onChange={e => setLoginId(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
          <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} style={{ width: 18, height: 18 }} />
          Ingat saya / Remember me
        </label>
        <button style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>Login</button>
        <div style={{ fontSize: 12, color: '#888', textAlign: 'center' }}>Bisa pakai Nama: admin / Email: admin@finance.com<br/>Password: 123456</div>
      </form>
    </div>
  )
}
