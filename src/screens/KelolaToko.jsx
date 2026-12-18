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

  // NAMA TAMPILAN USER: nama (email) - misal: lopoo (lopoo@gmail.com)
  function labelUser(u) {
    if (!u) return '-'
    if (u.nama && u.email && u.nama !== u.email) return `${u.nama} (${u.email})`
    return u.nama || u.email || String(u.id)
  }
  function namaUser(u) {
    return u.nama || u.email || String(u.id || '')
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
    if (!error && data) {
      setAllUsers(data)
      return data
    }
    console.log('app_users error', error)
    setAllUsers([])
    return []
  }

  async function load() {
    setLoading(true)
    const [rToko, rUser] = await Promise.all([
      supabase.from('tokos').select('*').order('created_at', { ascending: false }),
      supabase.from('app_users').select('*').order('created_at', { ascending: false })
    ])
    if (!rToko.error) setList(rToko.data || [])
    if (!rUser.error) setAllUsers(rUser.data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  function toggleUser(userId, checked, isEdit) {
    if (isEdit) setEditUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
    else setSelectedUsers(prev => checked ? [...prev, userId] : prev.filter(x => String(x) !== String(userId)))
  }
  function pilihSemua(isEdit) {
    const semua = allUsers.map(u => u.id)
    if (isEdit) setEditUsers(semua)
    else setSelectedUsers(semua)
  }
  function hapusSemua(isEdit) {
    if (isEdit) setEditUsers([])
    else setSelectedUsers([])
  }

  // SYNC KE app_users: USER YANG DICENTANG -> allowed_tokos DITAMBAH ID TOKO INI
  // USER YANG NGGAK DICENTANG -> allowed_tokos DIHAPUS ID TOKO INI
  async function syncAksesToko(tokoIdX, userIdsTerpilih) {
    const terpilihSet = new Set((userIdsTerpilih || []).map(x => String(x)))
    for (const u of allUsers) {
      const lama = Array.isArray(u.allowed_tokos) ? u.allowed_tokos.map(x => String(x)) : []
      const mauPunya = terpilihSet.has(String(u.id))
      const sudahPunya = lama.includes(String(tokoIdX))
      if (mauPunya === sudahPunya) continue
      let baru
      if (mauPunya) baru = [...lama, tokoIdX]
      else baru = lama.filter(x => String(x) !== String(tokoIdX))
      // SIMPAN JADI ARRAY OF NUMBER BIAR SAMA KAYAK KelolaUser.jsx
      const baruNum = baru.map(x => Number(x)).filter(n => !isNaN(n))
      await supabase.from('app_users').update({ allowed_tokos: baruNum }).eq('id', u.id)
    }
  }

  function bukaTambah() {
    setEditId(null); setNama(''); setSelectedUsers([])
    setShowForm(true)
    loadUsers()
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setNama(''); setSelectedUsers([]); setEditNama(''); setEditUsers([])
  }

  async function simpanTambah() {
    if (!nama.trim()) return alert('Nama toko belum diisi')
    // 1. BUAT TOKO DULU
    const { data, error } = await supabase.from('tokos').insert([{ nama: nama.trim() }]).select().single()
    if (error) return alert(error.message)
    const tokoBaruId = data?.id
    // 2. SYNC AKSES KE app_users - INI YANG BIKIN BENERAN BISA AKSES
    if (tokoBaruId) {
      const usersStr = selectedUsers.map(id => {
        const u = allUsers.find(x => String(x.id) === String(id))
        return u ? namaUser(u) : String(id)
      }).join(', ')
      // SIMPAN JUGA DI TOKO BIAR DI DAFTAR TOKO KELIHATAN (CADANGAN TAMPILAN)
      await supabase.from('tokos').update({ users: usersStr }).eq('id', tokoBaruId).then(() => {})
      await syncAksesToko(tokoBaruId, selectedUsers)
    }
    tutupForm()
    await load()
    if (onTokoChanged) onTokoChanged()
    alert('Toko baru tersimpan + akses user sudah di-update!')
  }

  function bukaEdit(t) {
    setEditId(t.id)
    setEditNama(t.nama || t.nama_toko || t.name || '')
    // AMBIL DARI app_users, BUKAN DARI KOLOM users DI TOKO (YANG KOSONG)
    setEditUsers(usersUntukToko(t.id).map(u => u.id))
    setShowForm(true)
    loadUsers()
  }

  async function simpanEdit() {
    if (!editNama.trim()) return alert('Nama toko belum diisi')
    const { error } = await supabase.from('tokos').update({ nama: editNama.trim() }).eq('id', editId)
    if (error) return alert(error.message)
    const usersStr = editUsers.map(id => {
      const u = allUsers.find(x => String(x.id) === String(id))
      return u ? namaUser(u) : String(id)
    }).join(', ')
    await supabase.from('tokos').update({ users: usersStr }).eq('id', editId).then(() => {})
    await syncAksesToko(editId, editUsers)
    tutupForm()
    await load()
    if (onTokoChanged) onTokoChanged()
    alert('Toko berhasil di-edit + akses user sudah di-update!')
  }

  async function hapus(t) {
    if (!confirm(`Yakin hapus toko "${t.nama || t.nama_toko || t.name}"?`)) return
    // HAPUS JUGA DARI allowed_tokos SEMUA USER BIAR NGGAK NYANGKUT
    for (const u of allUsers) {
      const lama = Array.isArray(u.allowed_tokos) ? u.allowed_tokos.map(x => String(x)) : []
      if (!lama.includes(String(t.id))) continue
      const baru = lama.filter(x => String(x) !== String(t.id)).map(x => Number(x))
      await supabase.from('app_users').update({ allowed_tokos: baru }).eq('id', u.id)
    }
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert(error.message)
    await load()
    if (onTokoChanged) onTokoChanged()
  }

  async function toggleAktif(t) {
    const baru = !(t.aktif ?? t.is_active ?? true)
    await supabase.from('tokos').update({ aktif: baru, is_active: baru }).eq('id', t.id)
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

          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 8 }}>User yang bisa akses toko ini ({allUsers.length} user - dari app_users)</label>
          <div style={{ fontSize: 12, color: '#888', marginBottom: 6 }}>Centang user yang boleh akses toko ini. Ini akan update `allowed_tokos` di Kelola User, jadi beneran bisa login ke toko ini.</div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
            <button type="button" onClick={() => pilihSemua(!!editId)} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #2563eb', background: '#eef2ff', color: '#2563eb', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Pilih Semua</button>
            <button type="button" onClick={() => hapusSemua(!!editId)} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>Hapus Semua</button>
            <button type="button" onClick={loadUsers} style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #ddd', background: '#fff', fontWeight: 'bold', cursor: 'pointer', fontSize: 12 }}>🔄 Refresh User</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto', border: '1px solid #eee', borderRadius: 8, padding: 8, background: '#f9fafb' }}>
            {allUsers.length === 0 && <div style={{ fontSize: 13, color: '#888' }}>Belum ada user di app_users. Buat dulu di 👥 Kelola User.</div>}
            {allUsers.map((u) => {
              const cek = editId ? editUsers.map(x => String(x)).includes(String(u.id)) : selectedUsers.map(x => String(x)).includes(String(u.id))
              return (
                <label key={u.id} style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#fff', padding: '8px 10px', borderRadius: 8, border: cek ? '2px solid #2563eb' : '1px solid #ddd', cursor: 'pointer' }}>
                  <input type="checkbox" checked={cek} onChange={e => toggleUser(u.id, e.target.checked, !!editId)} style={{ width: 18, height: 18 }} />
                  <span style={{ fontWeight: 'bold', fontSize: 14 }}>{u.nama || '-'}</span>
                  <span style={{ fontSize: 12, color: '#888' }}>{u.email || ''}</span>
                </label>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginTop: 6 }}>
            Dipilih: {(editId ? editUsers : selectedUsers).length > 0
              ? (editId ? editUsers : selectedUsers).map(id => {
                  const u = allUsers.find(x => String(x.id) === String(id))
                  return u ? namaUser(u) : String(id)
                }).join(', ')
              : 'Belum ada yang dipilih = nggak ada user yang bisa akses (kecuali admin)'}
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
          // HITUNG DARI app_users.allowed_tokos - BUKAN DARI KOLOM users YANG KOSONG
          const usersToko = usersUntukToko(t.id)
          const isPilih = String(t.id) === String(tokoId)
          return (
            <div key={t.id} style={{ background: '#fff', padding: '12px 14px', borderRadius: 10, border: isPilih ? '2px solid #2563eb' : '1px solid #eee', boxShadow: '0 2px 8px rgba(0,0,0,0.04)' }}>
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
