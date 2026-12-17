import React, { useState } from "react";
import { Download } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";
import { DownloadAppPopup } from "./DownloadAppPopup";

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstalled } = usePWAInstall();
  const [popupOpen, setPopupOpen] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setPopupOpen(true)}
        className={`inline-flex items-center gap-2 rounded-lg bg-slate-900 text-white font-medium transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 ${
          compact ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm"
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>Download App</span>
      </button>

      <DownloadAppPopup
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
      />
    </>
  );
};
