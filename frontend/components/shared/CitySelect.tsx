"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export const JAVA_CITIES: string[] = [
  "Bandung",
  "Banjar",
  "Bantul",
  "Banyuwangi",
  "Batu",
  "Bekasi",
  "Blitar",
  "Bogor",
  "Cilegon",
  "Cimahi",
  "Cirebon",
  "Depok",
  "Garut",
  "Gresik",
  "Jakarta Barat",
  "Jakarta Pusat",
  "Jakarta Selatan",
  "Jakarta Timur",
  "Jakarta Utara",
  "Jember",
  "Karawang",
  "Kediri",
  "Kudus",
  "Madiun",
  "Magelang",
  "Malang",
  "Mojokerto",
  "Pasuruan",
  "Pekalongan",
  "Probolinggo",
  "Purwakarta",
  "Purwokerto",
  "Salatiga",
  "Semarang",
  "Serang",
  "Sidoarjo",
  "Sleman",
  "Sukabumi",
  "Surabaya",
  "Surakarta (Solo)",
  "Tangerang",
  "Tangerang Selatan",
  "Tasikmalaya",
  "Tegal",
  "Yogyakarta",
];

interface CitySelectProps {
  id: string;
  value: string;
  onChange: (city: string) => void;
  legacyCity?: string;
  invalid?: boolean;
  placeholder?: string;
  triggerRef?: React.Ref<HTMLButtonElement>;
}

export function CitySelect({
  id,
  value,
  onChange,
  legacyCity,
  invalid = false,
  placeholder = "Pilih Kota",
  triggerRef,
}: CitySelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const allCities = useMemo(() => {
    const extras: string[] = [];
    const trimmedValue = value.trim();
    const trimmedLegacy = legacyCity?.trim() || "";
    if (trimmedValue && !JAVA_CITIES.includes(trimmedValue)) {
      extras.push(trimmedValue);
    }
    if (
      trimmedLegacy &&
      !JAVA_CITIES.includes(trimmedLegacy) &&
      !extras.includes(trimmedLegacy)
    ) {
      extras.push(trimmedLegacy);
    }
    return extras.length > 0 ? [...extras, ...JAVA_CITIES] : JAVA_CITIES;
  }, [legacyCity, value]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allCities;
    return allCities.filter((c) => c.toLowerCase().includes(q));
  }, [allCities, query]);

  return (
    <div className="city-select-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`city-select-trigger${invalid ? " invalid" : ""}${!value ? " is-placeholder" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery("");
        }}
      >
        <span>{value || placeholder}</span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M5.5 7.75L10 12.25L14.5 7.75"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div className="city-select-menu" role="listbox" aria-label="Pilih Kota">
          <div className="city-select-search">
            <input
              type="text"
              aria-label="Cari kota"
              placeholder="Cari kota di Pulau Jawa..."
              value={query}
              autoFocus
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="city-select-options">
            {filteredCities.map((cityName) => (
              <button
                key={cityName}
                type="button"
                role="option"
                aria-selected={value === cityName}
                className={`city-select-option${value === cityName ? " is-selected" : ""}`}
                onClick={() => {
                  onChange(cityName);
                  setOpen(false);
                }}
              >
                {cityName}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
