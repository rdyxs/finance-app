"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

function normalizeMenus(raw) {
  if (!raw) return {}
  if (Array.isArray(raw)) {
    const o = {}
    raw.forEach(m => { o[m] = ['read'] })
    return o
  }
  return raw || {}
}
function isAdminUser(u) {
  if (!u) return false
  return String(u.nama || '').toLowerCase() === 'admin' || String(u.email || '').toLowerCase() === 'admin'
}
function formatTanggal(iso) {
  if (!iso) return '-'
  try {
    return new Date(iso).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  } catch { return iso }
}

export default function KelolaToko({ user, tokoId, toko, onPilihToko, onTokoChanged }) {
  const [list, setList] = useState([])
  const [allUsers, setAllUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [isTambah, setIsTambah] = useState(true)
  const [editId, setEditId] = useState(null)
  const [editNama, setEditNama] = useState('')
  const [editIsActive, setEditIsActive] = useState(true)

  // Ganti password - per user di toko itu
  const [userGantiPw, setUserGantiPw] = useState(null) // id user
  const [passwordBaru, setPasswordBaru] = useState('')

  // === HAK AKSES MENU TOKO - DARI KELOLA USER ===
  const isAdmin = isAdminUser(user)
  const perms = isAdmin ? ['read', 'add', 'edit', 'delete'] : (normalizeMenus(user?.allowed_menus)['toko'] || [])
  const canRead = perms.includes('read')
  const canAdd = perms.includes('add')
  const canEdit = perms.includes('edit')
  const canDelete = perms.includes('delete')

  // Toko yang boleh dilihat user ini
  const allowedTokoIds = isAdmin ? null : (user?.allowed_tokos || []).map(x => String(x))

  function usersUntukToko(tokoIdX) {
    return allUsers.filter(u => {
      const arr = u.allowed_tokos || []
      if (!Array.isArray(arr)) return false
      return arr.map(x => String(x)).includes(String(tokoIdX))
    })
  }

  async function load() {
    setLoading(true)
    const [rToko, rUser] = await Promise.all([
      supabase.from('tokos').select('*').order('created_at', { ascending: false }),
      supabase.from('app_users').select('*').order('created_at', { ascending: false })
    ])
    let tokos = rToko.error ? [] : (rToko.data || [])
    // Filter: cuma toko yang user boleh akses
    if (!isAdmin && allowedTokoIds) {
      tokos = tokos.filter(t => allowedTokoIds.includes(String(t.id)))
    }
    setList(tokos)
    if (!rUser.error) setAllUsers(rUser.data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [user?.id])

  // === CENTANG AKTIF / NONAKTIF - CUMA KALAU PUNYA EDIT ===
  async function toggleAktif(t, e) {
    e.stopPropagation()
    if (!canEdit) return
    const baru = t.is_active === false ? true : false
    setList(prev => prev.map(x => x.id === t.id ? { ...x, is_active: baru } : x))
    const { error } = await supabase.from('tokos').update({ is_active: baru }).eq('id', t.id)
    if (error) {
      alert(error.message)
      setList(prev => prev.map(x => x.id === t.id ? { ...x, is_active: !baru } : x))
    } else if (onTokoChanged) onTokoChanged()
  }

  function bukaTambah() {
    setIsTambah(true); setEditId(null); setEditNama(''); setEditIsActive(true); setShowForm(true)
  }
  function bukaEdit(t) {
    if (!canEdit) return
    setIsTambah(false); setEditId(t.id); setEditNama(t.nama || t.name || ''); setEditIsActive(t.is_active !== false); setShowForm(true)
  }
  function tutupForm() {
    setShowForm(false); setEditId(null); setEditNama(''); setEditIsActive(true); setUserGantiPw(null); setPasswordBaru('')
  }

  async function simpanTambah() {
    if (!editNama.trim()) return alert('Nama toko belum diisi')
    const { data, error } = await supabase.from('tokos').insert([{ nama: editNama.trim(), is_active: editIsActive }]).select().single()
    if (error) return alert(error.message)
    // Toko baru langsung dikasih ke admin + user yang bikin (biar langsung keliatan)
    if (!isAdmin && user?.id) {
      const lama = Array.isArray(user.allowed_tokos) ? user.allowed_tokos : []
      await supabase.from('app_users').update({ allowed_tokos: [...lama, Number(data.id)] }).eq('id', user.id)
    }
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }

  async function simpanEdit() {
    // EDIT CUMA GANTI NAMA TOKO + AKTIF, NGGAK UBAH USER
    if (!editNama.trim()) return alert('Nama toko belum diisi')
    const { error } = await supabase.from('tokos').update({ nama: editNama.trim(), is_active: editIsActive }).eq('id', editId)
    if (error) return alert(error.message)
    tutupForm(); load(); if (onTokoChanged) onTokoChanged()
  }

  async function hapusToko(t) {
    if (!canDelete) return
    if (!confirm(`Yakin hapus toko "${t.nama || t.name}"? Semua data toko ini ikut terhapus?`)) return
    const { error } = await supabase.from('tokos').delete().eq('id', t.id)
    if (error) return alert(error.message)
    load(); if (onTokoChanged) onTokoChanged()
  }

  // === GANTI PASSWORD USER SENDIRI / USER DI TOKO ITU ===
  async function simpanPasswordUser(u) {
    if (!passwordBaru.trim()) return alert('Password baru belum diisi')
    // User biasa cuma boleh ganti password sendiri, admin boleh gantiin siapa aja
    if (!isAdmin && String(u.id) !== String(user?.id)) return alert('Kamu hanya bisa ganti password sendiri')
    const { error } = await supabase.from('app_users').update({ password: passwordBaru.trim() }).eq('id', u.id)
    if (error) return alert(error.message)
    alert(`Password ${u.email || u.nama} berhasil diganti`)
    setUserGantiPw(null); setPasswordBaru('')
  }

  if (loading) return <div style={{ padding: 16, textAlign: 'center' }}>Memuat...</div>
  if (!canRead) return <div style={{ padding: 16, textAlign: 'center', color: '#888' }}>Kamu tidak punya akses Lihat menu Kelola Toko</div>

  return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <b style={{ color: '#2563eb', fontSize: 16 }}>🏪 Kelola Toko</b>
        {canAdd && (
          <button onClick={showForm && isTambah ? tutupForm : bukaTambah} style={{ padding: '8px 12px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>{showForm && isTambah ? 'Tutup' : '+ Tambah Toko'}</button>
        )}
      </div>

      {showForm && (
        <div style={{ background: '#fff', padding: 16, borderRadius: 10, marginBottom: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
          <b style={{ fontSize: 14 }}>{isTambah ? 'Tambah Toko' : 'Edit Toko - Ganti Nama Saja'}</b>
          <label style={{ display: 'block', fontSize: 13, fontWeight: 'bold', marginTop: 12 }}>Nama Toko</label>
          <input value={editNama} onChange={e => setEditNama(e.target.value)} placeholder="Nama toko" style={{ width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ddd', margin: '6px 0', boxSizing: 'border-box' }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={editIsActive} onChange={e => setEditIsActive(e.target.checked)} /> Toko Aktif
          </label>
          <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Kalau tidak aktif, toko tidak muncul di pilihan user biasa.</div>

          {/* User yang akses toko ini + ganti password */}
          {!isTambah && (
            <>
              <b style={{ display: 'block', fontSize: 13, marginTop: 14 }}>User yang mengakses toko ini</b>
              <div style={{ border: '1px solid #eee', borderRadius: 8, marginTop: 6 }}>
                {usersUntukToko(editId).map((u, idx) => (
                  <div key={u.id} style={{ padding: '10px', borderTop: idx === 0 ? 'none' : '1px solid #f0f0f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 13, fontWeight: 'bold' }}>{u.email || u.nama} {String(u.id) === String(user?.id) ? '(Kamu)' : ''}</span>
                      {(isAdmin || String(u.id) === String(user?.id)) && (
                        <button onClick={() => { setUserGantiPw(String(userGantiPw) === String(u.id) ? null : u.id); setPasswordBaru('') }} style={{ padding: '4px 10px', borderRadius: 20, border: 'none', background: '#f0f7ff', color: '#2563eb', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>Ganti Password</button>
                      )}
                    </div>
                    {String(userGantiPw) === String(u.id) && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <input type="password" value={passwordBaru} onChange={e => setPasswordBaru(e.target.value)} placeholder="Password baru" style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #ddd', boxSizing: 'border-box' }} />
                        <button onClick={() => simpanPasswordUser(u)} style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
                      </div>
                    )}
                  </div>
                ))}
                {usersUntukToko(editId).length === 0 && <div style={{ padding: 10, fontSize: 13, color: '#888' }}>Belum ada user yang bisa akses</div>}
              </div>
            </>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <button onClick={isTambah ? simpanTambah : simpanEdit} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {!isTambah && canDelete && (
              <button onClick={() => hapusToko({ id: editId, nama: editNama })} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>
            )}
            <button onClick={tutupForm} style={{ flex: 1, padding: 10, borderRadius: 8, border: 'none', background: '#fda4af', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </div>
      )}

      <b style={{ display: 'block', fontSize: 14, marginBottom: 8 }}>Daftar Toko</b>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {list.map(t => {
          const aktif = t.is_active !== false
          const sedangDipilih = String(t.id) === String(tokoId)
          const usersToko = usersUntukToko(t.id)
          return (
            <div key={t.id} style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.06)', border: sedangDipilih ? '2px solid #2563eb' : '1px solid transparent', opacity: aktif ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div>
                  <b style={{ fontSize: 14 }}>{t.nama || t.name}</b>
                  <div style={{ fontSize: 12, color: aktif ? '#16a34a' : '#888', fontWeight: 'bold' }}>• {aktif ? 'Aktif' : 'Nonaktif'}</div>
                  <div style={{ fontSize: 12, color: '#888' }}>{formatTanggal(t.created_at)}</div>
                  <div style={{ fontSize: 12, color: '#2563eb', marginTop: 2 }}>
                    User: {usersToko.length > 0 ? usersToko.map(u => u.email || u.nama).join(', ') : 'Belum ada user yang bisa akses'}
                  </div>
                  {sedangDipilih && <div style={{ fontSize: 12, color: '#2563eb', fontWeight: 'bold', marginTop: 2 }}>✓ Sedang dipilih</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {canEdit && (
                    <label onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                      <input type="checkbox" checked={aktif} onChange={(e) => toggleAktif(t, e)} /> Aktif
                    </label>
                  )}
                  <button onClick={() => onPilihToko && onPilihToko(t)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef2ff', color: '#333', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>Pilih</button>
                  {canEdit && <button onClick={() => bukaEdit(t)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#eef2ff', color: '#333', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>Edit</button>}
                  {canDelete && <button onClick={() => hapusToko(t)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', background: '#fee2e2', color: '#dc2626', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button>}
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
