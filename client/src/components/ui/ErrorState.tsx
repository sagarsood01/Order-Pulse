import React from "react";
import { AlertCircleIcon, RefreshIcon } from "../icons";
import { Button } from "./Button";

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = "Failed to load data",
  message = "An error occurred while communicating with the backend API service. Please try again.",
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 px-4 text-center bg-white rounded-xl border border-rose-100">
      <div className="p-3 bg-rose-50 text-rose-600 rounded-full mb-3">
        <AlertCircleIcon size={24} />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-rose-600 max-w-md">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button
            variant="secondary"
            size="sm"
            onClick={onRetry}
            icon={<RefreshIcon size={14} />}
          >
            Retry Connection
          </Button>
        </div>
      )}
    </div>
  );
}
