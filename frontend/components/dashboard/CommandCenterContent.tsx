"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  resolveOrchestratorAssetUrl,
  type MissionStepStatus,
} from "@/lib/orchestrator";
import type { ClarificationFormPayload } from "@/lib/orchestrator/types";
import { useDashboard } from "./DashboardContext";
import { useOrchestrator } from "./OrchestratorContext";
import "./command-center/command-center.css";

const STARTER_PROMPTS: readonly string[] = [
  "Tambahkan menu baru Roti Bakar Cokelat harga 12000 dengan stok awal 15 porsi dan batas minimum 5",
  "Catat penjualan 5 Kopi Susu Gula Aren hari ini, lalu cek apakah ada stok bahan baku yang menipis",
  "Rekap pemasukan, pengeluaran, dan arus kas bersih 7 hari terakhir",
  "Analisis tren penjualan minggu ini dan usulkan skema diskon yang aman secara margin",
];

function formatTimeHm(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "--:--";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  } catch {
    return "--:--";
  }
}

function getStepBadgeMeta(status: MissionStepStatus): {
  label: string;
  tone: "active" | "done" | "warn" | "fail";
} {
  switch (status) {
    case "queued":
      return { label: "Antrean", tone: "active" };
    case "working":
      return { label: "Bekerja di 3D", tone: "active" };
    case "completed":
      return { label: "Selesai", tone: "done" };
    case "awaiting_approval":
      return { label: "Perlu Persetujuan", tone: "warn" };
    case "needs_clarification":
      return { label: "Perlu Kelengkapan", tone: "warn" };
    case "rejected":
      return { label: "Ditolak", tone: "fail" };
    case "failed":
      return { label: "Gagal", tone: "fail" };
  }
}

function humanizeAgentText(text: string): string {
  return text
    .replace(/\bcreate_product\b/gi, "tambah produk baru")
    .replace(/\bupdate_product\b/gi, "ubah produk")
    .replace(/\bdelete_product\b/gi, "hapus produk")
    .replace(/\badjust_stock\b/gi, "penyesuaian stok")
    .replace(/\bupdate_stock\b/gi, "perubahan stok")
    .replace(/\bset_stock\b/gi, "atur ulang stok")
    .replace(/\bINCOME\b/g, "pemasukan")
    .replace(/\bEXPENSE\b/g, "pengeluaran")
    .replace(/`?(?:analis_agent|gudang_agent|penjadwal_agent|kasir_agent|akuntan_agent|promo_agent|copywriter_agent|balas_chat_agent)`?/gi, "agen terkait")
    .replace(/\s*\(\/assets\/[^)]+\)/g, "")
    .replace(/\s*\(Status:\s*(?:completed|awaiting_approval|needs_clarification)\)/gi, "")
    .replace(/\b(?:awaiting_approval|needs_clarification)\b/gi, "menunggu konfirmasi");
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((tok, idx) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return <strong key={idx}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code key={idx} className="cc-md-code">
          {tok.slice(1, -1)}
        </code>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return <em key={idx}>{tok.slice(1, -1)}</em>;
    }
    return <span key={idx}>{tok}</span>;
  });
}

function ChatMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];
  let quoteLines: string[] = [];

  const flushQuote = (keyPrefix: number) => {
    if (quoteLines.length === 0) return;
    const collected = quoteLines;
    quoteLines = [];
    const paragraphs: string[][] = [[]];
    for (const line of collected) {
      const current = paragraphs[paragraphs.length - 1]!;
      if (line.trim()) {
        current.push(line);
      } else if (current.length > 0) {
        paragraphs.push([]);
      }
    }
    const filled = paragraphs.filter((p) => p.length > 0);
    blocks.push(
      <blockquote key={`quote-${keyPrefix}`} className="cc-md-quote">
        {filled.map((p, i) => (
          <p key={i} className="cc-md-quote-p">
            {renderInlineMarkdown(p.join("\n"))}
          </p>
        ))}
      </blockquote>
    );
  };

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0]!.ordered;
    const items = listItems;
    listItems = [];
    if (isOrdered) {
      blocks.push(
        <ol key={`ol-${keyPrefix}`} className="cc-md-list">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineMarkdown(it.text)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul key={`ul-${keyPrefix}`} className="cc-md-list">
          {items.map((it, idx) => (
            <li key={idx}>{renderInlineMarkdown(it.text)}</li>
          ))}
        </ul>
      );
    }
  };

  let pendingQuoteBreak = false;

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(idx);
      if (quoteLines.length > 0) pendingQuoteBreak = true;
      return;
    }

    const quoteMatch = trimmed.match(/^>\s?(.*)$/);
    if (quoteMatch) {
      flushList(idx);
      if (pendingQuoteBreak) {
        quoteLines.push("");
        pendingQuoteBreak = false;
      }
      quoteLines.push(quoteMatch[1] ?? "");
      return;
    }

    flushQuote(idx);
    pendingQuoteBreak = false;

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flushList(idx);
      blocks.push(<hr key={`hr-${idx}`} className="cc-md-hr" />);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushList(idx);
      blocks.push(
        <p key={`h-${idx}`} className="cc-md-h">
          {renderInlineMarkdown(headingMatch[1]!)}
        </p>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0]!.ordered) {
        flushList(idx);
      }
      listItems.push({ ordered: false, text: bulletMatch[1]! });
      return;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0]!.ordered) {
        flushList(idx);
      }
      listItems.push({ ordered: true, text: orderedMatch[1]! });
      return;
    }

    flushList(idx);
    blocks.push(
      <p key={`p-${idx}`} className="cc-md-p">
        {renderInlineMarkdown(trimmed)}
      </p>
    );
  });

  flushList(lines.length);
  flushQuote(lines.length);

  return <div className="cc-reply-text">{blocks}</div>;
}

