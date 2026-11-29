import React, { useState } from 'react';
import { callLLM } from '../ai';
import type { ApiSettings } from '../types/dashboard';

interface ApiSettingsViewProps {
  settings: ApiSettings;
  onSaveSettings: (settings: ApiSettings) => void;
}

const PROVIDERS = [
  { id: 'gemini', name: 'Google Gemini API', defaultModel: 'gemini-2.0-flash', models: ['gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-1.5-pro'] },
  { id: 'openai', name: 'OpenAI (ChatGPT)', defaultModel: 'gpt-4o-mini', models: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'] },
  { id: 'claude', name: 'Anthropic Claude', defaultModel: 'claude-3-5-sonnet-20241022', models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'] },
  { id: 'openrouter', name: 'OpenRouter (Multi-Model)', defaultModel: 'anthropic/claude-3.5-sonnet', models: ['anthropic/claude-3.5-sonnet', 'openai/gpt-4o-mini', 'google/gemini-2.0-flash-001'] },
  { id: 'custom', name: 'Custom / Ollama Local LLM', defaultModel: 'llama3:8b', models: ['llama3:8b', 'mistral', 'qwen2.5-coder'] },
];

export const ApiSettingsView: React.FC<ApiSettingsViewProps> = ({
  settings,
  onSaveSettings,
}) => {
  const [provider, setProvider] = useState<ApiSettings['provider']>(settings.provider || 'gemini');
  const [apiKey, setApiKey] = useState(settings.apiKey || '');
  const [model, setModel] = useState(settings.model || 'gemini-1.5-flash');
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl || '');
  const [systemPrompt, setSystemPrompt] = useState(
    settings.systemPrompt ||
      'Kamu adalah koordinator tim agen AI. Berikan laporan ringkas, tugas yang butuh keputusan persetujuan, dan metrik capaian setiap hari.'
  );
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ status: 'success' | 'error'; message: string } | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const currentProviderInfo = PROVIDERS.find((p) => p.id === provider) || PROVIDERS[0]!;

  const handleProviderChange = (newProv: ApiSettings['provider']) => {
    setProvider(newProv);
    const info = PROVIDERS.find((p) => p.id === newProv);
    if (info) {
      setModel(info.defaultModel);
      if (newProv === 'custom') {
        setBaseUrl('http://localhost:11434/v1');
      }
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);

    if (!apiKey.trim() && provider !== 'custom') {
      setTestResult({
        status: 'error',
        message: 'API Key masih kosong. Tanpa API Key, kantor tetap bisa berjalan menggunakan Mode Simulasi.',
      });
      setTesting(false);
      return;
    }

    try {
      const reply = await callLLM(
        { provider, apiKey: apiKey.trim(), model: model.trim(), baseUrl: baseUrl.trim(), systemPrompt },
        'Balas maksimal 5 kata saja.',
        'Tes koneksi, balas: Siap bekerja!'
      );
      setTestResult({
        status: 'success',
        message: `Terhubung ke ${currentProviderInfo.name} (${model}). Respons AI: "${reply.slice(0, 60)}"`,
      });
    } catch (err) {
      setTestResult({
        status: 'error',
        message: `Gagal terhubung: ${err instanceof Error ? err.message : String(err)}`,
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: ApiSettings = {
      provider,
      apiKey: apiKey.trim(),
      model: model.trim(),
      baseUrl: baseUrl.trim(),
      systemPrompt: systemPrompt.trim(),
      status: testResult?.status === 'success' ? 'connected' : 'untested',
      lastTested: new Date().toLocaleTimeString(),
    };
    onSaveSettings(updated);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="dash-content">
      <div className="dash-header-section">
        <h1>Pengaturan AI & API Key</h1>
        <p>Hubungkan agen AI kantor Anda ke model LLM (Gemini, OpenAI, Claude, atau model lokal).</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.2fr)', gap: 24, alignItems: 'start' }}>
        {/* Form Panel */}
        <div className="dash-card">
          <h2 className="dash-card-title" style={{ marginBottom: 18 }}>
            Konfigurasi Model & Kredensial
          </h2>

          <form onSubmit={handleSave}>
            <div className="dash-form-group">
              <label>Pilih Provider AI</label>
              <select
                className="dash-form-select"
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value as ApiSettings['provider'])}
              >
                {PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="dash-form-group">
              <label>API Key</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type={showKey ? 'text' : 'password'}
                  className="dash-form-input"
                  placeholder={provider === 'custom' ? 'Opsional untuk server lokal' : 'sk-... atau AIza...'}
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                />
                <button
                  type="button"
                  className="dash-btn dash-btn-outline"
                  onClick={() => setShowKey(!showKey)}
                  style={{ minWidth: 70 }}
                >
                  {showKey ? 'Tutup' : 'Lihat'}
                </button>
              </div>
              <small style={{ color: '#94a3b8', fontSize: '0.72rem', marginTop: 4, display: 'block' }}>
                API Key disimpan lokal di browser Anda (LocalStorage) secara aman.
              </small>
            </div>

            <div className="dash-form-group">
              <label>Pilihan Model AI</label>
              <input
                type="text"
                className="dash-form-input"
                list="model-list"
                value={model}
                onChange={(e) => setModel(e.target.value)}
              />
              <datalist id="model-list">
                {currentProviderInfo.models.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            {provider === 'custom' && (
              <div className="dash-form-group">
                <label>Base URL Endpoint</label>
                <input
                  type="text"
                  className="dash-form-input"
                  placeholder="http://localhost:11434/v1"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                />
              </div>
            )}

            <div className="dash-form-group">
              <label>Instruksi Sistem (System Prompt Utama)</label>
              <textarea
                className="dash-form-textarea"
                rows={3}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
            </div>

            {testResult && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 10,
                  marginBottom: 16,
                  fontSize: '0.85rem',
                  background: testResult.status === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                  color: testResult.status === 'success' ? '#34d399' : '#fca5a5',
                  border: `1px solid ${testResult.status === 'success' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                }}
              >
                {testResult.message}
              </div>
            )}

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 24 }}>
              <button
                type="button"
                className="dash-btn dash-btn-outline"
                onClick={handleTestConnection}
                disabled={testing}
              >
                {testing ? 'Menguji Koneksi...' : '⚡ Tes Koneksi API'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {savedNotice && <span style={{ color: '#34d399', fontSize: '0.8125rem' }}>✓ Tersimpan!</span>}
                <button type="submit" className="dash-btn dash-btn-primary">
                  Simpan Pengaturan
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Integration Guide Box */}
        <div className="dash-card" style={{ background: '#111422' }}>
          <h3 style={{ margin: '0 0 12px', fontSize: '1rem', color: '#38bdf8' }}>
            💡 Cara Kerja Agen Asli
          </h3>
          <p style={{ fontSize: '0.8125rem', color: '#cbd5e1', lineHeight: 1.5, margin: '0 0 14px' }}>
            Template kantor 3D ini membaca file laporan harian dari <code>src/laporan.json</code>.
          </p>

          <div style={{ background: '#0a0d16', padding: '12px', borderRadius: 8, fontSize: '0.78rem', color: '#94a3b8', marginBottom: 14 }}>
            <b>Struktur format laporan agen:</b>
            <pre style={{ margin: '6px 0 0', color: '#e2e8f0', overflowX: 'auto' }}>
{`{
  "key_agent": {
    "ringkasan": "Selesai riset 12 klien",
    "menunggu": ["Approval anggaran"],
    "mendesak": ["Revisi draft"],
    "angka": [{"label": "Target", "nilai": "100%"}]
  }
}`}
            </pre>
          </div>

          <p style={{ fontSize: '0.78rem', color: '#94a3b8', lineHeight: 1.5 }}>
            Agen eksternal Anda (Claude Code, Antigravity, script cron, dll.) bisa menulis langsung ke file <code>src/laporan.json</code> atau lewat dashboard ini untuk memperbarui status kantor secara real-time.
          </p>
        </div>
      </div>
    </div>
  );
};
