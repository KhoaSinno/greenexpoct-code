"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Moon,
  Sun,
  QrCode,
  Menu,
  X,
  Compass,
  Box,
  Sparkles,
  Newspaper,
} from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import { getUiCopy } from "@/lib/ui-copy";
import type { Locale } from "@greenexpo/contracts/locale";
import { QrCodeCard } from "./QrCodeCard";
import { LocaleSwitcher } from "./LocaleSwitcher";

export function Header({ locale = "vi" }: { locale?: Locale }) {
  const copy = getUiCopy(locale);
  const pathname = usePathname();
  const [dark, setDark] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [activeHash, setActiveHash] = useState("home");
  const [scrolled, setScrolled] = useState(false);

  // Smooth spring-like sliding glass pill measurement
  const navRef = useRef<HTMLElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [pillStyle, setPillStyle] = useState<{
    left: number;
    width: number;
    visible: boolean;
  }>({ left: 0, width: 0, visible: false });

  const activeNavId = pathname.startsWith("/san-pham")
    ? "products"
    : pathname.startsWith("/trai-nghiem-360")
      ? "tour360"
      : pathname.startsWith("/tin-tuc")
        ? "news"
        : activeHash;

  const updatePill = useCallback(() => {
    const el = itemRefs.current[activeNavId];
    if (!el) return;
    setPillStyle({
      left: el.offsetLeft,
      width: el.offsetWidth,
      visible: true,
    });
  }, [activeNavId]);

  useEffect(() => {
    const isDark =
      document.documentElement.getAttribute("data-theme") === "dark";
    setDark(isDark);

    const onScroll = () => {
      setScrolled(window.scrollY > 64);
      if (pathname !== "/") return;
      const tourEl = document.getElementById("tour-360");
      const prodEl = document.getElementById("san-pham-3d");
      const newsEl = document.getElementById("tin-tuc");
      const y = window.scrollY + 140;
      if (newsEl && y >= newsEl.offsetTop) {
        setActiveHash("news");
      } else if (prodEl && y >= prodEl.offsetTop) {
        setActiveHash("products");
      } else if (tourEl && y >= tourEl.offsetTop) {
        setActiveHash("tour360");
      } else {
        setActiveHash("home");
      }
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    updatePill();
    window.addEventListener("resize", updatePill);
    return () => window.removeEventListener("resize", updatePill);
  }, [updatePill, locale]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("ctge-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("ctge-theme", "light");
    }
  };

  const navItems = [
    { id: "home", label: copy.nav.home, href: "/#home", icon: Sparkles },
    {
      id: "tour360",
      label: copy.nav.tour360,
      href: "/#tour-360",
      icon: Compass,
    },
    {
      id: "products",
      label: copy.nav.products,
      href: "/#san-pham-3d",
      icon: Box,
    },
    { id: "news", label: copy.nav.news, href: "/tin-tuc", icon: Newspaper },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 h-[61px] w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          scrolled ? "translate-y-2.5 px-3 sm:px-5" : "translate-y-0 px-0"
        }`}
      >
        <div
          className={`mx-auto transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            scrolled
              ? "gv-ios-glass-floating max-w-[1220px] rounded-full border px-3 sm:px-4"
              : "gv-ios-glass max-w-full border-b px-0"
          }`}
        >
          <div
            className={`flex h-[60px] items-center justify-between gap-2 ${
              scrolled ? "" : "gv-wrap"
            }`}
          >
            {/* Left: Brand Circular Logo + Always-Visible Title */}
            <Link
              href="/"
              className="group flex items-center gap-2 sm:gap-2.5 min-w-0"
            >
              <div
                className="flex h-9 w-9 sm:h-[42px] sm:w-[42px] items-center justify-center rounded-full shrink-0 border p-0.5 overflow-hidden shadow-xs transition-transform duration-200 group-hover:scale-105"
                style={{
                  background: "#F7F4EA",
                  borderColor: "rgba(255, 255, 255, 0.75)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo_ct.webp"
                  alt="CANTHO GREEN EXPO 2027 Logo"
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <span
                  className="text-[11.5px] sm:text-[13.5px] font-extrabold tracking-[0.4px] sm:tracking-[0.6px] uppercase truncate"
                  style={{ color: "var(--ink)" }}
                >
                  {SITE_CONFIG.brandName}
                </span>
                <span
                  className="hidden sm:block font-cond text-[11px] font-semibold uppercase tracking-wider truncate"
                  style={{ color: "var(--muted)" }}
                >
                  Triển lãm Số 3D · AR · 360°
                </span>
              </div>
            </Link>

            {/* Center: iOS Sliding Glass Pill Navigation */}
            <nav
              ref={navRef}
              className="relative hidden md:flex items-center rounded-full border p-1"
              style={{
                background: dark
                  ? "rgba(255, 255, 255, 0.06)"
                  : "rgba(16, 80, 0, 0.05)",
                borderColor: dark
                  ? "rgba(255, 255, 255, 0.1)"
                  : "rgba(16, 80, 0, 0.08)",
              }}
            >
              {/* Animated Sliding Indicator */}
              {pillStyle.visible && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 rounded-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    left: pillStyle.left,
                    width: pillStyle.width,
                    background: "var(--green)",
                    boxShadow: dark
                      ? "inset 0 1px 0 rgba(255,255,255,0.28), 0 4px 14px rgba(0,0,0,0.35)"
                      : "inset 0 1px 0 rgba(255,255,255,0.25), 0 4px 12px rgba(16,80,0,0.28)",
                  }}
                />
              )}

              {navItems.map((item) => {
                const active = activeNavId === item.id;
                return (
                  <Link
                    key={item.id}
                    ref={(el) => {
                      itemRefs.current[item.id] = el;
                    }}
                    href={item.href}
                    className="relative z-10 rounded-full px-3.5 py-1.5 text-[14px] font-semibold transition-colors duration-200"
                    style={{
                      color: active ? "var(--on-green)" : "var(--muted)",
                    }}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Tools (Locale, Theme, QR, Expo Badge, Mobile Menu) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <LocaleSwitcher currentLocale={locale} />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Đổi giao diện Sáng / Tối"
                title="Đổi giao diện Sáng / Tối"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full transition-transform duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                style={{ background: "var(--green-soft)", color: "var(--ink)" }}
              >
                {dark ? (
                  <Sun className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                ) : (
                  <Moon className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setQrOpen(true)}
                aria-label="Mở mã QR trên điện thoại"
                title="Quét QR mở trên điện thoại để xem AR"
                className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full transition-transform duration-200 hover:scale-105 active:scale-95 cursor-pointer"
                style={{ background: "var(--green-soft)", color: "var(--ink)" }}
              >
                <QrCode className="h-4 w-4 sm:h-4.5 sm:w-4.5" />
              </button>

              <Link
                href="/#san-pham-3d"
                className="hidden lg:inline-flex h-10 items-center gap-2 rounded-full border pl-3 pr-1.5 text-[13px] font-bold transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]"
                style={{
                  background: "var(--green-soft)",
                  borderColor: "var(--line-2)",
                  color: "var(--green-ink)",
                }}
              >
                <span>{copy.nav.cta3d}</span>
                <span
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold"
                  style={{ background: "var(--cta)", color: "var(--cta-ink)" }}
                >
                  3D
                </span>
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Mở menu"
                className="flex md:hidden h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-95 cursor-pointer"
                style={{ background: "var(--green-soft)", color: "var(--ink)" }}
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Floating Glass Sheet */}
        {mobileMenuOpen && (
          <div className="gv-fade-scale-in md:hidden mx-auto mt-2 max-w-[1220px] px-3 sm:px-0">
            <div className="gv-ios-glass-floating rounded-3xl border p-3 flex flex-col gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavId === item.id;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2.5 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors"
                    style={
                      active
                        ? {
                            background: "var(--green)",
                            color: "var(--on-green)",
                          }
                        : { color: "var(--ink)" }
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* QR Modal */}
      {qrOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
            onClick={() => setQrOpen(false)}
          >
            <div
              className="gv-fade-scale-in relative w-full max-w-[340px]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Đóng"
                className="absolute -top-3 -right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border shadow-md cursor-pointer"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--line-2)",
                  color: "var(--ink)",
                }}
              >
                <X className="h-4 w-4" />
              </button>
              <QrCodeCard label="QR Code" />
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
