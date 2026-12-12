import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";
import type { Database } from "./database.types";

function redirectWithCookies(
  targetUrl: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectRes = NextResponse.redirect(targetUrl);
  sourceResponse.cookies.getAll().forEach((c) => {
    redirectRes.cookies.set(c);
  });
  return redirectRes;
}

/**
 * Menyegarkan sesi Auth Supabase pada setiap request masuk dan menjaga
 * akses route `/dashboard/*`, `/setup`, serta `/auth` sesuai status sesi & onboarding.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub ?? null;
  const isAuthenticated = Boolean(userId);

  const { pathname, search, searchParams } = request.nextUrl;
  const isDashboardRoute =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isSetupRoute = pathname === "/setup";
  const isLoginRoute =
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/auth";
  const isRecoveryRoute =
    isLoginRoute && searchParams.get("recovery") === "1";

  // 1. Guard halaman anonim untuk /dashboard/* dan /setup
  if (!isAuthenticated && isDashboardRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  if (!isAuthenticated && isSetupRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    return redirectWithCookies(loginUrl, supabaseResponse);
  }

  // 2. Guard onboarding & redirect untuk user yang sudah terautentikasi
  if (isAuthenticated && userId && (isDashboardRoute || isSetupRoute || (isLoginRoute && !isRecoveryRoute))) {
    const { data: biz } = await supabase
      .from("businesses")
      .select("onboarding_completed_at")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ onboarding_completed_at: string | null }>();

    const hasCompletedSetup = Boolean(biz?.onboarding_completed_at);

    if (isDashboardRoute && !hasCompletedSetup) {
      const setupUrl = request.nextUrl.clone();
      setupUrl.pathname = "/setup";
      setupUrl.search = "";
      return redirectWithCookies(setupUrl, supabaseResponse);
    }

    if (isSetupRoute && hasCompletedSetup && searchParams.get("edit") !== "1") {
      const dashUrl = request.nextUrl.clone();
      dashUrl.pathname = "/dashboard";
      dashUrl.search = "";
      return redirectWithCookies(dashUrl, supabaseResponse);
    }

    if (isLoginRoute && !isRecoveryRoute) {
      const nextPath = searchParams.get("next");
      const safeTarget = hasCompletedSetup
        ? nextPath && nextPath.startsWith("/dashboard")
          ? nextPath
          : "/dashboard"
        : "/setup";
      const targetUrl = request.nextUrl.clone();
      targetUrl.pathname = safeTarget;
      targetUrl.search = "";
      return redirectWithCookies(targetUrl, supabaseResponse);
    }
  }

  return supabaseResponse;
}
