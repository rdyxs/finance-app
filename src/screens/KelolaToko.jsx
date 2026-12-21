<b style={{ display: 'block', fontSize: 14, marginBottom: 8 }}>Daftar Toko</b>
<div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
  {list.map(t => {
    const aktif = t.is_active !== false
    const isPilih = String(t.id) === String(tokoId)
    const usersToko = usersUntukToko(t.id)
    const namaToko = t.nama || t.name || `Toko ${t.id}`
    return (
      // KLIK KARTU = LANGSUNG PILIH + LANGSUNG BUKA EDIT DI ATAS
      <div
        key={t.id}
        onClick={() => {
          if (onPilihToko) onPilihToko(t.id) // pilih toko
          bukaEdit(t) // buka form edit di atas
          window.scrollTo({ top: 0, behavior: 'smooth' }) // scroll ke atas biar form edit-nya keliatan
        }}
        style={{ background: '#fff', padding: 12, borderRadius: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', border: isPilih ? '2px solid #2563eb' : '1px solid #eee', opacity: aktif ? 1 : 0.6, cursor: 'pointer' }}
      >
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
          {/* === TOMBOL PILIH + EDIT DIHILANGIN, TINGGAL CENTANG AKTIF BUAT ADMIN + HAPUS BUAT ADMIN === */}
          <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
            {isAdmin && (
              <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: 12, fontWeight: 'bold', cursor: 'pointer' }}>
                <input type="checkbox" checked={!!aktif} onChange={() => toggleAktif(t)} /> Aktif
              </label>
            )}
            {isAdmin && <button onClick={() => hapus(t)} style={{ padding: '6px 10px', borderRadius: 6, border: 'none', background: '#fee2e2', cursor: 'pointer' }}>Hapus</button>}
          </div>
        </div>
      </div>
    )
  })}
  {list.length === 0 && <div style={{ textAlign: 'center', color: '#888', fontSize: 13 }}>Belum ada toko yang bisa kamu akses</div>}
</div>
