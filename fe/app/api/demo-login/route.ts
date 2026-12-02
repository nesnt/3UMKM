import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BusinessRow } from "@/lib/supabase/types";

const SERVER_DEMO_EMAIL =
  process.env.DEMO_ACCOUNT_EMAIL || "demo@nova-umkm.com";
const SERVER_DEMO_PASSWORD =
  process.env.DEMO_ACCOUNT_PASSWORD || "DemoNova2026!";

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: SERVER_DEMO_EMAIL,
      password: SERVER_DEMO_PASSWORD,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: error?.message || "Gagal masuk ke akun demo." },
        { status: 401 }
      );
    }

    const [{ data: profile }, { data: business }] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", data.user.id)
        .maybeSingle<{ full_name: string }>(),
      supabase
        .from("businesses")
        .select("*")
        .eq("owner_id", data.user.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<BusinessRow>(),
    ]);

    const fullName =
      profile?.full_name ||
      (data.user.user_metadata?.full_name as string | undefined) ||
      "Pengguna Demo";

    return NextResponse.json({
      userId: data.user.id,
      email: data.user.email || SERVER_DEMO_EMAIL,
      fullName,
      hasCompletedSetup: Boolean(business?.onboarding_completed_at),
      business: business ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memproses login demo.",
      },
      { status: 500 }
    );
  }
}
