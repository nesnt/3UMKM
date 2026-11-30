export type BusinessTypeKind = "goods" | "service";
export type AutonomyMode = "ask_first" | "allow_all";
export type AgentTone = "friendly" | "casual" | "formal";
export type WaProvider = "fonnte" | "meta_cloud" | "twilio";
export type WaStatus = "pending" | "connected" | "disconnected" | "error";

export interface ProfileRow {
  id: string;
  full_name: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface BusinessTemplateRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  business_type: BusinessTypeKind;
}

export interface BusinessRow {
  id: string;
  owner_id: string;
  template_id: number | null;
  name: string;
  description: string | null;
  address: string | null;
  city: string | null;
  phone: string | null;
  timezone: string;
  onboarding_completed_at: string | null;
  welcome_dismissed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProblemOptionRow {
  id: number;
  code: string;
  label: string;
  sort_order: number;
}

export interface SetupProblemInput {
  code: string;
  note: string | null;
}

export interface SetupSubmissionPayload {
  business: {
    name: string;
    description: string | null;
    city: string | null;
    address: string | null;
    phone: string | null;
    timezone: string;
    templateCode: BusinessTypeKind;
  };
  problems: SetupProblemInput[];
  preferences: {
    autonomy_mode: AutonomyMode;
    tone: AgentTone;
    work_start: string;
    work_end: string;
  };
  reportSchedule: {
    is_active: boolean;
    send_time: string | null;
  };
  whatsapp: {
    provider: WaProvider;
    phone_number: string;
  } | null;
}
