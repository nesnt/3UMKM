import { getSupabaseBrowserClient } from "./client";
import type {
  AgentTone,
  AutonomyMode,
  BusinessRow,
  BusinessTemplateRow,
  BusinessTypeKind,
  ProblemOptionRow,
  SetupSubmissionPayload,
  WaProvider,
  WaStatus,
} from "./types";

export interface SavedSetupDraft {
  step: number;
  name: string;
  description: string;
  city: string;
  phone: string;
  address: string;
  timezone: string;
  templateCode: BusinessTypeKind | null;
  selectedProblems: string[];
  otherNote: string;
  autonomy: AutonomyMode | null;
  tone: AgentTone | null;
  workStart: string;
  workEnd: string;
  reportActive: boolean;
  sendTime: string;
  waProvider: WaProvider;
  waNumber: string;
  savedWa: { provider: WaProvider; phone_number: string } | null;
}

export interface AuthActionResult {
  userId: string;
  email: string;
  fullName: string;
  hasCompletedSetup: boolean;
  needsEmailConfirmation?: boolean;
  business: BusinessRow | null;
}

export async function getUserBusinessStatus(
  userId: string
): Promise<{ hasCompletedSetup: boolean; business: BusinessRow | null }> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("businesses")
    .select("*")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<BusinessRow>();

  if (error || !data) {
    return { hasCompletedSetup: false, business: null };
  }

  return {
    hasCompletedSetup: Boolean(data.onboarding_completed_at),
    business: data,
  };
}

function formatAuthErrorMessage(
  rawMessage: string | undefined,
  fallback: string
): string {
  const msg = rawMessage?.trim() || "";
  if (!msg) return fallback;
  const lower = msg.toLowerCase();
  if (
    lower.includes("user already registered") ||
    lower.includes("already been registered")
  ) {
    return "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain.";
  }
  if (lower.includes("invalid login credentials")) {
    return "Email atau kata sandi salah.";
  }
  if (
    lower.includes("unable to validate email address") ||
    lower.includes("email address is invalid") ||
    lower.includes("invalid email")
  ) {
    return "Format alamat email tidak valid. Periksa kembali penulisan email Anda.";
  }
  if (lower.includes("email not confirmed")) {
    return "Email belum diverifikasi. Periksa kotak masuk Anda terlebih dahulu.";
  }
  if (lower.includes("user not found")) {
    return "Akun dengan email ini tidak ditemukan.";
  }
  if (lower.includes("signup is disabled")) {
    return "Pendaftaran akun baru sedang dinonaktifkan.";
  }
  if (lower.includes("token has expired") || lower.includes("otp_expired")) {
    return "Tautan verifikasi sudah kedaluwarsa. Silakan kirim ulang.";
  }
  if (lower.includes("password should be at least")) {
    return "Kata sandi minimal 6 karakter.";
  }
  if (
    lower.includes("new password should be different") ||
    lower.includes("same_password")
  ) {
    return "Kata sandi baru harus berbeda dari kata sandi sebelumnya.";
  }
  if (lower.includes("weak_password") || lower.includes("weak password")) {
    return "Kata sandi terlalu lemah. Gunakan kombinasi huruf dan angka yang lebih kuat.";
  }
  if (lower.includes("rate limit") || lower.includes("too many requests")) {
    return "Terlalu banyak percobaan. Silakan tunggu sebentar dan coba lagi.";
  }
  if (lower.includes("failed to fetch") || lower.includes("network")) {
    return "Gagal terhubung ke server autentikasi. Periksa koneksi internet Anda.";
  }
  return msg;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthActionResult> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    throw new Error(
      formatAuthErrorMessage(
        error?.message,
        "Gagal masuk. Periksa email dan kata sandi."
      )
    );
  }

  const status = await getUserBusinessStatus(data.user.id);
  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    data.user.email?.split("@")[0] ||
    "Pengguna";

  return {
    userId: data.user.id,
    email: data.user.email || email,
    fullName,
    hasCompletedSetup: status.hasCompletedSetup,
    business: status.business,
  };
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<AuthActionResult> {
  const supabase = getSupabaseBrowserClient();
  const emailRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth`
      : undefined;

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      ...(emailRedirectTo ? { emailRedirectTo } : {}),
      data: {
        full_name: fullName,
      },
    },
  });

  if (error || !data.user) {
    throw new Error(
      formatAuthErrorMessage(error?.message, "Gagal membuat akun baru.")
    );
  }

  // Supabase hides existing accounts on signUp: it returns a fake user with an
  // empty identities array when the email is already registered.
  if ((data.user.identities?.length ?? 0) === 0) {
    throw new Error(
      "Email ini sudah terdaftar. Silakan masuk atau gunakan email lain."
    );
  }

  // Ensure profile full_name is synced if session is active
  if (data.session) {
    const { error: profErr } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", data.user.id);
    if (profErr) {
      console.warn(
        "[auth-service] Gagal menyinkronkan profiles.full_name setelah pendaftaran:",
        profErr.message
      );
    }
  }

  return {
    userId: data.user.id,
    email: data.user.email || email,
    fullName,
    hasCompletedSetup: false,
    needsEmailConfirmation: !data.session,
    business: null,
  };
}

export async function resendSignUpConfirmation(email: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const emailRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth`
      : undefined;

  const { error } = await supabase.auth.resend({
    type: "signup",
    email: email.trim(),
    options: emailRedirectTo ? { emailRedirectTo } : undefined,
  });

  if (error) {
    throw new Error(
      formatAuthErrorMessage(
        error.message,
        "Gagal mengirim ulang tautan konfirmasi."
      )
    );
  }
}

