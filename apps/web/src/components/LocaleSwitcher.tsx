"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";

export function LocaleSwitcher() {
  const router = useRouter();
  const [locale, setLocale] = useState<"vi" | "en">("vi");
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    const match = document.cookie.match(/(?:^|;\s*)ctge_locale=(vi|en)/);
    if (match?.[1] === "en" || match?.[1] === "vi") {
      setLocale(match[1]);
    }
  }, []);

  async function toggleLocale(next: "vi" | "en") {
    if (next === locale || switching) return;
    setSwitching(true);
    try {
      await fetch("/api/locale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      });
      setLocale(next);
      router.refresh();
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div
      className="inline-flex items-center rounded-full border p-0.5 text-[11px] font-bold"
      style={{
        background: "var(--surface-2)",
        borderColor: "var(--line)",
      }}
      role="group"
      aria-label="Language switcher"
    >
      <Globe className="mx-1.5 h-3.5 w-3.5 opacity-70" />
      <button
        type="button"
        onClick={() => toggleLocale("vi")}
        disabled={switching}
        className="rounded-full px-2 py-1 transition cursor-pointer"
        style={{
          background: locale === "vi" ? "var(--green)" : "transparent",
          color: locale === "vi" ? "var(--on-green)" : "var(--ink)",
        }}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => toggleLocale("en")}
        disabled={switching}
        className="rounded-full px-2 py-1 transition cursor-pointer"
        style={{
          background: locale === "en" ? "var(--green)" : "transparent",
          color: locale === "en" ? "var(--on-green)" : "var(--ink)",
        }}
      >
        EN
      </button>
    </div>
  );
}
