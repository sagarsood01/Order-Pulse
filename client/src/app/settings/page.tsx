"use client";

import React, { useEffect, useState } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/context/AuthContext";
import { formatDate } from "@/lib/utils";
import { RefreshIcon, CheckIcon, AlertCircleIcon } from "@/components/icons";

interface HealthCheckData {
  status: string;
  service: string;
  version: string;
  environment: string;
  database: {
    status: string;
    provider: string;
  };
  uptimeSeconds: number;
}

export default function SettingsPage() {
  const { user, logout } = useAuth();
  const [health, setHealth] = useState<HealthCheckData | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);
  const [healthError, setHealthError] = useState<string | null>(null);

  const loadHealth = (showLoading = false) => {
    if (showLoading) setLoadingHealth(true);
    setHealthError(null);
    return fetch("/api/proxy/health")
      .then((res) => {
        if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
        return res.json();
      })
      .then((data: HealthCheckData) => {
        setHealth(data);
      })
      .catch((err) => {
        setHealthError(
          err instanceof Error ? err.message : "Failed to connect to backend API"
        );
      })
      .finally(() => {
        setLoadingHealth(false);
      });
  };

  useEffect(() => {
    loadHealth();
  }, []);

  return (
    <AppLayout
      title="Settings & System Status"
      description="System connectivity, runtime diagnostics, and active operator profile."
      actions={
        <Button
          variant="secondary"
          size="sm"
          onClick={() => loadHealth(true)}
          loading={loadingHealth}
          icon={<RefreshIcon size={14} />}
        >
          <span className="hidden sm:inline">Check API Health</span>
        </Button>
      }
    >
      <div className="space-y-6 max-w-4xl">
        {/* User Profile Card */}
        <Card title="Operator Profile" description="Your current authenticated session details">
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 block mb-1">Full Name</span>
                <span className="text-sm font-semibold text-slate-900">
                  {user?.name || "—"}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 block mb-1">Email Address</span>
                <span className="text-sm font-semibold text-slate-900">
                  {user?.email || "—"}
                </span>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 block mb-1">Assigned Role</span>
                <div className="mt-0.5">
                  <Badge variant="indigo">{user?.role || "USER"}</Badge>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <span className="text-slate-500 block mb-1">Account Created</span>
                <span className="text-sm font-semibold text-slate-900">
                  {formatDate(user?.createdAt)}
                </span>
              </div>
            </div>

            <div className="pt-3 flex justify-end">
              <Button variant="danger" size="sm" onClick={logout}>
                Log Out of Current Session
              </Button>
            </div>
          </div>
        </Card>

        {/* Backend Connectivity & Health Card */}
        <Card
          title="Backend API Architecture"
          description="Live diagnostic health probe to the Express PostgreSQL service"
        >
          {loadingHealth ? (
            <div className="py-6 text-center text-xs text-slate-500 animate-pulse">
              Querying backend /api/health endpoint...
            </div>
          ) : healthError ? (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-3">
              <AlertCircleIcon size={18} className="shrink-0 text-rose-600 mt-0.5" />
              <div>
                <p className="font-semibold">Unable to connect to backend</p>
                <p className="mt-0.5">{healthError}</p>
              </div>
            </div>
          ) : health ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block mb-1">Service Status</span>
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span>{health.status.toUpperCase()}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block mb-1">PostgreSQL Database</span>
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" />
                    <span>{health.database.status.toUpperCase()}</span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block mb-1">Environment</span>
                  <span className="font-mono text-slate-800">
                    {health.environment} (v{health.version})
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 flex items-center justify-between">
                <span>System Uptime: {Math.floor(health.uptimeSeconds / 60)} minutes</span>
                <span>Database Engine: {health.database.provider}</span>
              </div>
            </div>
          ) : null}
        </Card>

        {/* Security & Authentication Architecture Information */}
        <Card
          title="Security & Storage Model"
          description="Compliance with Phase 4 security and token protection specifications"
        >
          <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
            <div className="flex items-start gap-2.5">
              <div className="p-1 rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                <CheckIcon size={12} />
              </div>
              <div>
                <strong className="text-slate-900">Zero Token In localStorage:</strong>{" "}
                Sensitive JWT bearer tokens are never placed into client-side{" "}
                <code>localStorage</code> or <code>sessionStorage</code>, preventing token
                theft via Cross-Site Scripting (XSS).
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="p-1 rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                <CheckIcon size={12} />
              </div>
              <div>
                <strong className="text-slate-900">HttpOnly Secure Cookies:</strong> Session
                tokens are securely stored within an <code>httpOnly</code>, <code>SameSite=Lax</code>{" "}
                cookie managed through Next.js Route Handlers.
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="p-1 rounded-full bg-emerald-100 text-emerald-700 mt-0.5 shrink-0">
                <CheckIcon size={12} />
              </div>
              <div>
                <strong className="text-slate-900">Role-Based Endpoint Authorization:</strong>{" "}
                All critical actions (inventory modifications, price updates, order status changes)
                are strictly enforced server-side via Express middleware.
              </div>
            </div>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
