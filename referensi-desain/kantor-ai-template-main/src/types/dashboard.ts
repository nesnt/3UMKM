import type { Agen } from '../config';
import type { Activity } from '../office';

export type DashboardTab = 'kantor' | 'komando' | 'agents' | 'laporan' | 'mission' | 'api';

export interface KnowledgeFile {
  id: string;
  name: string;
  content: string;
  updatedAt: string;
}

export interface AgentProfile extends Agen {
  ikon?: string;
  isLeader?: boolean;
  peran?: string;
  tujuan?: string;
  salamPembuka?: string;
  contohPertanyaan?: string[];
  tugasHarian?: string;
  aturan?: string;
  gayaBicara?: string;
  pengetahuan?: KnowledgeFile[];
}

export interface ApiSettings {
  provider: 'gemini' | 'openai' | 'claude' | 'openrouter' | 'custom';
  apiKey: string;
  model: string;
  systemPrompt: string;
  baseUrl?: string;
  status?: 'untested' | 'connected' | 'error';
  lastTested?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  usedFiles?: string[];
  time: string;
}

export interface DelegatedTask {
  agentKey: string;
  agentName: string;
  agentColor: string;
  agentIcon: string;
  instruksi: string;
  status: 'menunggu' | 'kerja' | 'selesai' | 'gagal';
  hasil?: string;
  usedFiles?: string[];
}

export interface MissionRun {
  id: string;
  perintah: string;
  waktu: string;
  mode: 'ai' | 'simulasi';
  status: 'menganalisis' | 'mendelegasikan' | 'merangkum' | 'selesai' | 'gagal';
  rencanaPemimpin?: string;
  delegasi: DelegatedTask[];
  laporanAkhir?: string;
  error?: string;
}

export interface LiveOverride {
  activity: Activity;
  label: string;
  bubble?: string;
}
