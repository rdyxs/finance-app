"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaToko({ user, tokoId, toko, onPilihToko, onTokoChanged }) {
  const [list, setList] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [nama, setNama] = useState('')
  const [selectedUsers, setSelectedUsers] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editNama, setEditNama] = useState('')
  const [editUsers, setEditUsers] = useState([])

  // PARSE USER AKSES - BISA STRING "admin, lokong" / ARRAY / JSON
  function parseUsers(t) {
    const raw = t.users ?? t.user_akses ?? t.allowed_users ?? t.akses_user ?? ''
    if (!raw) return []
    if (Array.isArray(raw)) return raw.map(x => String(x).trim()).filter(Boolean)
    if (typeof raw === 'string') {
      const s = raw.trim()
      if (s.startsWith('[')) { try { const arr = JSON.parse(s); if (Array.isArray(arr)) return arr.map(x => String(x).trim()).filter(Boolean) } catch {} }
      return s.split(',').map(x => x.trim()).filter(Boolean)
    }
    return []
  }
  function usersKeString(arr) {
    return (arr || []).join(', ')
  }
  function namaUser(u) {
    return u.username || u.nama || u.name || u.email || String(u.id)
  }

  async function loadUsers() {
    // COBA AMBIL DARI TABEL users
    let users = []
    const { data, error } = await supabase.from('users').select('*').order('username', { ascending: true })
    if (!error && data && data.length > 0) {
      users = data
    } else {
      // FALLBACK: COBA TABEL user (SINGULAR)
      const r2 = await supabase.from('user').select('*')
      if (!r2.error && r2.data && r2.data.length > 0) users = r2.data
    }
    // FALLBACK TERAKHIR: AMBIL DARI USER YANG UDAH PERNAH DITULIS DI TOKO-Toko SEBELUMNYA
    if (users.length === 0) {
      const { data: tokos } = await supabase.from('tokos').select('users,user_akses,allowed_users')
      const setUser = new Set()
      ;(tokos || []).forEach(t => parseUsers(t).forEach(u => setUser.add(u)))
      // + USER YANG LAGI LOGIN
      if (user) setUser.add(namaUser(user))
      users = Array.from(setUser).map(u => ({ username: u }))
    }
    setAllUsers(users)
    return users
  }

  async function load() {
    setLoading(true)
    const { data, error } = await supabase.from('tokos').select('*').order('created_at', { ascending: false })
    if (!error) setList(data || [])
    setLoading(false)
    // KALAU BELUM ADA LIST USER, LOAD SEKARANG
    if (allUsers.length === 0) loadUsers()
  }

  useEffect(() => { load(); loadUsers() }, [])

  function toggleUser(username, checked, isEdit) {
    if (isEdit) {
      setEditUsers(prev => checked ? [...prev, username] : prev.filter(x => x !== username))
    } else {
      setSelectedUsers(prev => checked ? [...prev, username] : prev.filter(x => x !== username))
    }
  }
  function pilihSemua(isEdit) {
    const semua = allUsers.map(u => namaUser(u))
    if (isEdit) setEditUsers(semua)
    else setSelectedUsers(semua)
  }
  function hapusSemua(isEdit) {
    if (isEdit) setEditUsers([])
    else setSelectedUsers([])
  }

  function bukaTambah() {
    setEditId(null); setNama(''); setSelectedUsers([])
    // DEFAULT: USER YANG LAGI LOGIN KECEK OTOMATIS, BIAR NGGAK KELOCK SENDIRI
    if (user) {
      const me = namaUser(user)
      if (me) setSelectedUsers([me])
    }
    setShowForm(true)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setNama(''); setSelectedUsers([]); setEditNama(''); setEditUsers([])
  }

  async function simpanTambah() {
    if (!nama.trim()) return alert('Nama toko belum diisi')
    // SIMPAN USER AKSES JADI STRING "admin, lokong" - BIAR COMPATIBLE SAMA TAMPILAN LAMA "User: ..."
    const usersStr = usersKeString(selectedUsers)
    // COBA SIMPAN KE KOLOM users, KALAU KOLOMNYA NGGAK ADA, COBA user_akses
    let payload = { nama: nama.trim(), users: usersStr, user_akses: usersStr }
    let { error } = await supabase.from('tokos').insert([payload])
    if (error) {
      // RETRY CUMA NAMA + users
      const r2 = await supabase.from('tokos').insert([{ nama: nama.trim(), users: usersStr }])
      if (r2.error) {
        // RETRY TERAKHIR CUMA NAMA AJA (BIAR NGGAK GAGAL TOTAL)
        const r3 = await supabase.from('tokos').insert([{ nama: nama.trim() }])
        if (r3.error) return alert(r3.error.message)
      }
    }
    tutupForm()
    await load()
    // KASIH TAU PAGE.TSX BIAR DAFTAR TOKO DI HEADER LANGSUNG UPDATE
    if (onTokoChanged) onTokoChanged()
    alert('Toko baru tersimpan!')
  }

  function bukaEdit(t) {
    setEditId(t.id)
    setEditNama(t.nama || t.nama_toko || t.name || '')
    setEditUsers(parseUsers(t))
    setShowForm(true)
  }

  async function simpanEdit() {
    if (!editNama.trim()) return alert('Nama toko belum diisi')
    const usersStr = usersKeString(editUsers)
    let { error } = await supabase.from('tokos').update({ nama: editNama.trim(), users: usersStr, user_akses: usersStr }).eq('id', editId)
    if (error) {
      const r2 = await supabase.from('tokos').update({ nama: editNama.trim(), users: usersStr }).eq('id', editId)
      if (r2.error) {
        const r3 = await supabase.from('tokos').update({ nama: editNama.trim() }).eq('id', editId)
        if (r3.error) return alert(r3.error.message)
      }
    }
    tutupForm()
    await load()
    if (onTokoChanged) onTokoChanged()
  }

  async function hapus(t) {
    if (!confirm(`Yakin hapus toko "${t.nama || t.nama_toko || t.name}"?`)) return
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert(error.message)
    await load()
    if (onTokoChanged) onTokoChanged()
  }

  async function toggleAktif(t) {
    const baru = !(t.aktif ?? t.is_active ?? true)
    const { error } = await supabase.from('tokos').update({ aktif: baru, is_active: baru }).eq('id', t.id)
    if (error) {
      // KALAU NGGAK ADA KOLOM aktif, SKIP AJA
      console.log(error)
    }
    await load()
    if (onTokoChanged) onTokoChanged()
  }

  function fmtTgl(s) {
    if (!s) return ''
    return new Date(s).toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>🏪 Kelola Toko</b>
        <button onClick={showForm ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm ? 'Tutup' : '+ Tambah Toko'}</button>
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? 'Edit Toko' : 'Tambah Toko'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Toko</label>
          <input
            autoFocus={!editId}
            value={editId ? editNama : nama}
            onChange={e => editId ? setEditNama(e.target.value) : setNama(e.target.value)}
            placeholder="Nama toko, misal: TOKO XYZ"
            style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box', fontSize: 14 }}
          />

          {/* INPUT USER YANG BISA AKSES - BARU */}
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>User yang bisa akses toko ini</label>
          <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>Centang user yang boleh lihat & pakai toko ini. Kosong = semua user bisa akses.</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <button onClick={() => pilihSemua(!!editId)} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Pilih Semua</button>
            <button onClick={() => hapusSemua(!!editId)} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Hapus Semua</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto', border: '1px solid #eee', borderRadius: 8, padding: 8, background: '#f9fafb' }}>
            {allUsers.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada data user. User akan diambil dari tabel users.</div>}
            {allUsers.map((u, idx) => {
              const uname = namaUser(u)
              const cek = editId ? editUsers.includes(uname) : selectedUsers.includes(uname)
              return (
                <label key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#fff', padding: '8px 10px', borderRadius: 8, border: cek ? '2px solid #2563eb' : '1px solid #ddd', cursor: 'pointer' }}>
                  <input type="checkbox" checked={cek} onChange={e => toggleUser(uname, e.target.checked, !!editId)} style={{ width: 18, height: 18 }} />
                  <span style={{ fontWeight: 'bold', fontSize: 14 }}>{uname}</span>
                  {u.nama && u.username && u.nama !== u.username && <span style={{ fontSize: 12, color: '#888' }}>({u.nama})</span>}
                  {u.email && <span style={{ fontSize: 12, color: '#888' }}>{u.email}</span>}
                </label>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginTop: 6 }}>
            Dipilih: {(editId ? editUsers : selectedUsers).length > 0 ? (editId ? editUsers : selectedUsers).join(', ') : 'Semua user (kosong)'}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <button onClick={editId ? simpanEdit : simpanTambah} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ fontSize: 14 }}>Daftar Toko</b>
      {loading && <div style={{ textAlign: 'center', color: '#888', marginTop: 12 }}>Loading...</div>}
      {!loading && list.length === 0 && <div style={{ textAlign: 'center', color: '#888', padding: 20, background: '#fff', borderRadius: 10, marginTop: 8 }}>Belum ada toko. Klik + Tambah Toko.</div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
        {list.map(t => {
          const namaToko = t.nama || t.nama_toko || t.name || '-'
          const aktif = t.aktif ?? t.is_active ?? true
          const usersToko = parseUsers(t)
          const isPilih = String(t.id) === String(tokoId)
          return (
            <div key={t.id} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, border: isPilih ? '2px solid #2563eb' : '1px solid #eee', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15, textTransform: 'uppercase' }}>{namaToko}</b>
                  <div style={{ fontSize: 12, color: aktif ? '#16a34a' : '#888', fontWeight: 'bold' }}>• {aktif ? 'Aktif' : 'Nonaktif'}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{fmtTgl(t.created_at)}</div>
                  <div style={{ fontSize: 12, color: '#2563eb' }}>User: {usersToko.length > 0 ? usersToko.join(', ') : 'Semua user'}</div>
                  {isPilih && <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold' }}>✓ Sedang dipilih</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!aktif} onChange={() => toggleAktif(t)} /> Aktif
                  </label>
                  <button onClick={() => { if (onPilihToko) onPilihToko(t.id) }} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer', fontWeight: 'bold' }}>Pilih</button>
                  <button onClick={() => bukaEdit(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
                  <button onClick={() => hapus(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
