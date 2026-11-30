/**
 * Konfigurasi koneksi publik Supabase untuk project THREEPROJECTKM.
 *
 * Project URL dan Publishable Key bersifat publik (keamanan data dijaga oleh
 * Row Level Security / RLS di seluruh tabel Supabase), sehingga aman digunakan
 * tanpa file .env lokal, namun tetap dapat di-override lewat environment variable
 * saat dibutuhkan.
 *
 * JANGAN PERNAH menaruh service_role / secret key di file ini.
 */
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://ztcnhzzcnskfausihjwm.supabase.co";

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "sb_publishable_ctixMriNxyRwGEMO1yfVUQ_Gn0X3Yla";
