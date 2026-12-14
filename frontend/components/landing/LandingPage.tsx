"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import {
  KATALOG_TAMPILAN,
  type PeranKatalog,
} from "@/components/office/character";
import type { FocusPoint } from "@/components/office/OfficeScene";
import {
  NovaIsometricLoader,
  NovaLoadingOverlay,
} from "@/components/ui/NovaLoadingOverlay";
import { LandingOfficePreview } from "./LandingOfficePreview";
import { CtaMeetingRoom3D, FaqHelpDesk3D } from "./LandingShowcase3D";
import { Navbar } from "./Navbar";
import "./landing.css";

const AgentSpotlight3D = dynamic(
  () => import("./AgentSpotlight3D").then((m) => m.AgentSpotlight3D),
  {
    ssr: false,
    loading: () => (
      <div className="nl-id-stage3d-loading" aria-hidden="true">
        <NovaIsometricLoader inline label="Menyiapkan model 3D agent…" />
      </div>
    ),
  }
);

type AgentCategoryKey = "pimpinan" | "keuangan" | "pemasaran" | "operasional";
type WorkspaceModuleKey = "command" | "agents" | "finance" | "stock";

type AgentId =
  | "pemimpin"
  | "kasir"
  | "akuntan"
  | "copywriter"
  | "promo"
  | "balas_chat"
  | "gudang"
  | "penjadwal"
  | "analis";

interface AgentCardItem {
  id: AgentId & PeranKatalog;
  badgeCode: string;
  category: AgentCategoryKey;
  divisionLabel: string;
  roomLabel: string;
  name: string;
  roleTitle: string;
  color: string;
  task: string;
  samplePrompt: string;
  skills: string[];
}

const TIM_AGENT_GROUPS: {
  key: AgentCategoryKey;
  title: string;
  desc: string;
  agents: AgentCardItem[];
}[] = [
  {
    key: "pimpinan",
    title: "Pimpinan AI",
    desc: "Koordinator utama yang membagi tugas & mengawasi seluruh agent.",
    agents: [
      {
        id: "pemimpin",
        badgeCode: "CMD 00",
        category: "pimpinan",
        divisionLabel: "Agent Pemimpin",
        roomLabel: "Ruang Eksekutif",
        name: "Bima (Manajer AI)",
        roleTitle: "Kepala Kantor & Orkestrator Tim",
        color: KATALOG_TAMPILAN.pemimpin.warna,
        task: "Menerima perintahmu di Command Center, memecahnya menjadi rencana kerja, dan mengerahkan agent yang tepat secara aman.",
        samplePrompt: "Catat penjualan 5 kopi hari ini, lalu cek stok yang menipis.",
        skills: ["Orkestrasi AI", "Kontrol Akses", "Persetujuan Pemilik"],
      },
    ],
  },
  {
    key: "keuangan",
    title: "Keuangan",
    desc: "Pencatatan kas harian, mesin EDC & nota, serta laporan laba rugi.",
    agents: [
      {
        id: "kasir",
        badgeCode: "FIN 01",
        category: "keuangan",
        divisionLabel: "Divisi Keuangan",
        roomLabel: "Ruang Keuangan",
        name: "Agen Kasir",
        roleTitle: "Pencatat Transaksi & Nota",
        color: KATALOG_TAMPILAN.kasir.warna,
        task: "Mencatat pemasukan/pengeluaran dari chat atau foto struk, sekaligus memotong stok terjual secara otomatis.",
        samplePrompt: "Catat penjualan 3 botol Kopi Susu Gula Aren hari ini.",
        skills: ["Catat Kas", "Baca Nota", "Potong Stok"],
      },
      {
        id: "akuntan",
        badgeCode: "FIN 02",
        category: "keuangan",
        divisionLabel: "Divisi Keuangan",
        roomLabel: "Ruang Keuangan",
        name: "Agen Akuntan",
        roleTitle: "Rekap & Laporan Arus Kas",
        color: KATALOG_TAMPILAN.akuntan.warna,
        task: "Menyusun ringkasan total omzet, pengeluaran operasional, dan laba bersih harian hingga mingguan.",
        samplePrompt: "Rekap pemasukan, pengeluaran, dan laba bersih 7 hari terakhir.",
        skills: ["Laba Bersih", "Arus Kas", "Rekap Mingguan"],
      },
    ],
  },
  {
    key: "pemasaran",
    title: "Pemasaran",
    desc: "Desain poster, strategi promo diskon, dan layanan chat pelanggan.",
    agents: [
      {
        id: "copywriter",
        badgeCode: "MKT 01",
        category: "pemasaran",
        divisionLabel: "Divisi Pemasaran",
        roomLabel: "Ruang Pemasaran",
        name: "Agen Copywriter",
        roleTitle: "Penulis Konten & Desain Poster",
        color: KATALOG_TAMPILAN.copywriter.warna,
        task: "Membuat caption Instagram, pesan broadcast WhatsApp, dan desain poster promo yang siap disimpan ke Arsip.",
        samplePrompt: "Buatkan caption Instagram & poster promo akhir pekan ini.",
        skills: ["Caption IG", "Broadcast WA", "Poster Promo"],
      },
      {
        id: "promo",
        badgeCode: "MKT 02",
        category: "pemasaran",
        divisionLabel: "Divisi Pemasaran",
        roomLabel: "Ruang Pemasaran",
        name: "Agen Promo",
        roleTitle: "Perancang Diskon & Bundling",
        color: KATALOG_TAMPILAN.promo.warna,
        task: "Menghitung skema diskon atau paket bundling berdasarkan HPP dan stok berlebih agar margin tetap positif.",
        samplePrompt: "Usulkan promo diskon yang aman untuk stok yang masih banyak.",
        skills: ["Hitung Margin", "Bundling", "Cegah Boncos"],
      },
      {
        id: "balas_chat",
        badgeCode: "SRV 01",
        category: "pemasaran",
        divisionLabel: "Divisi Pemasaran",
        roomLabel: "Ruang Layanan",
        name: "Agen Balas Chat",
        roleTitle: "Asisten Layanan Pelanggan",
        color: KATALOG_TAMPILAN.balas_chat.warna,
        task: "Menyusun balasan sopan dan akurat untuk pertanyaan pelanggan berdasarkan harga dan ketersediaan stok nyata.",
        samplePrompt: "Buatkan balasan chat pelanggan yang nanya harga & stok tersedia.",
        skills: ["Cek Harga", "Cek Stok", "Balasan Ramah"],
      },
    ],
  },
  {
    key: "operasional",
    title: "Operasional",
    desc: "Kontrol stok gudang, draf restock supplier, dan analisis performa.",
    agents: [
      {
        id: "gudang",
        badgeCode: "OPS 01",
        category: "operasional",
        divisionLabel: "Divisi Operasional",
        roomLabel: "Ruang Operasional",
        name: "Agen Gudang",
        roleTitle: "Pengawas Inventaris & PO",
        color: KATALOG_TAMPILAN.gudang.warna,
        task: "Mendeteksi barang di bawah batas minimum, menambah menu/stok baru, dan menyiapkan draf PO restock ke supplier.",
        samplePrompt: "Audit stok barang yang menipis dan buatkan draf PO restock.",
        skills: ["Audit Stok", "Draf PO", "Peringatan Habis"],
      },
      {
        id: "penjadwal",
        badgeCode: "OPS 02",
        category: "operasional",
        divisionLabel: "Divisi Operasional",
        roomLabel: "Ruang Operasional",
        name: "Agen Penjadwal",
        roleTitle: "Pengatur Booking & Jadwal Rutin",
        color: KATALOG_TAMPILAN.penjadwal.warna,
        task: "Mengatur jadwal booking pelanggan, antrean pesanan, jam operasional usaha, serta jadwal pengiriman laporan harian.",
        samplePrompt: "Jadwalkan booking pesanan katering 30 porsi besok pukul 10:00.",
        skills: ["Booking", "Antrean Pesanan", "Jadwal Laporan"],
      },
      {
        id: "analis",
        badgeCode: "ANL 01",
        category: "operasional",
        divisionLabel: "Divisi Analisis",
        roomLabel: "Ruang Analisis",
        name: "Agen Analis",
        roleTitle: "Analis Tren & Strategi Bisnis",
        color: KATALOG_TAMPILAN.analis.warna,
        task: "Menganalisis tren kenaikan/penurunan omzet mingguan, produk paling potensial, dan rekomendasi taktis usaha.",
        samplePrompt: "Analisis tren omzet minggu ini dan beri 3 saran taktis.",
        skills: ["Tren Omzet", "Produk Laris", "Saran Taktis"],
      },
    ],
  },
];

const AGENT_CATEGORY_KEYS: AgentCategoryKey[] = [
  "pimpinan",
  "keuangan",
  "pemasaran",
  "operasional",
];

const ALL_AGENTS_FLAT: AgentCardItem[] = TIM_AGENT_GROUPS.flatMap(
  (g) => g.agents
);

const WORKSPACE_MODULES: Record<
  WorkspaceModuleKey,
  {
    label: string;
    tabLabel: string;
    titleLine1: string;
    titleLine2: string;
    desc: string;
    checks: string[];
    camera: { x: number; z: number; zoom: number; yaw?: number; pitch?: number };
  }
> = {
  command: {
    label: "Command Center 3D",
    tabLabel: "Kantor 3D",
    titleLine1: "Kendali Penuh Bisnis",
    titleLine2: "dalam Satu Layar 3D",
    desc: "Pantau seluruh divisi usahamu secara visual tanpa harus berpindah banyak aplikasi. Setiap meja di kantor 3D terhubung langsung dengan modul kerja dan agent AI yang sedang bertugas.",
    checks: [
      "Ringan dibuka langsung di browser laptop maupun HP",
      "Navigasi cepat antar modul keuangan, stok, dan tugas",
      "Menyesuaikan dengan profil usaha dagang atau jasa",
    ],
    camera: { x: 0.0, z: 0.2, zoom: 0.98, yaw: Math.PI / 4, pitch: 0.54 },
  },
  agents: {
    label: "Katalog AI Agent",
    tabLabel: "AI Agent",
    titleLine1: "Delegasikan Tugas Harian",
    titleLine2: "ke Tim Agent AI",
    desc: "Pilih asisten AI dari katalog sesuai kebutuhan usahamu, mulai dari bantu rekap transaksi, susun materi promosi, hingga pantau stok harian tanpa menambah beban tim.",
    checks: [
      "Katalog agent siap pakai untuk berbagai divisi operasional UMKM",
      "Terhubung langsung dengan Command Center & persetujuan Anda",
      "Bisa diaktifkan atau diatur ulang kapan saja sesuai kebutuhan",
    ],
    camera: { x: 8.2, z: -6.8, zoom: 3.1, yaw: 0.24, pitch: 0.42 },
  },
  finance: {
    label: "Keuangan & Arsip",
    tabLabel: "Keuangan",
    titleLine1: "Pembukuan Rapi Tanpa",
    titleLine2: "Rumus yang Rumit",
    desc: "Catat pemasukan dan pengeluaran harian dalam hitungan detik. Lihat ringkasan omzet dan laba bersih dalam satu tampilan, serta simpan hasil kerja AI di Arsip.",
    checks: [
      "Pencatatan pemasukan dan pengeluaran yang sederhana serta terstruktur",
      "Ringkasan omzet dan laba bersih dalam satu layar",
      "Arsip dokumen dan materi kerja tersimpan rapi untuk diunduh",
    ],
    camera: { x: -3.9, z: -6.8, zoom: 3.15, yaw: 0.18, pitch: 0.42 },
  },
  stock: {
    label: "Produk & Stok",
    tabLabel: "Stok & Tugas",
    titleLine1: "Stok Terkontrol & Tugas",
    titleLine2: "Selesai Tepat Waktu",
    desc: "Pantau ketersediaan produk agar tidak kehabisan saat ramai pesanan. Untuk usaha berbasis jasa, kolom stok boleh dikosongkan agar ruang kerja tetap ringkas.",
    checks: [
      "Pembaruan jumlah stok produk dan peringatan saat stok menipis",
      "Fleksibel untuk usaha dagang maupun usaha jasa",
      "Terhubung dengan divisi operasional dan Command Center 3D",
    ],
    camera: { x: 2.0, z: -6.8, zoom: 3.15, yaw: -0.14, pitch: 0.42 },
  },
};

