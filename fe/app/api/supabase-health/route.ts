import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { createServerSupabaseClient } from "@/lib/supabase/server";

/**
 * Endpoint pengecekan koneksi langsung Next.js -> Supabase (tanpa .env).
 * - Jika belum login (role anon): memverifikasi endpoint Auth & PostgREST
 *   merespons dengan kebijakan akses authenticated-only.
 * - Jika sudah login (role authenticated): membaca hitungan tabel katalog.
 */
export async function GET() {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: claimsData, error: claimsError } =
      await supabase.auth.getClaims();

    if (claimsError) {
      return NextResponse.json(
        {
          ok: false,
          projectUrl: SUPABASE_URL,
          error: claimsError.message,
        },
        { status: 500 }
      );
    }

    const authenticated = Boolean(claimsData?.claims?.sub);

    if (!authenticated) {
      // Tetap ping PostgREST dengan publishable key untuk memastikan API aktif
      const { error: pingError } = await supabase
        .from("business_templates")
        .select("id", { head: true, count: "exact" });

      // 42501 (permission denied) adalah respons yang diharapkan karena
      // seluruh tabel public memang dibatasi hanya untuk role `authenticated`.
      const isExpectedAnonBlock =
        !pingError || pingError.code === "42501";

      return NextResponse.json({
        ok: isExpectedAnonBlock,
        projectUrl: SUPABASE_URL,
        authenticated: false,
        accessPolicy: "authenticated-only",
        message: isExpectedAnonBlock
          ? "Koneksi Supabase aktif. Login diperlukan untuk membaca/menulis data tabel."
          : pingError?.message,
      });
    }

    const [templatesRes, categoriesRes, agentsRes] = await Promise.all([
      supabase
        .from("business_templates")
        .select("id", { head: true, count: "exact" }),
      supabase
        .from("agent_categories")
        .select("id", { head: true, count: "exact" }),
      supabase.from("agents").select("id", { head: true, count: "exact" }),
    ]);

    const firstError =
      templatesRes.error || categoriesRes.error || agentsRes.error;

    if (firstError) {
      return NextResponse.json(
        {
          ok: false,
          projectUrl: SUPABASE_URL,
          authenticated: true,
          error: firstError.message,
          code: firstError.code,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      projectUrl: SUPABASE_URL,
      authenticated: true,
      catalogCounts: {
        business_templates: templatesRes.count ?? 0,
        agent_categories: categoriesRes.count ?? 0,
        agents: agentsRes.count ?? 0,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        projectUrl: SUPABASE_URL,
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
