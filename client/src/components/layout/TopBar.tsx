"use client";

import React from "react";
import { MenuIcon, LogoutIcon } from "../icons";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "../ui/Badge";

interface TopBarProps {
  title: string;
  description?: string;
  onOpenMobileMenu?: () => void;
  actions?: React.ReactNode;
}

export function TopBar({
  title,
  description,
  onOpenMobileMenu,
  actions,
}: TopBarProps) {
  const { user, logout } = useAuth();

  const getRoleVariant = (role?: string) => {
    switch (role) {
      case "ADMIN":
        return "purple";
      case "MANAGER":
        return "indigo";
      case "STAFF":
        return "blue";
      default:
        return "slate";
    }
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="Open navigation menu"
          >
            <MenuIcon size={20} />
          </button>
        )}
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">
            {title}
          </h1>
          {description && (
            <p className="text-xs text-slate-500 hidden sm:block">
              {description}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {actions && <div className="flex items-center gap-2">{actions}</div>}

        {/* User Status pill */}
        <div className="hidden sm:flex items-center gap-2.5 pl-3 border-l border-slate-200">
          <div className="text-right">
            <p className="text-xs font-semibold text-slate-800 leading-none">
              {user?.name}
            </p>
            <div className="mt-1 flex justify-end">
              <Badge variant={getRoleVariant(user?.role)}>
                {user?.role || "USER"}
              </Badge>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            title="Log out"
            aria-label="Log out of application"
          >
            <LogoutIcon size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
