"use client";
import { useState, useEffect, useRef } from "react";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder.supabase.co",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key"
);

const ADMIN_EMAIL = "admin@finance.com";
const TANGGAL_HARI_INI = "2026-12-11";
const TANGGAL_1_BULAN_LALU = "2026-11-11";

function wrap150(text: string) {
  if (!text) return "";
  const hasil: string[] = [];
  for (let i = 0; i < text.length; i += 150) hasil.push(text.slice(i, i + 150));
  return hasil.join("\n");
}
function formatTanggalPilih(iso: string) {
  if (!iso) return "11-Des-26";
  const parts = iso.split("-");
  const bulan = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const m = parseInt(parts[1]); const d = parseInt(parts[2]); const y = parseInt(parts[0]);
  return `${d}-${bulan[m - 1]}-${String(y).slice(2)}`;
}
const judulElegan: any = {
  fontFamily: "Georgia, 'Times New Roman', serif",
  fontSize: 24, fontWeight: 800, letterSpacing: 1.2,
  background: "linear-gradient(90deg, #1e293b, #b45309)",
  WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
  borderBottom: "2px solid #d4a017", paddingBottom: 2, lineHeight: 1.2,
};

const DATA_AWAL = {
  allUsers: [
    { email: "admin@finance.com", pass: "123456", nama: "Admin" },
    { email: "a@finance.com", pass: "123456", nama: "User A" },
    { email: "b@finance.com", pass: "123456", nama: "User B" },
  ],
  tokos: [
    { id: 1, nama: "TOKO A", owner: "a@finance.com", akses: ["a@finance.com"] },
    { id: 2, nama: "TOKO B", owner: "b@finance.com", akses: ["b@finance.com"] },
  ],
  akuns: [
    { id: 1, tokoId: 1, nama: "KAS", saldo: 244997 },
    { id: 2, tokoId: 1, nama: "BANK", saldo: 33444 },
    { id: 3, tokoId: 2, nama: "KAS", saldo: 100000 },
    { id: 4, tokoId: 2, nama: "BANK", saldo: 50000 },
  ],
  kategoris: [
    { id: 1, tokoId: 1, nama: "Gaji" }, { id: 2, tokoId: 1, nama: "Listrik" }, { id: 3, tokoId: 1, nama: "Internal" },
    { id: 4, tokoId: 2, nama: "Gaji" }, { id: 5, tokoId: 2, nama: "Internal" },
  ],
  transaksi: [
    { id: 1, akunId: 1, tokoId: 1, tanggal: "Jumat, 11-Des-26", tanggalISO: "2026-12-11", masuk: 750, keluar: 0, saldoSetelah: 1250, keterangan: "Dari A", kategori: "Gaji", user: "a@finance.com", dateModified: "11/12/2026 00:00" },
    { id: 2, akunId: 1, tokoId: 1, tanggal: "Kamis, 10-Des-26", tanggalISO: "2026-12-10", masuk: 0, keluar: 500, saldoSetelah: 500, keterangan: "Untuk B", kategori: "Listrik", user: "a@finance.com", dateModified: "10/12/2026 00:00" },
    { id: 3, akunId: 1, tokoId: 1, tanggal: "Rabu, 9-Des-26", tanggalISO: "2026-12-09", masuk: 1000, keluar: 0, saldoSetelah: 1000, keterangan: "Saldo awal", kategori: "Internal", user: "a@finance.com", dateModified: "09/12/2026 00:00" },
  ],
  memos: [
    { id: 1, tokoId: 1, teks: "Contoh memo: Jangan lupa bayar listrik tanggal 20.", user: "a@finance.com", dibuat: "11/12/2026 00:00", diubah: "11/12/2026 00:00" },
  ],
};

