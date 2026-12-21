"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

export default function KelolaToko({ user, tokoId, toko, onPilihToko, onTokoChanged }) {
  const [list, setList] = useState([])
  const [allUsers, setAllUsers] = useState([]) // dari app_users
  const [loading, setLoading] = useState(true)
  const [nama, setNama] = useState('')
  const [selectedUsers, setSelectedUsers] = useState([]) // array id user (app_users.id)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [editNama, setEditNama] = useState('')
  const [editUsers, setEditUsers] = useState([])

  // === GANTI PASSWORD SENDIRI ===
  const [passwordBaru, setPasswordBaru] = useState('')
  const [showGantiPw, setShowGantiPw] = useState(false)

  // === AKSES: admin full, user biasa cuma toko yang dikasih akses ===
  function isAdminUser(u) {
    if (!u) return false
    return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
  }
  const isAdmin = isAdminUser(user)
  // User biasa boleh liat toko ini nggak? Admin boleh semua.
  function bolehLihatToko(tokoIdX) {
    if (isAdmin) return true
    const boleh = (user?.allowed_tokos || []).map(x => String(x))
    return boleh.includes(String(tokoIdX))
  }

  // NAMA TAMPILAN USER: nama (email) - misal: lopoo (lopoo@gmail.com)
  function labelUser(u) {
    if (!u) return '-'
    if (u.nama && u.email && u.nama !== u.email) return `${u.nama} (${u.email})`
    return u.nama || u.email || String(u.id)
  }
  function namaUser(u) {
    return u.nama || u.email || String(u.id || '')
  }
  function fmtTgl(s) {
    if (!s) return '-'
    try { return new Date(s).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }
    catch { return s }
  }

  // USER YANG BISA AKSES TOKO INI = YANG allowed_tokos-NYA ADA ID TOKO INI
  function usersUntukToko(tokoIdX) {
    return allUsers.filter(u => {
      const arr = u.allowed_tokos || []
      if (!Array.isArray(arr)) return false
      return arr.map(x => String(x)).includes(String(tokoIdX))
    })
  }

  async function loadUsers() {
    const { data, error } = await supabase.from('app_users').select('*').order('created_at', { ascending: false })
    if (!error && data) { setAllUsers(data); return data }
    console.log('app_users error', error)
    setAllUsers([]); return []
  }

  async function load() {
    setLoading(true)
    const [rToko, rUser] = await Promise.all([
      supabase.from('tokos').select('*').order('created_at', { ascending: false }),
      supabase.from('app_users').select('*').order('created_at', { ascending: false })
    ])
    // === AKSES: user biasa cuma liat toko yang dikasih akses ===
    let tokos = rToko.error ? [] : (rToko.data || [])
    if (!isAdmin) {
      const boleh = (user?.allowed_tokos || []).map(x => String(x))
      tokos = tokos.filter(t => boleh.includes(String(t.id)))
    }
    setList(tokos)
    if (!rUser.error) setAllUsers(rUser.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [user?.id])

  function toggleUser(userId, checked, isEdit) {
    if (!isAdmin) return // user biasa nggak boleh ganti user toko
    if (isEdit) setEditUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
    else setSelectedUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
  }
  function pilihSemua(isEdit) {
    if (!isAdmin) return
    const semua = allUsers.map(u => u.id)
    if (isEdit) setEditUsers(semua)
    else setSelectedUsers(semua)
  }
  function hapusSemua(isEdit) {
    if (!isAdmin) return
    if (isEdit) setEditUsers([])
    else setSelectedUsers([])
  }

  // SYNC KE app_users: USER YANG DICENTANG -> allowed_tokos DITAMBAH ID TOKO INI
  async function syncAksesToko(tokoIdX, userIdsTerpilih) {
    if (!isAdmin) return // user biasa nggak boleh sync akses
    const terpilihSet = new Set((userIdsTerpilih || []).map(x => String(x)))
    for (const u of allUsers) {
      const lama = Array.isArray(u.allowed_tokos) ? u.allowed_tokos.map(x => String(x)) : []
      const mauPunya = terpilihSet.has(String(u.id))
      const sudahPunya = lama.includes(String(tokoIdX))
      if (mauPunya === sudahPunya) continue
      let baru
      if (mauPunya) baru = [...lama, tokoIdX]
      else baru = lama.filter(x => String(x) !== String(tokoIdX))
      const baruNum = baru.map(x => Number(x)).filter(n => !isNaN(n))
      await supabase.from('app_users').update({ allowed_tokos: baruNum }).eq('id', u.id)
    }
  }

  function bukaTambah() {
    if (!isAdmin) return alert('Kamu tidak punya akses Tambah Toko')
    setEditId(null); setNama(''); setSelectedUsers([])
    setShowForm(true); setShowGantiPw(false); setPasswordBaru('')
    loadUsers()
  }
  function bukaEdit(t) {
    // User biasa: cuma boleh edit toko yang dikasih akses ke dia
    if (!bolehLihatToko(t.id)) return alert('Kamu tidak punya akses ke toko ini')
    setEditId(t.id); setEditNama(t.nama || t.name || '')
    setEditUsers(usersUntukToko(t.id).map(u => u.id))
    setShowForm(true); setShowGantiPw(false); setPasswordBaru('')
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setNama(''); setSelectedUsers([]); setEditNama(''); setEditUsers([]); setShowGantiPw(false); setPasswordBaru('')
  }

  async function simpanTambah() {
    if (!isAdmin) return alert('Kamu tidak punya akses Tambah Toko')
    if (!nama.trim()) return alert('Nama toko belum diisi')
    const { data, error } = await supabase.from('tokos').insert([{ nama: nama.trim(), is_active: true }]).select().single()
    if (error) return alert(error.message)
    if (selectedUsers.length > 0) await syncAksesToko(data.id, selectedUsers)
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }

  async function simpanEdit() {
    if (!bolehLihatToko(editId)) return alert('Kamu tidak punya akses ke toko ini')
    if (!editNama.trim()) return alert('Nama toko belum diisi')
    // === USER BIASA: CUMA GANTI NAMA DOANG. ADMIN: GANTI NAMA + USER ===
    if (isAdmin) {
      const { error } = await supabase.from('tokos').update({ nama: editNama.trim() }).eq('id', editId)
      if (error) return alert(error.message)
      await syncAksesToko(editId, editUsers)
    } else {
      const { error } = await supabase.from('tokos').update({ nama: editNama.trim() }).eq('id', editId)
      if (error) return alert(error.message)
      // is_active, user, dll NGGAK DIUBAH - biar nggak bisa diakalin
    }
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }

  // === GANTI PASSWORD SENDIRI ===
  async function simpanPassword() {
    if (!passwordBaru.trim()) return alert('Password baru belum diisi')
    if (passwordBaru.trim().length < 3) return alert('Password minimal 3 karakter')
    const { error } = await supabase.from('app_users').update({ password: passwordBaru.trim() }).eq('id', user.id)
    if (error) return alert(error.message)
    alert('Password berhasil diganti')
    setPasswordBaru(''); setShowGantiPw(false)
  }

  async function hapus(t) {
    if (!isAdmin) return alert('Kamu tidak punya akses Hapus Toko')
    if (!confirm(`Yakin hapus toko "${t.nama || t.name}"?`)) return
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert(error.message)
    load(); if (onTokoChanged) onTokoChanged()
  }

  async function toggleAktif(t) {
    if (!isAdmin) return alert('Hanya admin yang bisa ganti Aktif / Nonaktif toko')
    const baru = t.is_active === false ? true : false
    setList(prev => prev.map(x => x.id === t.id ? { ...x, is_active: baru } : x))
    const { error } = await supabase.from('tokos').update({ is_active: baru }).eq('id', t.id)
    if (error) { alert(error.message); setList(prev => prev.map(x => x.id === t.id ? { ...x, is_active: !baru } : x)) }
    else if (onTokoChanged) onTokoChanged()
  }

  if (loading) return <div style={{ padding: 16, textAlign: 'center' }}>Memuat...</div>

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>🏪 Kelola Toko</b>
        {/* === AKSES: tombol Tambah cuma buat admin === */}
        {isAdmin && <button onClick={showForm && !editId ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && !editId ? 'Tutup' : '+ Tambah Toko'}</button>}
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{editId ? (isAdmin ? 'Edit Toko' : 'Edit Nama Toko Saya') : 'Tambah Toko'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Toko</label>
          <input value={editId ? editNama : nama} onChange={e => editId ? setEditNama(e.target.value) : setNama(e.target.value)} placeholder="Nama toko" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          {!isAdmin && editId && <div style={{ fontSize: 12, color: '#888' }}>Kamu hanya bisa ganti nama toko yang dikelola kamu. User & status toko diatur admin.</div>}

          {/* === PILIH USER - CUMA ADMIN === */}
          {isAdmin && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                <b style={{ fontSize: 13 }}>User yang bisa akses toko ini</b>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => pilihSemua(!!editId)} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#eef2ff', fontSize: 11, fontWeight: 'bold', cursor: 'pointer' }}>Pilih Semua</button>
                  <button onClick={() => hapusSemua(!!editId)} style={{ padding: '4px 8px', borderRadius: 6, border: 'none', background: '#fee2e2', fontSize: 11, fontWeight: 'bold', cursor: 'pointer' }}>Hapus Semua</button>
                </div>
              </div>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6 }}>
                {allUsers.map((u, idx) => (
                  <label key={u.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '10px', fontSize: 13, borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0', cursor: 'pointer' }}>
                    <input type="checkbox" checked={(editId ? editUsers : selectedUsers).map(x => String(x)).includes(String(u.id))} onChange={e => toggleUser(u.id, e.target.checked, !!editId)} /> {labelUser(u)}
                  </label>
                ))}
                {allUsers.length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada user</div>}
              </div>
            </>
          )}

          {/* === GANTI PASSWORD - BUAT USER BIASA DI FORM EDIT-NYA === */}
          {editId && !isAdmin && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
                <b style={{ fontSize: 13 }}>Password Saya</b>
                <button onClick={() => { setShowGantiPw(!showGantiPw); setPasswordBaru('') }} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: '#f0f7ff', color: '#2563eb', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>{showGantiPw ? 'Tutup' : 'Ganti Password'}</button>
              </div>
              {showGantiPw && (
                <div style={{ background: '#f0f7ff', padding: 12, borderRadius: 8, marginTop: 8 }}>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 'bold' }}>Password Baru ({user?.email || user?.nama})</label>
                  <input type="password" value={passwordBaru} onChange={e => setPasswordBaru(e.target.value)} placeholder="Password baru" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
                  <button onClick={simpanPassword} style={{ width: '100%', padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan Password Baru</button>
                </div>
              )}
            </>
          )}

          {/* === INFO USER TOKO INI - DITAMPILIN AJA, NGGAK BISA DIUBAH BUAT USER BIASA === */}
          {editId && (
            <div style={{ marginTop: 12, fontSize: 12, color: '#888' }}>
              User yang bisa akses: {usersUntukToko(editId).length > 0 ? usersUntukToko(editId).map(u => namaUser(u)).join(', ') : 'Belum ada user'}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={editId ? simpanEdit : simpanTambah} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {/* Hapus cuma admin */}
            {editId && isAdmin && <button onClick={() => hapus({ id: editId, nama: editNama })} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ display: 'block', fontSize: 14, marginBottom: 8 }}>Daftar Toko</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {list.map(t => {
          const aktif = t.is_active !== false
          const isPilih = String(t.id) === String(tokoId)
          const usersToko = usersUntukToko(t.id)
          const namaToko = t.nama || t.name || `Toko ${t.id}`
          return (
            <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: isPilih ? '2px solid #2563eb' : '1px solid #eee', opacity: aktif ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 15, textTransform: 'uppercase' }}>{namaToko}</b>
                  <div style={{ fontSize: 12, color: aktif ? '#16a34a' : '#888', fontWeight: 'bold' }}>• {aktif ? 'Aktif' : 'Nonaktif'}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{fmtTgl(t.created_at)}</div>
                  <div style={{ fontSize: 12, color: '#2563eb' }}>
                    User: {usersToko.length > 0 ? usersToko.map(u => namaUser(u)).join(', ') : 'Belum ada user yang bisa akses'}
                  </div>
                  {isPilih && <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold' }}>✓ Sedang dipilih</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center', flexWrap: 'wrap' }}>
                  {/* Centang Aktif cuma admin */}
                  {isAdmin && (
                    <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                      <input type="checkbox" checked={!!aktif} onChange={() => toggleAktif(t)} /> Aktif
                    </label>
                  )}
                  <button onClick={() => { if (onPilihToko) onPilihToko(t.id) }} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer', fontWeight: 'bold' }}>Pilih</button>
                  <button onClick={() => bukaEdit(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#eef2ff', cursor: 'pointer' }}>Edit</button>
                  {isAdmin && <button onClick={() => hapus(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>}
                </div>
              </div>
            </div>
          )
        })}
        {list.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada toko yang bisa kamu akses</div>}
      </div>
    </div>
  )
}
