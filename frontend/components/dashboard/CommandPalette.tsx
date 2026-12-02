"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useDashboard } from "./DashboardContext";
import { SECTION_META } from "./data";

interface CommandItem {
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const {
    cmdDialogOpen,
    closeCmdDialog,
    openCreateDialog,
    triggerRefresh,
    setSidebarOpen,
    businessType,
  } = useDashboard();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState("");

  const commands: CommandItem[] = useMemo(
    () => [
      {
        label: "Buka Beranda",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META.beranda.href);
        },
      },
      {
        label: "Buka Keuangan",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META.keuangan.href);
        },
      },
      {
        label: "Buka Command Center",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META["command-center"].href);
        },
      },
      {
        label: "Buka Daftar Tugas",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META["daftar-tugas"].href);
        },
      },
      ...(businessType !== "service"
        ? [
            {
              label: "Buka Stok",
              hint: "Menu",
              run: () => {
                setSidebarOpen(false);
                router.push(SECTION_META.stok.href);
              },
            },
          ]
        : []),
      {
        label: "Buka Arsip",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META.arsip.href);
        },
      },
      {
        label: "Buka Katalog Agent",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META["katalog-agent"].href);
        },
      },
      {
        label: "Buka Profile",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META.profile.href);
        },
      },
      {
        label: "Buka Settings",
        hint: "Menu",
        run: () => {
          setSidebarOpen(false);
          router.push(SECTION_META.settings.href);
        },
      },
      {
        label: "Create new project",
        hint: "Action",
        run: () => openCreateDialog(),
      },
      {
        label: "Refresh workspace data",
        hint: "Shortcut R",
        run: () => triggerRefresh(),
      },
      {
        label: "Go to Landing Page",
        hint: "index",
        run: () => router.push("/"),
      },
    ],
    [businessType, openCreateDialog, router, setSidebarOpen, triggerRefresh]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }, [commands, query]);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;

    if (cmdDialogOpen) {
      if (!dlg.open) {
        dlg.showModal();
      }
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (dlg.open) {
      dlg.close();
    }
  }, [cmdDialogOpen]);

  const handleClose = () => {
    setQuery("");
    closeCmdDialog();
  };

  const handleDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    const r = dlg.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    ) {
      handleClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="glass-dialog"
      id="cmd-dialog"
      aria-labelledby="cmd-dialog-title"
      onClose={handleClose}
      onClick={handleDialogClick}
    >
      <div className="dialog-head" style={{ paddingBottom: "0.85rem" }}>
        <div style={{ flex: 1 }}>
          <h2
            id="cmd-dialog-title"
            className="panel-title"
            style={{ marginBottom: "0.55rem" }}
          >
            Command palette
          </h2>
          <input
            ref={inputRef}
            type="search"
            id="cmd-input"
            className="text-input"
            style={{ width: "100%" }}
            placeholder="Type a command or jump to section…"
            aria-label="Search commands"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="dialog-body" style={{ paddingTop: "0.75rem" }}>
        <ul className="cmd-list" id="cmd-list">
          {filtered.length > 0 ? (
            filtered.map((cmd) => (
              <li key={cmd.label}>
                <button
                  type="button"
                  className="cmd-item"
                  onClick={() => {
                    closeCmdDialog();
                    cmd.run();
                  }}
                >
                  <span>{cmd.label}</span>
                  <span>{cmd.hint}</span>
                </button>
              </li>
            ))
          ) : (
            <li
              style={{
                padding: "0.75rem",
                color: "var(--ink-muted)",
                fontSize: "0.85rem",
              }}
            >
              No matching commands
            </li>
          )}
        </ul>
      </div>
    </dialog>
  );
}
