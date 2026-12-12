import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getInitialActiveCodesForProblems } from "@/components/dashboard/katalog-agent/agentCatalog";
import type {
  BusinessRow,
  BusinessTemplateRow,
  ProblemOptionRow,
  SetupSubmissionPayload,
} from "@/lib/supabase/types";

const ALLOWED_TIMEZONES = new Set([
  "Asia/Jakarta",
  "Asia/Makassar",
  "Asia/Jayapura",
]);
const ALLOWED_AUTONOMY = new Set(["ask_first", "allow_all"]);
const ALLOWED_TONES = new Set(["friendly", "casual", "formal"]);
const ALLOWED_PROVIDERS = new Set(["fonnte", "meta_cloud", "twilio"]);

export async function POST(request: Request) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Sesi akun belum aktif. Silakan masuk terlebih dahulu." },
        { status: 401 }
      );
    }

    const payload = (await request.json()) as SetupSubmissionPayload;
    const bizName = payload?.business?.name?.trim() || "";
    if (!bizName) {
      return NextResponse.json(
        { error: "Nama usaha wajib diisi." },
        { status: 400 }
      );
    }

    const rawTemplateCode = payload?.business?.templateCode;
    if (rawTemplateCode !== "goods" && rawTemplateCode !== "service") {
      return NextResponse.json(
        { error: "Pilih satu jenis usaha terlebih dahulu." },
        { status: 400 }
      );
    }
    const templateCode = rawTemplateCode;
    const timezone = ALLOWED_TIMEZONES.has(payload?.business?.timezone)
      ? payload.business.timezone
      : "Asia/Jakarta";
    const cleanPhone = payload?.business?.phone?.replace(/\D/g, "") || null;
    if (cleanPhone && (cleanPhone.length < 8 || cleanPhone.length > 15)) {
      return NextResponse.json(
        { error: "Nomor telepon usaha harus 8–15 digit angka." },
        { status: 400 }
      );
    }

    const problemsInput = Array.isArray(payload?.problems)
      ? payload.problems
      : [];
    if (problemsInput.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal satu prioritas masalah." },
        { status: 400 }
      );
    }
    const otherEntry = problemsInput.find((p) => p.code === "other");
    if (otherEntry && !otherEntry.note?.trim()) {
      return NextResponse.json(
        { error: "Isi detail masalah untuk pilihan Lainnya." },
        { status: 400 }
      );
    }

    const rawAutonomy = payload?.preferences?.autonomy_mode;
    if (!rawAutonomy || !ALLOWED_AUTONOMY.has(rawAutonomy)) {
      return NextResponse.json(
        { error: "Pilih satu tingkat kemandirian agen." },
        { status: 400 }
      );
    }
    const rawTone = payload?.preferences?.tone;
    if (!rawTone || !ALLOWED_TONES.has(rawTone)) {
      return NextResponse.json(
        { error: "Pilih satu gaya bicara agen." },
        { status: 400 }
      );
    }
    const autonomyMode = rawAutonomy;
    const tone = rawTone;
    const workStart = payload?.preferences?.work_start || "08:00";
    const workEnd = payload?.preferences?.work_end || "17:00";
    if (workStart === workEnd) {
      return NextResponse.json(
        { error: "Jam mulai dan jam selesai tidak boleh sama." },
        { status: 400 }
      );
    }

    // 1. Resolve template_id
    const { data: templates } = await supabase
      .from("business_templates")
      .select("id, code, business_type")
      .order("id", { ascending: true })
      .returns<Pick<BusinessTemplateRow, "id" | "code" | "business_type">[]>();

    let templateId: number | null = null;
    if (templates && templates.length > 0) {
      const match = templates.find(
        (t) => t.code === templateCode || t.business_type === templateCode
      );
      templateId = match ? match.id : templates[0].id;
    }

    // 2. Create or update business row WITHOUT stamping onboarding_completed_at yet
    const { data: existingBiz } = await supabase
      .from("businesses")
      .select("id, onboarding_completed_at")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<Pick<BusinessRow, "id" | "onboarding_completed_at">>();

    const bizBaseFields = {
      template_id: templateId,
      name: bizName,
      description: payload.business.description?.trim() || null,
      city: payload.business.city?.trim() || null,
      address: payload.business.address?.trim() || null,
      phone: cleanPhone,
      timezone,
    };

    let businessId: string;
    if (existingBiz?.id) {
      const { error: updErr } = await supabase
        .from("businesses")
        .update(bizBaseFields)
        .eq("id", existingBiz.id)
        .eq("owner_id", user.id);
      if (updErr) {
        return NextResponse.json({ error: updErr.message }, { status: 400 });
      }
      businessId = existingBiz.id;
    } else {
      const { data: createdBiz, error: insErr } = await supabase
        .from("businesses")
        .insert({
          owner_id: user.id,
          ...bizBaseFields,
        })
        .select("id")
        .single<{ id: string }>();

      if (insErr || !createdBiz) {
        return NextResponse.json(
          { error: insErr?.message || "Gagal menyimpan profil usaha." },
          { status: 400 }
        );
      }
      businessId = createdBiz.id;
    }

    // 3. Save business_problems
    const { data: problemOptions } = await supabase
      .from("problem_options")
      .select("id, code")
      .returns<Pick<ProblemOptionRow, "id" | "code">[]>();

    const { error: delProbErr } = await supabase
      .from("business_problems")
      .delete()
      .eq("business_id", businessId);
    if (delProbErr) {
      return NextResponse.json({ error: delProbErr.message }, { status: 400 });
    }

    if (problemOptions && problemsInput.length > 0) {
      const codeToId = new Map(problemOptions.map((o) => [o.code, o.id]));
      const rowsToInsert = problemsInput
        .map((p) => {
          const problemId = codeToId.get(p.code);
          if (!problemId) return null;
          return {
            business_id: businessId,
            problem_id: problemId,
            note: p.note?.trim() || null,
          };
        })
        .filter(
          (
            r
          ): r is { business_id: string; problem_id: number; note: string | null } =>
            r !== null
        );

      if (rowsToInsert.length > 0) {
        const { error: probErr } = await supabase
          .from("business_problems")
          .insert(rowsToInsert);
        if (probErr) {
          return NextResponse.json({ error: probErr.message }, { status: 400 });
        }
      }
    }

    // 3b. Sync business_agents & agent_live_status
    const isEditMode = Boolean(existingBiz?.onboarding_completed_at);
    const recommendedAgentCodes = getInitialActiveCodesForProblems(
      problemsInput.map((p) => p.code)
    );
    const { data: catalogAgentsData } = await supabase
      .from("agents")
      .select("id, code")
      .returns<Array<{ id: number; code: string }>>();

    if (catalogAgentsData && catalogAgentsData.length > 0) {
      if (isEditMode) {
        const { data: existingBaRows } = await supabase
          .from("business_agents")
          .select("agent_id, is_active")
          .eq("business_id", businessId)
          .returns<Array<{ agent_id: number; is_active: boolean }>>();

        const existingBaMap = new Map(
          (existingBaRows ?? []).map((row) => [row.agent_id, row.is_active])
        );

        const missingAgentRows = catalogAgentsData
          .filter((ag) => !existingBaMap.has(ag.id))
          .map((ag) => ({
            business_id: businessId,
            agent_id: ag.id,
            is_active: recommendedAgentCodes.has(ag.code),
          }));

        if (missingAgentRows.length > 0) {
          const { error: baErr } = await supabase
            .from("business_agents")
            .insert(missingAgentRows);
          if (baErr) {
            return NextResponse.json({ error: baErr.message }, { status: 400 });
          }
        }

        const activeAgentIds = new Set<number>();
        for (const [agentId, isActive] of existingBaMap.entries()) {
          if (isActive) activeAgentIds.add(agentId);
        }
        for (const row of missingAgentRows) {
          if (row.is_active) activeAgentIds.add(row.agent_id);
        }

        if (activeAgentIds.size > 0) {
          const { data: existingLiveRows } = await supabase
            .from("agent_live_status")
            .select("agent_id")
            .eq("business_id", businessId)
            .returns<Array<{ agent_id: number }>>();
          const existingLiveIds = new Set(
            (existingLiveRows ?? []).map((row) => row.agent_id)
          );
          const missingLiveRows = Array.from(activeAgentIds)
            .filter((agentId) => !existingLiveIds.has(agentId))
            .map((agentId) => ({
              business_id: businessId,
              agent_id: agentId,
              state: "idle" as const,
              status_text: "Siap menerima tugas",
            }));
          if (missingLiveRows.length > 0) {
            await supabase
              .from("agent_live_status")
              .upsert(missingLiveRows, { onConflict: "business_id,agent_id" });
          }
        }
      } else {
        await supabase
          .from("business_agents")
          .delete()
          .eq("business_id", businessId);

        const agentRows = catalogAgentsData.map((ag) => ({
          business_id: businessId,
          agent_id: ag.id,
          is_active: recommendedAgentCodes.has(ag.code),
        }));

        const { error: baErr } = await supabase
          .from("business_agents")
          .insert(agentRows);
        if (baErr) {
          return NextResponse.json({ error: baErr.message }, { status: 400 });
        }

        const liveRows = agentRows.map((row) => ({
          business_id: businessId,
          agent_id: row.agent_id,
          state: row.is_active ? ("idle" as const) : ("resting" as const),
          status_text: row.is_active ? "Siap menerima tugas" : "Nonaktif",
        }));
        await supabase
          .from("agent_live_status")
          .upsert(liveRows, { onConflict: "business_id,agent_id" });
      }
    }

    // 4. Upsert agent_preferences
    const { error: prefErr } = await supabase.from("agent_preferences").upsert(
      {
        business_id: businessId,
        autonomy_mode: autonomyMode,
        tone,
        work_start: workStart,
        work_end: workEnd,
      },
      { onConflict: "business_id" }
    );
    if (prefErr) {
      return NextResponse.json({ error: prefErr.message }, { status: 400 });
    }

    // 5. Sync report_schedules
    const { error: delRepErr } = await supabase
      .from("report_schedules")
      .delete()
      .eq("business_id", businessId);
    if (delRepErr) {
      return NextResponse.json({ error: delRepErr.message }, { status: 400 });
    }

    if (payload?.reportSchedule?.is_active && payload?.reportSchedule?.send_time) {
      const { error: repErr } = await supabase.from("report_schedules").insert({
        business_id: businessId,
        send_time: payload.reportSchedule.send_time,
        is_active: true,
      });
      if (repErr) {
        return NextResponse.json({ error: repErr.message }, { status: 400 });
      }
    }

    // 6. Sync whatsapp_connections (optional)
    if (payload.whatsapp) {
      const waProvider = ALLOWED_PROVIDERS.has(payload.whatsapp.provider)
        ? payload.whatsapp.provider
        : "fonnte";
      let waNumber = payload.whatsapp.phone_number?.replace(/\D/g, "") || "";
      if (waNumber.startsWith("0")) {
        waNumber = "62" + waNumber.slice(1);
      } else if (waNumber.startsWith("8")) {
        waNumber = "62" + waNumber;
      }
      if (waNumber.length < 10 || waNumber.length > 15) {
        return NextResponse.json(
          { error: "Nomor WhatsApp bisnis harus 10–15 digit angka." },
          { status: 400 }
        );
      }
      const { error: waErr } = await supabase
        .from("whatsapp_connections")
        .upsert(
          {
            business_id: businessId,
            provider: waProvider,
            phone_number: waNumber,
            status: "pending",
          },
          { onConflict: "business_id" }
        );
      if (waErr) {
        return NextResponse.json({ error: waErr.message }, { status: 400 });
      }
    }

    // 7. Mark onboarding completed ONLY on initial setup (never reset on edit mode)
    if (!isEditMode) {
      const nowIso = new Date().toISOString();
      const { error: finishErr } = await supabase
        .from("businesses")
        .update({
          onboarding_completed_at: nowIso,
          welcome_dismissed_at: null,
        })
        .eq("id", businessId)
        .eq("owner_id", user.id);

      if (finishErr) {
        return NextResponse.json({ error: finishErr.message }, { status: 400 });
      }
    }

    return NextResponse.json({
      businessId,
      syncedToDatabase: true,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal menyimpan setup ke database.",
      },
      { status: 500 }
    );
  }
}