interface Testimonial {
  id: string;
  name: string;
  handle: string;
  quote: string;
  avatarVariant: 1 | 2 | 3;
}

const TESTIMONIALS_ROW_1: Testimonial[] = [
  {
    id: "rian",
    name: "Rian Setiawan",
    handle: "@rianstw",
    quote:
      "Dulu tiap malam habis tutup toko wajib lembur cek stok secara manual. Sekarang tinggal duduk tenang, Nova langsung kasih sinyal sebelum barang benar benar habis.",
    avatarVariant: 1,
  },
  {
    id: "dwi",
    name: "Dwi Anggraini",
    handle: "@dwianggrn",
    quote:
      "Awalnya kepincut sama kantor 3D, eh ternyata isinya kepakai banget! Kerasa kayak punya tim kantor lengkap untuk beresin kerjaan harian.",
    avatarVariant: 2,
  },
  {
    id: "aldi",
    name: "Aldi Firmansyah",
    handle: "@aldifm_",
    quote:
      "Pencatatan keuangannya beneran penyelamat. Nggak ada lagi drama buku kas hilang atau catatan pemasukan yang tercecer di berbagai tempat.",
    avatarVariant: 3,
  },
  {
    id: "nisa",
    name: "Nisa Rahmawati",
    handle: "@nisarahma",
    quote:
      "Cukup ketik satu perintah di chat, Bima langsung gercep bagi tugas ke agent yang tepat. Nggak perlu mikir dua kali harus mulai dari mana.",
    avatarVariant: 2,
  },
  {
    id: "daffa",
    name: "Daffa Ramadhan",
    handle: "@daffaramd",
    quote:
      "Yang paling bikin tenang itu semua tugas transparan di Daftar Tugas. AI kerja cepat, tapi keputusan akhir tetap mutlak di tangan saya.",
    avatarVariant: 1,
  },
];

const TESTIMONIALS_ROW_2: Testimonial[] = [
  {
    id: "ardi",
    name: "Ardi Saputra",
    handle: "@ardisptr",
    quote:
      "Fitur kirim foto struknya gila sih, memangkas waktu rekap puluhan transaksi jadi tinggal hitungan detik saja!",
    avatarVariant: 1,
  },
  {
    id: "intan",
    name: "Intan Permata",
    handle: "@intanpermtaa",
    quote:
      "Sering buntu ide pas mau bikin konten promo produk. Sekarang agent Copywriter dan Promo langsung siapkan konsepnya, tinggal poles dikit langsung tayang.",
    avatarVariant: 2,
  },
  {
    id: "citra",
    name: "Citra Lestari",
    handle: "@citralstr",
    quote:
      "Kantor 3D bukan cuma pajangan keren, sekali lirik langsung kelihatan agent mana yang lagi kerja dan mana yang nunggu persetujuan.",
    avatarVariant: 3,
  },
  {
    id: "reza",
    name: "Reza Kurniawan",
    handle: "@rezakurnia",
    quote:
      "Satu platform langsung beresin stok, keuangan, sampai promosi sekaligus. Akhirnya nggak perlu pusing buka lima aplikasi berbeda tiap hari!",
    avatarVariant: 1,
  },
  {
    id: "wulan",
    name: "Wulan Puspita",
    handle: "@wulanpuspita",
    quote:
      "Fitur Arsipnya rapi banget. Semua caption dan dokumen hasil kerja AI ngumpul di satu tempat, tinggal salin dan pakai kapan pun butuh.",
    avatarVariant: 2,
  },
];

const FAQ_ITEMS = [
  {
    question: "Nova ini website untuk apa, sih?",
    answer:
      "Nova adalah ruang kerja digital berbasis AI dan kantor virtual 3D yang membantu pelaku UMKM mengelola operasional harian, mulai dari mencatat keuangan, memantau stok barang, menyusun materi promosi, hingga melayani pelanggan, cukup dari satu tempat.",
  },
  {
    question: "Apakah menggunakan Nova itu gratis?",
    answer:
      "Ya, Nova gratis untuk digunakan! Anda bisa langsung mendaftar atau mencoba akun demo tanpa biaya untuk mengaktifkan tim agent AI dan mengelola usaha lewat kantor virtual 3D.",
  },
  {
    question: "Apakah Nova cocok untuk usaha jasa tanpa stok barang?",
    answer:
      "Ya, sangat cocok. Pada modul Produk & Stok, kolom stok boleh dikosongkan untuk usaha jasa sehingga ruang kerja tetap ringkas untuk layanan, keuangan, dan agent AI.",
  },
  {
    question: "Apakah tampilan 3D berat di laptop standar atau HP?",
    answer:
      "Tidak. Kantor 3D Nova dirancang ringan berbasis web modern tanpa perlu memasang aplikasi tambahan, dan tetap nyaman dipakai dari laptop standar maupun smartphone.",
  },
  {
    question: "Apakah laporan keuangan dan arsip bisa diunduh?",
    answer:
      "Ya. Hasil kerja agent seperti caption, gambar, dan dokumen tersimpan rapi di Arsip dan dapat diunduh atau disalin kapan saja Anda butuhkan.",
  },
  {
    question: "Apakah agent AI langsung mengubah data tanpa persetujuan saya?",
    answer:
      "Tidak. Setiap hasil kerja atau usulan tindakan dari agent AI akan ditandai di Command Center dan menunggu persetujuan Anda terlebih dahulu sebelum diterapkan.",
  },
  {
    question: "Bisakah saya mengaktifkan agent AI secara bertahap?",
    answer:
      "Tentu. Anda bebas mengaktifkan agent keuangan, operasional, atau pemasaran satu per satu dari Katalog AI Agent sesuai kebutuhan usaha Anda.",
  },
  {
    question: "Bagaimana keamanan data usaha dan akun saya di Nova?",
    answer:
      "Setiap akun usaha terisolasi dengan autentikasi dan kebijakan akses per pengguna sehingga catatan keuangan, produk, stok, dan profil bisnis hanya dapat diakses pemilik akun yang sah.",
  },
];