export default function Home() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showGantiPass, setShowGantiPass] = useState(false);
  const [gantiEmail, setGantiEmail] = useState("");
  const [gantiPassLama, setGantiPassLama] = useState("");
  const [gantiPassBaru, setGantiPassBaru] = useState("");
  const [branding, setBranding] = useState({ logo: "", judul: "", teks: "" });
  const [formJudul, setFormJudul] = useState("");
  const [formTeks, setFormTeks] = useState("");
  const fileRef = useRef<any>(null);
  const [showKalkulator, setShowKalkulator] = useState(false);
  const [calc, setCalc] = useState("");
  const [allUsers, setAllUsers] = useState<any[]>(DATA_AWAL.allUsers);
  const [tokos, setTokos] = useState<any[]>(DATA_AWAL.tokos);
  const [akuns, setAkuns] = useState<any[]>(DATA_AWAL.akuns);
  const [kategoris, setKategoris] = useState<any[]>(DATA_AWAL.kategoris);
  const [transaksi, setTransaksi] = useState<any[]>(DATA_AWAL.transaksi);
  const [memos, setMemos] = useState<any[]>(DATA_AWAL.memos);
  const [formMemo, setFormMemo] = useState("");
  const [editMemoId, setEditMemoId] = useState<any>(null);
  const [akunAktif, setAkunAktif] = useState<any>(null);
  const [mode, setMode] = useState("");
  const [formNama, setFormNama] = useState("");
  const [formNominal, setFormNominal] = useState("");
  const [formKeterangan, setFormKeterangan] = useState("");
  const [formKategori, setFormKategori] = useState("");
  const [formAkunDari, setFormAkunDari] = useState("");
  const [formAkunTujuan, setFormAkunTujuan] = useState("");
  const [formTanggal, setFormTanggal] = useState(TANGGAL_HARI_INI);
  const [editId, setEditId] = useState<any>(null);
  const [tokoDipilihAdmin, setTokoDipilihAdmin] = useState<any>(null);
  const [formTokoNama, setFormTokoNama] = useState("");
  const [formUserNama, setFormUserNama] = useState("");
  const [formUserEmail, setFormUserEmail] = useState("");
  const [formUserPass, setFormUserPass] = useState("");
  const [showFormToko, setShowFormToko] = useState(false);
  const [showFormUser, setShowFormUser] = useState(false);
  const [filterDari, setFilterDari] = useState(TANGGAL_1_BULAN_LALU);
  const [filterSampai, setFilterSampai] = useState(TANGGAL_HARI_INI);
  const [filterJenis, setFilterJenis] = useState("");
  const [centangHapusSemua, setCentangHapusSemua] = useState(false);
  const [tokoIdAktif, setTokoIdAktif] = useState(1);

  // FIX: dataRef + antrean simpan, biar save gak tabrakan & gak nimpa data lama
  const dataRef = useRef<any>(null);
  if (!dataRef.current) dataRef.current = { allUsers: DATA_AWAL.allUsers, tokos: DATA_AWAL.tokos, akuns: DATA_AWAL.akuns, kategoris: DATA_AWAL.kategoris, transaksi: DATA_AWAL.transaksi, memos: DATA_AWAL.memos };
  let antreSimpan: any = Promise.resolve();

  // LOAD DARI SUPABASE PAS BUKA
  useEffect(() => {
    async function load() {
      try {
        const { data } = await supabase.from("app_data").select("*").eq("id", 1).single();
        if (data?.data) {
          const d = data.data;
          if (d.allUsers) setAllUsers(d.allUsers);
          if (d.tokos) setTokos(d.tokos);
          if (d.akuns) setAkuns(d.akuns);
          if (d.kategoris) setKategoris(d.kategoris);
          if (d.transaksi) setTransaksi(d.transaksi);
          if (d.memos) setMemos(d.memos);
          dataRef.current = d;
        }
        const { data: b } = await supabase.from("branding").select("*").eq("id", 1).single();
        if (b) { setBranding({ logo: b.logo || "", judul: b.judul || "", teks: b.teks || "" }); setFormJudul(b.judul || ""); setFormTeks(b.teks || ""); }
        const savedEmail = localStorage.getItem("remember_email");
        const savedPass = localStorage.getItem("remember_pass");
        if (savedEmail && savedPass) { setEmail(savedEmail); setPassword(savedPass); setRememberMe(true); }
      } catch (e) {}
      setLoading(false);
    }
    load();
    // REALTIME - KALAU USER LAIN UBAH, LANGSUNG KE-UPDATE DI SEMUA HP
    const ch = supabase.channel("app").on("postgres_changes", { event: "*", schema: "public", table: "app_data" }, () => load()).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, []);

  // SIMPAN KE SUPABASE - SETIAP ADA PERUBAHAN DATA (antri, biar gak tabrakan)
  async function simpanKeSupabase(dataBaru: any) {
    antreSimpan = antreSimpan.then(async () => {
      try { await supabase.from("app_data").upsert({ id: 1, data: dataBaru }); } catch (e) {}
    });
    return antreSimpan;
  }
  function syncData(patch: any) {
    dataRef.current = { ...dataRef.current, ...patch };
    simpanKeSupabase(dataRef.current);
    return dataRef.current;
  }
  function updateAllUsers(v: any[]) { setAllUsers(v); syncData({ allUsers: v }); }
  function updateTokos(v: any[]) { setTokos(v); syncData({ tokos: v }); }
  function updateAkuns(v: any[]) { setAkuns(v); syncData({ akuns: v }); }
  function updateKategoris(v: any[]) { setKategoris(v); syncData({ kategoris: v }); }
  function updateTransaksi(v: any[]) { setTransaksi(v); syncData({ transaksi: v }); }
  function updateMemos(v: any[]) { setMemos(v); syncData({ memos: v }); }

  function tekanCalc(v: string) {
    if (v === "C") { setCalc(""); return; }
    if (v === "=") { try { const hasil = Function("return " + calc.replace(/x/g, "*").replace(/÷/g, "/"))(); setCalc(String(hasil)); } catch (e) { setCalc("Error"); } return; }
    if (v === "⌫") { setCalc(calc.slice(0, -1)); return; }
    setCalc(calc + v);
  }

  const isAdmin = user?.email === ADMIN_EMAIL;
  const tokoSaya = tokos.filter((t) => isAdmin || t.akses.includes(user?.email));
  const tokoAktif = tokos.find((t) => t.id === tokoIdAktif) || tokoSaya[0];
  const tokoTampil = isAdmin ? tokoAktif : tokoSaya[0];
  const punyaAksesTokoTampil = isAdmin || (tokoTampil && tokoTampil.akses.includes(user?.email));
  const akunDiToko = punyaAksesTokoTampil ? akuns