export async function signInWithGoogleOAuth(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth`
      : undefined;

  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });

  if (error) {
    throw new Error(error.message || "Gagal menghubungkan dengan Google.");
  }
}

export interface UserWorkspaceSummary {
  fullName: string;
  initials: string;
  businessName: string;
  businessType?: BusinessTypeKind;
  isDemo: boolean;
}

function toInitials(name: string): string {
  const clean = name.replace(/\(.*?\)/g, "").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0]?.[0] || "NV").toUpperCase();
}

const SUMMARY_CACHE_KEY = "nova_user_summary";

export function getCachedUserWorkspaceSummary(): UserWorkspaceSummary | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SUMMARY_CACHE_KEY);
    return raw ? (JSON.parse(raw) as UserWorkspaceSummary) : null;
  } catch {
    return null;
  }
}

export async function getCurrentUserWorkspaceSummary(): Promise<UserWorkspaceSummary | null> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(SUMMARY_CACHE_KEY);
    }
    return null;
  }

  const [{ data: profile }, { data: business }] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, is_demo")
      .eq("id", user.id)
      .maybeSingle<{ full_name: string; is_demo: boolean }>(),
    supabase
      .from("businesses")
      .select("name, template_id")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ name: string; template_id: number | null }>(),
  ]);

  const businessType = await getBusinessTypeByTemplateId(
    business?.template_id ?? null
  );

  const fullName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Pengguna";

  const summary: UserWorkspaceSummary = {
    fullName,
    initials: toInitials(fullName),
    businessName: business?.name || "Pemilik Usaha",
    businessType,
    isDemo: Boolean(profile?.is_demo),
  };

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify(summary));
    } catch {
      // Ignore storage quota errors
    }
  }

  return summary;
}

export async function signOutUser(): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut();
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem(SUMMARY_CACHE_KEY);
    window.localStorage.removeItem("nova_setup_active_scope");
  }
  if (error) {
    throw new Error(error.message || "Gagal keluar dari akun.");
  }
}

export async function signInWithDemoAccount(): Promise<AuthActionResult> {
  const res = await fetch("/api/demo-login", {
    method: "POST",
    credentials: "same-origin",
    headers: { "x-nova-demo-login": "1" },
  });

  const body = (await res.json().catch(() => null)) as
    | (AuthActionResult & { error?: string })
    | null;

  if (!res.ok || !body || !body.userId) {
    throw new Error(body?.error || "Gagal masuk ke akun demo.");
  }

  return body;
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth?recovery=1`
      : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    throw new Error(
      formatAuthErrorMessage(
        error.message,
        "Gagal mengirim email reset kata sandi."
      )
    );
  }
}

