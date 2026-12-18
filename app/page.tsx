"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../src/supabase'
import Dashboard from '../src/screens/Dashboard'
import Memo from '../src/screens/Memo'
import Transaksi from '../src/screens/Transaksi'
import Akun from '../src/screens/Akun'
import Kategori from '../src/screens/Kategori'
import KelolaToko from '../src/screens/KelolaToko'
// ❌ HAPUS: import Laporan from '../src/screens/Laporan' -> FILE-NYA NGGAK ADA
// ❌ HAPUS: import Toko from '../src/screens/Toko' -> NAMANYA KELOLATOKO

export default function Home() {
  const [user, setUser] = useState<any>(null)
  const [loadingUser, setLoadingUser] = useState(true)
  const [tokos, setTokos] = useState<any[]>([])
  const [tokoId, setTokoId] = useState<any>(null)
  const [menu, setMenu] = useState('dashboard')
  const [showSidebar, setShowSidebar] = useState(false)

  const toko = tokos.find(t => String(t.id) === String(tokoId)) || null

  useEffect(() => { cekUser() }, [])

  async function cekUser() {
    const { data } = await supabase.auth.getUser()
    if (data?.user) {
      setUser(data.user)
      loadTokos()
    } else {
      setLoadingUser(false)
    }
  }

  async function loadTokos() {
    const { data } = await supabase.from('tokos').select('*').order('nama', { ascending: true })
    const list = data || []
    setTokos(list)
    if (list.length > 0 && !tokoId) setTokoId(list[0].id)
    setLoadingUser(false)
  }

  async function logout() {
    if (!confirm('Yakin logout?')) return
    await supabase.auth.signOut()
    setUser(null)
    setMenu('dashboard')
  }

  function pindahMenu(next: string) {
    setMenu(next)
    setShowSidebar(false)
    window.scrollTo({ top: 0 })
  }

  if (loadingUser) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontSize: 14, color: '#888' }}>
        Loading...
      </div>
    )
  }

  if (!user) {
    return (
      <div style={{ maxWidth: 360, margin: '60px auto', padding: 16 }}>
        <h2 style={{ textAlign: 'center', color: '#2563eb' }}>Login</h2>
        <LoginForm onLogin={cekUser} />
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f3f4f6', paddingBottom: 70 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 16px', background: '#fff', borderBottom: '1px solid #eee', position: 'sticky', top: 0, zIndex: 50 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={() => setShowSidebar(true)} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>☰</button>
          <button onClick={() => pindahMenu('dashboard')} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>🏠</button>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select value={tokoId || ''} onChange={e => setTokoId(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer', maxWidth: 180 }}>
            {tokos.length === 0 && <option value="">Belum ada toko</option>}
            {tokos.map(t => <option key={t.id} value={t.id}>{t.nama || t.nama_toko || t.name}</option>)}
          </select>
          <button onClick={logout} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>🔓</button>
        </div>
      </header>

      {showSidebar && (
        <div onClick={() => setShowSidebar(false)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 60 }}>
          <div onClick={e => e.stopPropagation()} style={{ width: 260, height: '100%', background: '#fff', padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <b style={{ color: '#2563eb' }}>Menu</b>
              <button onClick={() => setShowSidebar(false)} style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', fontWeight: 'bold', cursor: 'pointer' }}>✕</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button onClick={() => pindahMenu('dashboard')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'dashboard' ? '#2563eb' : '#f3f4f6', color: menu === 'dashboard' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏠 Dashboard</button>
              <button onClick={() => pindahMenu('transaksi')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'transaksi' ? '#2563eb' : '#f3f4f6', color: menu === 'transaksi' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>💸 Transaksi</button>
              <button onClick={() => pindahMenu('memo')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'memo' ? '#2563eb' : '#f3f4f6', color: menu === 'memo' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📝 Memo</button>
              <button onClick={() => pindahMenu('akun')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'akun' ? '#2563eb' : '#f3f4f6', color: menu === 'akun' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏦 Akun</button>
              <button onClick={() => pindahMenu('kategori')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'kategori' ? '#2563eb' : '#f3f4f6', color: menu === 'kategori' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📂 Kategori</button>
              <button onClick={() => pindahMenu('laporan')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'laporan' ? '#2563eb' : '#f3f4f6', color: menu === 'laporan' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>📊 Laporan</button>
              <button onClick={() => pindahMenu('toko')} style={{ padding: 12, borderRadius: 8, border: 'none', background: menu === 'toko' ? '#2563eb' : '#f3f4f6', color: menu === 'toko' ? '#fff' : '#000', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer' }}>🏪 Toko</button>
              <button onClick={logout} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#fee2e2', color: '#991b1b', fontWeight: 'bold', textAlign: 'left', cursor: 'pointer', marginTop: 16 }}>🚪 Logout</button>
            </div>
          </div>
        </div>
      )}

      {menu === 'dashboard' && <Dashboard user={user} tokoId={tokoId} toko={toko} onMenu={pindahMenu} />}
      {menu === 'transaksi' && <Transaksi user={user} tokoId={tokoId} toko={toko} />}
      {menu === 'memo' && <Memo user={user} tokoId={tokoId} toko={toko} />}
      {menu === 'akun' && <Akun user={user} tokoId={tokoId} toko={toko} />}
      {menu === 'kategori' && <Kategori user={user} tokoId={tokoId} toko={toko} />}
      {menu === 'laporan' && <LaporanInline tokoId={tokoId} toko={toko} />}
      {menu === 'toko' && <KelolaToko user={user} tokoId={tokoId} toko={toko} onPilihToko={setTokoId} />}

      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', background: '#fff', borderTop: '1px solid #eee', zIndex: 50 }}>
        <button onClick={() => pindahMenu('dashboard')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'dashboard' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>🏠<br />Dashboard</button>
        <button onClick={() => pindahMenu('transaksi')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'transaksi' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>💸<br />Transaksi</button>
        <button onClick={() => pindahMenu('memo')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'memo' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>📝<br />Memo</button>
        <button onClick={() => pindahMenu('akun')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'akun' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>🏦<br />Akun</button>
        <button onClick={() => pindahMenu('laporan')} style={{ flex: 1, padding: '12px 4px', border: 'none', background: '#fff', color: menu === 'laporan' ? '#2563eb' : '#888', fontWeight: 'bold', fontSize: 12, cursor: 'pointer' }}>📊<br />Laporan</button>
      </div>
    </div>
  )
}

// LAPORAN INLINE - KARENA FILE Laporan.jsx NGGAK ADA DI src/screens/
function LaporanInline({ tokoId, toko }: any) {
  const [trx, setTrx] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const tokoIdNum = tokoId ? Number(tokoId) : null

  useEffect(() => {
    async function load() {
      if (!tokoIdNum) { setTrx([]); setLoading(false); return }
      setLoading(true)
      const { data: akuns } = await supabase.from('akuns').select('id').eq('toko_id', tokoIdNum)
      const ids = (akuns || []).map((a: any) => a.id)
      if (ids.length === 0) { setTrx([]); setLoading(false); return }
      const { data } = await supabase.from('transaksis').select('*').in('akun_id', ids).order('tanggal', { ascending: false })
      setTrx(data || [])
      setLoading(false)
    }
    load()
  }, [tokoId])

  function nilai(t: any) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
  const masuk = trx.filter(t => String(t.jenis).toLowerCase() === 'masuk').reduce((s, t) => s + nilai(t), 0)
  const keluar = trx.filter(t => String(t.jenis).toLowerCase() === 'keluar').reduce((s, t) => s + nilai(t), 0)
  const fmt = (n: number) => (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <b style={{ color: '#2563eb', fontSize: 16 }}>Laporan {toko ? `- ${toko.nama || toko.nama_toko || toko.name}` : ''}</b>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <div style={{ flex: 1, background: '#dcfce7', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Masuk</div><b>Rp {fmt(masuk)}</b></div>
        <div style={{ flex: 1, background: '#fee2e2', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Total Keluar</div><b>Rp {fmt(keluar)}</b></div>
        <div style={{ flex: 1, background: '#fef9c3', padding: 12, borderRadius: 10, textAlign: 'center' }}><div style={{ fontSize: 11 }}>Selisih</div><b>Rp {fmt(masuk - keluar)}</b></div>
      </div>
      {loading && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
      {!loading && trx.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 12 }}>Belum ada transaksi.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
        {trx.map((t: any) => (
          <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, display: 'flex', justifyContent: 'space-between' }}>
            <div><b>{t.keterangan || '-'}</b><div style={{ fontSize: 11, color: '#888' }}>{t.tanggal}</div></div>
            <b style={{ color: String(t.jenis).toLowerCase() === 'masuk' ? '#16a34a' : '#dc2626' }}>{String(t.jenis).toLowerCase() === 'masuk' ? '+' : '-'} Rp {fmt(nilai(t))}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

function LoginForm({ onLogin }: { onLogin: () => void }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

  async function login() {
    if (!email.trim() || !password) return alert('Isi email & password')
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setLoading(false)
    if (error) return alert(error.message)
    onLogin()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email" type="email" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14 }} />
      <input value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" type="password" onKeyDown={e => { if (e.key === 'Enter') login() }} style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14 }} />
      <button onClick={login} disabled={loading} style={{ padding: 12, borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{loading ? 'Loading...' : 'Login'}</button>
    </div>
  )
}
