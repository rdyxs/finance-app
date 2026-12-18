"use client"
import { useState, useEffect } from 'react'
import { supabase } from '../supabase'

function nilai(t) { return Number(t.jumlah ?? t.nominal ?? t.amount ?? 0) || 0 }
function fmt(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }

export default function Akun({ user, tokoId, toko }) {
  const tokoIdNum = tokoId ? Number(tokoId) : null
  const [akuns, setAkuns] = useState([])
  const [saldoPerAkun, setSaldoPerAkun] = useState({})
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editId, setEditId] = useState(null)
  const [formNama, setFormNama] = useState('')

  useEffect(() => {
    if (!tokoIdNum) { setAkuns([]); setSaldoPerAkun({}); setLoading(false); return }
    load()
  }, [tokoId])

  async function load() {
    setLoading(true)
    const { data: listAkun } = await supabase.from('akuns').select('*').eq('toko_id', tokoIdNum).order('nama', { ascending: true })
    const akunList = listAkun || []
    setAkuns(akunList)
    const akunIds = akunList.map(a => a.id)
    let listTrx = []
    if (akunIds.length > 0) {
      const { data: trx } = await supabase.from('transaksis').select('*').in('akun_id', akunIds)
      listTrx = trx || []
    }
    const saldoMap = {}
    akunList.forEach(a => { saldoMap[a.id] = 0 })
    listTrx.forEach(t => {
      const akunId = t.akun_id ?? t.akun ?? t.id_akun
      if (akunId == null || !(akunId in saldoMap)) return
      const jumlah = nilai(t)
      const jenis = String(t.jenis ?? t.tipe ?? t.type ?? '').toLowerCase()
      if (jenis === 'masuk' || jenis === 'in' || jenis === 'pemasukan') saldoMap[akunId] += jumlah
      else if (jenis === 'keluar' || jenis === 'out' || jenis === 'pengeluaran') saldoMap[akunId] -= jumlah
    })
    setSaldoPerAkun(saldoMap)
    setLoading(false)
  }
    function bukaTambah() {
    setEditId(null)
    setFormNama('')
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function bukaEdit(a) {
    setEditId(a.id)
    setFormNama(a.nama || '')
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function tutupForm() {
    setShowForm(false)
    setEditId(null)
    setFormNama('')
  }

  async function simpanAkun(e) {
    if (e) e.preventDefault()
    if (!formNama.trim()) return alert('Nama akun belum diisi')
    if (!tokoIdNum) return alert('Pilih toko dulu')
    if (editId) {
      const { error } = await supabase.from('akuns').update({ nama: formNama.trim() }).eq('id', editId).eq('toko_id', tokoIdNum)
      if (error) return alert(error.message)
    } else {
      const { error } = await supabase.from('akuns').insert([{ nama: formNama.trim(), toko_id: tokoIdNum }])
      if (error) return alert(error.message)
    }
    tutupForm()
    load()
  }

  async function hapusAkun(a) {
    if (!a) return
    const { data: trx } = await supabase.from('transaksis').select('id').eq('akun_id', a.id).limit(1)
    if (trx && trx.length > 0) return alert('Akun tidak bisa dihapus karena sudah ada transaksinya.')
    if (!confirm('Yakin hapus akun ' + a.nama + '?')) return
    const { error } = await supabase.from('akuns').delete().eq('id', a.id).eq('toko_id', tokoIdNum)
    if (error) return alert(error.message)
    tutupForm()
    load()
  }

  function hapusAkunEdit() {
    const a = akuns.find(function(x) { return x.id === editId })
    hapusAkun(a)
  }

  const totalSaldo = akuns.reduce((sum, a) => sum + (Number(saldoPerAkun[a.id]) || 0), 0)
    return (
    <div style={{ padding: 16, maxWidth: 720, margin: '0 auto', paddingBottom: 100 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <b style={{ fontSize: 18 }}>Daftar Akun</b>
          <div style={{ fontSize: 13, color: '#666', marginTop: 2 }}>{toko ? (toko.nama || toko.nama_toko || '') : ''} - {akuns.length} akun</div>
        </div>
        <button onClick={bukaTambah} style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#2563eb', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>+ Tambah Akun</button>
      </div>

      {showForm && (
                <form onSubmit={simpanAkun} style={{ background: '#fff', padding: 16, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16, border: '2px solid #2563eb' }}>
          <b>{editId ? 'Edit Akun' : 'Tambah Akun'}</b>
          <b style={{ fontSize: 14 }}>Nama Akun</b>
          <input autoFocus value={formNama} onChange={e => setFormNama(e.target.value)} placeholder="cth: 1 - Kas, 2 - BCA, 3 - BSI" style={{ padding: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 14 }} />
          <div style={{ display: 'flex', gap: 8 }}>
            <button style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#16a34a', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Simpan</button>
            {editId ? <button type="button" onClick={hapusAkunEdit} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#dc2626', color: '#fff', fontWeight: 'bold', cursor: 'pointer' }}>Hapus</button> : null}
            <button type="button" onClick={tutupForm} style={{ flex: 1, padding: 12, borderRadius: 8, border: 'none', background: '#fecdd3', color: '#881337', fontWeight: 'bold', cursor: 'pointer' }}>Batal</button>
          </div>
        </form>
      )}

      <div style={{ background: '#fff', borderRadius: 8, overflow: 'hidden', border: '1px solid #000' }}>
        <div style={{ display: 'flex', background: '#ffff00', borderBottom: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000' }}>Daftar Akun</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>Saldo</div>
        </div>
        {loading && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Loading...</div>}
        {!loading && akuns.length === 0 && <div style={{ padding: 12, textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada akun untuk toko ini. Klik + Tambah Akun.</div>}
        {akuns.map((a, i) => (
          <div key={a.id} onClick={() => bukaEdit(a)} style={{ display: 'flex', background: i % 2 === 0 ? '#ffffff' : '#d9eefb', borderBottom: '1px solid #ddd', fontSize: 14, cursor: 'pointer' }}>
            <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #ddd', fontWeight: 'bold' }}>{a.nama} <span style={{ fontSize: 11, color: '#2563eb', fontWeight: 'normal' }}>›</span></div>
            <div style={{ width: 130, padding: '6px 10px', textAlign: 'right', fontWeight: 'bold', color: (Number(saldoPerAkun[a.id]) || 0) < 0 ? '#dc2626' : '#000' }}>{fmt(saldoPerAkun[a.id])}</div>
          </div>
        ))}
        <div style={{ display: 'flex', background: '#ffff00', borderTop: '1px solid #000', fontWeight: 'bold', fontSize: 14 }}>
          <div style={{ flex: 1, padding: '6px 10px', borderRight: '1px solid #000', textAlign: 'right' }}>Jumlah Saldo</div>
          <div style={{ width: 130, padding: '6px 10px', textAlign: 'right' }}>{fmt(totalSaldo)}</div>
        </div>
      </div>

      <div style={{ fontSize: 12, color: '#888', marginTop: 8 }}>Klik nama akun untuk Edit / Hapus. Akun yang sudah ada transaksinya tidak bisa dihapus.</div>
    </div>
  )
}