export async function completePasswordRecovery(
  newPassword: string
): Promise<AuthActionResult> {
  if (newPassword.length < 6) {
    throw new Error("Kata sandi baru minimal 6 karakter.");
  }
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error || !data.user) {
    throw new Error(
      formatAuthErrorMessage(
        error?.message,
        "Gagal memperbarui kata sandi."
      )
    );
  }

  const status = await getUserBusinessStatus(data.user.id);
  const fullName =
    (data.user.user_metadata?.full_name as string | undefined) ||
    data.user.email?.split("@")[0] ||
    "Pengguna";

  return {
    userId: data.user.id,
    email: data.user.email || "",
    fullName,
    hasCompletedSetup: status.hasCompletedSetup,
    business: status.business,
  };
}

async function resolveBusinessTemplateId(
  businessType: BusinessTypeKind
): Promise<number | null> {
  const supabase = getSupabaseBrowserClient();
  const { data: templates } = await supabase
    .from("business_templates")
    .select("id, code, business_type")
    .order("id", { ascending: true })
    .returns<Pick<BusinessTemplateRow, "id" | "code" | "business_type">[]>();

  if (!templates || templates.length === 0) return null;
  const exactMatch = templates.find(
    (t) => t.code === businessType || t.business_type === businessType
  );
  return exactMatch ? exactMatch.id : templates[0].id;
}

export async function getBusinessTypeByTemplateId(
  templateId: number | null
): Promise<BusinessTypeKind> {
  if (!templateId) return "goods";
  const supabase = getSupabaseBrowserClient();
  const { data } = await supabase
    .from("business_templates")
    .select("business_type")
    .eq("id", templateId)
    .maybeSingle<{ business_type: BusinessTypeKind }>();
  if (data?.business_type) return data.business_type;
  return templateId === 2 ? "service" : "goods";
}

export async function saveBusinessSetupToDatabase(
  payload: SetupSubmissionPayload
): Promise<{ businessId: string; syncedToDatabase: boolean }> {
  const res = await fetch("/api/setup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "same-origin",
    body: JSON.stringify(payload),
  });

  const body = (await res.json().catch(() => null)) as {
    businessId?: string;
    syncedToDatabase?: boolean;
    error?: string;
  } | null;

  if (!res.ok || !body?.businessId) {
    throw new Error(body?.error || "Gagal menyimpan setup ke database.");
  }

  clearWelcomeModalDismissedLocally(body.businessId);
  return {
    businessId: body.businessId,
    syncedToDatabase: Boolean(body.syncedToDatabase),
  };
}

