"use client"
import { useState, useEffect } from 'react'
import { supabase, formatJam } from '../supabase'

export default function Memo() {
  const [memos, setMemos] = useState([])
  const [judulBaru, setJudulBaru] = useState('')
  const [selected, setSelected] = useState(null)
  const [items, setItems] = useState([])
  const [ket, setKet] = useState('')
  const [nilai, setNilai] = useState('')
  const [isAngka, setIsAngka] = useState(true)

  async function loadMemos() {
    const { data } = await supabase.from('memos').select('*').order('id')
    // Hitung total per memo
    const withTotal = []
    for (const m of (data || [])) {
      const { data: its } = await supabase.from('memo_items').select('nilai,is_angka').eq('memo_id', m.id)
      const total = (its || []).filter(i => i.is_angka).reduce((s, i) => s + Number(i.nilai || 0), 0)
      const adaAngka = (its || []).some(i => i.is_angka)
      withTotal.push({ ...m, total, adaAngka })
    }
    setMemos(withTotal)
  }
  async function loadItems(memoId) {
    const { data } = await supabase.from('memo_items').select('*').eq('memo_id', memoId).order('id')
    setItems(data || [])
  }
  useEffect(() => { loadMemos() }, [])

  async function tambahMemo() {
    if (!judulBaru) return alert('Isi judul memo')
    await supabase.from('memos').insert({ judul: judulBaru })
    setJudulBaru(''); loadMemos()
  }
  async function bukaMemo(m) {
    setSelected(m); loadItems(m.id)
  }
  async function tambahItem() {
    if (!ket && !nilai) return alert('Isi keterangan / nilai')
    await supabase.from('memo_items').insert({
      memo_id: selected.id, keterangan: ket,
      nilai: isAngka ? Number(nilai || 0) : 0, is_angka: isAngka
    })
    setKet(''); setNilai(''); loadItems(selected.id); loadMemos()
  }
  async function hapusItem(id) {
    if (!confirm('Hapus baris ini?')) return
    await supabase.from('memo_items').delete().eq('id', id)
    loadItems(selected.id); loadMemos()
  }

  const total = items.filter(i => i.is_angka).reduce((s, i) => s + Number(i.nilai || 0), 0)

  // Kalau lagi buka 1 memo, tampil tabelnya
  if (selected) {
    return (
      <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
        <button onClick={() => { setSelected(null); loadMemos() }} style={{ padding: '8px 12px', borderRadius: 8, border: '1px solid #ddd', background: '#fff' }}>← Kembali</button>
        <h2 style={{ marginTop: 12 }}>{selected.judul}</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input value={ket} onChange={e => setKet(e.target.value)} placeholder="Keterangan / teks"
            style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
          <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input type="checkbox" checked={isAngka} onChange={e => setIsAngka(e.target.checked)} /> Ini angka (dijumlah)
          </label>
          {isAngka && <input type="number" value={nilai} onChange={e => setNilai(e.target.value)} placeholder="Nilai"
            style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />}
          <button onClick={tambahItem} style={{ padding: 12, borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>Tambah Baris</button>
        </div>

        <div style={{ marginTop: 16 }}>
          {items.map(it => (
            <div key={it.id} style={{ padding: 12, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
              <div><b>{it.keterangan || '-'}</b><div style={{ fontSize: 12, color: '#666' }}>{it.is_angka ? `Rp ${Number(it.nilai).toLocaleString('id-ID')}` : 'Teks'} | {formatJam(it.updated_at)}</div></div>
              <button onClick={() => hapusItem(it.id)} style={{ padding: '6px 12px', borderRadius: 6, border: '1px solid #ddd', background: '#fee' }}>Hapus</button>
            </div>
          ))}
        </div>
        <div style={{ padding: 14, background: '#111', color: '#fff', borderRadius: 10, marginTop: 12, display: 'flex', justifyContent: 'space-between' }}>
          <b>Total</b><b>Rp {total.toLocaleString('id-ID')}</b>
        </div>
      </div>
    )
  }

  // Kalau belum buka, tampil daftar judul
  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto', width: '100%' }}>
      <h2>Memo</h2>
      <div style={{ display: 'flex', gap: 8 }}>
        <input value={judulBaru} onChange={e => setJudulBaru(e.target.value)} placeholder="Judul memo baru"
          style={{ flex: 1, padding: 12, borderRadius: 8, border: '1px solid #ddd' }} />
        <button onClick={tambahMemo} style={{ padding: '12px 16px', borderRadius: 8, background: '#111', color: '#fff', border: 'none' }}>Tambah</button>
      </div>
      <div style={{ marginTop: 16 }}>
        {memos.map(m => (
          <div key={m.id} onClick={() => bukaMemo(m)} style={{ padding: 14, border: '1px solid #eee', borderRadius: 10, marginBottom: 8, cursor: 'pointer', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
            <div><b>{m.judul}</b><div style={{ fontSize: 12, color: '#666' }}>{formatJam(m.updated_at)}</div></div>
            {m.adaAngka && <b>Rp {Number(m.total).toLocaleString('id-ID')}</b>}
          </div>
        ))}
        {memos.length === 0 && <p style={{ color: '#888' }}>Belum ada memo</p>}
      </div>
    </div>
  )
}
