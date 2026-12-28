"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastMethods {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

interface ToastContextValue extends ToastMethods {
  toast: ToastMethods;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let nextToastId = 1;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextToastId++;
      setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
      setTimeout(() => dismiss(id), 3800);
    },
    [dismiss]
  );

  const methods: ToastMethods = {
    success: (msg) => push("success", msg),
    error: (msg) => push("error", msg),
    info: (msg) => push("info", msg),
  };

  const value: ToastContextValue = {
    ...methods,
    toast: methods,
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-full max-w-sm flex-col gap-2.5 sm:right-6 sm:top-5"
        aria-live="polite"
      >
        {items.map((item) => {
          const styles =
            item.kind === "success"
              ? "border-[#ffcf82]/40 bg-[#002a15] text-[#f7f4ea]"
              : item.kind === "error"
                ? "border-red-300/40 bg-[#7f1d1d] text-white"
                : "border-[#105000]/20 bg-white text-[#1e2a1f]";

          return (
            <div
              key={item.id}
              className={`admin-page-enter pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-md transition-all ${styles}`}
            >
              {item.kind === "success" && (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#ffcf82]" />
              )}
              {item.kind === "error" && (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-200" />
              )}
              {item.kind === "info" && (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#105000]" />
              )}
              <span className="flex-1 leading-relaxed">{item.message}</span>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                className="rounded-lg p-0.5 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    const noop: ToastMethods = {
      success: () => {},
      error: () => {},
      info: () => {},
    };
    return {
      ...noop,
      toast: noop,
    };
  }
  return ctx;
}