export async function loadSetupContextAndDraft(
  includeCompleted = false
): Promise<{
  userId: string | null;
  dbDraft: Partial<SavedSetupDraft> | null;
}> {
  try {
    const supabase = getSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { userId: null, dbDraft: null };
    }

    const { data: biz } = await supabase
      .from("businesses")
      .select("*")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<BusinessRow>();

    if (!biz || (biz.onboarding_completed_at && !includeCompleted)) {
      return { userId: user.id, dbDraft: null };
    }

    const [
      { data: templates },
      { data: problemOptions },
      { data: bizProblems },
      { data: prefs },
      { data: repSched },
      { data: waConn },
    ] = await Promise.all([
      supabase
        .from("business_templates")
        .select("id, code, name, description, business_type")
        .returns<BusinessTemplateRow[]>(),
      supabase
        .from("problem_options")
        .select("id, code, label, sort_order")
        .returns<ProblemOptionRow[]>(),
      supabase
        .from("business_problems")
        .select("problem_id, note")
        .eq("business_id", biz.id)
        .returns<{ problem_id: number; note: string | null }[]>(),
      supabase
        .from("agent_preferences")
        .select("autonomy_mode, tone, work_start, work_end")
        .eq("business_id", biz.id)
        .maybeSingle<{
          autonomy_mode: AutonomyMode;
          tone: AgentTone;
          work_start: string;
          work_end: string;
        }>(),
      supabase
        .from("report_schedules")
        .select("is_active, send_time")
        .eq("business_id", biz.id)
        .maybeSingle<{ is_active: boolean; send_time: string | null }>(),
      supabase
        .from("whatsapp_connections")
        .select("provider, phone_number")
        .eq("business_id", biz.id)
        .maybeSingle<{ provider: WaProvider; phone_number: string }>(),
    ]);

    const matchedTpl =
      biz.template_id && templates
        ? templates.find((t) => t.id === biz.template_id)
        : null;
    const templateCode: BusinessTypeKind | null = matchedTpl
      ? matchedTpl.business_type
      : null;

    const idToCode = new Map((problemOptions || []).map((o) => [o.id, o.code]));
    const selectedProblems: string[] = [];
    let otherNote = "";
    for (const row of bizProblems || []) {
      const code = idToCode.get(row.problem_id);
      if (code) {
        selectedProblems.push(code);
        if (code === "other" && row.note) {
          otherNote = row.note;
        }
      }
    }

    let inferredStep = 1;
    if (!includeCompleted) {
      inferredStep = 2;
      if (templateCode) inferredStep = 3;
      if (selectedProblems.length > 0) inferredStep = 4;
    }

    return {
      userId: user.id,
      dbDraft: {
        step: inferredStep,
        name: biz.name || "",
        description: biz.description || "",
        city: biz.city || "",
        phone: biz.phone || "",
        address: biz.address || "",
        timezone: biz.timezone || "Asia/Jakarta",
        templateCode,
        selectedProblems,
        otherNote,
        autonomy: prefs?.autonomy_mode || "ask_first",
        tone: prefs?.tone || "friendly",
        workStart: prefs?.work_start ? prefs.work_start.slice(0, 5) : "08:00",
        workEnd: prefs?.work_end ? prefs.work_end.slice(0, 5) : "17:00",
        reportActive: Boolean(repSched?.is_active),
        sendTime: repSched?.send_time ? repSched.send_time.slice(0, 5) : "18:00",
        waProvider: waConn?.provider || "fonnte",
        waNumber: waConn?.phone_number || "",
      },
    };
  } catch {
    return { userId: null, dbDraft: null };
  }
}

export interface DashboardWelcomeSummaryData {
  businessName: string;
  businessType: BusinessTypeKind;
  city: string | null;
  timezone: string;
  problems: string[];
  autonomyMode: AutonomyMode;
  tone: AgentTone;
  workStart: string;
  workEnd: string;
  reportActive: boolean;
  sendTime: string | null;
  waProvider: WaProvider | null;
  waStatus: WaStatus | null;
}