function TestimonialAvatar({ variant }: { variant: 1 | 2 | 3 }) {
  if (variant === 1) {
    return (
      <svg viewBox="0 0 64 64" fill="none">
        <defs>
          <radialGradient id="nlAvBg1" cx="35%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#8b91a0" />
            <stop offset="100%" stopColor="#2b2f3a" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill="url(#nlAvBg1)" />
        <path d="M11 64C13 48 22 43 32 43C42 43 51 48 53 64H11Z" fill="#181a21" />
        <path d="M27 43L32 51L37 43H27Z" fill="#e5e8f0" />
        <circle cx="32" cy="27" r="10.5" fill="#e2e5ed" />
        <path d="M21 26C21 18 26 14 32 14C39 14 43 18 43 26C41 21 37 19 32 19C26 19 23 22 21 26Z" fill="#1d1f27" />
      </svg>
    );
  }
  if (variant === 2) {
    return (
      <svg viewBox="0 0 64 64" fill="none">
        <defs>
          <radialGradient id="nlAvBg2" cx="35%" cy="25%" r="75%">
            <stop offset="0%" stopColor="#969cab" />
            <stop offset="100%" stopColor="#2c303c" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill="url(#nlAvBg2)" />
        <path d="M18 30C18 18 24 13 32 13C40 13 46 18 46 30L49 52H15L18 30Z" fill="#181a21" />
        <path d="M12 64C14 49 22 44 32 44C42 44 50 49 52 64H12Z" fill="#232630" />
        <path d="M28 44L32 50L36 44H28Z" fill="#eef1f7" />
        <circle cx="32" cy="28" r="9.6" fill="#e6e9f1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 64" fill="none">
      <defs>
        <radialGradient id="nlAvBg3" cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#878d9c" />
          <stop offset="100%" stopColor="#252934" />
        </radialGradient>
      </defs>
      <rect width="64" height="64" fill="url(#nlAvBg3)" />
      <path d="M11 64C13 48 22 43 32 43C42 43 51 48 53 64H11Z" fill="#171920" />
      <path d="M27 43L32 52L37 43H27Z" fill="#eceff6" />
      <circle cx="32" cy="27" r="10.2" fill="#e1e4ec" />
      <path d="M22 25C22 17 26.5 13.5 32 13.5C37.5 13.5 42 17 42 25C39.5 20.5 36.5 19 32 19C27.5 19 24.5 20.5 22 25Z" fill="#1a1c23" />
      <circle cx="28" cy="27.5" r="2.7" stroke="#22252f" strokeWidth="1.4" />
      <circle cx="36" cy="27.5" r="2.7" stroke="#22252f" strokeWidth="1.4" />
      <path d="M30.7 27.5H33.3" stroke="#22252f" strokeWidth="1.4" />
    </svg>
  );
}

function FaqAccordion() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <div className="nl-faq-list">
      {FAQ_ITEMS.map((item, idx) => {
        const isOpen = openFaqIndex === idx;
        return (
          <div
            key={item.question}
            className={`nl-faq-item${isOpen ? " is-open" : ""}`}
          >
            <button
              type="button"
              className="nl-faq-trigger"
              aria-expanded={isOpen}
              onClick={() =>
                setOpenFaqIndex((cur) => (cur === idx ? null : idx))
              }
            >
              <span>{item.question}</span>
              <span className="nl-faq-plus" aria-hidden="true">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <line x1="10" y1="4" x2="10" y2="16" />
                  <line x1="4" y1="10" x2="16" y2="10" />
                </svg>
              </span>
            </button>
            <div className="nl-faq-panel">
              <div className="nl-faq-panel-inner">
                <p className="nl-faq-answer">{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function LandingPage() {
  // Section 2B: Interactive Tim Agent Scroll-Pinned 3D ID Card State
  const [selectedAgentCategory, setSelectedAgentCategory] =
    useState<AgentCategoryKey>("pimpinan");
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId>("pemimpin");
  const agentSectionTrackRef = useRef<HTMLElement | null>(null);
  const agentClickLockedRef = useRef<boolean>(false);
  const agentClickLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const agentTabRefs = useRef<Record<AgentCategoryKey, HTMLButtonElement | null>>({
    pimpinan: null,
    keuangan: null,
    pemasaran: null,
    operasional: null,
  });

  // Section 3: Explore Workspace State (Controls Live 3D Office)
  const [activeModule, setActiveModule] = useState<WorkspaceModuleKey>("command");
  const [officeZoom, setOfficeZoom] = useState(0.98);
  const [focusPoint, setFocusPoint] = useState<FocusPoint | null>(null);
  const [hero3dReady, setHero3dReady] = useState(false);
  const [renderLandingContent, setRenderLandingContent] = useState(false);
  const [pageAssetsReady, setPageAssetsReady] = useState(false);
  const [mountBelowFold3d, setMountBelowFold3d] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Prioritaskan render loading state dulu agar animasi sempat berjalan mulus sebelum mount konten landing di latar belakang.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setRenderLandingContent(true);
    }, 6200);
    return () => window.clearTimeout(timer);
  }, []);

  // Tunggu seluruh dokumen, font, dan frame render landing page selesai di latar belakang.
  useEffect(() => {
    if (!renderLandingContent) return;
    let cancelled = false;

    const markReady = () => {
      if (cancelled) return;
      window.requestAnimationFrame(() => {
        if (!cancelled) setPageAssetsReady(true);
      });
    };

    const waitForPage = async () => {
      if (document.readyState !== "complete") {
        await new Promise<void>((resolve) => {
          window.addEventListener("load", () => resolve(), { once: true });
        });
      }
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => {});
      }
      markReady();
    };

    void waitForPage();

    const fallback = window.setTimeout(() => {
      if (!cancelled) {
        setHero3dReady(true);
        setPageAssetsReady(true);
      }
    }, 8000);

    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
    };
  }, [renderLandingContent]);

  const isLandingLoading = !(hero3dReady && pageAssetsReady);

  // Tunda mount scene 3D di bawah layar agar tidak memblokir animasi loading awal.
  useEffect(() => {
    if (isLandingLoading) return;
    const timer = window.setTimeout(() => setMountBelowFold3d(true), 200);
    return () => window.clearTimeout(timer);
  }, [isLandingLoading]);

  const landingRootRef = useRef<HTMLDivElement | null>(null);
  const featuresGridRef = useRef<HTMLDivElement | null>(null);
  const spotRafRef = useRef<number>(0);

  useEffect(() => {
    if (!renderLandingContent) return;
    const root = landingRootRef.current;
    if (!root) return;

    const targets = Array.from(
      root.querySelectorAll<HTMLElement>(
        ".nl-hero-content, .nl-hero-stage, .nl-section-head, .nl-feature-card, .nl-agents-layout, .nl-viewport-frame, .nl-explore-content, .nl-step-item, .nl-compare-card, .nl-marquee-shell, .nl-faq-intro, .nl-faq-list, .nl-cta-layout, .nl-footer"
      )
    );

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      targets.forEach((el) => el.classList.add("nl-reveal", "is-revealed"));
      return;
    }

    let featureIdx = 0;
    let stepIdx = 0;
    targets.forEach((el) => {
      el.classList.add("nl-reveal");
      if (el.classList.contains("nl-feature-card")) {
        el.style.setProperty("--nl-reveal-delay", `${(featureIdx % 3) * 75}ms`);
        featureIdx += 1;
      } else if (el.classList.contains("nl-step-item")) {
        el.style.setProperty("--nl-reveal-delay", `${(stepIdx % 3) * 85}ms`);
        stepIdx += 1;
      } else if (el.classList.contains("nl-hero-stage")) {
        el.style.setProperty("--nl-reveal-delay", "110ms");
      }
    });

    const revealElement = (el: HTMLElement) => {
      el.classList.add("is-revealed");
      const clearDelay = () => {
        el.style.removeProperty("--nl-reveal-delay");
        el.removeEventListener("transitionend", clearDelay);
      };
      el.addEventListener("transitionend", clearDelay);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealElement(entry.target as HTMLElement);
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    );

    targets.forEach((el) => io.observe(el));

    const heroRaf = requestAnimationFrame(() => {
      targets
        .filter(
          (el) =>
            el.classList.contains("nl-hero-content") ||
            el.classList.contains("nl-hero-stage")
        )
        .forEach((el) => {
          revealElement(el);
          io.unobserve(el);
        });
    });

    return () => {
      cancelAnimationFrame(heroRaf);
      io.disconnect();
    };
  }, [renderLandingContent]);

  useEffect(() => {
    let raf = 0;

    const syncPinnedAgents = () => {
      raf = 0;
      if (window.innerWidth <= 1024) return;
      if (agentClickLockedRef.current) return;
      const track = agentSectionTrackRef.current;
      if (!track) return;

      const rect = track.getBoundingClientRect();
      const totalScrollable = Math.max(
        1,
        track.offsetHeight - window.innerHeight
      );
      const scrolled = Math.min(totalScrollable, Math.max(0, -rect.top));
      const progress = scrolled / totalScrollable;

      const idx = Math.min(
        ALL_AGENTS_FLAT.length - 1,
        Math.max(0, Math.floor(progress * ALL_AGENTS_FLAT.length))
      );
      const target = ALL_AGENTS_FLAT[idx];
      if (!target) return;

      setSelectedAgentCategory((prev) =>
        prev === target.category ? prev : target.category
      );
      setSelectedAgentId((prev) => (prev === target.id ? prev : target.id));
    };

    const onScrollOrResize = () => {
      if (!raf) raf = requestAnimationFrame(syncPinnedAgents);
    };

    syncPinnedAgents();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      if (spotRafRef.current) cancelAnimationFrame(spotRafRef.current);
      if (agentClickLockTimerRef.current) clearTimeout(agentClickLockTimerRef.current);
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, []);

  const handleFeaturesPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const grid = featuresGridRef.current;
    if (!grid) return;
    const clientX = e.clientX;
    const clientY = e.clientY;
    if (spotRafRef.current) cancelAnimationFrame(spotRafRef.current);
    spotRafRef.current = requestAnimationFrame(() => {
      grid.classList.add("is-spot-active");
      const cards = grid.querySelectorAll<HTMLElement>(".nl-feature-card");
      cards.forEach((card) => {
        const rect = card.getBoundingClientRect();
        card.style.setProperty("--spot-x", `${(clientX - rect.left).toFixed(1)}px`);
        card.style.setProperty("--spot-y", `${(clientY - rect.top).toFixed(1)}px`);
      });
    });
  };

  const handleFeaturesPointerLeave = () => {
    if (spotRafRef.current) cancelAnimationFrame(spotRafRef.current);
    featuresGridRef.current?.classList.remove("is-spot-active");
  };

  const scrollToAgentIndex = (agentIndex: number) => {
    if (window.innerWidth <= 1024) return;
    const track = agentSectionTrackRef.current;
    if (!track) return;
    const trackTop = window.scrollY + track.getBoundingClientRect().top;
    const totalScrollable = Math.max(
      1,
      track.offsetHeight - window.innerHeight
    );
    const targetProgress = (agentIndex + 0.5) / ALL_AGENTS_FLAT.length;
    agentClickLockedRef.current = true;
    if (agentClickLockTimerRef.current) clearTimeout(agentClickLockTimerRef.current);
    agentClickLockTimerRef.current = setTimeout(() => {
      agentClickLockedRef.current = false;
    }, 700);
    window.scrollTo({
      top: trackTop + totalScrollable * targetProgress,
      behavior: "smooth",
    });
  };

  const handleSelectAgentCategory = (
    category: AgentCategoryKey,
    shouldFocus = false
  ) => {
    if (shouldFocus) {
      agentTabRefs.current[category]?.focus();
    }
    setSelectedAgentCategory(category);
    const group = TIM_AGENT_GROUPS.find((g) => g.key === category);
    const firstAgent = group?.agents[0];
    if (firstAgent) {
      setSelectedAgentId(firstAgent.id);
      const idx = ALL_AGENTS_FLAT.findIndex((a) => a.id === firstAgent.id);
      if (idx >= 0) scrollToAgentIndex(idx);
    }
  };

  const handleSelectAgentId = (agentId: AgentId) => {
    setSelectedAgentId(agentId);
    const idx = ALL_AGENTS_FLAT.findIndex((a) => a.id === agentId);
    if (idx >= 0) scrollToAgentIndex(idx);
  };

  const activeAgentGroup =
    TIM_AGENT_GROUPS.find((g) => g.key === selectedAgentCategory) ??
    TIM_AGENT_GROUPS[0]!;
  const activeAgent =
    activeAgentGroup.agents.find((a) => a.id === selectedAgentId) ??
    activeAgentGroup.agents[0]!;
  const activeAgentPreset = KATALOG_TAMPILAN[activeAgent.id];

  const handleAgentKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      nextIdx = (idx + 1) % AGENT_CATEGORY_KEYS.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      nextIdx =
        (idx - 1 + AGENT_CATEGORY_KEYS.length) % AGENT_CATEGORY_KEYS.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = AGENT_CATEGORY_KEYS.length - 1;
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleSelectAgentCategory(AGENT_CATEGORY_KEYS[idx]!, false);
      return;
    }

    if (nextIdx !== null) {
      e.preventDefault();
      handleSelectAgentCategory(AGENT_CATEGORY_KEYS[nextIdx]!, true);
    }
  };

  const handleSelectWorkspaceModule = (key: WorkspaceModuleKey) => {
    setActiveModule(key);
    const cam = WORKSPACE_MODULES[key].camera;
    setOfficeZoom(cam.zoom);
    setFocusPoint({
      x: cam.x,
      z: cam.z,
      zoom: cam.zoom,
      yaw: cam.yaw,
      pitch: cam.pitch,
      tick: Date.now(),
    });
  };

  const handleFullscreen = () => {
    const el = viewportRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const activeWorkspace = WORKSPACE_MODULES[activeModule];

  return (
    <div className="nova-landing" id="beranda" ref={landingRootRef}>
      <NovaLoadingOverlay visible={isLandingLoading} label="Merakit kantor virtual 3D" />
      {renderLandingContent && (
        <>
      {/* ============================================================
          SCULPTED LIQUID-CHROME & OBSIDIAN SILK WAVES (100% CODE)
          ============================================================ */}
      <div className="nl-bg-art" aria-hidden="true">
        <svg className="nl-wave-top-left" viewBox="0 0 560 360" fill="none">
          <defs>
            <linearGradient id="nlTlFill" x1="0" y1="0" x2="460" y2="300" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3c414f" stopOpacity="0.48" />
              <stop offset="52%" stopColor="#191b22" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nlTlRim" x1="30" y1="240" x2="430" y2="-10" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="48%" stopColor="#dfe4f0" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
            </linearGradient>
            <filter id="nlTlBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          <path d="M-20 265 C 145 250, 305 170, 425 -20 L -20 -20 Z" fill="url(#nlTlFill)" />
          <path d="M-10 262 C 150 246, 308 166, 426 -20" stroke="url(#nlTlRim)" strokeWidth="6" filter="url(#nlTlBlur)" />
          <path d="M-10 262 C 150 246, 308 166, 426 -20" stroke="url(#nlTlRim)" strokeWidth="1.4" />
        </svg>

        <svg className="nl-wave-hero-chrome" viewBox="0 0 1040 820" fill="none">
          <defs>
            <linearGradient id="nlChromeBand" x1="220" y1="680" x2="960" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0d0e12" stopOpacity="0" />
              <stop offset="26%" stopColor="#22252e" stopOpacity="0.76" />
              <stop offset="52%" stopColor="#697080" stopOpacity="0.8" />
              <stop offset="72%" stopColor="#e3e7f2" stopOpacity="0.78" />
              <stop offset="86%" stopColor="#7c8394" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#191b22" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="nlChromeFold" x1="280" y1="540" x2="960" y2="260" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#090a0c" stopOpacity="0.96" />
              <stop offset="52%" stopColor="#171920" stopOpacity="0.94" />
              <stop offset="84%" stopColor="#3a3f4c" stopOpacity="0.54" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id="nlChromeSpec" x1="400" y1="680" x2="1000" y2="240" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="45%" stopColor="#ffffff" stopOpacity="0.38" />
              <stop offset="78%" stopColor="#c4cad8" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nlHeroFadeGrad" x1="0" y1="0" x2="0" y2="820" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="72%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="96%" stopColor="#ffffff" stopOpacity="0" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <mask id="nlHeroFadeMask">
              <rect x="0" y="0" width="1120" height="820" fill="url(#nlHeroFadeGrad)" />
            </mask>
            <filter id="nlSoftChrome" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
            <filter id="nlRimGlow" x="-15%" y="-15%" width="130%" height="130%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>
          <g mask="url(#nlHeroFadeMask)">
            <path d="M 220 690 C 260 360, 560 95, 1020 120 C 1110 125, 1115 355, 960 485 C 820 605, 650 660, 500 765 C 360 795, 195 795, 220 690 Z" fill="url(#nlChromeBand)" filter="url(#nlSoftChrome)" opacity="0.76" />
            <path d="M 245 680 C 285 375, 575 125, 1015 148 C 1085 154, 1090 350, 945 470 C 815 582, 655 640, 510 745 C 380 780, 222 775, 245 680 Z" fill="url(#nlChromeBand)" />
            <path d="M 300 665 C 345 425, 605 205, 995 215 C 1035 218, 1025 360, 895 455 C 765 552, 615 620, 470 725 Z" fill="url(#nlChromeFold)" />
            <path d="M 465 735 C 635 645, 845 545, 1010 345" stroke="url(#nlChromeSpec)" strokeWidth="10" strokeLinecap="round" filter="url(#nlRimGlow)" />
          </g>
        </svg>

        <svg className="nl-wave-faq-left" viewBox="0 0 820 680" fill="none">
          <defs>
            <linearGradient id="nlFlRibbon" x1="80" y1="110" x2="660" y2="560" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#cfd6e6" stopOpacity="0.46" />
              <stop offset="38%" stopColor="#585f72" stopOpacity="0.48" />
              <stop offset="72%" stopColor="#1b1e27" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nlFlCore" x1="60" y1="210" x2="490" y2="540" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#090a0c" stopOpacity="0.92" />
              <stop offset="65%" stopColor="#13151c" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nlFlRim" x1="50" y1="130" x2="540" y2="480" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
              <stop offset="52%" stopColor="#cfd5e4" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="nlFlMaskGrad" cx="20%" cy="48%" r="64%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="56%" stopColor="#ffffff" stopOpacity="0.86" />
              <stop offset="88%" stopColor="#ffffff" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <mask id="nlFlMask">
              <rect x="0" y="0" width="820" height="680" fill="url(#nlFlMaskGrad)" />
            </mask>
            <filter id="nlFlBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="16" />
            </filter>
            <filter id="nlFlRimBlur" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="4" />
            </filter>
          </defs>
          <g mask="url(#nlFlMask)">
            <path d="M -40 95 C 220 120, 440 245, 575 490 C 610 565, 415 620, 235 545 C 95 485, -10 385, -60 245 Z" fill="url(#nlFlRibbon)" filter="url(#nlFlBlur)" />
            <path d="M -40 195 C 180 220, 360 325, 470 510 C 420 580, 240 575, 110 495 C 10 435, -35 330, -60 235 Z" fill="url(#nlFlCore)" />
            <path d="M -20 130 C 205 162, 395 275, 515 478" stroke="url(#nlFlRim)" strokeWidth="5" strokeLinecap="round" filter="url(#nlFlRimBlur)" />
          </g>
        </svg>

        <svg className="nl-wave-bottom-right" viewBox="0 0 920 760" fill="none">
          <defs>
            <linearGradient id="nlBrRibbon" x1="860" y1="120" x2="220" y2="660" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#dde3f2" stopOpacity="0.62" />
              <stop offset="34%" stopColor="#6b7387" stopOpacity="0.6" />
              <stop offset="68%" stopColor="#222631" stopOpacity="0.42" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="nlBrCore" x1="850" y1="210" x2="340" y2="620" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#0a0b0e" stopOpacity="0.94" />
              <stop offset="62%" stopColor="#14161e" stopOpacity="0.82" />
              <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="nlBrMaskGrad" cx="78%" cy="54%" r="64%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="56%" stopColor="#ffffff" stopOpacity="0.86" />
              <stop offset="88%" stopColor="#ffffff" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
            <mask id="nlBrMask">
              <rect x="0" y="0" width="920" height="760" fill="url(#nlBrMaskGrad)" />
            </mask>
          </defs>
          <g mask="url(#nlBrMask)">
            <path d="M 940 90 C 660 140, 420 305, 250 605 C 215 675, 425 715, 620 620 C 780 540, 895 415, 955 245 Z" fill="url(#nlBrRibbon)" filter="url(#nlLlBlur)" />
            <path d="M 940 195 C 700 245, 505 380, 365 615 C 425 685, 625 660, 775 565 C 875 500, 930 385, 955 255 Z" fill="url(#nlBrCore)" />
            <path d="M 915 135 C 675 188, 465 340, 315 588" stroke="url(#nlBrRim)" strokeWidth="6" strokeLinecap="round" filter="url(#nlMidRimBlur)" />
          </g>
        </svg>
      </div>

      <Navbar />

      <main>
        {/* ============================================================
            SECTION 1: HERO + LIVE 3D OFFICE MODEL
            ============================================================ */}
        <section className="nl-hero">
          <div className="nl-container nl-hero-grid">
            <div className="nl-hero-content">
              <div className="nl-kicker-pill">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                  <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                </svg>
                <span>Kantor AI 3D untuk UMKM</span>
              </div>

              <h1 className="nl-hero-title">
                Kelola Bisnis UMKM
                <br />
                dalam Kantor <span className="nl-accent-3d">3D</span>
              </h1>

              <p className="nl-hero-desc">
                Pantau keuangan, stok, daftar tugas, dan delegasikan pekerjaan
                harian ke tim agent AI, semua dalam satu ruang kerja 3D yang
                ringan, rapi, dan mudah digunakan.
              </p>

              <div className="nl-hero-ctas">
                <Link href="/register" className="nl-btn nl-btn-primary">
                  <span>Mulai Gratis</span>
                  <svg className="nl-arrow-right" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M4 10H16M16 10L11 5M16 10L11 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <a href="#fitur" className="nl-btn nl-btn-outline">
                  <span>Jelajahi Fitur</span>
                </a>
              </div>

              <div className="nl-hero-trust-note">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="4 10.5 8 14.5 16 6" />
                </svg>
                <span>Cocok untuk usaha dagang &amp; jasa · Siap dipakai langsung di browser</span>
              </div>

              <div className="nl-scroll-cue-desktop">
                <a href="#fitur" className="nl-scroll-cue">
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M10 4v12M10 16l-4-4M10 16l4-4" />
                  </svg>
                  <span>Gulir untuk menjelajahi</span>
                </a>
              </div>
            </div>

            {/* Right Hero Stage — Live 3D Nova Office Model */}
            <div className="nl-hero-stage">
              <div className="nl-hero-office-wrap" aria-label="Pratinjau Kantor 3D Nova">
                <div className="nl-hero-office-canvas">
                  <LandingOfficePreview
                    mode="hero"
                    onReady={() => setHero3dReady(true)}
                  />
                </div>
                <div className="nl-hero-3d-hint" aria-hidden="true">
                  <span>Geser 360°</span>
                  <span className="nl-hero-3d-sep" />
                  <span>Cubit untuk zoom</span>
                </div>
              </div>
            </div>

            <div className="nl-scroll-cue-mobile">
              <a href="#fitur" className="nl-scroll-cue">
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M10 4v12M10 16l-4-4M10 16l4-4" />
                </svg>
                <span>Gulir untuk menjelajahi</span>
              </a>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 2: FITUR UNGGULAN (6 KARTU)
            ============================================================ */}
        <section className="nl-features-section" id="fitur">
          <div className="nl-container">
            <div className="nl-section-head">
              <div className="nl-eyebrow-lines">Fitur Unggulan</div>
              <h2 className="nl-section-title">Satu Kantor untuk Seluruh Operasional</h2>
              <p className="nl-section-sub">
                Dirancang khusus untuk kebutuhan nyata pemilik UMKM, dari pembukuan harian hingga otomasi tugas agent AI.
              </p>
            </div>

            <div
              className="nl-features-grid"
              ref={featuresGridRef}
              onPointerMove={handleFeaturesPointerMove}
              onPointerLeave={handleFeaturesPointerLeave}
            >
              <a
                href="#workspace"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("command")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Kantor 3D Interaktif</h3>
                  <p className="nl-feature-desc">
                    Pantau langsung siapa yang sedang bekerja. Meja bertanda ! menandakan keputusan yang menunggu Anda.
                  </p>
                </div>
              </a>

              <a
                href="#workspace"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("command")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Command Center &amp; Persetujuan</h3>
                  <p className="nl-feature-desc">
                    Beri perintah lewat chat, lampirkan foto struk, dan setujui hasilnya sebelum agent bertindak.
                  </p>
                </div>
              </a>

              <a
                href="#tim-agent"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("agents")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="4" y="7" width="16" height="12" rx="3" />
                    <path d="M12 3v4M9 12h.01M15 12h.01M9.5 15.5h5" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Katalog AI Agent</h3>
                  <p className="nl-feature-desc">
                    Aktifkan agent keuangan, operasional, dan pemasaran sesuai kebutuhan usaha Anda.
                  </p>
                </div>
              </a>

              <a
                href="#workspace"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("finance")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                    <path d="M16 12h5M7 15h4" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Keuangan &amp; Laporan</h3>
                  <p className="nl-feature-desc">
                    Catat pemasukan dan pengeluaran, lalu lihat omzet dan laba bersih dalam satu ringkasan.
                  </p>
                </div>
              </a>

              <a
                href="#workspace"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("stock")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="4" rx="1" />
                    <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
                    <path d="M10 12h4" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Produk &amp; Stok</h3>
                  <p className="nl-feature-desc">
                    Kelola daftar produk dan jumlah stok, dengan peringatan saat stok menipis. Kolom stok boleh dikosongkan untuk usaha jasa.
                  </p>
                </div>
              </a>

              <a
                href="#workspace"
                className="nl-feature-card"
                onClick={() => handleSelectWorkspaceModule("finance")}
              >
                <div className="nl-feature-head">
                  <svg className="nl-feature-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <path d="M12 18v-6M9 15l3 3 3-3" />
                  </svg>
                </div>
                <div>
                  <h3 className="nl-feature-title">Arsip Hasil Kerja AI</h3>
                  <p className="nl-feature-desc">
                    Simpan caption, gambar, dan dokumen buatan agent, lalu unduh atau salin kapan saja.
                  </p>
                </div>
              </a>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 2B: TIM AGENT (PINNED STAGE + FADE STREAM)
            ============================================================ */}
        {/* ============================================================
            SECTION 2: TIM AGENT — 3D ID CARD SHOWCASE
            ============================================================ */}
        <section
          className="nl-agents-section"
          id="tim-agent"
          ref={agentSectionTrackRef}
        >
          <div className="nl-agents-sticky-stage">
            <div className="nl-agents-bg" aria-hidden="true">
              <div className="nl-agents-bg-grid" />
              <svg className="nl-agents-wave" viewBox="0 0 1200 720" fill="none">
                <defs>
                  <linearGradient id="nlAgRibbon" x1="120" y1="540" x2="1080" y2="120" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#8f97ab" stopOpacity="0.22" />
                    <stop offset="45%" stopColor="#3a3f4e" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
                  </linearGradient>
                  <linearGradient id="nlAgRim" x1="160" y1="520" x2="1060" y2="140" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                    <stop offset="45%" stopColor="#dce2f0" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </linearGradient>
                  <radialGradient id="nlAgMaskGrad" cx="56%" cy="50%" r="54%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                    <stop offset="68%" stopColor="#ffffff" stopOpacity="0.55" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                  </radialGradient>
                  <mask id="nlAgMask">
                    <rect x="0" y="0" width="1200" height="720" fill="url(#nlAgMaskGrad)" />
                  </mask>
                </defs>
                <g mask="url(#nlAgMask)">
                  <path
                    d="M -60 560 C 260 510, 480 390, 720 250 C 900 145, 1080 95, 1260 80 L 1260 220 C 1060 235, 890 290, 710 395 C 480 530, 260 635, -60 660 Z"
                    fill="url(#nlAgRibbon)"
                  />
                  <path
                    d="M -40 565 C 265 512, 485 392, 722 252 C 902 146, 1080 96, 1255 82"
                    stroke="url(#nlAgRim)"
                    strokeWidth="2"
                  />
                </g>
              </svg>
            </div>

            <div className="nl-container">
              <div className="nl-section-head nl-agents-head">
                <div className="nl-eyebrow-lines">Tim Agent</div>
                <h2 className="nl-section-title">Tim Agent untuk Setiap Divisi Usaha</h2>
                <p className="nl-section-sub">
                  Kenali Bima (Agent Pemimpin) dan 7 agent spesialis berseragam 3D langsung dari Kantor Nova.
                </p>
              </div>

              <div className="nl-agents-layout">
                <div className="nl-agents-controls">
                  <div
                    className="nl-agents-tabs"
                    role="tablist"
                    aria-label="Kategori Tim Agent"
                  >
                    <button
                      ref={(el) => {
                        agentTabRefs.current.pimpinan = el;
                      }}
                      type="button"
                      className={`nl-agent-tab${selectedAgentCategory === "pimpinan" ? " is-active" : ""}`}
                      id="agentTab-pimpinan"
                      role="tab"
                      aria-selected={selectedAgentCategory === "pimpinan"}
                      tabIndex={selectedAgentCategory === "pimpinan" ? 0 : -1}
                      onClick={() => handleSelectAgentCategory("pimpinan")}
                      onKeyDown={(e) => handleAgentKeyDown(e, 0)}
                    >
                      <svg className="nl-agent-tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 2l2.6 5.2L20 8l-4 3.9.9 5.6L12 14.9 7.1 17.5 8 11.9 4 8l5.4-.8L12 2z" />
                      </svg>
                      <span className="nl-agent-tab-body">
                        <span className="nl-agent-tab-title">Pimpinan AI · Bima</span>
                        <span className="nl-agent-tab-desc">
                          Koordinator utama yang membagi tugas & mengawasi seluruh agent.
                        </span>
                      </span>
                    </button>

                    <button
                      ref={(el) => {
                        agentTabRefs.current.keuangan = el;
                      }}
                      type="button"
                      className={`nl-agent-tab${selectedAgentCategory === "keuangan" ? " is-active" : ""}`}
                      id="agentTab-keuangan"
                      role="tab"
                      aria-selected={selectedAgentCategory === "keuangan"}
                      tabIndex={selectedAgentCategory === "keuangan" ? 0 : -1}
                      onClick={() => handleSelectAgentCategory("keuangan")}
                      onKeyDown={(e) => handleAgentKeyDown(e, 1)}
                    >
                      <svg className="nl-agent-tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" />
                        <path d="M16 12h5M7 15h4" />
                      </svg>
                      <span className="nl-agent-tab-body">
                        <span className="nl-agent-tab-title">Divisi Keuangan</span>
                        <span className="nl-agent-tab-desc">
                          Pencatatan kas harian, mesin EDC & nota, serta laporan laba rugi.
                        </span>
                      </span>
                    </button>

                    <button
                      ref={(el) => {
                        agentTabRefs.current.pemasaran = el;
                      }}
                      type="button"
                      className={`nl-agent-tab${selectedAgentCategory === "pemasaran" ? " is-active" : ""}`}
                      id="agentTab-pemasaran"
                      role="tab"
                      aria-selected={selectedAgentCategory === "pemasaran"}
                      tabIndex={selectedAgentCategory === "pemasaran" ? 0 : -1}
                      onClick={() => handleSelectAgentCategory("pemasaran")}
                      onKeyDown={(e) => handleAgentKeyDown(e, 2)}
                    >
                      <svg className="nl-agent-tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
                      </svg>
                      <span className="nl-agent-tab-body">
                        <span className="nl-agent-tab-title">Divisi Pemasaran</span>
                        <span className="nl-agent-tab-desc">
                          Desain poster, strategi promo diskon, dan layanan chat pelanggan.
                        </span>
                      </span>
                    </button>

                    <button
                      ref={(el) => {
                        agentTabRefs.current.operasional = el;
                      }}
                      type="button"
                      className={`nl-agent-tab${selectedAgentCategory === "operasional" ? " is-active" : ""}`}
                      id="agentTab-operasional"
                      role="tab"
                      aria-selected={selectedAgentCategory === "operasional"}
                      tabIndex={selectedAgentCategory === "operasional" ? 0 : -1}
                      onClick={() => handleSelectAgentCategory("operasional")}
                      onKeyDown={(e) => handleAgentKeyDown(e, 3)}
                    >
                      <svg className="nl-agent-tab-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="4" rx="1" />
                        <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
                        <path d="M10 12h4" />
                      </svg>
                      <span className="nl-agent-tab-body">
                        <span className="nl-agent-tab-title">Divisi Operasional</span>
                        <span className="nl-agent-tab-desc">
                          Kontrol stok gudang, draf restock supplier, dan analisis performa.
                        </span>
                      </span>
                    </button>
                  </div>

                  <div className="nl-agent-roster-box">
                    <span className="nl-agent-roster-label">
                      Pilih Agent di Divisi {activeAgentGroup.title} ({activeAgentGroup.agents.length})
                    </span>
                    <div className="nl-agent-roster-pills" role="group" aria-label="Pilih profil agent">
                      {activeAgentGroup.agents.map((ag) => (
                        <button
                          key={ag.id}
                          type="button"
                          className={`nl-agent-roster-pill${activeAgent.id === ag.id ? " is-selected" : ""}`}
                          style={{ "--pill-accent": ag.color } as CSSProperties}
                          onClick={() => handleSelectAgentId(ag.id)}
                        >
                          <span className="nl-agent-roster-dot" aria-hidden="true" />
                          <span className="nl-agent-roster-meta">
                            <strong>{ag.name}</strong>
                            <span>{ag.roleTitle}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Kolom Kanan: Kartu Identitas 3D (Employee ID Badge) */}
                <div className="nl-id-card-wrap">
                  <article
                    className="nl-id-card"
                    style={{ "--agent-accent": activeAgent.color } as CSSProperties}
                    aria-label={`Kartu Identitas ${activeAgent.name}`}
                  >
                    <div className="nl-id-lanyard-slot" aria-hidden="true">
                      <span className="nl-id-slot-hole" />
                    </div>

                    <div className="nl-id-stage-frame">
                      {mountBelowFold3d && (
                        <AgentSpotlight3D
                          agentKey={activeAgent.id}
                          color={activeAgent.color}
                          tampilan={activeAgentPreset?.tampilan}
                        />
                      )}
                    </div>

                    <div key={`${activeAgent.id}-body`} className="nl-id-card-body nl-id-fade">
                      <div className="nl-id-name-row">
                        <div>
                          <h3 className="nl-id-name">{activeAgent.name}</h3>
                          <p className="nl-id-role">
                            {activeAgent.roleTitle} · {activeAgent.divisionLabel}
                          </p>
                        </div>
                      </div>

                      <p className="nl-id-task">{activeAgent.task}</p>

                      <div className="nl-id-skills">
                        {activeAgent.skills.map((skill) => (
                          <span key={skill} className="nl-id-skill-chip">
                            {skill}
                          </span>
                        ))}
                      </div>

                      <div className="nl-id-prompt-box">
                        <span className="nl-id-prompt-label">Contoh Perintah ke Bima</span>
                        <p className="nl-id-prompt-text">“{activeAgent.samplePrompt}”</p>
                      </div>
                    </div>
                  </article>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 3: EXPLORE WORKSPACE (LIVE INTERACTIVE 3D OFFICE)
            ============================================================ */}
        <section className="nl-explore-section" id="workspace">
          <svg className="nl-wave-mid-right" viewBox="0 0 680 620" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="nlMidSilk" x1="650" y1="80" x2="220" y2="480" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#8b92a4" stopOpacity="0.48" />
                <stop offset="32%" stopColor="#404554" stopOpacity="0.52" />
                <stop offset="68%" stopColor="#191b22" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlMidCore" x1="640" y1="150" x2="310" y2="490" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0a0b0e" stopOpacity="0.92" />
                <stop offset="60%" stopColor="#111319" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlMidRim" x1="660" y1="95" x2="290" y2="455" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
                <stop offset="48%" stopColor="#cfd5e2" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="nlMidMaskGrad" cx="84%" cy="40%" r="64%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="56%" stopColor="#ffffff" stopOpacity="0.88" />
                <stop offset="86%" stopColor="#ffffff" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <mask id="nlMidMask">
                <rect x="0" y="0" width="680" height="620" fill="url(#nlMidMaskGrad)" />
              </mask>
              <filter id="nlMidBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="14" />
              </filter>
              <filter id="nlMidRimBlurExp" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <g mask="url(#nlMidMask)">
              <path d="M 700 60 C 500 95, 340 210, 265 430 C 235 510, 390 540, 520 465 C 625 405, 690 315, 720 190 Z" fill="url(#nlMidSilk)" filter="url(#nlMidBlur)" />
              <path d="M 700 145 C 535 180, 405 275, 345 450 C 375 515, 515 510, 615 430 C 675 380, 710 295, 720 200 Z" fill="url(#nlMidCore)" />
              <path d="M 685 92 C 510 130, 372 232, 300 412" stroke="url(#nlMidRim)" strokeWidth="5" strokeLinecap="round" filter="url(#nlMidRimBlurExp)" />
            </g>
          </svg>
          <div className="nl-container nl-explore-grid">
            <div className="nl-viewport-frame" ref={viewportRef}>
              <div className="nl-hud-brand-pill">
                <svg viewBox="0 0 38 26" fill="currentColor" aria-hidden="true">
                  <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
                  <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
                </svg>
                <div className="nl-hud-pill-meta">
                  <span>Nova</span>
                  <span className="nl-hud-pill-divider" aria-hidden="true" />
                  <span className="nl-hud-pill-module">
                    {activeWorkspace.label}
                  </span>
                </div>
              </div>

              <div
                className="nl-hud-dock"
                role="toolbar"
                aria-label="Pilih modul workspace"
              >
                <button
                  type="button"
                  className={`nl-hud-btn${activeModule === "command" ? " is-active" : ""}`}
                  title="Command Center 3D"
                  aria-label="Command Center 3D"
                  onClick={() => handleSelectWorkspaceModule("command")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                    <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`nl-hud-btn${activeModule === "agents" ? " is-active" : ""}`}
                  title="Katalog AI Agent"
                  aria-label="Katalog AI Agent"
                  onClick={() => handleSelectWorkspaceModule("agents")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="4" y="7" width="16" height="12" rx="3" />
                    <path d="M12 3v4M9 12h.01M15 12h.01M9.5 15.5h5" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`nl-hud-btn${activeModule === "finance" ? " is-active" : ""}`}
                  title="Keuangan & Arsip"
                  aria-label="Keuangan & Arsip"
                  onClick={() => handleSelectWorkspaceModule("finance")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 17l6-6 4 4 8-8" />
                    <path d="M17 7h4v4" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`nl-hud-btn${activeModule === "stock" ? " is-active" : ""}`}
                  title="Produk & Stok"
                  aria-label="Produk & Stok"
                  onClick={() => handleSelectWorkspaceModule("stock")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="4" width="18" height="4" rx="1" />
                    <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
                    <path d="M10 12h4" />
                  </svg>
                </button>
              </div>

              <div className="nl-viewport-office-wrap">
                <LandingOfficePreview
                  mode="explore"
                  externalZoom={officeZoom}
                  onZoomChange={setOfficeZoom}
                  focusPoint={focusPoint}
                />
              </div>

              <div className="nl-hud-zoom" role="group" aria-label="Kontrol zoom">
                <button
                  type="button"
                  className="nl-hud-btn"
                  title="Perbesar"
                  aria-label="Perbesar"
                  onClick={() =>
                    setOfficeZoom((z) => Math.min(4.2, +(z + 0.35).toFixed(2)))
                  }
                >
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="10" y1="5" x2="10" y2="15" />
                    <line x1="5" y1="10" x2="15" y2="10" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="nl-hud-btn"
                  title="Perkecil"
                  aria-label="Perkecil"
                  onClick={() =>
                    setOfficeZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))
                  }
                >
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <line x1="5" y1="10" x2="15" y2="10" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="nl-hud-btn"
                  title="Layar penuh"
                  aria-label="Layar penuh"
                  onClick={handleFullscreen}
                >
                  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="nl-explore-content">
              <span className="nl-kicker">Jelajahi Ruang Kerja</span>

              <div
                className="nl-explore-tabs"
                role="tablist"
                aria-label="Pilih detail modul"
              >
                {(
                  ["command", "agents", "finance", "stock"] as WorkspaceModuleKey[]
                ).map((key) => (
                  <button
                    key={key}
                    type="button"
                    className={`nl-explore-tab${activeModule === key ? " is-active" : ""}`}
                    role="tab"
                    aria-selected={activeModule === key}
                    onClick={() => handleSelectWorkspaceModule(key)}
                  >
                    {WORKSPACE_MODULES[key].tabLabel}
                  </button>
                ))}
              </div>

              <h2 className="nl-explore-title">
                {activeWorkspace.titleLine1}
                <br />
                {activeWorkspace.titleLine2}
              </h2>

              <p className="nl-explore-desc">{activeWorkspace.desc}</p>

              <ul className="nl-check-list">
                {activeWorkspace.checks.map((check) => (
                  <li key={check}>
                    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <polyline points="4 10.5 8 14.5 16 6" />
                    </svg>
                    <span>{check}</span>
                  </li>
                ))}
              </ul>

              <Link href="/register" className="nl-btn nl-btn-primary">
                <span>Mulai Sekarang</span>
                <svg className="nl-arrow-right" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path d="M4 10H16M16 10L11 5M16 10L11 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </div>

            <svg className="nl-float-cube nl-float-cube--explore" viewBox="0 0 120 120" fill="none" aria-hidden="true">
              <defs>
                <linearGradient id="nlEcTop" x1="20" y1="16" x2="100" y2="62" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.52" />
                  <stop offset="48%" stopColor="#8b92a3" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#2c303a" stopOpacity="0.24" />
                </linearGradient>
                <linearGradient id="nlEcLeft" x1="16" y1="42" x2="60" y2="108" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#393e4b" stopOpacity="0.88" />
                  <stop offset="100%" stopColor="#0d0e12" stopOpacity="0.96" />
                </linearGradient>
                <linearGradient id="nlEcRight" x1="60" y1="42" x2="106" y2="106" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#8e95a6" stopOpacity="0.62" />
                  <stop offset="45%" stopColor="#363a46" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#13151b" stopOpacity="0.96" />
                </linearGradient>
              </defs>
              <path d="M60 12L104 37.5L60 63L16 37.5L60 12Z" fill="url(#nlEcTop)" stroke="rgba(255,255,255,0.44)" strokeWidth="1.2" />
              <path d="M16 37.5L60 63V110L16 84.5V37.5Z" fill="url(#nlEcLeft)" stroke="rgba(255,255,255,0.14)" strokeWidth="1.1" />
              <path d="M104 37.5L60 63V110L104 84.5V37.5Z" fill="url(#nlEcRight)" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" />
              <path d="M60 63V109" stroke="rgba(255,255,255,0.34)" strokeWidth="1" />
            </svg>
          </div>
        </section>

        {/* ============================================================
            SECTION 4: CARA KERJA
            ============================================================ */}
        <section className="nl-steps-section" id="cara-kerja">
          <svg className="nl-wave-lower-left" viewBox="0 0 780 680" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="nlLlRibbon" x1="80" y1="120" x2="620" y2="560" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#9ca4b8" stopOpacity="0.46" />
                <stop offset="38%" stopColor="#484e60" stopOpacity="0.48" />
                <stop offset="74%" stopColor="#191b22" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlLlCore" x1="60" y1="210" x2="490" y2="540" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#090a0c" stopOpacity="0.92" />
                <stop offset="65%" stopColor="#13151c" stopOpacity="0.7" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlLlRim" x1="50" y1="130" x2="540" y2="480" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
                <stop offset="52%" stopColor="#cfd5e4" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="nlLlMaskGrad" cx="22%" cy="46%" r="64%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="58%" stopColor="#ffffff" stopOpacity="0.86" />
                <stop offset="88%" stopColor="#ffffff" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <mask id="nlLlMask">
                <rect x="0" y="0" width="780" height="680" fill="url(#nlLlMaskGrad)" />
              </mask>
              <filter id="nlLlBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="16" />
              </filter>
              <filter id="nlLlRimBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <g mask="url(#nlLlMask)">
              <path d="M -40 110 C 210 130, 410 245, 535 470 C 570 545, 385 605, 220 535 C 90 480, -10 380, -60 250 Z" fill="url(#nlLlRibbon)" filter="url(#nlLlBlur)" />
              <path d="M -40 205 C 165 225, 335 320, 435 495 C 390 565, 225 565, 105 490 C 10 430, -35 330, -60 240 Z" fill="url(#nlLlCore)" />
              <path d="M -20 140 C 195 168, 372 275, 480 462" stroke="url(#nlLlRim)" strokeWidth="4.5" strokeLinecap="round" filter="url(#nlLlRimBlur)" />
            </g>
          </svg>
          <div className="nl-container">
            <div className="nl-section-head">
              <div className="nl-eyebrow-lines">Cara Kerja</div>
              <h2 className="nl-section-title">Siap Dipakai dalam Hitungan Menit</h2>
              <p className="nl-section-sub">
                Tanpa instalasi rumit. Dari masuk pertama kali hingga kantor AI siap beroperasi hanya butuh tiga langkah singkat.
              </p>
            </div>

            <div className="nl-steps-grid">
              <article className="nl-step-item">
                <svg className="nl-step-art" viewBox="0 0 320 164" fill="none" aria-hidden="true">
                  <rect x="26" y="10" width="268" height="144" rx="14" fill="#101217" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                  <circle cx="42" cy="24" r="2.6" fill="rgba(255,255,255,0.18)" />
                  <circle cx="51" cy="24" r="2.6" fill="rgba(255,255,255,0.12)" />
                  <circle cx="60" cy="24" r="2.6" fill="rgba(255,255,255,0.12)" />
                  <line x1="26" y1="36" x2="294" y2="36" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
                  <text x="42" y="54" fill="#ffffff" fontSize="10.5" fontWeight="700">Buat Akun Nova</text>
                  <rect x="42" y="62" width="134" height="20" rx="6" fill="#171920" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
                  <text x="50" y="75" fill="#9ea5b5" fontSize="8.5">owner@usaha.id</text>
                  <rect x="42" y="87" width="134" height="20" rx="6" fill="#171920" stroke="rgba(255,255,255,0.12)" strokeWidth="0.9" />
                  <circle cx="52" cy="97" r="2" fill="#c7ccd9" />
                  <circle cx="59" cy="97" r="2" fill="#c7ccd9" />
                  <circle cx="66" cy="97" r="2" fill="#c7ccd9" />
                  <circle cx="73" cy="97" r="2" fill="#c7ccd9" />
                  <circle cx="80" cy="97" r="2" fill="#c7ccd9" />
                  <circle cx="87" cy="97" r="2" fill="#c7ccd9" />
                  <rect x="42" y="114" width="134" height="22" rx="11" fill="#f5f6f9" />
                  <text x="80" y="128" fill="#0e1014" fontSize="8.5" fontWeight="700">Daftar &amp; Masuk</text>
                  <path d="M150 130L154 144L158 139L164 141L150 130Z" fill="#ffffff" stroke="#0d0e12" strokeWidth="1" strokeLinejoin="round" />
                  <rect x="190" y="44" width="92" height="98" rx="9" fill="#15171e" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
                  <path d="M236 72L274 88L236 106L198 88L236 72Z" fill="#232632" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
                  <path d="M214 87L236 78L258 87L236 96L214 87Z" fill="#3a4052" />
                  <rect x="216" y="54" width="40" height="14" rx="3" fill="#0d0f14" stroke="rgba(143,168,255,0.34)" strokeWidth="0.8" />
                  <path d="M222 64L230 60L238 62L249 57" stroke="#8be2b4" strokeWidth="1.3" strokeLinecap="round" />
                  <text x="206" y="126" fill="#a8adb9" fontSize="7.8" fontWeight="500">Ruang 3D Siap</text>
                </svg>
                <div className="nl-step-meta">
                  <span className="nl-step-num">01</span>
                  <span className="nl-step-line" aria-hidden="true" />
                </div>
                <h3 className="nl-step-title">Buat Akun &amp; Masuk</h3>
                <p className="nl-step-desc">
                  Buat akun baru dengan email dalam 30 detik, lalu langsung masuk ke ruang kerja Nova untuk mulai menyiapkan usaha Anda.
                </p>
              </article>

              <article className="nl-step-item">
                <svg className="nl-step-art" viewBox="0 0 320 164" fill="none" aria-hidden="true">
                  <rect x="26" y="10" width="268" height="144" rx="14" fill="#101217" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                  <text x="42" y="29" fill="#9ea5b5" fontSize="8.2" fontWeight="600">SETUP PROFIL USAHA</text>
                  <line x1="26" y1="38" x2="294" y2="38" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />
                  <rect x="42" y="47" width="236" height="22" rx="6" fill="#171920" stroke="rgba(255,255,255,0.15)" strokeWidth="0.9" />
                  <text x="51" y="61" fill="#ffffff" fontSize="9" fontWeight="600">Kedai Kopi Senja</text>
                  <text x="234" y="61" fill="#8be2b4" fontSize="7.8" fontWeight="600">Aktif</text>
                  <rect x="42" y="77" width="114" height="64" rx="9" fill="#191c25" stroke="rgba(255,255,255,0.34)" strokeWidth="1.1" />
                  <text x="52" y="94" fill="#ffffff" fontSize="9.5" fontWeight="700">Bisnis Dagang</text>
                  <circle cx="142" cy="90" r="6" fill="#f5f6f9" />
                  <path d="M139 90L141.2 92.2L145.2 88" stroke="#0e1014" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="52" y="104" width="44" height="14" rx="4" fill="#232734" />
                  <text x="57" y="114" fill="#d7dce8" fontSize="7.5">Keuangan</text>
                  <rect x="100" y="104" width="32" height="14" rx="4" fill="rgba(139,226,180,0.16)" stroke="rgba(139,226,180,0.42)" strokeWidth="0.7" />
                  <text x="107" y="114" fill="#8be2b4" fontSize="7.5" fontWeight="600">Stok</text>
                  <rect x="52" y="122" width="34" height="13" rx="4" fill="#232734" />
                  <text x="58" y="131.5" fill="#d7dce8" fontSize="7.5">Tugas</text>
                  <rect x="164" y="77" width="114" height="64" rx="9" fill="#13151b" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
                  <text x="174" y="94" fill="#b4b9c6" fontSize="9.5" fontWeight="600">Bisnis Jasa</text>
                  <circle cx="264" cy="90" r="5.5" stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
                  <rect x="174" y="104" width="44" height="14" rx="4" fill="#1c1f29" />
                  <text x="179" y="114" fill="#9ea5b5" fontSize="7.5">Keuangan</text>
                  <rect x="222" y="104" width="34" height="14" rx="4" fill="#1c1f29" />
                  <text x="228" y="114" fill="#9ea5b5" fontSize="7.5">Tugas</text>
                  <text x="174" y="132" fill="#7c8291" fontSize="7.4">Tanpa menu stok</text>
                </svg>
                <div className="nl-step-meta">
                  <span className="nl-step-num">02</span>
                  <span className="nl-step-line" aria-hidden="true" />
                </div>
                <h3 className="nl-step-title">Setup Profil Usaha</h3>
                <p className="nl-step-desc">
                  Isi nama usaha dan pilih jenis bisnis Dagang atau Jasa. Nova menyesuaikan modul keuangan, stok, dan tampilan dasbor Anda.
                </p>
              </article>

              <article className="nl-step-item">
                <svg className="nl-step-art" viewBox="0 0 320 164" fill="none" aria-hidden="true">
                  <rect x="26" y="10" width="268" height="144" rx="14" fill="#101217" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                  <text x="42" y="29" fill="#ffffff" fontSize="8.6" fontWeight="700">Katalog &amp; Pantau Agent</text>
                  <rect x="224" y="17" width="56" height="17" rx="8.5" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.38)" strokeWidth="0.8" />
                  <circle cx="234" cy="25.5" r="2.5" fill="#10b981" />
                  <text x="241" y="28.3" fill="#8be2b4" fontSize="7.5" fontWeight="600">7 Aktif</text>
                  <line x1="26" y1="41" x2="294" y2="41" stroke="rgba(255,255,255,0.07)" strokeWidth="1" />

                  <rect x="40" y="49" width="240" height="29" rx="8" fill="#161820" stroke="rgba(255,255,255,0.08)" strokeWidth="0.9" />
                  <circle cx="56" cy="63.5" r="8" fill="#2a9d8f" fillOpacity="0.22" stroke="#2a9d8f" strokeOpacity="0.7" strokeWidth="0.9" />
                  <circle cx="56" cy="61.5" r="2.4" fill="#d8f3ee" />
                  <path d="M51.5 67.5C52.4 65.4 54 64.8 56 64.8C58 64.8 59.6 65.4 60.5 67.5" stroke="#d8f3ee" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="71" y="61.5" fill="#ffffff" fontSize="8.4" fontWeight="600">Kasir</text>
                  <text x="71" y="71.5" fill="#8d93a3" fontSize="6.9">Catat nota &amp; transaksi</text>
                  <rect x="226" y="55" width="44" height="16" rx="8" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.35)" strokeWidth="0.7" />
                  <text x="235" y="65.5" fill="#8be2b4" fontSize="7.2" fontWeight="600">Selesai</text>

                  <rect x="40" y="83" width="240" height="29" rx="8" fill="#161820" stroke="rgba(143,168,255,0.22)" strokeWidth="0.9" />
                  <circle cx="56" cy="97.5" r="8" fill="#e4572e" fillOpacity="0.22" stroke="#e4572e" strokeOpacity="0.7" strokeWidth="0.9" />
                  <circle cx="56" cy="95.5" r="2.4" fill="#ffd9cc" />
                  <path d="M51.5 101.5C52.4 99.4 54 98.8 56 98.8C58 98.8 59.6 99.4 60.5 101.5" stroke="#ffd9cc" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="71" y="95.5" fill="#ffffff" fontSize="8.4" fontWeight="600">Gudang</text>
                  <text x="71" y="105.5" fill="#8d93a3" fontSize="6.9">Pantau stok &amp; supplier</text>
                  <rect x="224" y="89" width="46" height="16" rx="8" fill="rgba(59,130,246,0.16)" stroke="rgba(143,168,255,0.4)" strokeWidth="0.7" />
                  <text x="233.5" y="99.5" fill="#9fb5ff" fontSize="7.2" fontWeight="600">Bekerja</text>

                  <rect x="40" y="117" width="240" height="29" rx="8" fill="#161820" stroke="rgba(255,255,255,0.08)" strokeWidth="0.9" />
                  <circle cx="56" cy="131.5" r="8" fill="#ec4899" fillOpacity="0.22" stroke="#ec4899" strokeOpacity="0.7" strokeWidth="0.9" />
                  <circle cx="56" cy="129.5" r="2.4" fill="#fbcfe8" />
                  <path d="M51.5 135.5C52.4 133.4 54 132.8 56 132.8C58 132.8 59.6 133.4 60.5 135.5" stroke="#fbcfe8" strokeWidth="1.2" strokeLinecap="round" />
                  <text x="71" y="129.5" fill="#ffffff" fontSize="8.4" fontWeight="600">Copywriter</text>
                  <text x="71" y="139.5" fill="#8d93a3" fontSize="6.9">Caption &amp; desain poster</text>
                  <rect x="228" y="123" width="42" height="16" rx="8" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7" />
                  <text x="236" y="133.5" fill="#d1d5e0" fontSize="7.2" fontWeight="600">Standby</text>
                </svg>
                <div className="nl-step-meta">
                  <span className="nl-step-num">03</span>
                  <span className="nl-step-line" aria-hidden="true" />
                </div>
                <h3 className="nl-step-title">Aktifkan Agent AI &amp; Pantau</h3>
                <p className="nl-step-desc">
                  Jalankan operasional dari Kantor 3D, berikan perintah ke agent AI, dan tinjau hasil kerjanya sebelum disetujui.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 4B: PERBANDINGAN SEBELUM VS SESUDAH
            ============================================================ */}
        <section className="nl-compare-section" id="perbandingan">
          <div className="nl-compare-bg" aria-hidden="true">
            <div className="nl-compare-bg-grid" />
            <svg className="nl-wave-compare" viewBox="0 0 780 680" fill="none">
              <defs>
                <linearGradient id="nlCmpRibbon" x1="700" y1="120" x2="160" y2="560" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#9ca4b8" stopOpacity="0.46" />
                  <stop offset="38%" stopColor="#484e60" stopOpacity="0.48" />
                  <stop offset="74%" stopColor="#191b22" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="nlCmpCore" x1="720" y1="210" x2="290" y2="540" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#090a0c" stopOpacity="0.92" />
                  <stop offset="65%" stopColor="#13151c" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="nlCmpRim" x1="730" y1="130" x2="240" y2="480" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.3" />
                  <stop offset="52%" stopColor="#cfd5e4" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </linearGradient>
                <radialGradient id="nlCmpMaskGrad" cx="78%" cy="46%" r="64%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="58%" stopColor="#ffffff" stopOpacity="0.86" />
                  <stop offset="88%" stopColor="#ffffff" stopOpacity="0.14" />
                  <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                </radialGradient>
                <mask id="nlCmpMask">
                  <rect x="0" y="0" width="780" height="680" fill="url(#nlCmpMaskGrad)" />
                </mask>
                <filter id="nlCmpBlur" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="16" />
                </filter>
                <filter id="nlCmpRimBlur" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="4" />
                </filter>
              </defs>
              <g mask="url(#nlCmpMask)">
                <path
                  d="M 820 110 C 570 130, 370 245, 245 470 C 210 545, 395 605, 560 535 C 690 480, 790 380, 840 250 Z"
                  fill="url(#nlCmpRibbon)"
                  filter="url(#nlCmpBlur)"
                />
                <path
                  d="M 820 205 C 615 225, 445 320, 345 495 C 390 565, 555 565, 675 490 C 770 430, 815 330, 840 240 Z"
                  fill="url(#nlCmpCore)"
                />
                <path
                  d="M 800 140 C 585 168, 408 275, 300 462"
                  stroke="url(#nlCmpRim)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  filter="url(#nlCmpRimBlur)"
                />
              </g>
            </svg>
          </div>

          <div className="nl-container">
            <div className="nl-section-head">
              <div className="nl-eyebrow-lines">Perbandingan</div>
              <h2 className="nl-section-title">Sebelum vs Sesudah Pakai Nova</h2>
              <p className="nl-section-sub">
                Perubahan alur kerja harian UMKM dari catatan terpisah menjadi satu ruang kerja terkoordinasi.
              </p>
            </div>

            <div className="nl-compare-board nl-compare-card">
              <div className="nl-compare-board-head">
                <div className="nl-compare-col-topic">Aktivitas</div>
                <div className="nl-compare-col-before">Alur Manual</div>
                <div className="nl-compare-col-after">Dengan Nova</div>
              </div>

              <div className="nl-compare-rows">
                <div className="nl-compare-row">
                  <div className="nl-compare-topic">
                    <span>01</span>
                    <strong>Pencatatan Kas &amp; Nota</strong>
                  </div>
                  <div className="nl-compare-before">
                    Nota tercecer di buku tulis dan chat WhatsApp, rawan selisih saat tutup toko.
                  </div>
                  <div className="nl-compare-after">
                    <span className="nl-compare-arrow" aria-hidden="true">→</span>
                    <span>Foto struk atau ketik pesan; Kasir &amp; Akuntan merapikan kas dan laba otomatis.</span>
                  </div>
                </div>

                <div className="nl-compare-row">
                  <div className="nl-compare-topic">
                    <span>02</span>
                    <strong>Kontrol Stok Gudang</strong>
                  </div>
                  <div className="nl-compare-before">
                    Hitung barang satu per satu di rak dan sering terlambat sadar saat bahan habis.
                  </div>
                  <div className="nl-compare-after">
                    <span className="nl-compare-arrow" aria-hidden="true">→</span>
                    <span>Stok terpotong otomatis tiap penjualan dan Gudang memberi tanda saat stok menipis.</span>
                  </div>
                </div>

                <div className="nl-compare-row">
                  <div className="nl-compare-topic">
                    <span>03</span>
                    <strong>Promosi &amp; Chat Pelanggan</strong>
                  </div>
                  <div className="nl-compare-before">
                    Menulis caption, ide promo, dan membalas pertanyaan berulang menyita jam kerja.
                  </div>
                  <div className="nl-compare-after">
                    <span className="nl-compare-arrow" aria-hidden="true">→</span>
                    <span>Copywriter, Promo, dan Balas Chat menyiapkan draf konten serta balasan siap kirim.</span>
                  </div>
                </div>

                <div className="nl-compare-row">
                  <div className="nl-compare-topic">
                    <span>04</span>
                    <strong>Laporan &amp; Pengawasan</strong>
                  </div>
                  <div className="nl-compare-before">
                    Performa usaha baru terlihat di akhir bulan setelah semua catatan direkap ulang.
                  </div>
                  <div className="nl-compare-after">
                    <span className="nl-compare-arrow" aria-hidden="true">→</span>
                    <span>Pantau aktivitas tim di Kantor 3D dan setujui setiap aksi penting lewat Daftar Tugas.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 5: TESTIMONIALS
            ============================================================ */}
        <section className="nl-testimonials-section" id="testimoni">
          <svg className="nl-wave-testi-right" viewBox="0 0 780 660" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="nlTrRibbon" x1="740" y1="80" x2="180" y2="560" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#c4ccde" stopOpacity="0.48" />
                <stop offset="36%" stopColor="#585f72" stopOpacity="0.52" />
                <stop offset="72%" stopColor="#1c1f28" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlTrCore" x1="730" y1="170" x2="290" y2="540" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#0a0b0e" stopOpacity="0.94" />
                <stop offset="62%" stopColor="#14161e" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#090a0c" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="nlBrRim" x1="880" y1="165" x2="290" y2="610" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
                <stop offset="48%" stopColor="#d2d8e6" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="nlTrMaskGrad" cx="82%" cy="46%" r="64%">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="58%" stopColor="#ffffff" stopOpacity="0.86" />
                <stop offset="88%" stopColor="#ffffff" stopOpacity="0.14" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </radialGradient>
              <mask id="nlTrMask">
                <rect x="0" y="0" width="780" height="660" fill="url(#nlTrMaskGrad)" />
              </mask>
              <filter id="nlTrBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="16" />
              </filter>
              <filter id="nlTrRimBlur" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <g mask="url(#nlTrMask)">
              <path d="M 800 70 C 560 115, 360 250, 235 510 C 200 585, 390 610, 565 520 C 690 455, 775 350, 815 195 Z" fill="url(#nlTrRibbon)" filter="url(#nlTrBlur)" />
              <path d="M 800 165 C 600 205, 435 320, 335 525 C 385 585, 555 565, 675 480 C 750 425, 795 330, 815 215 Z" fill="url(#nlTrCore)" />
              <path d="M 780 110 C 575 155, 400 285, 290 495" stroke="url(#nlBrRim)" strokeWidth="5" strokeLinecap="round" filter="url(#nlTrRimBlur)" />
            </g>
          </svg>
          <div className="nl-container">
            <div className="nl-section-head">
              <h2 className="nl-section-title nl-section-title-lined">
                Apa Kata Mereka?
              </h2>
              <p className="nl-section-sub">
                Dipercaya pemilik UMKM di berbagai bidang usaha di seluruh Indonesia.
              </p>
            </div>
          </div>

          <div className="nl-marquee-shell">
            <div className="nl-marquee-row">
              <div className="nl-marquee-track nl-marquee-track--left">
                {[0, 1].map((copyIdx) => (
                  <div
                    className="nl-marquee-group"
                    key={`r1-g-${copyIdx}`}
                    aria-hidden={copyIdx === 1 || undefined}
                  >
                    {TESTIMONIALS_ROW_1.map((t) => (
                      <article className="nl-marquee-card" key={`${t.id}-r1-${copyIdx}`}>
                        <div className="nl-author-wrap">
                          <div className="nl-avatar-circle" aria-hidden="true">
                            <TestimonialAvatar variant={t.avatarVariant} />
                          </div>
                          <div className="nl-author-meta">
                            <div className="nl-author-name">{t.name}</div>
                            <div className="nl-author-role">{t.handle}</div>
                          </div>
                        </div>
                        <p className="nl-testimonial-quote">&ldquo;{t.quote}&rdquo;</p>
                      </article>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="nl-marquee-row">
              <div className="nl-marquee-track nl-marquee-track--right">
                {[0, 1].map((copyIdx) => (
                  <div
                    className="nl-marquee-group"
                    key={`r2-g-${copyIdx}`}
                    aria-hidden={copyIdx === 1 || undefined}
                  >
                    {TESTIMONIALS_ROW_2.map((t) => (
                      <article className="nl-marquee-card" key={`${t.id}-r2-${copyIdx}`}>
                        <div className="nl-author-wrap">
                          <div className="nl-avatar-circle" aria-hidden="true">
                            <TestimonialAvatar variant={t.avatarVariant} />
                          </div>
                          <div className="nl-author-meta">
                            <div className="nl-author-name">{t.name}</div>
                            <div className="nl-author-role">{t.handle}</div>
                          </div>
                        </div>
                        <p className="nl-testimonial-quote">&ldquo;{t.quote}&rdquo;</p>
                      </article>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 6: FAQ + 3D HELP-DESK AVATAR
            ============================================================ */}
        <section className="nl-faq-section" id="faq">
          <div className="nl-container nl-faq-layout">
            <div className="nl-faq-intro">
              <span className="nl-kicker">FAQ</span>
              <h2 className="nl-section-title">Pertanyaan yang Sering Diajukan</h2>
              <p className="nl-faq-intro-desc">
                Jawaban singkat untuk pertanyaan yang paling sering ditanyakan pemilik usaha sebelum mulai memakai Nova.
              </p>

              {mountBelowFold3d && <FaqHelpDesk3D />}
            </div>

            <FaqAccordion />
          </div>
        </section>

        {/* ============================================================
            SECTION 7: FINAL CTA + 3D MEETING ROOM
            ============================================================ */}
        <section className="nl-cta-section" id="mulai">
          <svg
            className="nl-cta-grid-bg"
            viewBox="0 0 1280 420"
            preserveAspectRatio="xMidYMid slice"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="nlCtaGridFade" x1="0" y1="0" x2="0" y2="420" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
                <stop offset="48%" stopColor="#ffffff" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke="url(#nlCtaGridFade)" strokeWidth="1">
              <path d="M-80 280L480 0M80 420L760 80M320 420L1040 60M580 420L1320 50M860 420L1380 160" />
              <path d="M1360 280L800 0M1200 420L520 80M960 420L240 60M700 420L-40 50M420 420L-100 160" />
            </g>
          </svg>

          <div className="nl-container nl-cta-layout">
            <div className="nl-cta-copy">
              <span className="nl-kicker">Siap Kelola Usaha Lebih Ringan?</span>
              <h2 className="nl-cta-title">
                Bangun Kantor AI untuk Usaha Anda Hari Ini
              </h2>
              <p className="nl-cta-sub">
                Mulai gratis dalam hitungan menit dan siapkan ruang kerja 3D Nova untuk operasional usaha Anda.
              </p>
              <div className="nl-cta-actions">
                <Link href="/register" className="nl-btn nl-btn-primary">
                  <span>Mulai Gratis Sekarang</span>
                  <svg className="nl-arrow-right" width="15" height="15" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <path d="M4 10H16M16 10L11 5M16 10L11 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </Link>
                <Link href="/login" className="nl-btn nl-btn-outline">
                  <span>Masuk</span>
                </Link>
              </div>
            </div>

            <div className="nl-cta-visual">
              {mountBelowFold3d && <CtaMeetingRoom3D />}
            </div>
          </div>
        </section>
      </main>

      {/* ============================================================
          SECTION 8: FOOTER
          ============================================================ */}
      <footer className="nl-footer">
        <div className="nl-container">
          <div className="nl-footer-top">
            <div className="nl-footer-brand-col">
              <a href="#beranda" className="nl-brand">
                <svg className="nl-brand-icon" viewBox="0 0 38 26" fill="currentColor" aria-hidden="true">
                  <path d="M1.2 24.4L9.2 10.6C9.7 9.8 10.8 9.8 11.3 10.6L14.5 16.1L10.7 22.8C10.1 23.8 9 24.4 7.8 24.4H1.2Z" />
                  <path d="M11.6 24.4L21.9 1.9C22.4.9 23.8.9 24.3 1.9L36.8 24.4H28.3L23.1 14.3L17.9 24.4H11.6Z" />
                </svg>
                <span>Nova</span>
              </a>
              <p className="nl-footer-tagline">
                Kelola usaha UMKM lebih ringan bersama tim agent AI.
              </p>
            </div>

            <ul className="nl-footer-nav" aria-label="Tautan footer">
              <li><a href="#beranda">Beranda</a></li>
              <li><a href="#fitur">Fitur</a></li>
              <li><a href="#tim-agent">Tim Agent</a></li>
              <li><a href="#workspace">Ruang Kerja</a></li>
              <li><a href="#cara-kerja">Cara Kerja</a></li>
              <li><a href="#faq">FAQ</a></li>
            </ul>

            <div className="nl-footer-socials" aria-label="Media sosial">
              <a href="#faq" className="nl-social-icon-link" aria-label="YouTube">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
                </svg>
              </a>
              <a href="#faq" className="nl-social-icon-link" aria-label="Discord">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3a13.7 13.7 0 0 0-.6 1.3 18.3 18.3 0 0 0-5.6 0A13.7 13.7 0 0 0 8.6 3a19.8 19.8 0 0 0-4.9 1.4C.6 9.1-.2 13.6.2 18.1a20 20 0 0 0 6 3 14.5 14.5 0 0 0 1.3-2.1 12.8 12.8 0 0 1-2-1c.2-.1.3-.3.5-.4a14 14 0 0 0 12 0c.2.1.3.3.5.4a12.8 12.8 0 0 1-2 1 14.5 14.5 0 0 0 1.3 2.1 20 20 0 0 0 6-3c.5-5.2-.8-9.7-3.5-13.7zM8.1 15.3c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4zm7.8 0c-1.2 0-2.1-1.1-2.1-2.4s.9-2.4 2.1-2.4 2.2 1.1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4z" />
                </svg>
              </a>
              <a href="#faq" className="nl-social-icon-link" aria-label="Instagram">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
                  <circle cx="12" cy="12" r="4.2" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a href="#faq" className="nl-social-icon-link" aria-label="X">
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </a>
            </div>
          </div>

          <div className="nl-footer-bottom">
            <span>&copy; 2026 Nova. All rights reserved.</span>
            <div className="nl-footer-legal">
              <a href="#faq">Kebijakan Privasi</a>
              <span className="nl-footer-sep">|</span>
              <a href="#faq">Syarat &amp; Ketentuan</a>
            </div>
          </div>
        </div>
      </footer>
        </>
      )}
    </div>
  );
}
