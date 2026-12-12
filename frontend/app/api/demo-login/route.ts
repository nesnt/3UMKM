import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { BusinessRow } from "@/lib/supabase/types";

const SERVER_DEMO_EMAIL = process.env.DEMO_ACCOUNT_EMAIL;
const SERVER_DEMO_PASSWORD = process.env.DEMO_ACCOUNT_PASSWORD;

/** Header penanda request dari halaman login Nova sendiri. */
const DEMO_LOGIN_HEADER = "x-nova-demo-login";

/**
 * Pembatas percobaan per alamat IP. Disimpan di memori proses, jadi berlaku
 * per instance server: cukup untuk menahan penyalahgunaan sederhana, bukan
 * pengganti rate limit di lapisan edge/Supabase.
 */
const RATE_LIMIT_MAX = 8;
const RATE_LIMIT_WINDOW_MS = 60_000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function sameOrigin(request: Request): boolean {
  const source = request.headers.get("origin") || request.headers.get("referer");
  if (!source) return false;

  let sourceHost: string;
  try {
    sourceHost = new URL(source).host.toLowerCase();
  } catch {
    return false;
  }

  const expectedHost = (
    request.headers.get("host") || new URL(request.url).host
  ).toLowerCase();

  return sourceHost === expectedHost;
}

function clientId(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const forwardedIp = forwarded?.split(",")[0]?.trim();
  return forwardedIp || request.headers.get("x-real-ip") || "local";
}

function isRateLimited(id: string): boolean {
  const now = Date.now();

  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key);
  }

  const current = attempts.get(id);
  if (!current || current.resetAt <= now) {
    attempts.set(id, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  current.count += 1;
  return current.count > RATE_LIMIT_MAX;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) {
    return NextResponse.json(
      { error: "Permintaan masuk demo hanya boleh dari aplikasi Nova." },
      { status: 403 }
    );
  }

  if (request.headers.get(DEMO_LOGIN_HEADER) !== "1") {
    return NextResponse.json(
      { error: "Permintaan masuk demo tidak lengkap." },
      { status: 403 }
    );
  }

  if (!SERVER_DEMO_EMAIL || !SERVER_DEMO_PASSWORD) {
    return NextResponse.json(
      {
        error:
          "Akun demo belum dikonfigurasi. Hubungi pemilik aplikasi untuk mengisi DEMO_ACCOUNT_EMAIL dan DEMO_ACCOUNT_PASSWORD.",
      },
      { status: 503 }
    );
  }

  if (isRateLimited(clientId(request))) {
    return NextResponse.json(
      { error: "Terlalu banyak percobaan masuk demo. Coba lagi sebentar." },
      { status: 429, headers: { "Retry-After": "60" } }
    );
  }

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
