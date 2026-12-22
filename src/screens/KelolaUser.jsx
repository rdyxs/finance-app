"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

const ALL_MENUS = [
  { id: 'transaksi', label: 'Transaksi' },
  { id: 'memo', label: 'Memo' },
  { id: 'akun', label: 'Akun' },
  { id: 'kategori', label: 'Kategori' },
  { id: 'toko', label: 'Kelola Toko' },
  { id: 'user', label: 'Kelola User' },
]

const ALL_PERMS = [
  { id: 'read', label: 'Lihat' },
  { id: 'add', label: 'Tambah' },
  { id: 'edit', label: 'Edit' },
  { id: 'delete', label: 'Hapus' },
]

// Lebar kolom centang - HARUS SAMA antara header & baris, biar sejajar
// Urutannya: Lihat | Tambah | Edit | Hapus
const GRID_COLS = '1fr 38px 48px 30px 40px'

function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}

// === BARU: Kode toko - kalau kolom kode_toko belum ada, pake ID jadi 001, 002 ===
function kodeTokoOf(t) {
  if (!t) return '000'
  return String(t.kode_toko || t.id).padStart(3, '0')
}
function labelToko(t) {
  return kodeTokoOf(t) + ' - ' + (t.nama || t.name || `Toko ${t.id}`)
}

