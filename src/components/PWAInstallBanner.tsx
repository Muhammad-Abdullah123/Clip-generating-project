import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B1E28] px-4 py-2 text-sm font-medium text-white transition-colors hover:border-white/30 hover:bg-[#232734] whitespace-nowrap shrink-0"
      >
        <Download className="h-4 w-4 text-[#FF4D3D]" aria-hidden="true" />
        Install Android App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 bg-[#1B1E28] px-4 py-2 text-sm font-medium text-white transition-colors hover:border-white/30 whitespace-nowrap shrink-0"
        >
          <Smartphone className="h-4 w-4 text-[#FF4D3D]" aria-hidden="true" />
          Add to Home Screen
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#14161D] p-6">
              <h3 id="ios-install-title" className="font-display text-lg font-semibold text-white">
                Install ClipForge on Mobile
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                1. Tap the <strong>Share</strong> icon in your browser bar.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong> for full-screen editing.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#ff6254]"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-[#1B1E28] px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg lg:bottom-6"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
      <span>Offline mode — local editing & gallery export still work</span>
    </div>
  );
};
