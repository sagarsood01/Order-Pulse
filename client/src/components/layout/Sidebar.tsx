"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DashboardIcon,
  OrdersIcon,
  ProductsIcon,
  CustomersIcon,
  SettingsIcon,
  LogoutIcon,
} from "../icons";
import { useAuth } from "@/context/AuthContext";

interface SidebarProps {
  onMobileClose?: () => void;
}

export function Sidebar({ onMobileClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const navItems = [
    { label: "Dashboard", href: "/", icon: DashboardIcon },
    { label: "Orders", href: "/orders", icon: OrdersIcon },
    { label: "Products", href: "/products", icon: ProductsIcon },
    { label: "Customers", href: "/customers", icon: CustomersIcon },
    { label: "Settings", href: "/settings", icon: SettingsIcon },
  ];

  return (
    <aside className="w-64 h-full bg-white border-r border-slate-200 flex flex-col justify-between shrink-0 select-none">
      <div>
        {/* Brand Header */}
        <div className="h-16 px-6 flex items-center border-b border-slate-100 gap-3">
          <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold text-base shadow-xs tracking-wider">
            OP
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold text-slate-900 tracking-tight leading-none">
              Order Pulse OMS
            </span>
            <span className="text-[11px] font-medium text-slate-500 mt-1">
              Order Management
            </span>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Icon
                  size={18}
                  className={isActive ? "text-indigo-600" : "text-slate-400"}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* User Session Footer */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/50">
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200/60 shadow-2xs">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 truncate leading-none">
              {user?.name || "Operations User"}
            </p>
            <p className="text-[10px] font-medium text-slate-500 truncate mt-1">
              {user?.email || "user@oms.local"}
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors"
            title="Log out"
            aria-label="Log out"
          >
            <LogoutIcon size={16} />
          </button>
        </div>
      </div>
    </aside>
  );
}
