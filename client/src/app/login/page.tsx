"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/context/ToastContext";

export default function LoginPage() {
  const { user, login, loading: authLoading } = useAuth();
  const { error: toastError } = useToast();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      router.push("/");
    }
  }, [authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMessage("Please enter both email and password");
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      await login(email, password);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Invalid email or password";
      setErrorMessage(msg);
      toastError(msg, "Login Failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            OP
          </div>
          <span className="text-xl font-bold tracking-tight text-slate-900">
            Order Pulse OMS
          </span>
        </div>
        <h2 className="mt-6 text-center text-2xl font-bold tracking-tight text-slate-900">
          Sign in to your account
        </h2>
        <p className="mt-2 text-center text-sm text-slate-500">
          Enter your credentials to access the operations dashboard
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200/80 rounded-2xl sm:px-10">
          {errorMessage && (
            <div
              role="alert"
              className="mb-6 p-3.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg text-sm"
            >
              <div className="font-medium text-xs uppercase tracking-wider text-rose-700 mb-0.5">
                Authentication Error
              </div>
              <div>{errorMessage}</div>
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@oms.local"
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              loading={submitting}
            >
              Sign in
            </Button>
          </form>

          {/* Quick Demo Credentials for Reviewers - Only visible in development mode */}
          {process.env.NODE_ENV !== "production" && (
            <div className="mt-8 pt-6 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-center mb-3">
                Development Quick Fill Credentials
              </p>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleQuickFill("admin@oms.local", "Admin@12345")
                  }
                  className="py-1.5 px-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors text-center"
                >
                  Admin
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickFill("staff@oms.local", "Admin@12345")
                  }
                  className="py-1.5 px-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors text-center"
                >
                  Staff
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickFill(
                      "aarav.sharma@example.com",
                      "Admin@12345"
                    )
                  }
                  className="py-1.5 px-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors text-center"
                >
                  Customer
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 text-center text-xs text-slate-400">
          Order Pulse Enterprise Order Management System &bull; Secure HttpOnly Session
        </div>
      </div>
    </div>
  );
}
