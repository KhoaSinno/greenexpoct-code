import Link from "next/link";
import { Calendar, Clock, MapPin, Compass, Box, Newspaper } from "lucide-react";
import { SITE_CONFIG } from "@/data/site";
import type { Locale } from "@greenexpo/contracts/locale";
import { getUiCopy } from "@/lib/ui-copy";
import { QrCodeCard } from "./QrCodeCard";

export function Footer({ locale = "vi" }: { locale?: Locale }) {
  const copy = getUiCopy(locale).footer;

  return (
    <footer
      className="mt-auto text-[#E6EFE1]"
      style={{ background: "var(--blk)" }}
    >
      <div className="gv-wrap py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Brand */}
          <div className="flex flex-col gap-3">
            <div className="inline-flex w-fit items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border p-0.5 shadow-sm overflow-hidden"
                style={{
                  background: "#F7F4EA",
                  borderColor: "rgba(255, 255, 255, 0.4)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo_ct.webp"
                  alt="CANTHO GREEN EXPO 2027 Logo"
                  className="h-full w-full rounded-full object-contain"
                />
              </div>
              <span className="font-cond text-lg font-extrabold tracking-wide text-white">
                CANTHO GREEN EXPO 2027
              </span>
            </div>
            <p className="font-cond text-xs font-bold uppercase tracking-widest text-[#C6EA8F]">
              {copy.tagline}
            </p>
            <p className="text-sm leading-relaxed text-[#D9E2DB]">{copy.desc}</p>
            <p className="font-mono-code text-xs text-[#FFCF82]">
              {SITE_CONFIG.hashtag}
            </p>
          </div>

          {/* Column 2: Visit Info */}
          <div>
            <h4
              className="mb-3.5 text-sm font-extrabold uppercase tracking-wider"
              style={{ color: "var(--cta)" }}
            >
              {copy.visitTitle}
            </h4>
            <ul className="space-y-2.5 text-sm text-[#D9E2DB]">
              <li className="flex items-start gap-2.5">
                <Calendar className="h-4 w-4 mt-0.5 shrink-0 text-[#FFCF82]" />
                <span>{copy.eventDates}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 mt-0.5 shrink-0 text-[#FFCF82]" />
                <span>{copy.venue}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="h-4 w-4 mt-0.5 shrink-0 text-[#FFCF82]" />
                <span>{copy.hours}</span>
              </li>
            </ul>
          </div>

          {/* Column 3: Explore */}
          <div>
            <h4
              className="mb-3.5 text-sm font-extrabold uppercase tracking-wider"
              style={{ color: "var(--cta)" }}
            >
              {copy.exploreTitle}
            </h4>
            <ul className="space-y-2 text-sm text-[#D9E2DB]">
              <li>
                <Link
                  href="/#home"
                  className="hover:text-[#FFCF82] transition-colors"
                >
                  {copy.homeLink}
                </Link>
              </li>
              <li>
                <Link
                  href="/#tour-360"
                  className="inline-flex items-center gap-1.5 hover:text-[#FFCF82] transition-colors"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>{copy.tourLink}</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/#san-pham-3d"
                  className="inline-flex items-center gap-1.5 hover:text-[#FFCF82] transition-colors"
                >
                  <Box className="h-3.5 w-3.5" />
                  <span>{copy.productsLink}</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/tin-tuc"
                  className="inline-flex items-center gap-1.5 hover:text-[#FFCF82] transition-colors"
                >
                  <Newspaper className="h-3.5 w-3.5" />
                  <span>{copy.newsLink}</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Mobile QR */}
          <div className="flex flex-col items-start lg:items-end">
            <QrCodeCard compact label={copy.qrTitle} locale={locale} />
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#C6EA8F]/80">
          <span>{copy.organizer}</span>
          <span>© 2027 CANTHO GREEN EXPO</span>
        </div>
      </div>
    </footer>
  );
}
