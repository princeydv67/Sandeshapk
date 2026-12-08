import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, QrCode } from 'lucide-react';
import { MobileDownloadModal } from './MobileDownloadModal';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'compact' | 'full' | 'banner' | 'mobile-download';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ 
  className = '',
  variant = 'compact'
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [showModal, setShowModal] = useState(false);

  const handleInstallClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // On mobile devices where install prompt is directly available, trigger it
    const isMobile = typeof window !== 'undefined' && /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent);
    if (isInstallable && isMobile) {
      const success = await install();
      if (!success) {
        setShowModal(true);
      }
    } else {
      setShowModal(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <div className={`bg-gradient-to-r from-[#00a884]/20 via-[#00a884]/10 to-transparent border-b border-[#00a884]/20 p-3 flex items-center justify-between gap-3 text-sm ${className}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#00a884] flex items-center justify-center text-white shrink-0 shadow-sm">
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 dark:text-[#e9edef] text-xs sm:text-sm truncate">
                Download Sandesh in Mobile
              </p>
              <p className="text-[11px] text-[#667781] dark:text-[#8696a0] truncate">
                Scan QR code or install app with offline mode & full screen
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 rounded-full bg-[#00a884] hover:bg-[#06cf9c] text-white font-medium text-xs shadow-md transition-all flex items-center gap-1.5 active:scale-95"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Get Mobile App</span>
            </button>
          </div>
        </div>
      ) : variant === 'full' ? (
        <button
          onClick={handleInstallClick}
          className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#00a884]/15 hover:bg-[#00a884]/25 text-[#00a884] border border-[#00a884]/30 transition-all group ${className}`}
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00a884] text-white flex items-center justify-center shadow-sm">
              <Smartphone className="w-5 h-5" />
            </div>
            <div className="text-left">
              <div className="font-semibold text-xs sm:text-sm text-gray-800 dark:text-gray-100 flex items-center gap-1.5">
                <span>Download on Mobile</span>
                <span className="text-[10px] bg-[#00a884] text-white px-1.5 py-0.2 rounded font-bold">App / QR</span>
              </div>
              <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                Scan QR code, install PWA or build Android Kotlin APK
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-[#00a884]/20 group-hover:bg-[#00a884]/30 px-2.5 py-1.5 rounded-lg text-xs font-semibold">
            <QrCode className="w-3.5 h-3.5" />
            <span>Open</span>
          </div>
        </button>
      ) : variant === 'mobile-download' ? (
        <button
          onClick={handleInstallClick}
          title="Download Sandesh in Mobile"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#00a884] hover:bg-[#06cf9c] text-white text-xs font-semibold shadow-md transition-all hover:scale-105 active:scale-95 ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Mobile App</span>
        </button>
      ) : (
        <button
          onClick={handleInstallClick}
          title="Download in Mobile / Install App"
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-[#00a884]/15 hover:bg-[#00a884]/25 text-[#00a884] dark:text-[#00a884] text-xs font-semibold border border-[#00a884]/30 transition-all hover:scale-105 active:scale-95 ${className}`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Mobile App</span>
          <QrCode className="w-3 h-3 opacity-80" />
        </button>
      )}

      {/* Comprehensive Mobile Download & Install Modal */}
      <MobileDownloadModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />
    </>
  );
};
