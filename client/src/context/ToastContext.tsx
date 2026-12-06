"use client";

import React, { createContext, useContext, useState, useCallback } from "react";

export type ToastType = "success" | "error" | "info" | "warning";

export interface Toast {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
}

interface ToastContextType {
  toasts: Toast[];
  showToast: (type: ToastType, message: string, title?: string) => void;
  removeToast: (id: string) => void;
  success: (message: string, title?: string) => void;
  error: (message: string, title?: string) => void;
  info: (message: string, title?: string) => void;
  warning: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string, title?: string) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: Toast = { id, type, message, title };
      setToasts((prev) => [...prev, newToast]);

      setTimeout(() => {
        removeToast(id);
      }, 4500);
    },
    [removeToast]
  );

  const success = useCallback(
    (message: string, title?: string) => showToast("success", message, title),
    [showToast]
  );

  const error = useCallback(
    (message: string, title?: string) => showToast("error", message, title),
    [showToast]
  );

  const info = useCallback(
    (message: string, title?: string) => showToast("info", message, title),
    [showToast]
  );

  const warning = useCallback(
    (message: string, title?: string) => showToast("warning", message, title),
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        removeToast,
        success,
        error,
        info,
        warning,
      }}
    >
      {children}
      {/* Toast Container */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none p-2"
      >
        {toasts.map((toast) => {
          const typeStyles = {
            success: "bg-emerald-50 border-emerald-200 text-emerald-900",
            error: "bg-rose-50 border-rose-200 text-rose-900",
            info: "bg-indigo-50 border-indigo-200 text-indigo-900",
            warning: "bg-amber-50 border-amber-200 text-amber-900",
          }[toast.type];

          const badgeStyles = {
            success: "bg-emerald-600",
            error: "bg-rose-600",
            info: "bg-indigo-600",
            warning: "bg-amber-600",
          }[toast.type];

          return (
            <div
              key={toast.id}
              role="alert"
              className={`pointer-events-auto rounded-lg border p-3.5 shadow-sm transition-all duration-200 flex items-start gap-3 ${typeStyles}`}
            >
              <span
                className={`mt-1 h-2 w-2 rounded-full shrink-0 ${badgeStyles}`}
              />
              <div className="flex-1 text-sm">
                {toast.title && (
                  <p className="font-semibold leading-tight mb-0.5">
                    {toast.title}
                  </p>
                )}
                <p className="leading-snug text-slate-700">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-slate-600 transition-colors shrink-0 text-sm p-0.5"
                aria-label="Dismiss notification"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