export function CommandCenterContent() {
  const { business, authLoading } = useDashboard();
  const {
    backendOnline,
    wsConnected,
    initialLoading,
    isRunning,
    decidingTaskId,
    errorMessage,
    activeAgentCount,
    pendingApprovals,
    missions,
    liveAgentKeys,
    orchestratorUrl,
    chatSessions,
    activeSessionId,
    selectChatSession,
    submitCommand,
    pendingBlockedCommand,
    activateAgentsAndResume,
    dismissPendingBlockedCommand,
    decideApproval,
    openClarificationModal,
    resetAgentsToIdle,
    clearMissionHistory,
    retryConnection,
  } = useOrchestrator();

  const [messageInput, setMessageInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [histOpen, setHistOpen] = useState(false);
  const [histSearch, setHistSearch] = useState("");
  const feedRef = useRef<HTMLDivElement | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Order messages oldest -> newest like a standard chat conversation
  const chatTurns = useMemo(() => [...missions].reverse(), [missions]);

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      const feedEl = feedRef.current;
      if (feedEl) {
        const reduced =
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        feedEl.scrollTo({
          top: feedEl.scrollHeight,
          behavior: reduced ? "auto" : "smooth",
        });
        return;
      }
      feedEndRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
    });
  }, []);

  // Auto-scroll to newest message when messages, replies, running state, or approvals change
  useEffect(() => {
    scrollToBottom();
  }, [chatTurns, isRunning, pendingApprovals.length, scrollToBottom]);

  const adjustTextareaHeight = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageInput.trim();
    if (!trimmed || isRunning || !business) return;
    setMessageInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.focus();
    }
    scrollToBottom();
    await submitCommand(trimmed);
    scrollToBottom();
  };

  const handleCopy = async (id: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      // Ignore clipboard denial
    }
  };

  const connState =
    backendOnline === null
      ? "checking"
      : backendOnline
        ? "online"
        : "offline";

  const subtitleText =
    liveAgentKeys.length > 0
      ? `Sedang menggerakkan ${liveAgentKeys.length} karakter di Kantor 3D`
      : backendOnline === false
        ? "Server orchestrator belum terhubung"
        : `${business?.name ? `${business.name} · ` : ""}${activeAgentCount} agen spesialis siap membantu${wsConnected ? " · Live 3D" : ""}`;

  return (
    <div className="cc-chat-shell">
      {/* Top Chat Header */}
      <header className="cc-chat-header">
        <div className="cc-chat-identity">
          <div className="cc-avatar-badge" aria-hidden="true">
            BM
          </div>
          <div className="cc-identity-meta">
            <div className="cc-identity-title">
              <span>Bima (Agent Manager)</span>
              <span
                className="cc-conn-dot"
                data-state={connState}
                title={
                  backendOnline
                    ? "Terhubung ke Engine AI"
                    : "Engine AI belum terhubung"
                }
              />
            </div>
            <p className="cc-identity-sub">{subtitleText}</p>
          </div>
        </div>

        <div className="cc-header-actions">
          {chatTurns.length > 0 && !isRunning && (
            <button
              type="button"
              className="cc-btn"
              onClick={clearMissionHistory}
            >
              Chat Baru
            </button>
          )}
          {liveAgentKeys.length > 0 && !isRunning && (
            <button
              type="button"
              className="cc-btn"
              onClick={() => void resetAgentsToIdle()}
            >
              Reset 3D
            </button>
          )}
          <button
            type="button"
            className="cc-btn"
            aria-haspopup="dialog"
            onClick={() => setHistOpen(true)}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10 6V10L12.8 11.7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>Riwayat</span>
          </button>
          <Link href="/dashboard" className="cc-btn">
            <svg
              width="16"
              height="16"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 2.8L16.8 6.6V13.4L10 17.2L3.2 13.4V6.6L10 2.8Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path
                d="M10 10V17.2M10 10L16.8 6.6M10 10L3.2 6.6"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
            <span>Lihat Kantor 3D</span>
          </Link>
        </div>
      </header>

      {/* Scrollable Chat Thread */}
      <div
        ref={feedRef}
        className="cc-chat-feed"
        role="log"
        aria-live="polite"
        aria-label="Percakapan dengan Bima Agent Manager"
      >
        {/* Connection Error Recovery Banner */}
        {(errorMessage || backendOnline === false) && (
          <div className="cc-inline-alert" role="alert">
            <div>
              <strong>Koneksi ke Engine Orchestrator Terkendala</strong>
              <p>
                {errorMessage ||
                  `Pastikan server be_orchestrator aktif di ${orchestratorUrl}, lalu klik Hubungkan Ulang.`}
              </p>
            </div>
            <button
              type="button"
              className="cc-btn"
              onClick={() => void retryConnection()}
            >
              Hubungkan Ulang
            </button>
          </div>
        )}

        {authLoading || initialLoading ? (
          <div className="cc-msg-row is-assistant">
            <div className="cc-avatar-badge is-small" aria-hidden="true">
              BM
            </div>
            <div className="cc-msg-col">
              <div className="cc-msg-sender">
                <span>Bima (Agent Manager)</span>
              </div>
              <div className="cc-bubble">
                Memuat riwayat percakapan dan status tim agen...
              </div>
            </div>
          </div>
        ) : chatTurns.length === 0 ? (
          <>
            <div className="cc-msg-row is-assistant">
              <div className="cc-avatar-badge is-small" aria-hidden="true">
                BM
              </div>
              <div className="cc-msg-col">
                <div className="cc-msg-sender">
                  <span>Bima (Agent Manager)</span>
                </div>
                <div className="cc-bubble">
                  Halo! Saya Bima, koordinator tim agen untuk usaha{" "}
                  <strong>{business?.name || "UMKM Anda"}</strong>. Ketik
                  perintah apa saja seperti mencatat penjualan, mengecek stok
                  gudang, merekap arus kas, menghitung diskon, atau membuat
                  konten promosi. Saya yang akan membagi tugasnya ke agen
                  spesialis dan menggerakkan mereka di Kantor 3D.
                </div>
              </div>
            </div>

            <div className="cc-starter-section">
              <span className="cc-starter-label">
                Pilih contoh pesan untuk mulai mengobrol:
              </span>
              <div className="cc-starter-chips">
                {STARTER_PROMPTS.map((promptText) => (
                  <button
                    key={promptText}
                    type="button"
                    className="cc-starter-chip"
                    disabled={isRunning || !business}
                    onClick={() => void submitCommand(promptText)}
                  >
                    {promptText}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : (
          chatTurns.map((turn, turnIndex) => {
            const isTurnInProgress =
              turn.status === "planning" ||
              turn.status === "delegating" ||
              turn.status === "synthesizing";
            const hasFollowUpTurn = chatTurns
              .slice(turnIndex + 1)
              .some((nextTurn) => nextTurn.status !== "failed");
            const isClarificationResolved = Boolean(
              turn.clarificationSubmitted || hasFollowUpTurn
            );

            const posterUrls = turn.steps
              .map((s) =>
                typeof s.data?.poster_url === "string"
                  ? resolveOrchestratorAssetUrl(s.data.poster_url)
                  : typeof (s.data?.poster as Record<string, unknown> | undefined)
                        ?.url === "string"
                    ? resolveOrchestratorAssetUrl(
                        String(
                          (s.data?.poster as Record<string, unknown>).url
                        )
                      )
                    : ""
              )
              .filter(Boolean);

            const stepAgentNames = turn.steps
              .map((s) => s.agentName)
              .join(", ");

            return (
              <div
                key={turn.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.95rem",
                }}
              >
                {/* User Chat Bubble */}
                <div className="cc-msg-row is-user">
                  <div className="cc-msg-col">
                    <div className="cc-msg-sender">
                      <span>Anda</span>
                      <span>·</span>
                      <span>{formatTimeHm(turn.createdAt)}</span>
                    </div>
                    <div className="cc-bubble">{turn.command}</div>
                  </div>
                </div>

                {/* Assistant (Bima) Chat Bubble */}
                <div className="cc-msg-row is-assistant">
                  <div className="cc-avatar-badge is-small" aria-hidden="true">
                    BM
                  </div>
                  <div className="cc-msg-col">
                    <div className="cc-msg-sender">
                      <span>Bima (Agent Manager)</span>
                      <span>·</span>
                      <span>{formatTimeHm(turn.createdAt)}</span>
                    </div>

                    <div className="cc-bubble">
                      {isTurnInProgress ? (
                        <div className="cc-live-progress">
                          <p className="cc-live-headline">
                            {turn.goalSummary ||
                              "Sedang menganalisis pesan dan membagi tugas ke agen..."}
                          </p>
                          {turn.steps.length > 0 && (
                            <div className="cc-live-steps">
                              {turn.steps.map((st) => {
                                const meta = getStepBadgeMeta(st.status);
                                return (
                                  <div
                                    key={`${st.stepNumber}-${st.agentCode}`}
                                    className="cc-live-step-item"
                                  >
                                    <strong>
                                      {st.stepNumber}. {st.agentName}
                                    </strong>
                                    <span
                                      className="cc-step-badge"
                                      data-tone={meta.tone}
                                    >
                                      {meta.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ) : turn.status === "failed" && !turn.finalReply ? (
                        <p className="cc-error-text">
                          {turn.errorMessage ||
                            "Maaf, pemrosesan pesan terhenti. Silakan kirim ulang pesan Anda."}
                        </p>
                      ) : (
                        <>
                          {turn.steps.length > 0 && (
                            <details
                              className="cc-trace-disclosure"
                              style={{ marginTop: 0, marginBottom: "0.75rem" }}
                            >
                              <summary>
                                Dikerjakan bersama {turn.steps.length} agen (
                                {stepAgentNames})
                              </summary>
                              <div className="cc-trace-list">
                                {turn.steps.map((st) => {
                                  const meta = getStepBadgeMeta(st.status);
                                  return (
                                    <div
                                      key={`${st.stepNumber}-${st.agentCode}`}
                                      className="cc-trace-item"
                                    >
                                      <div className="cc-trace-item-head">
                                        <strong>
                                          {st.stepNumber}. {st.agentName}
                                        </strong>
                                        <span
                                          className="cc-step-badge"
                                          data-tone={meta.tone}
                                        >
                                          {meta.label}
                                        </span>
                                      </div>
                                      {(st.summary || st.instruction) && (
                                        <p>{humanizeAgentText(st.summary || st.instruction)}</p>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </details>
                          )}

                          <ChatMarkdown
                            content={
                              humanizeAgentText(turn.finalReply).trim() ||
                              "Perintah selesai diproses, namun tidak ada ringkasan teks tambahan dari asisten."
                            }
                          />
                          {(() => {
                            const clarStep = turn.steps.find(
                              (st) =>
                                st.status === "needs_clarification" &&
                                st.data &&
                                typeof st.data === "object" &&
                                "clarification_form" in st.data
                            );
                            const clarForm = clarStep?.data
                              ?.clarification_form as
                              | ClarificationFormPayload
                              | undefined;
                            if (!clarForm) return null;
                            if (isClarificationResolved) {
                              return (
                                <div style={{ marginTop: "0.75rem" }}>
                                  <span className="cc-step-badge" data-tone="done">
                                    Data sudah dilengkapi
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <div style={{ marginTop: "0.75rem" }}>
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary"
                                  disabled={isRunning}
                                  onClick={() =>
                                    openClarificationModal(turn.id, clarForm)
                                  }
                                >
                                  Lengkapi Data via Form
                                </button>
                              </div>
                            );
                          })()}
                          {turn.errorMessage === "NO_ACTIVE_AGENT" && (
                            <div
                              style={{
                                marginTop: "0.75rem",
                                display: "flex",
                                flexWrap: "wrap",
                                gap: "0.5rem",
                              }}
                            >
                              {pendingBlockedCommand?.missionId === turn.id && (
                                <button
                                  type="button"
                                  className="cc-btn cc-btn-primary"
                                  disabled={isRunning}
                                  onClick={() => void activateAgentsAndResume()}
                                >
                                  Aktifkan &amp; Jalankan
                                </button>
                              )}
                              <Link
                                href="/dashboard/katalog-agent"
                                className="cc-btn"
                              >
                                Buka Katalog Agent
                              </Link>
                            </div>
                          )}

                          {posterUrls.map((url) => (
                            <div key={url} className="cc-chat-poster">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={url}
                                alt="Desain poster promosi hasil kerja Agen Copywriter"
                                width={320}
                                height={320}
                                loading="lazy"
                              />
                            </div>
                          ))}
                        </>
                      )}
                    </div>

                    {turn.finalReply && (
                      <div className="cc-msg-actions">
                        <button
                          type="button"
                          className="cc-copy-btn"
                          onClick={() =>
                            void handleCopy(turn.id, turn.finalReply)
                          }
                        >
                          {copiedId === turn.id ? "Tersalin" : "Salin balasan"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}

        {/* Inline Approval Card inside Chat Stream when Owner Action is Needed */}
        {pendingApprovals.length > 0 && (
          <section
            className="cc-approval-card"
            aria-label="Konfirmasi persetujuan tindakan agen"
          >
            <div className="cc-approval-card-head">
              <strong>
                Konfirmasi Diperlukan ({pendingApprovals.length} tindakan)
              </strong>
              <span>
                Karakter agen tetap siaga di mejanya pada Kantor 3D sampai Anda
                memilih
              </span>
            </div>

            {pendingApprovals.map((item) => {
              const busy = decidingTaskId === item.task_id;
              return (
                <div key={item.task_id} className="cc-approval-item">
                  <div className="cc-approval-text">
                    <strong>{item.agent_name}</strong>
                    <p>{humanizeAgentText(item.summary)}</p>
                  </div>
                  <div className="cc-approval-btns">
                    <button
                      type="button"
                      className="cc-btn cc-btn-approve"
                      disabled={Boolean(decidingTaskId)}
                      onClick={() =>
                        void decideApproval(item.task_id, "approve")
                      }
                    >
                      {busy ? "Memproses..." : "Setujui"}
                    </button>
                    <button
                      type="button"
                      className="cc-btn cc-btn-reject"
                      disabled={Boolean(decidingTaskId)}
                      onClick={() =>
                        void decideApproval(item.task_id, "reject")
                      }
                    >
                      Tolak
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <div ref={feedEndRef} />
      </div>

      {/* Pending inactive-agent banner */}
      {pendingBlockedCommand && !isRunning && (
        <div
          role="status"
          style={{
            margin: "0 0 0.5rem",
            padding: "0.6rem 0.85rem",
            borderRadius: "12px",
            border: "1px solid rgba(251, 191, 36, 0.35)",
            background: "rgba(251, 191, 36, 0.08)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.5rem 0.75rem",
            fontSize: "0.8rem",
            color: "#fde68a",
          }}
        >
          <span style={{ flex: "1 1 240px", lineHeight: 1.4 }}>
            Menunggu aktivasi <strong>{pendingBlockedCommand.label}</strong>{" "}
            untuk melanjutkan: &ldquo;{pendingBlockedCommand.command}&rdquo;.
            Mengirim pesan baru akan menggantikan tugas tertunda ini.
          </span>
          <div style={{ display: "flex", gap: "0.45rem", flexShrink: 0 }}>
            <button
              type="button"
              className="cc-btn cc-btn-primary"
              onClick={() => void activateAgentsAndResume()}
            >
              Aktifkan &amp; Jalankan
            </button>
            <button
              type="button"
              className="cc-btn"
              onClick={dismissPendingBlockedCommand}
            >
              Batalkan
            </button>
          </div>
        </div>
      )}

      {/* Bottom Chat Composer */}
      <form
        className="cc-chat-composer"
        onSubmit={(e) => void handleSend(e)}
      >
        <div className="cc-composer-top">
          <label htmlFor="manager-command-input" className="cc-composer-label">
            Pesan untuk Bima (Agent Manager)
          </label>
          <span className="cc-composer-hint" aria-hidden="true">
            Enter kirim · Shift+Enter baris baru
          </span>
        </div>

        <div className="cc-composer-box">
          <textarea
            ref={textareaRef}
            id="manager-command-input"
            className="cc-chat-input"
            rows={1}
            placeholder="Ketik pesan atau perintah kerja untuk Bima..."
            value={messageInput}
            disabled={isRunning || authLoading || !business}
            onChange={(e) => {
              setMessageInput(e.target.value);
              adjustTextareaHeight(e.target);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                const trimmed = messageInput.trim();
                if (trimmed && !isRunning && business) {
                  setMessageInput("");
                  if (textareaRef.current) {
                    textareaRef.current.style.height = "auto";
                  }
                  void submitCommand(trimmed);
                }
              }
            }}
          />
          <button
            type="submit"
            className="cc-btn cc-btn-primary cc-send-btn"
            disabled={
              isRunning ||
              authLoading ||
              !business ||
              messageInput.trim().length === 0
            }
          >
            {isRunning ? "Mengetik..." : "Kirim"}
          </button>
        </div>
      </form>

      {histOpen && (
        <div
          className="hist-scrim is-open"
          onClick={() => setHistOpen(false)}
        />
      )}
      <aside
        className={`hist ${histOpen ? "is-open" : ""}`}
        role="dialog"
        aria-label="Riwayat chat 4 hari terakhir"
        aria-hidden={!histOpen}
      >
        <div className="hist-head">
          <h2>Riwayat chat (4 hari terakhir)</h2>
          <button
            type="button"
            className="cc-btn"
            aria-label="Tutup riwayat"
            onClick={() => setHistOpen(false)}
          >
            Tutup
          </button>
        </div>
        <div className="hist-tools">
          <input
            type="search"
            className="hist-search"
            placeholder="Cari percakapan…"
            aria-label="Cari percakapan"
            value={histSearch}
            onChange={(e) => setHistSearch(e.target.value)}
          />
        </div>
        <div className="hist-list">
          {(() => {
            const q = histSearch.trim().toLowerCase();
            const filtered = q
              ? chatSessions.filter(
                  (s) =>
                    s.title.toLowerCase().includes(q) ||
                    s.turns.some(
                      (t) =>
                        t.command.toLowerCase().includes(q) ||
                        t.finalReply.toLowerCase().includes(q)
                    )
                )
              : chatSessions;

            if (filtered.length === 0) {
              return (
                <p className="hist-empty">
                  {q
                    ? "Tidak ada percakapan yang cocok."
                    : "Belum ada riwayat percakapan dalam 4 hari terakhir."}
                </p>
              );
            }

            return filtered.map((sess) => {
              const dateLabel = new Date(sess.createdAt).toLocaleString(
                "id-ID",
                {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                }
              );
              const isActive = sess.id === activeSessionId;
              return (
                <button
                  key={sess.id}
                  type="button"
                  className={`hist-item ${isActive ? "is-active" : ""}`}
                  onClick={() => {
                    selectChatSession(sess.id);
                    setHistOpen(false);
                  }}
                >
                  <strong className="hist-item-title">{sess.title}</strong>
                  <span className="hist-item-meta">
                    {sess.channel === "whatsapp" ? "WhatsApp" : "Web"} · {dateLabel} · {sess.messageCount} pesan
                  </span>
                </button>
              );
            });
          })()}
        </div>
      </aside>
    </div>
  );
}
