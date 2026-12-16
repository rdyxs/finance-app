import { createClient } from '@supabase/supabase-js'

const supabaseUrl = "https://qwkhmdugcufduhclknnz.supabase.co"
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InF3a2htZHVnY3VmZHVoY2xrbm56Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NzU4ODcsImV4cCI6MjExMjU1MTg4N30.Ou9w5a85nftk1BlXm3b0rYof6oalvi3aBYaZfjfX3pE"

export const supabase = createClient(supabaseUrl, supabaseKey)

// Helper jam Jakarta - ini yang bikin jam nggak 00:00 lagi
export function formatJam(tanggalISO) {
  if (!tanggalISO) return '-'
  return new Date(tanggalISO).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

// Kalau mau tampil tanggal aja
export function formatTanggal(tanggalISO) {
  if (!tanggalISO) return '-'
  return new Date(tanggalISO).toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  })
}
