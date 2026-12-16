"use client"
import { useState } from 'react'
import { supabase } from '../supabase'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  async function handleLogin(e) {
    e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    const cleanPass = password.trim()
    const { data, error } = await supabase
      .from('app_users')
      .select('*')
      .eq('email', cleanEmail)
      .eq('password', cleanPass)
      .maybeSingle()

    if (error) {
      alert('Supabase Error: ' + error.message)
      return
    }
    if (!data) {
      alert('Email / password salah')
      return
    }
    onLogin(data)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f3f4f6', padding: 16 }}>
      <form onSubmit={handleLogin} style={{ background: '#fff', padding: 24, borderRadius: 12, width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2 style={{ textAlign: 'center' }}>💰 Finance App</h2>
        <input placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <input placeholder="Password" type="password" value={password} onChange={e => setPassword(e.target.value)} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <button style={{ padding: 12, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 'bold' }}>Login</button>
        <div style={{ fontSize: 12, color: '#888', textAlign: 'center' }}>admin@finance.com / 123456</div>
      </form>
    </div>
  )
}
