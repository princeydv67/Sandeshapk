import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Smartphone, 
  Download, 
  QrCode, 
  Check, 
  Copy, 
  Share2, 
  Sparkles, 
  ExternalLink, 
  ShieldCheck, 
  Zap, 
  X, 
  Terminal, 
  CheckCircle2,
  ArrowRight,
  Camera,
  Layers,
  Code2,
  Play,
  FolderGit2,
  Cpu
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MobileDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileDownloadModal: React.FC<MobileDownloadModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, isIOS: detectedIOS, install } = usePWAInstall();
  const [activeTab, setActiveTab] = useState<'qr' | 'instructions' | 'android-studio' | 'kotlin'>('qr');
  const [osGuide, setOsGuide] = useState<'android' | 'ios'>('android');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedStudioCmd, setCopiedStudioCmd] = useState(false);
  const [copiedSyncCmd, setCopiedSyncCmd] = useState(false);
  const [isMobileUser, setIsMobileUser] = useState(false);

  // Determine current application URL
  const appUrl = typeof window !== 'undefined'
    ? (window.location.origin && !window.location.origin.includes('null') 
        ? window.location.origin 
        : window.location.href.split('?')[0])
    : 'https://ais-pre-vl3eplawfkxzzlyerrl72m-141940819374.asia-southeast1.run.app';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const ua = window.navigator.userAgent.toLowerCase();
      const mobile = /android|iphone|ipad|ipod|mobile/i.test(ua);
      setIsMobileUser(mobile);
      if (/iphone|ipad|ipod/i.test(ua)) {
        setOsGuide('ios');
      } else {
        setOsGuide('android');
      }
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      QRCode.toDataURL(appUrl, {
        width: 320,
        margin: 2,
        color: {
          dark: '#0b141a',
          light: '#ffffff',
        },
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error('Failed to generate QR code', err));
    }
  }, [isOpen, appUrl]);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(appUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyGradleCmd = () => {
    navigator.clipboard.writeText('cd android && ./gradlew assembleDebug');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2500);
  };

  const handleCopyStudioCmd = () => {
    navigator.clipboard.writeText('npx cap open android');
    setCopiedStudioCmd(true);
    setTimeout(() => setCopiedStudioCmd(false), 2500);
  };

  const handleCopySyncCmd = () => {
    navigator.clipboard.writeText('npm run build && npx cap sync android');
    setCopiedSyncCmd(true);
    setTimeout(() => setCopiedSyncCmd(false), 2500);
  };

  const handleDirectInstall = async () => {
    if (isInstallable) {
      const ok = await install();
      if (ok) {
        onClose();
      }
    } else {
      setActiveTab('instructions');
    }
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-black/70 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="bg-white dark:bg-[#111b21] border border-gray-200 dark:border-white/10 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl relative text-gray-900 dark:text-gray-100 overflow-hidden"
        >
          {/* Top WhatsApp-Green Accent Bar */}
          <div className="h-2 w-full bg-gradient-to-r from-[#25D366] via-[#00a884] to-[#128C7E]" />

          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#00a884] text-white flex items-center justify-center shadow-md">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold flex items-center gap-2 text-gray-900 dark:text-white">
                  Sandesh Mobile &amp; Android Studio
                  <span className="text-[10px] bg-[#00a884]/20 text-[#00a884] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                    Android &amp; PWA
                  </span>
                </h3>
                <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                  Run in Android Studio, install on mobile phone via QR, or compile native Kotlin APK
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500 dark:text-gray-400 transition"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab Navigation */}
          <div className="flex border-b border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-[#202c33]/30 px-3 pt-2 gap-1 sm:gap-2 text-xs font-semibold overflow-x-auto no-scrollbar">
            <button
              onClick={() => setActiveTab('qr')}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl transition-all border-b-2 shrink-0 ${
                activeTab === 'qr'
                  ? 'border-[#00a884] text-[#00a884] bg-white dark:bg-[#111b21]'
                  : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Scan QR</span>
            </button>
            <button
              onClick={() => setActiveTab('instructions')}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl transition-all border-b-2 shrink-0 ${
                activeTab === 'instructions'
                  ? 'border-[#00a884] text-[#00a884] bg-white dark:bg-[#111b21]'
                  : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Phone Install</span>
            </button>
            <button
              onClick={() => setActiveTab('android-studio')}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl transition-all border-b-2 shrink-0 ${
                activeTab === 'android-studio'
                  ? 'border-[#00a884] text-[#00a884] bg-white dark:bg-[#111b21]'
                  : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Android Studio</span>
            </button>
            <button
              onClick={() => setActiveTab('kotlin')}
              className={`flex items-center gap-1.5 px-3 py-2.5 rounded-t-xl transition-all border-b-2 shrink-0 ${
                activeTab === 'kotlin'
                  ? 'border-[#00a884] text-[#00a884] bg-white dark:bg-[#111b21]'
                  : 'border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Kotlin / APK</span>
            </button>
          </div>

          {/* Modal Scrollable Body */}
          <div className="p-5 overflow-y-auto space-y-4 flex-1">
            {/* If user is already on a mobile phone, show quick install banner */}
            {isMobileUser && (
              <div className="p-3.5 rounded-2xl bg-[#00a884]/15 border border-[#00a884]/30 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#00a884] text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-900 dark:text-white">
                      Mobile device detected!
                    </p>
                    <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                      {isInstalled ? 'App is already running in standalone mode' : 'Install Sandesh directly on this phone for instant home screen access'}
                    </p>
                  </div>
                </div>
                {!isInstalled && (
                  <button
                    onClick={handleDirectInstall}
                    className="px-3.5 py-2 rounded-xl bg-[#00a884] hover:bg-[#06cf9c] text-white text-xs font-bold shadow-md transition active:scale-95 shrink-0 flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Install App</span>
                  </button>
                )}
              </div>
            )}

            {/* TAB 1: QR CODE */}
            {activeTab === 'qr' && (
              <div className="space-y-4">
                <div className="bg-gray-50 dark:bg-[#202c33]/40 p-4 rounded-2xl border border-gray-100 dark:border-white/5 flex flex-col sm:flex-row items-center gap-5">
                  {/* QR Code Container */}
                  <div className="bg-white p-3 rounded-2xl shadow-md border border-gray-200 shrink-0 relative group">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="Sandesh Mobile QR Code"
                        className="w-44 h-44 sm:w-48 sm:h-48 rounded-xl block"
                      />
                    ) : (
                      <div className="w-44 h-44 flex items-center justify-center text-gray-400">
                        <QrCode className="w-8 h-8 animate-pulse" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-[#00a884]/10 rounded-2xl pointer-events-none opacity-0 group-hover:opacity-100 transition" />
                  </div>

                  {/* QR Scan Instructions */}
                  <div className="space-y-3 flex-1 text-center sm:text-left">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#00a884]/15 text-[#00a884] text-[11px] font-bold">
                      <Camera className="w-3.5 h-3.5" />
                      <span>Instant Phone Camera Scan</span>
                    </div>

                    <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-snug">
                      Scan with any smartphone camera to open &amp; download
                    </h4>

                    <ol className="text-xs text-[#667781] dark:text-[#8696a0] space-y-1.5 text-left">
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[#00a884]/20 text-[#00a884] flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">1</span>
                        <span>Open <strong>Camera</strong> on your Android phone or iPhone</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[#00a884]/20 text-[#00a884] flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">2</span>
                        <span>Point it at the QR code and tap the link bubble</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="w-4 h-4 rounded-full bg-[#00a884]/20 text-[#00a884] flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">3</span>
                        <span>Tap <strong>"Install"</strong> or <strong>"Add to Home Screen"</strong></span>
                      </li>
                    </ol>

                    {/* Copy Link Action */}
                    <div className="pt-1 flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                      <button
                        onClick={handleCopyLink}
                        className="px-3 py-1.5 rounded-xl bg-gray-200 dark:bg-[#111b21] hover:bg-gray-300 dark:hover:bg-white/10 text-xs font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-1.5 transition"
                      >
                        {copiedLink ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-green-500" />
                            <span>Link Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy Link to Phone</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                  <div className="p-3 rounded-2xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5 space-y-1">
                    <div className="flex items-center gap-1.5 text-[#00a884] font-bold">
                      <Zap className="w-3.5 h-3.5" />
                      <span>Instant Launch</span>
                    </div>
                    <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                      No Play Store delay. Opens immediately in full-screen native mode.
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5 space-y-1">
                    <div className="flex items-center gap-1.5 text-blue-500 font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Full Encryption</span>
                    </div>
                    <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                      End-to-end encrypted messaging, calls, and status updates on mobile.
                    </p>
                  </div>
                  <div className="p-3 rounded-2xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5 space-y-1">
                    <div className="flex items-center gap-1.5 text-purple-500 font-bold">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Offline Ready</span>
                    </div>
                    <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                      Caches chats, contacts, media, and stories for offline browsing.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: MOBILE BROWSER INSTRUCTIONS */}
            {activeTab === 'instructions' && (
              <div className="space-y-4">
                <div className="flex bg-gray-100 dark:bg-[#202c33] p-1 rounded-2xl gap-1">
                  <button
                    onClick={() => setOsGuide('android')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                      osGuide === 'android'
                        ? 'bg-[#00a884] text-white shadow-sm'
                        : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <span>Android (Chrome / Samsung)</span>
                  </button>
                  <button
                    onClick={() => setOsGuide('ios')}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                      osGuide === 'ios'
                        ? 'bg-[#00a884] text-white shadow-sm'
                        : 'text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white'
                    }`}
                  >
                    <span>iPhone &amp; iPad (Safari)</span>
                  </button>
                </div>

                {osGuide === 'android' ? (
                  <div className="space-y-3">
                    <div className="bg-gradient-to-br from-[#00a884]/10 via-transparent to-transparent p-4 rounded-2xl border border-[#00a884]/20 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                        <Smartphone className="w-4 h-4 text-[#00a884]" />
                        <span>How to Install on Android:</span>
                      </div>

                      <div className="space-y-2.5 text-xs text-gray-700 dark:text-gray-300">
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0">1</span>
                          <p>Open the app link in <strong>Google Chrome</strong> or <strong>Samsung Internet</strong> on your phone.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0">2</span>
                          <p>Look for the <strong>"Add Sandesh to Home screen"</strong> banner at the bottom.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0">3</span>
                          <p>If you don't see it, tap Chrome's three dots <strong>(⋮)</strong> in the top-right corner and select <strong>"Install app"</strong> or <strong>"Add to Home Screen"</strong>.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0">4</span>
                          <p>Sandesh will appear on your Android home screen and app drawer with native notification capabilities!</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-gradient-to-br from-blue-500/10 via-transparent to-transparent p-4 rounded-2xl border border-blue-500/20 space-y-3">
                      <div className="flex items-center gap-2 text-sm font-bold text-gray-900 dark:text-white">
                        <Share2 className="w-4 h-4 text-blue-500" />
                        <span>How to Install on iPhone or iPad (Safari):</span>
                      </div>

                      <div className="space-y-2.5 text-xs text-gray-700 dark:text-gray-300">
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-[11px] shrink-0">1</span>
                          <p>Open the app link in <strong>Apple Safari</strong>.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-[11px] shrink-0">2</span>
                          <p>Tap the <strong>Share</strong> button (the square icon with an upward arrow) in Safari's bottom toolbar.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-[11px] shrink-0">3</span>
                          <p>Scroll down in the share sheet and tap <strong>"Add to Home Screen"</strong>.</p>
                        </div>
                        <div className="flex items-start gap-2.5 p-2 rounded-xl bg-white dark:bg-[#111b21]/70 border border-gray-100 dark:border-white/5">
                          <span className="w-5 h-5 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold text-[11px] shrink-0">4</span>
                          <p>Tap <strong>Add</strong> in the top right. Sandesh will open in full-screen standalone mode!</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ANDROID STUDIO GUIDE */}
            {activeTab === 'android-studio' && (
              <div className="space-y-4">
                {/* Header card */}
                <div className="bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent p-4 rounded-2xl border border-emerald-500/20 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#00a884]">
                      <Cpu className="w-4 h-4" />
                      <span>Android Studio Project Setup</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#00a884]/20 text-[#00a884] font-mono text-[10px] font-bold">
                      Gradle 8.13 + Kotlin 2.0.21
                    </span>
                  </div>
                  <p className="text-[#667781] dark:text-[#8696a0] leading-relaxed">
                    The <code>/android</code> folder is a complete, native Android Studio project configured with Capacitor 8, Kotlin, Jetpack Compose, and custom native bridge plugins.
                  </p>
                </div>

                {/* Quick Launch Command */}
                <div className="bg-gray-900 text-gray-200 p-3.5 rounded-2xl font-mono text-xs space-y-2 border border-gray-800">
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span>1. Open directly in Android Studio</span>
                    <button
                      onClick={handleCopyStudioCmd}
                      className="hover:text-white flex items-center gap-1 transition"
                    >
                      {copiedStudioCmd ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedStudioCmd ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-[#00a884] font-bold">
                    npx cap open android
                  </p>
                  <p className="text-[10px] text-gray-400">
                    Or launch Android Studio &rarr; Click <strong>Open</strong> &rarr; Select the <code>android</code> folder.
                  </p>
                </div>

                {/* Step-by-Step in Studio */}
                <div className="space-y-2 text-xs text-gray-700 dark:text-gray-300">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5">
                    <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">1</span>
                    <div>
                      <strong className="text-gray-900 dark:text-white">Automatic Gradle Sync:</strong>
                      <p className="text-[#667781] dark:text-[#8696a0] mt-0.5">Android Studio will automatically detect the Gradle files, download dependencies, and index the Kotlin codebase.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5">
                    <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">2</span>
                    <div>
                      <strong className="text-gray-900 dark:text-white">Choose Target (Emulator / Phone):</strong>
                      <p className="text-[#667781] dark:text-[#8696a0] mt-0.5">Connect an Android phone via USB (with Developer options &amp; USB Debugging enabled) or start an Android Emulator (Pixel device, API 24–36).</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5">
                    <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">3</span>
                    <div>
                      <strong className="text-gray-900 dark:text-white">Run Application (▶):</strong>
                      <p className="text-[#667781] dark:text-[#8696a0] mt-0.5">Press the green <strong>Run 'app'</strong> button (or <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 font-mono text-[10px]">Shift + F10</kbd>). Android Studio compiles and installs Sandesh on the device.</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-gray-50 dark:bg-[#202c33]/40 border border-gray-100 dark:border-white/5">
                    <span className="w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center font-bold text-[11px] shrink-0 mt-0.5">4</span>
                    <div>
                      <strong className="text-gray-900 dark:text-white">Export APK file:</strong>
                      <p className="text-[#667781] dark:text-[#8696a0] mt-0.5">Navigate to top menu: <strong>Build &rarr; Build Bundle(s) / APK(s) &rarr; Build APK(s)</strong>. Click "locate" when notification pops up.</p>
                    </div>
                  </div>
                </div>

                {/* Sync Web Changes */}
                <div className="bg-gray-900 text-gray-200 p-3.5 rounded-2xl font-mono text-xs space-y-2 border border-gray-800">
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span>Sync UI changes to Android Studio</span>
                    <button
                      onClick={handleCopySyncCmd}
                      className="hover:text-white flex items-center gap-1 transition"
                    >
                      {copiedSyncCmd ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedSyncCmd ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-blue-400 font-bold">
                    npm run build &amp;&amp; npx cap sync android
                  </p>
                  <p className="text-[10px] text-gray-400">
                    Updates the native assets folder in <code>android/app/src/main/assets/public</code>.
                  </p>
                </div>
              </div>
            )}

            {/* TAB 4: KOTLIN NATIVE & APK BUILD */}
            {activeTab === 'kotlin' && (
              <div className="space-y-4">
                <div className="bg-[#202c33]/40 p-4 rounded-2xl border border-white/5 space-y-3 text-xs">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#00a884]">
                    <Layers className="w-4 h-4" />
                    <span>Native Kotlin Android Architecture</span>
                  </div>

                  <p className="text-[#8696a0] leading-relaxed">
                    The Android codebase for Sandesh is fully written in <strong>Kotlin 2.0.21</strong> with Jetpack Compose components and Capacitor Bridge plugins:
                  </p>

                  <ul className="space-y-1.5 pl-4 list-disc text-gray-700 dark:text-gray-300">
                    <li><code>MainActivity.kt</code>: Native Android bridge entry point with edge-to-edge window insets.</li>
                    <li><code>StatusReactionPlugin.kt</code>: Native emoji reactions, haptics, and notification channel.</li>
                    <li><code>SandeshNativePlugin.kt</code>: ToneGenerator audio feedback and native Android system toasts.</li>
                    <li><code>StatusReactionPicker.kt</code> &amp; <code>StatusViewerScreen.kt</code>: Jetpack Compose UI stories viewer.</li>
                    <li><code>AndroidManifest.xml</code>: Configured with Camera, Microphone, Audio, Network, and Notification permissions.</li>
                  </ul>
                </div>

                <div className="bg-gray-900 text-gray-200 p-4 rounded-2xl font-mono text-xs space-y-2 border border-gray-800">
                  <div className="flex items-center justify-between text-[11px] text-gray-400">
                    <span>Build Android APK (Gradle CLI)</span>
                    <button
                      onClick={handleCopyGradleCmd}
                      className="hover:text-white flex items-center gap-1 transition"
                    >
                      {copiedCmd ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <p className="text-green-400 selection:bg-green-800">
                    cd android &amp;&amp; ./gradlew assembleDebug
                  </p>
                  <p className="text-[11px] text-gray-400 pt-1">
                    Output: <code>android/app/build/outputs/apk/debug/app-debug.apk</code>
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
                  <p className="font-semibold mb-1">💡 Pro-Tip:</p>
                  <p>
                    Use <strong>npx cap open android</strong> in your terminal to instantly launch Android Studio with all project files and gradle tasks pre-indexed!
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer */}
          <div className="px-5 py-3 border-t border-gray-100 dark:border-white/10 bg-gray-50/50 dark:bg-[#111b21] flex items-center justify-between text-xs text-[#667781] dark:text-[#8696a0]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#00a884] animate-pulse" />
              <span>Sandesh Mobile v2.4 (Android Studio + Kotlin + PWA)</span>
            </div>
            <button
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-gray-200 dark:bg-white/10 hover:bg-gray-300 dark:hover:bg-white/15 text-gray-800 dark:text-white font-semibold transition"
            >
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