export async function getDashboardWelcomeSummary(
  business: Pick<
    BusinessRow,
    "id" | "name" | "city" | "timezone" | "template_id"
  >
): Promise<DashboardWelcomeSummaryData> {
  const supabase = getSupabaseBrowserClient();
  const [
    { data: templates },
    { data: problemOptions },
    { data: bizProblems },
    { data: prefs },
    { data: repSched },
    { data: waConn },
  ] = await Promise.all([
    supabase
      .from("business_templates")
      .select("id, business_type")
      .returns<{ id: number; business_type: BusinessTypeKind }[]>(),
    supabase
      .from("problem_options")
      .select("id, code, label")
      .returns<{ id: number; code: string; label: string }[]>(),
    supabase
      .from("business_problems")
      .select("problem_id, note")
      .eq("business_id", business.id)
      .returns<{ problem_id: number; note: string | null }[]>(),
    supabase
      .from("agent_preferences")
      .select("autonomy_mode, tone, work_start, work_end")
      .eq("business_id", business.id)
      .maybeSingle<{
        autonomy_mode: AutonomyMode;
        tone: AgentTone;
        work_start: string;
        work_end: string;
      }>(),
    supabase
      .from("report_schedules")
      .select("is_active, send_time")
      .eq("business_id", business.id)
      .maybeSingle<{ is_active: boolean; send_time: string | null }>(),
    supabase
      .from("whatsapp_connections")
      .select("provider, status")
      .eq("business_id", business.id)
      .maybeSingle<{ provider: WaProvider; status: WaStatus }>(),
  ]);

  const matchedTpl =
    business.template_id && templates
      ? templates.find((t) => t.id === business.template_id)
      : null;

  const optById = new Map((problemOptions || []).map((o) => [o.id, o]));
  const problems: string[] = [];
  for (const row of bizProblems || []) {
    const opt = optById.get(row.problem_id);
    if (!opt) continue;
    if (opt.code === "other" && row.note?.trim()) {
      problems.push(`Lainnya: ${row.note.trim()}`);
    } else {
      problems.push(opt.label);
    }
  }

  return {
    businessName: business.name || "Usaha Saya",
    businessType: matchedTpl?.business_type || "goods",
    city: business.city || null,
    timezone: business.timezone || "Asia/Jakarta",
    problems,
    autonomyMode: prefs?.autonomy_mode || "ask_first",
    tone: prefs?.tone || "friendly",
    workStart: prefs?.work_start ? prefs.work_start.slice(0, 5) : "08:00",
    workEnd: prefs?.work_end ? prefs.work_end.slice(0, 5) : "17:00",
    reportActive: Boolean(repSched?.is_active),
    sendTime: repSched?.send_time ? repSched.send_time.slice(0, 5) : null,
    waProvider: waConn?.provider || null,
    waStatus: waConn?.status || null,
  };
}

export const WELCOME_DISMISSED_PREFIX = "nova_welcome_dismissed:";

export function isWelcomeModalDismissedLocally(businessId: string): boolean {
  if (typeof window === "undefined" || !businessId) return false;
  try {
    return (
      window.localStorage.getItem(`${WELCOME_DISMISSED_PREFIX}${businessId}`) ===
      "1"
    );
  } catch {
    return false;
  }
}

export function markWelcomeModalDismissedLocally(businessId: string): void {
  if (typeof window === "undefined" || !businessId) return;
  try {
    window.localStorage.setItem(`${WELCOME_DISMISSED_PREFIX}${businessId}`, "1");
  } catch {
    // Ignore storage quota errors
  }
}

export function clearWelcomeModalDismissedLocally(businessId: string): void {
  if (typeof window === "undefined" || !businessId) return;
  try {
    window.localStorage.removeItem(`${WELCOME_DISMISSED_PREFIX}${businessId}`);
  } catch {
    // Ignore storage quota errors
  }
}

export async function dismissWelcomeModalInDatabase(
  businessId: string
): Promise<string> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error("Sesi pengguna tidak aktif.");
  }
  const dismissedAt = new Date().toISOString();
  const { data, error } = await supabase
    .from("businesses")
    .update({ welcome_dismissed_at: dismissedAt })
    .eq("id", businessId)
    .eq("owner_id", user.id)
    .select("welcome_dismissed_at")
    .maybeSingle<{ welcome_dismissed_at: string | null }>();
  if (error) {
    throw new Error(error.message);
  }
  return data?.welcome_dismissed_at || dismissedAt;
}

