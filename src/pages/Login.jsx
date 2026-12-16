"use client"
import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleLogin() {
    if (!email || !password) return alert('Isi email & password')
    setLoading(true)
    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', email)
      .eq('password', password)
      .single()

    setLoading(false)
    if (error || !data) return alert('Email / password salah')
    onLogin(data)
  }

  return (
    <div style={{ maxWidth: 400, margin: '40px auto', padding: 20 }}>
      <h2 style={{ textAlign: 'center' }}>Login</h2>
      <input
        placeholder="Email"
        value={email} onChange={e => setEmail(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 10, borderRadius: 8, border: '1px solid #ddd' }}
      />
      <input
        type="password" placeholder="Password"
        value={password} onChange={e => setPassword(e.target.value)}
        style={{ width: '100%', padding: 12, marginBottom: 12, borderRadius: 8, border: '1px solid #ddd' }}
      />
      <button
        onClick={handleLogin} disabled={loading}
        style={{ width: '100%', padding: 12, borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}
      >
        {loading ? 'Loading...' : 'Masuk'}
      </button>
      <p style={{ fontSize: 12, textAlign: 'center', marginTop: 12, color: '#888' }}>
        Default: isi dulu di tabel app_users di Supabase
      </p>
    </div>
  )
}
