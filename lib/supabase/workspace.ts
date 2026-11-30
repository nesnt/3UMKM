import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Database, Tables } from "./database.types";

export type UserProfile = Tables<"profiles">;
export type BusinessRecord = Tables<"businesses">;

export interface WorkspaceSessionData {
  profile: UserProfile | null;
  business: BusinessRecord;
}

const DEFAULT_BUSINESS_NAME = "Usaha Saya";
const DEFAULT_TEMPLATE_ID = 1; // Toko / Retail

/**
 * Memastikan user yang sedang login memiliki baris profil dan minimal 1 bisnis
 * di tabel `public.businesses`. Jika belum ada bisnis, otomatis dibuatkan 1
 * bisnis default sehingga trigger `init_business_defaults` langsung berjalan
 * dan `business.id` siap dipakai oleh modul Stok & Keuangan.
 */
export async function ensureUserBusiness(
  supabase: SupabaseClient<Database>,
  user: User,
  preferredBusinessName?: string
): Promise<WorkspaceSessionData> {
  const [profileRes, businessRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase
      .from("businesses")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  let business = businessRes.data ?? null;

  if (!business) {
    const cleanName = preferredBusinessName?.trim() || DEFAULT_BUSINESS_NAME;
    const { data: created, error: createError } = await supabase
      .from("businesses")
      .insert({
        owner_id: user.id,
        name: cleanName,
        template_id: DEFAULT_TEMPLATE_ID,
        timezone: "Asia/Jakarta",
        onboarding_completed_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (createError || !created) {
      throw new Error(
        createError?.message || "Gagal membuat workspace usaha default."
      );
    }

    business = created;
  }

  return {
    profile: profileRes.data ?? null,
    business,
  };
}
