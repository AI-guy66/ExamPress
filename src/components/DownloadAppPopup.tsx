import React, { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MonitorDown,
  Smartphone,
  X,
} from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

const DISMISS_STORAGE_KEY = "exampress_download_popup_dismissed_v1";

interface DownloadAppPopupProps {
  open?: boolean;
  onClose?: () => void;
  autoShow?: boolean;
}

export const DownloadAppPopup: React.FC<DownloadAppPopupProps> = ({
  open,
  onClose,
  autoShow = false,
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } =
    usePWAInstall();
  const [internalOpen, setInternalOpen] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [copied, setCopied] = useState(false);

  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  useEffect(() => {
    if (!autoShow || isControlled || isInstalled) return;

    try {
      if (localStorage.getItem(DISMISS_STORAGE_KEY) === "1") {
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const timer = window.setTimeout(() => {
      setInternalOpen(true);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [autoShow, isControlled, isInstalled]);

  if (isInstalled || !isOpen) {
    return null;
  }

  const handleClose = () => {
    try {
      localStorage.setItem(DISMISS_STORAGE_KEY, "1");
    } catch {
      // Ignore storage access errors
    }
    if (isControlled && onClose) {
      onClose();
    } else {
      setInternalOpen(false);
    }
  };

  const handleInstallClick = async () => {
    setInstalling(true);
    try {
      const accepted = await install();
      if (accepted) {
        handleClose();
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures silently
    }
  };

  const appOrigin =
    typeof window !== "undefined" ? window.location.origin : "/";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-app-popup-title"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
    >
      <div className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5">
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close download popup"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-start gap-4 pr-6">
          <img
            src="/pwa-192x192.png"
            alt="ExamPress app icon"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-xl border border-slate-200 object-cover shrink-0"
          />
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">
              Desktop &amp; Mobile App
            </p>
            <h2
              id="download-app-popup-title"
              className="font-display text-xl font-semibold text-slate-900 mt-0.5"
            >
              Download ExamPress App
            </h2>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Install ExamPress directly to your device for faster launch,
              full-screen exam editing, and offline access to saved papers.
            </p>
          </div>
        </div>

        {isInstallable ? (
          <div className="space-y-3 pt-1">
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              disabled={installing}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>
                {installing ? "Starting Installation..." : "Download & Install App"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              Maybe Later
            </button>
          </div>
        ) : isIOS ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Smartphone className="h-4 w-4 text-blue-700" />
                <span>Install on iPhone or iPad (Safari)</span>
              </div>
              <ol className="list-decimal list-inside space-y-1 leading-relaxed">
                <li>
                  Tap the <strong>Share</strong> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong>Add</strong> to install ExamPress as an app.
                </li>
              </ol>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
            >
              Got It
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs text-slate-700">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <MonitorDown className="h-4 w-4 text-blue-700" />
                <span>
                  {isInIframe
                    ? "Open in a browser tab to download"
                    : "Install from your browser"}
                </span>
              </div>
              {isInIframe ? (
                <p className="leading-relaxed">
                  Embedded previews restrict direct app downloads. Open
                  ExamPress in its own Chrome, Edge, or Safari tab, then choose{" "}
                  <strong>Install ExamPress</strong> from the address bar or
                  browser menu.
                </p>
              ) : (
                <p className="leading-relaxed">
                  In Chrome or Edge, click the <strong>Install</strong> icon in
                  the address bar or open the browser menu (⋮) and select{" "}
                  <strong>Install ExamPress</strong>. On Android, choose{" "}
                  <strong>Install app</strong> / <strong>Add to Home screen</strong>.
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              {isInIframe && (
                <a
                  href={appOrigin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open &amp; Download</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors ${
                  isInIframe ? "" : "flex-1"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-slate-500" />
                    <span>Copy App Link</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
