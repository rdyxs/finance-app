"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function Transaksi() {
  const [jenis, setJenis] = useState('masuk')
  const [akuns, setAkuns] = useState([])
  const [akunId, setAkunId] = useState('')
  const [akunTujuanId, setAkunTujuanId] = useState('')
  const [jumlah, setJumlah] = useState('')
  const [keterangan, setKeterangan] = useState('')
  const [tanggal, setTanggal] = useState(new Date().toISOString().slice(0,10))
  const [histori, setHistori] = useState([])

  async function loadAkuns() {
    const { data } = await supabase.from('akuns').select('*').order('id')
    setAkuns(data || [])
    if (data?.length && !akunId) setAkunId(String(data[0].id))
  }
  async function loadHistori(id) {
    if (!id) return
    const { data } = await supabase.from('transaksis')
      .select('*').or(`akun_id.eq.${id},akun_tujuan_id.eq.${id}`)
      .order('created_at', { ascending: false })
    setHistori(data || [])
  }

  useEffect(() => { loadAkuns() }, [])
  useEffect(() => { loadHistori(akunId) }, [akunId])

  async function handleSimpan() {
    if (!akunId || !jumlah) return alert('Pilih akun & isi jumlah')
    if (jenis === 'pindah_dana' && (!akunTujuanId || akunTujuanId === akunId))
      return alert('Pilih akun tujuan yang beda')
    const { error } = await supabase.from('transaksis').insert({
      jenis, akun_id: Number(akunId),
      akun_tujuan_id: jenis === 'pindah_dana' ? Number(akunTujuanId) : null,
      jumlah: Number(jumlah), keterangan, tanggal
    })
    if (error) return alert(error.message)
    setJumlah(''); setKeterangan('')
    loadHistori(akunId)
    alert('Tersimpan!')
  }

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {['masuk','keluar','pindah_dana'].map(j => (
          <button key={j} onClick={() => setJenis(j)}
            style={{ flex: 1, padding: 12, borderRadius: 10, border: 'none', background: jenis===j ? '#111' : '#e5e7eb', color: jenis===j ? '#fff' : '#111', textTransform: 'capitalize' }}>
            {j === 'pindah_dana' ? 'Pindah Dana' : j}
          </button>
        ))}
      </div>

      <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <label>Nama Akun
          <select value={akunId} onChange={e => setAkunId(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
            {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
          </select>
        </label>
        {jenis === 'pindah_dana' && (
          <label>Akun Tujuan
            <select value={akunTujuanId} onChange={e => setAkunTujuanId(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }}>
              <option value="">Pilih tujuan</option>
              {akuns.map(a => <option key={a.id} value={a.id}>{a.nama}</option>)}
            </select>
          </label>
        )}
        <label>Tanggal
          <input type="date" value={tanggal} onChange={e => setTanggal(e.target.value)} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        </label>
        <label>Jumlah
          <input type="number" value={jumlah} onChange={e => setJumlah(e.target.value)} placeholder="0" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        </label>
        <label>Keterangan
          <input value={keterangan} onChange={e => setKeterangan(e.target.value)} placeholder="Opsional" style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        </label>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
        <button onClick={handleSimpan} style={{ flex: 1, padding: 14, borderRadius: 10, background: '#111', color: '#fff', border: 'none' }}>Simpan</button>
        <button onClick={() => { setJumlah(''); setKeterangan('') }} style={{ flex: 1, padding: 14, borderRadius: 10, background: '#e5e7eb', border: 'none' }}>Batal</button>
      </div>

      <h3 style={{ marginTop: 24 }}>Histori Akun yang Dipilih</h3>
      {histori.length === 0 && <p style={{ color: '#888' }}>Belum ada transaksi</p>}
      {histori.map(t => (
        <div key={t.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8 }}>
          <b>{t.jenis}</b> - Rp {Number(t.jumlah).toLocaleString('id-ID')}
          <div style={{ fontSize: 12, color: '#666' }}>{t.keterangan || '-'} | {formatJam(t.updated_at)}</div>
        </div>
      ))}
    </div>
  )
}
