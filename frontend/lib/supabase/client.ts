import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import type { Database } from "./database.types";

let browserClient: SupabaseClient<Database> | null = null;

/**
 * Mengembalikan singleton Supabase Browser Client bertipe penuh (`Database`).
 * Gunakan di Client Components ("use client"), misalnya untuk CRUD Stok,
 * Keuangan, serta Realtime subscription.
 */
export function createClient(): SupabaseClient<Database> {
  if (!browserClient) {
    browserClient = createBrowserClient<Database>(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY
    );
  }
  return browserClient;
}

export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  return createClient();
}
