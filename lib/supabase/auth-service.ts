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
  autonomy: AutonomyMode;
  tone: AgentTone;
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
    throw new Error(error?.message || "Gagal masuk. Periksa email dan kata sandi.");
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
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  });

  if (error || !data.user) {
    throw new Error(error?.message || "Gagal membuat akun baru.");
  }

  // Ensure profile full_name is synced if session is active
  if (data.session) {
    await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", data.user.id);
  }

  return {
    userId: data.user.id,
    email: data.user.email || email,
    fullName,
    hasCompletedSetup: false,
    business: null,
  };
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
      .select("name")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ name: string }>(),
  ]);

  const fullName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    user.email?.split("@")[0] ||
    "Pengguna";

  const summary: UserWorkspaceSummary = {
    fullName,
    initials: toInitials(fullName),
    businessName: business?.name || "Pemilik Usaha",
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

export const DEMO_ACCOUNT_EMAIL = "demo@nova-umkm.com";
export const DEMO_ACCOUNT_PASSWORD = "DemoNova2026!";

export async function signInWithDemoAccount(): Promise<AuthActionResult> {
  return signInWithEmail(DEMO_ACCOUNT_EMAIL, DEMO_ACCOUNT_PASSWORD);
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const supabase = getSupabaseBrowserClient();
  const redirectTo =
    typeof window !== "undefined"
      ? `${window.location.origin}/auth`
      : undefined;

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo,
  });

  if (error) {
    throw new Error(error.message || "Gagal mengirim email reset kata sandi.");
  }
}

export async function saveBusinessSetupToDatabase(
  payload: SetupSubmissionPayload
): Promise<{ businessId: string; syncedToDatabase: boolean }> {
  const supabase = getSupabaseBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Sesi akun belum aktif. Silakan masuk terlebih dahulu.");
  }

  // 1. Resolve template_id from public.business_templates
  const { data: templates } = await supabase
    .from("business_templates")
    .select("id, code, name, description, business_type")
    .order("id", { ascending: true })
    .returns<BusinessTemplateRow[]>();

  let templateId: number | null = null;
  if (templates && templates.length > 0) {
    const exactMatch = templates.find(
      (t) =>
        t.code === payload.business.templateCode ||
        t.business_type === payload.business.templateCode
    );
    templateId = exactMatch ? exactMatch.id : templates[0].id;
  }

  // 2. Check existing business or insert new business row
  const { data: existingBiz } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ id: string }>();

  const nowIso = new Date().toISOString();
  let businessId: string;

  if (existingBiz?.id) {
    const { error: updErr } = await supabase
      .from("businesses")
      .update({
        template_id: templateId,
        name: payload.business.name,
        description: payload.business.description,
        city: payload.business.city,
        address: payload.business.address,
        phone: payload.business.phone,
        timezone: payload.business.timezone,
        onboarding_completed_at: nowIso,
      })
      .eq("id", existingBiz.id);

    if (updErr) throw new Error(updErr.message);
    businessId = existingBiz.id;
  } else {
    const { data: createdBiz, error: insErr } = await supabase
      .from("businesses")
      .insert({
        owner_id: user.id,
        template_id: templateId,
        name: payload.business.name,
        description: payload.business.description,
        city: payload.business.city,
        address: payload.business.address,
        phone: payload.business.phone,
        timezone: payload.business.timezone,
        onboarding_completed_at: nowIso,
      })
      .select("id")
      .single<{ id: string }>();

    if (insErr || !createdBiz) {
      throw new Error(insErr?.message || "Gagal menyimpan profil usaha.");
    }
    businessId = createdBiz.id;
  }

  // 3. Save business_problems (map problem codes -> problem_options.id)
  const { data: problemOptions } = await supabase
    .from("problem_options")
    .select("id, code, label, sort_order")
    .returns<ProblemOptionRow[]>();

  await supabase.from("business_problems").delete().eq("business_id", businessId);

  if (problemOptions && payload.problems.length > 0) {
    const codeToId = new Map(problemOptions.map((o) => [o.code, o.id]));
    const rowsToInsert = payload.problems
      .map((p) => {
        const problemId = codeToId.get(p.code);
        if (!problemId) return null;
        return {
          business_id: businessId,
          problem_id: problemId,
          note: p.note,
        };
      })
      .filter(
        (r): r is { business_id: string; problem_id: number; note: string | null } =>
          r !== null
      );

    if (rowsToInsert.length > 0) {
      const { error: probErr } = await supabase
        .from("business_problems")
        .insert(rowsToInsert);
      if (probErr) throw new Error(probErr.message);
    }
  }

  // 4. Upsert agent_preferences (trigger on_business_created already creates default row)
  const { error: prefErr } = await supabase.from("agent_preferences").upsert(
    {
      business_id: businessId,
      autonomy_mode: payload.preferences.autonomy_mode,
      tone: payload.preferences.tone,
      work_start: payload.preferences.work_start,
      work_end: payload.preferences.work_end,
    },
    { onConflict: "business_id" }
  );
  if (prefErr) throw new Error(prefErr.message);

  // 5. Sync report_schedules
  await supabase.from("report_schedules").delete().eq("business_id", businessId);
  if (payload.reportSchedule.is_active && payload.reportSchedule.send_time) {
    const { error: repErr } = await supabase.from("report_schedules").insert({
      business_id: businessId,
      send_time: payload.reportSchedule.send_time,
      is_active: true,
    });
    if (repErr) throw new Error(repErr.message);
  }

  // 6. Sync whatsapp_connections (optional)
  if (payload.whatsapp) {
    const { error: waErr } = await supabase.from("whatsapp_connections").upsert(
      {
        business_id: businessId,
        provider: payload.whatsapp.provider,
        phone_number: payload.whatsapp.phone_number,
        status: "pending",
      },
      { onConflict: "business_id" }
    );
    if (waErr) throw new Error(waErr.message);
  }

  return { businessId, syncedToDatabase: true };
}

export async function loadSetupContextAndDraft(): Promise<{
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

    if (!biz || biz.onboarding_completed_at) {
      return { userId: user.id, dbDraft: null };
    }

    const [
      { data: templates },
      { data: problemOptions },
      { data: bizProblems },
      { data: prefs },
      { data: repSched },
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

    let inferredStep = 2;
    if (templateCode) inferredStep = 3;
    if (selectedProblems.length > 0) inferredStep = 4;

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
      },
    };
  } catch {
    return { userId: null, dbDraft: null };
  }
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

    let templateId: number | null = null;
    if (draft.templateCode) {
      const { data: templates } = await supabase
        .from("business_templates")
        .select("id, code, business_type")
        .returns<Pick<BusinessTemplateRow, "id" | "code" | "business_type">[]>();
      const match = templates?.find(
        (t) =>
          t.code === draft.templateCode || t.business_type === draft.templateCode
      );
      templateId = match ? match.id : null;
    }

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
      await supabase.from("businesses").update(bizFields).eq("id", businessId);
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