export default function KelolaUser(props) {
  const [users, setUsers] = useState([])
  const [tokos, setTokos] = useState([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [menus, setMenus] = useState({})
  const [allowedTokos, setAllowedTokos] = useState([])
  const [editId, setEditId] = useState(null)
  const [showForm, setShowForm] = useState(false)
  const [showTambahToko, setShowTambahToko] = useState(false)
  const [namaTokoBaru, setNamaTokoBaru] = useState('')
  const [tokoBaruAktif, setTokoBaruAktif] = useState(true)
  // === BARU: state buat edit kode toko ===
  const [editKode, setEditKode] = useState({})

  async function load() {
    const { data } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (data) setUsers(data)
    let t = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (t.error) {
      const t2 = await supabase.from('toko').select('*').order('created_at', { ascending: false })
      t = t2
    }
    if (t.data) {
      setTokos(t.data)
      const m = {}
      t.data.forEach(x => { m[x.id] = kodeTokoOf(x) })
      setEditKode(m)
    }
  }
  useEffect(() => { load() }, [])

  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const editUser = users.find(u => String(u.id) === String(editId))
  const editIsAdmin = isAdminUser(editUser)

  function toggleMenu(menuId) {
    setMenus(prev => {
      const next = { ...prev }
      if (next[menuId]) delete next[menuId]
      else next[menuId] = ['read']
      return next
    })
  }
  function togglePerm(menuId, permId) {
    setMenus(prev => {
      const cur = prev[menuId] || []
      let nextPerms
      if (cur.includes(permId)) nextPerms = cur.filter(x => x !== permId)
      else nextPerms = [...cur, permId]
      if (nextPerms.length === 0) {
        const next = { ...prev }
        delete next[menuId]
        return next
      }
      return { ...prev, [menuId]: nextPerms }
    })
  }
  function toggleToko(tokoId) {
    const idStr = String(tokoId)
    if (allowedTokos.map(x => String(x)).includes(idStr)) setAllowedTokos(allowedTokos.filter(x => String(x) !== idStr))
    else setAllowedTokos([...allowedTokos, tokoId])
  }

  // === CENTANG AKTIF / NONAKTIF TOKO DI DAFTAR - LANGSUNG KE-SAVE ===
  async function toggleAktifToko(t, e) {
    e.stopPropagation()
    const baru = t.is_active === false ? true : false
    // Update tampilan dulu biar langsung kerasa
    setTokos(prev => prev.map(x => x.id === t.id ? { ...x, is_active: baru } : x))
    const { error } = await supabase.from('tokos').update({ is_active: baru }).eq('id', t.id)
    if (error) {
      alert(error.message)
      setTokos(prev => prev.map(x => x.id === t.id ? { ...x, is_active: !baru } : x))
    }
  }

  // === BARU: Simpan kode toko yang diedit ===
  async function simpanKodeToko(toko) {
    const kodeBaru = String(editKode[toko.id] || '').trim()
    if (!kodeBaru) return alert('Kode toko nggak boleh kosong, Boss.')
    if (kodeBaru === '000') return alert('000 itu khusus ADMIN / SEMUA TOKO, Boss. Pake 001 ke atas ya.')
    const kodeFix = kodeBaru.padStart(3, '0')
    const kembar = tokos.find(t => String(t.id) !== String(toko.id) && kodeTokoOf(t) === kodeFix)
    if (kembar) return alert('Kode ' + kodeFix + ' udah dipake ' + (kembar.nama || '') + ', Boss. Pake kode lain ya.')
    const { error } = await supabase.from('tokos').update({ kode_toko: kodeFix }).eq('id', toko.id)
    if (error) {
      if (String(error.message || '').includes('kode_toko')) {
        alert('Kolom kode_toko belum ada, Boss. Jalanin ini di Supabase SQL dulu ya:\n\nALTER TABLE tokos ADD COLUMN IF NOT EXISTS kode_toko TEXT UNIQUE;\nUPDATE tokos SET kode_toko = LPAD(id::text, 3, \'0\') WHERE kode_toko IS NULL;')
        return
      }
      alert('Gagal simpan kode: ' + error.message); return
    }
    alert('Kode toko ' + (toko.nama || '') + ' jadi ' + kodeFix + ' ✅')
    load()
  }

  async function simpanTokoBaru() {
    if (!namaTokoBaru.trim()) return alert('Nama toko belum diisi')
    // === BARU: toko baru otomatis dapet kode berikutnya, misal udah ada 001-003 -> jadi 004 ===
    let kodeBaru = '001'
    try {
      const nums = tokos.map(t => parseInt(kodeTokoOf(t), 10)).filter(n => !isNaN(n))
      const max = nums.length ? Math.max(...nums) : 0
      kodeBaru = String(max + 1).padStart(3, '0')
    } catch {}
    const payloadBaru = { nama: namaTokoBaru.trim(), is_active: tokoBaruAktif, kode_toko: kodeBaru }
    const { data, error } = await supabase.from('tokos').insert([payloadBaru]).select().single()
    if (error) {
      // Kalau kolom kode_toko belum ada, coba lagi tanpa kode_toko biar nggak gagal total
      if (String(error.message || '').includes('kode_toko')) {
        const r2 = await supabase.from('tokos').insert([{ nama: namaTokoBaru.trim(), is_active: tokoBaruAktif }]).select().single()
        if (r2.error) return alert(r2.error.message)
        setTokos(prev => [r2.data, ...prev])
        setAllowedTokos(prev => [...prev, r2.data.id])
        setNamaTokoBaru(''); setTokoBaruAktif(true); setShowTambahToko(false)
        return
      }
      return alert(error.message)
    }
    setTokos(prev => [data, ...prev])
    setAllowedTokos(prev => [...prev, data.id])
    setNamaTokoBaru(''); setTokoBaruAktif(true); setShowTambahToko(false)
  }

  function bukaTambah() {
    setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([]); setShowForm(true); setShowTambahToko(false)
  }
  function bukaEdit(u) {
    setEditId(u.id)
    setEmail(u.email || u.nama || '')
    setPassword('')
    setMenus(normalizeMenus(u.allowed_menus))
    setAllowedTokos(Array.isArray(u.allowed_tokos) ? u.allowed_tokos : [])
    setShowForm(true); setShowTambahToko(false)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setEmail(''); setPassword(''); setMenus({}); setAllowedTokos([]); setShowTambahToko(false); setNamaTokoBaru(''); setTokoBaruAktif(true)
  }

  async function simpan() {
    if (!email.trim()) return alert('Email / Username belum diisi')
    if (!editId && !password.trim()) return alert('Password belum diisi')
    if (!editIsAdmin) {
      if (Object.keys(menus).length === 0) return alert('Pilih minimal 1 menu')
      if (allowedTokos.length === 0) return alert('Pilih minimal 1 toko')
    }
    const payload = { nama: email.trim(), email: email.trim() }
    if (password.trim()) payload.password = password.trim()
    if (!editIsAdmin) {
      payload.allowed_menus = menus
      payload.allowed_tokos = allowedTokos.map(x => Number(x))
    }
    if (editId) {
      const { error } = await supabase.from('app_users').update(payload).eq('id', editId)
      if (error) return alert(error.message)
    } else {
      const { data: cek } = await supabase.from('app_users').select('id').or(`nama.ilike.${email.trim()},email.ilike.${email.trim()}`).limit(1)
      if (cek && cek.length > 0) return alert('Username / Email ini sudah dipakai')
      const { error } = await supabase.from('app_users').insert([payload])
      if (error) return alert(error.message)
    }
    tutupForm(); load()
  }

  async function hapusUser() {
    if (editIsAdmin) return alert('User admin tidak bisa dihapus')
    if (!editId) return
    if (!confirm(`Yakin hapus user "${email}"?`)) return
    const { error } = await supabase.from('app_users').delete().eq('id', editId)
    if (error) return alert(error.message)
    tutupForm(); load()
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>Kelola User</b>
        <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah User'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit User' : 'Tambah User'}</b>

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Email / Username</label>
          <input value={email} onChange={e => setEmail(e.target.value)} placeholder="Email / Username" disabled={editIsAdmin} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {editIsAdmin && <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>User admin: username tidak bisa diubah, hanya password.</div>}

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold' }}>Password</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder={editId ? 'Kosongkan kalau tidak ganti password' : 'Password'} style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />

          {!editIsAdmin && (
            <>
              {/* === AKSES MENU - HEADER & BARIS PAKAI GRID YANG SAMA BIAR SEJAJAR === */}
              <div style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', marginTop: 12, padding: '0 10px' }}>
                <b style={{ fontSize: 13 }}>Akses Menu</b>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Lihat</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Tambah</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Edit</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold', textAlign: 'center' }}>Hapus</span>
              </div>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6, overflow: 'hidden' }}>
                {ALL_MENUS.map((m, idx) => {
                  const aktif = !!menus[m.id]
                  const perms = menus[m.id] || []
                  return (
                    <div key={m.id} style={{ display: 'grid', gridTemplateColumns: GRID_COLS, gap: 8, alignItems: 'center', padding: '10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', background: aktif ? '#f0f7ff' : '#fff' }}>
                      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, fontWeight: aktif ? 'bold' : 'normal', cursor: 'pointer' }}>
                        <input type="checkbox" checked={aktif} onChange={() => toggleMenu(m.id)} /> {m.label}
                      </label>
                      {ALL_PERMS.map(p => (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'center' }}>
                          <input type="checkbox" disabled={!aktif} checked={perms.includes(p.id)} onChange={() => togglePerm(m.id, p.id)} title={p.label} style={{ width: 16, height: 16, cursor: aktif ? 'pointer' : 'not-allowed', margin: 0 }} />
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>

              {/* === AKSES TOKO === */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <b style={{ fontSize: 13 }}>Akses Toko</b>
                <button onClick={() => setShowTambahToko(!showTambahToko)} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: '#2563eb', color: '#fff', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                  {showTambahToko ? 'Tutup' : '+ Tambah Toko'}
                </button>
              </div>

              {showTambahToko && (
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8, marginTop: 8 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Nama Toko Baru</label>
                  <input value={namaTokoBaru} onChange={e => setNamaTokoBaru(e.target.value)} placeholder="Nama toko baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
                  <label style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }}>
                    <input type="checkbox" checked={tokoBaruAktif} onChange={e => setTokoBaruAktif(e.target.checked)} /> Toko Aktif
                  </label>
                  <button onClick={simpanTokoBaru} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer', marginTop: 8 }}>Simpan Toko Baru</button>
                </div>
              )}

              {/* Header kecil buat kolom Aktif di daftar toko */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, padding: '0 10px' }}>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold' }}>Nama Toko</span>
                <span style={{ fontSize: 11, color: '#888', fontWeight: 'bold' }}>Kode • Aktif</span>
              </div>

              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 4 }}>
                {tokos.map((t, idx) => {
                  const aktif = t.is_active !== false
                  const dicentang = allowedTokos.map(x => String(x)).includes(String(t.id))
                  return (
                    <div key={t.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', opacity: aktif ? 1 : 0.5, background: dicentang ? '#f0f7ff' : '#fff', gap: 8 }}>
                      <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer', flex: 1 }}>
                        <input type="checkbox" checked={dicentang} onChange={() => toggleToko(t.id)} /> {labelToko(t)}
                      </label>
                      {/* === BARU: Edit Kode Toko langsung di sini === */}
                      <div style={{ display: 'flex', gap: 4, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
                        <input
                          value={editKode[t.id] || ''}
                          onChange={e => setEditKode(prev => ({ ...prev, [t.id]: e.target.value.replace(/[^0-9]/g, '').slice(0, 3) }))}
                          inputMode="numeric"
                          title="Edit kode toko"
                          style={{ width: 52, padding: '6px 4px', borderRadius: 6, border: '1px solid #ddd', textAlign: 'center', fontWeight: '900', fontSize: 13 }}
                        />
                        <button type="button" onClick={() => simpanKodeToko(t)} style={{ padding: '6px 8px', borderRadius: 6, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', fontSize: 11, cursor: 'pointer' }}>Simpan</button>
                      </div>
                      {/* CENTANG AKTIF / NONAKTIF - BISA DIKLIK LANGSUNG DI SINI */}
                      <label onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, cursor: 'pointer' }} title="Centang = Aktif, lepas = Nonaktif">
                        <input type="checkbox" checked={aktif} onChange={(e) => toggleAktifToko(t, e)} style={{ width: 16, height: 16, cursor: 'pointer' }} />
                        <span style={{ fontSize: 11, fontWeight: 'bold', color: '#fff', background: aktif ? '#16a34a' : '#888', padding: '2px 8px', borderRadius: 20 }}>{aktif ? 'Aktif' : 'Nonaktif'}</span>
                      </label>
                    </div>
                  )
                })}
                {tokos.length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada toko</div>}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={simpan} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId && !editIsAdmin && (
              <button onClick={hapusUser} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            )}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {users.map(u => {
          const isAdmin = isAdminUser(u)
          const menuList = Object.keys(normalizeMenus(u.allowed_menus))
          // === BARU: di Daftar User, Toko-nya tampil pake kode juga, bukan cuma ID ===
          const tokoLabelList = (u.allowed_tokos || []).map(tid => {
            const t = tokos.find(x => String(x.id) === String(tid))
            return t ? labelToko(t) : String(tid)
          })
          return (
            <div key={u.id} onClick={() => bukaEdit(u)} style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', cursor: 'pointer' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b style={{ fontSize: 14 }}>{u.email || u.nama}</b>
                {isAdmin && <span style={{ fontSize: 11, background: '#2563eb', color: '#fff', padding: '2px 8px', borderRadius: 20 }}>ADMIN - FULL AKSES</span>}
              </div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>
                {isAdmin ? 'Semua menu & semua toko • Hanya bisa ganti password' : `Menu: ${menuList.length > 0 ? menuList.join(', ') : '-'} • Toko: ${tokoLabelList.length > 0 ? tokoLabelList.join(', ') : '-'}`}
              </div>
            </div>
          )
        })}
        {users.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada user</div>}
      </div>
    </div>
  )
}