export async function saveBusinessSetupStepCheckpoint(
  completedStep: number,
  draft: SavedSetupDraft
): Promise<void> {
  try {
    if (!draft.name.trim()) return;
    const supabase = getSupabaseBrowserClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const templateId = draft.templateCode
      ? await resolveBusinessTemplateId(draft.templateCode)
      : null;

    const { data: existingBiz } = await supabase
      .from("businesses")
      .select("id, onboarding_completed_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: string; onboarding_completed_at: string | null }>();

    // Do not overwrite an already-completed business with a draft checkpoint
    if (existingBiz?.onboarding_completed_at) return;

    let businessId: string | null = existingBiz?.id || null;
    const bizFields = {
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      city: draft.city.trim() || null,
      address: draft.address.trim() || null,
      phone: draft.phone.trim() || null,
      timezone: draft.timezone,
      ...(templateId !== null ? { template_id: templateId } : {}),
    };

    if (businessId) {
      await supabase
        .from("businesses")
        .update(bizFields)
        .eq("id", businessId)
        .eq("owner_id", user.id);
    } else {
      const { data: created } = await supabase
        .from("businesses")
        .insert({ owner_id: user.id, ...bizFields })
        .select("id")
        .single<{ id: string }>();
      businessId = created?.id || null;
    }

    if (!businessId) return;

    if (completedStep >= 3) {
      const { data: problemOptions } = await supabase
        .from("problem_options")
        .select("id, code")
        .returns<Pick<ProblemOptionRow, "id" | "code">[]>();

      await supabase
        .from("business_problems")
        .delete()
        .eq("business_id", businessId);

      if (problemOptions && draft.selectedProblems.length > 0) {
        const codeToId = new Map(problemOptions.map((o) => [o.code, o.id]));
        const rows = draft.selectedProblems
          .map((code) => {
            const problemId = codeToId.get(code);
            if (!problemId) return null;
            return {
              business_id: businessId,
              problem_id: problemId,
              note:
                code === "other" ? draft.otherNote.trim() || null : null,
            };
          })
          .filter(
            (
              r
            ): r is {
              business_id: string;
              problem_id: number;
              note: string | null;
            } => r !== null
          );
        if (rows.length > 0) {
          await supabase.from("business_problems").insert(rows);
        }
      }
    }

    if (completedStep >= 4) {
      if (draft.autonomy && draft.tone) {
        await supabase.from("agent_preferences").upsert(
          {
            business_id: businessId,
            autonomy_mode: draft.autonomy,
            tone: draft.tone,
            work_start: draft.workStart,
            work_end: draft.workEnd,
          },
          { onConflict: "business_id" }
        );
      }

      await supabase
        .from("report_schedules")
        .delete()
        .eq("business_id", businessId);
      if (draft.reportActive && draft.sendTime) {
        await supabase.from("report_schedules").insert({
          business_id: businessId,
          send_time: draft.sendTime,
          is_active: true,
        });
      }
    }
  } catch {
    // Checkpoint sync is best-effort; localStorage draft remains authoritative locally
  }
}


export interface UpdateProfileBusinessInput {
  businessId: string;
  fullName: string;
  businessName: string;
  description: string | null;
  city: string | null;
  address: string | null;
  phone: string | null;
  timezone: string;
}

export async function updateUserProfileAndBusiness(
  input: UpdateProfileBusinessInput
): Promise<void> {
  const fullName = input.fullName.trim();
  const businessName = input.businessName.trim();

  if (!fullName) {
    throw new Error("Nama lengkap pemilik tidak boleh kosong.");
  }
  if (!businessName) {
    throw new Error("Nama usaha tidak boleh kosong.");
  }

  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sesi akun belum aktif. Silakan masuk terlebih dahulu.");
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle<{ is_demo: boolean }>();

  const { error: profileErr } = await supabase
    .from("profiles")
    .update({ full_name: fullName })
    .eq("id", user.id);

  if (profileErr) {
    throw new Error(profileErr.message || "Gagal memperbarui profil pemilik.");
  }

  if (!profileRow?.is_demo) {
    await supabase.auth.updateUser({ data: { full_name: fullName } });
  }

  const normalizedPhone = input.phone?.trim() || null;
  if (normalizedPhone) {
    const digits = normalizedPhone.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) {
      throw new Error("Nomor telepon usaha harus berisi 8–15 digit angka.");
    }
  }

  const { data: updatedBiz, error: bizErr } = await supabase
    .from("businesses")
    .update({
      name: businessName,
      description: input.description?.trim() || null,
      city: input.city?.trim() || null,
      address: input.address?.trim() || null,
      phone: normalizedPhone,
      timezone: input.timezone || "Asia/Jakarta",
    })
    .eq("id", input.businessId)
    .eq("owner_id", user.id)
    .select("id")
    .maybeSingle<{ id: string }>();

  if (bizErr || !updatedBiz) {
    throw new Error(bizErr?.message || "Gagal memperbarui profil usaha.");
  }

  if (typeof window !== "undefined") {
    try {
      const existingCache = getCachedUserWorkspaceSummary();
      window.sessionStorage.setItem(
        SUMMARY_CACHE_KEY,
        JSON.stringify({
          fullName,
          initials: toInitials(fullName),
          businessName,
          businessType: existingCache?.businessType,
          isDemo: Boolean(profileRow?.is_demo),
        } satisfies UserWorkspaceSummary)
      );
    } catch {
      // Ignore storage quota errors
    }
  }
}

export async function updateAccountEmail(
  newEmail: string
): Promise<{ email: string; pendingEmail: string | null }> {
  const normalized = newEmail.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Masukkan alamat email yang valid.");
  }

  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sesi akun belum aktif. Silakan masuk terlebih dahulu.");
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle<{ is_demo: boolean }>();

  if (profileRow?.is_demo) {
    throw new Error(
      "Perubahan email dinonaktifkan pada akun demo bersama."
    );
  }

  if (user.email?.toLowerCase() === normalized) {
    throw new Error("Email baru sama dengan email akun saat ini.");
  }

  const emailRedirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/dashboard/profile`
      : undefined;

  const { data, error } = await supabase.auth.updateUser(
    { email: normalized },
    emailRedirectTo ? { emailRedirectTo } : undefined
  );

  if (error) {
    throw new Error(
      formatAuthErrorMessage(
        error.message,
        "Gagal mengajukan perubahan email."
      )
    );
  }

  const pendingEmail =
    (data.user as { new_email?: string | null } | null)?.new_email ?? normalized;

  return {
    email: data.user?.email || user.email || normalized,
    pendingEmail,
  };
}

const WEAK_PASSWORD_FRAGMENTS = [
  "1234",
  "password",
  "qwerty",
  "asdf",
  "admin123",
  "111111",
  "000000",
];

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return "Kata sandi minimal 8 karakter.";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return "Kata sandi harus mengandung huruf besar, huruf kecil, dan angka.";
  }
  const lower = password.toLowerCase();
  if (WEAK_PASSWORD_FRAGMENTS.some((frag) => lower.includes(frag))) {
    return "Kata sandi terlalu lemah atau mudah ditebak (hindari pola seperti 1234/password).";
  }
  return null;
}

export async function updateAccountPassword(
  newPassword: string
): Promise<void> {
  const strengthError = validatePasswordStrength(newPassword);
  if (strengthError) {
    throw new Error(strengthError);
  }

  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sesi akun belum aktif. Silakan masuk terlebih dahulu.");
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("is_demo")
    .eq("id", user.id)
    .maybeSingle<{ is_demo: boolean }>();

  if (profileRow?.is_demo) {
    throw new Error(
      "Perubahan kata sandi dinonaktifkan pada akun demo bersama."
    );
  }

  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw new Error(
      formatAuthErrorMessage(error.message, "Gagal memperbarui kata sandi.")
    );
  }
}
