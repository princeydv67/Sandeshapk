import React, { useState } from "react";
import {
  ArrowLeft,
  Bell,
  Check,
  Database,
  HelpCircle,
  KeyRound,
  Languages,
  LayoutList,
  Lock,
  Megaphone,
  MessageSquare,
  Moon,
  Phone,
  Send,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
  X,
  CheckCheck,
  Archive,
  Star,
} from "lucide-react";
import { Chat, UserProfile } from "../types";
import { cn } from "../lib/utils";

export const WALLPAPER_PRESETS = [
  { id: 'classic-doodle', name: 'Classic Doodle', type: 'pattern', lightBg: '#efeae2', darkBg: '#0b141a' },
  { id: 'geometric-dots', name: 'Geometric Dots', type: 'pattern', lightBg: '#f0f2f5', darkBg: '#111b21' },
  { id: 'solid-whatsapp', name: 'WhatsApp Teal', type: 'solid', light: '#efeae2', dark: '#0b141a' },
  { id: 'solid-gray', name: 'Neutral Gray', type: 'solid', light: '#f0f2f5', dark: '#111b21' },
  { id: 'solid-beige', name: 'Warm Beige', type: 'solid', light: '#fbf8f2', dark: '#182024' },
  { id: 'solid-ocean', name: 'Ocean Blue', type: 'solid', light: '#e8f4f8', dark: '#0d1b2a' },
  { id: 'solid-rose', name: 'Sunset Rose', type: 'solid', light: '#fae8e8', dark: '#221215' },
  { id: 'solid-lavender', name: 'Lavender Mist', type: 'solid', light: '#f3eef8', dark: '#15111c' },
  { id: 'solid-charcoal', name: 'Midnight Charcoal', type: 'solid', light: '#e2e8f0', dark: '#090d12' },
];

interface SubviewHeaderProps {
  title: string;
  onBack: () => void;
}

const SubviewHeader: React.FC<SubviewHeaderProps> = ({ title, onBack }) => (
  <div className="h-16 flex items-center px-4 gap-5 shrink-0 bg-white dark:bg-[#202c33] border-b border-gray-100 dark:border-white/5 shadow-sm z-10">
    <button
      type="button"
      onClick={onBack}
      className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
      aria-label="Back"
    >
      <ArrowLeft className="w-5 h-5" />
    </button>
    <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg truncate">
      {title}
    </h2>
  </div>
);

interface ToggleRowProps {
  title: string;
  subtitle: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  title,
  subtitle,
  checked,
  onToggle,
}) => (
  <button
    type="button"
    onClick={onToggle}
    className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 transition-colors text-left"
  >
    <div className="min-w-0 flex-1">
      <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">
        {title}
      </p>
      <p className="text-[#667781] dark:text-[#8696a0] text-xs mt-0.5 leading-relaxed">
        {subtitle}
      </p>
    </div>
    <div
      className={cn(
        "w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0",
        checked ? "bg-[#00a884] justify-end" : "bg-gray-300 dark:bg-gray-600 justify-start",
      )}
    >
      <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
    </div>
  </button>
);

export const ChatsSettingsView: React.FC<{
  onBack: () => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onMarkAllRead: () => Promise<void>;
  onArchiveAll: () => Promise<void>;
  unreadChatsCount: number;
  activeChatsCount: number;
  onToast: (msg: string) => void;
}> = ({
  onBack,
  theme,
  onToggleTheme,
  onMarkAllRead,
  onArchiveAll,
  unreadChatsCount,
  activeChatsCount,
  onToast,
}) => {
  const [enterToSend, setEnterToSend] = useState<boolean>(() => {
    return localStorage.getItem("sandesh_enter_to_send") !== "false";
  });
  const [mediaVisibility, setMediaVisibility] = useState<boolean>(() => {
    return localStorage.getItem("sandesh_media_visibility") !== "false";
  });

  const toggleEnterToSend = () => {
    const next = !enterToSend;
    setEnterToSend(next);
    localStorage.setItem("sandesh_enter_to_send", String(next));
    onToast(next ? "Enter key sends messages" : "Enter key adds new line");
  };

  const toggleMediaVisibility = () => {
    const next = !mediaVisibility;
    setMediaVisibility(next);
    localStorage.setItem("sandesh_media_visibility", String(next));
  };

  const [selectedWallpaper, setSelectedWallpaper] = useState<string>(() => {
    return localStorage.getItem("sandesh_chat_wallpaper") || "classic-doodle";
  });

  const handleSelectWallpaper = (id: string) => {
    setSelectedWallpaper(id);
    localStorage.setItem("sandesh_chat_wallpaper", id);
    window.dispatchEvent(new Event("wallpaper-changed"));
    const preset = WALLPAPER_PRESETS.find(p => p.id === id);
    onToast(`Chat wallpaper set to ${preset?.name || id}`);
  };

  return (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      <SubviewHeader title="Chats" onBack={onBack} />
      <div className="flex-1 overflow-y-auto custom-scrollbar py-3 space-y-3">
        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5">
          <p className="px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#008069] dark:text-[#00a884]">
            Display
          </p>
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full px-5 py-4 flex items-center justify-between gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 transition-colors text-left"
          >
            <div className="flex items-center gap-4">
              <div className="w-9 h-9 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center shrink-0">
                {theme === "dark" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </div>
              <div>
                <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">
                  Theme
                </p>
                <p className="text-[#667781] dark:text-[#8696a0] text-xs mt-0.5 capitalize">
                  {theme} mode
                </p>
              </div>
            </div>
            <span className="text-xs font-semibold text-[#00a884]">Switch</span>
          </button>
        </div>

        {/* Chat Wallpaper Customization */}
        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 p-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#008069] dark:text-[#00a884]">
            Chat Wallpaper
          </p>
          <p className="text-xs text-[#667781] dark:text-[#8696a0]">
            Choose a preset pattern or solid color for your conversation background.
          </p>
          <div className="grid grid-cols-3 gap-2.5 pt-1">
            {WALLPAPER_PRESETS.map((preset) => {
              const isSelected = selectedWallpaper === preset.id;
              const swatchBg = theme === 'dark' ? preset.darkBg : preset.lightBg;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectWallpaper(preset.id)}
                  className={cn(
                    "relative h-20 rounded-xl overflow-hidden border-2 flex flex-col items-center justify-center p-2 transition-all group",
                    isSelected ? "border-[#00a884] ring-2 ring-[#00a884]/40 scale-105" : "border-gray-200 dark:border-white/10 hover:border-[#00a884]"
                  )}
                  style={{ backgroundColor: swatchBg }}
                >
                  {preset.id === 'classic-doodle' && (
                    <div className="absolute inset-0 opacity-20 bg-repeat bg-[radial-gradient(circle,#8696a0_1px,transparent_1px)] bg-[length:12px_12px]" />
                  )}
                  {preset.id === 'geometric-dots' && (
                    <div className="absolute inset-0 opacity-30 bg-repeat bg-[radial-gradient(circle,#00a884_1.5px,transparent_1.5px)] bg-[length:16px_16px]" />
                  )}
                  <span className="relative z-10 text-[11px] font-bold text-[#111b21] dark:text-[#e9edef] text-center drop-shadow-sm bg-white/60 dark:bg-black/60 px-1.5 py-0.5 rounded truncate max-w-full">
                    {preset.name.split(' ')[0]}
                  </span>
                  {isSelected && (
                    <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#00a884] text-white flex items-center justify-center shadow-md">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
          <p className="px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#008069] dark:text-[#00a884]">
            Chat settings
          </p>
          <ToggleRow
            title="Enter is send"
            subtitle="Pressing Enter sends your message immediately"
            checked={enterToSend}
            onToggle={toggleEnterToSend}
          />
          <ToggleRow
            title="Media visibility"
            subtitle="Show newly shared photos and videos in chat media gallery"
            checked={mediaVisibility}
            onToggle={toggleMediaVisibility}
          />
        </div>

        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
          <p className="px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#008069] dark:text-[#00a884]">
            Chat history actions
          </p>
          <button
            type="button"
            disabled={unreadChatsCount === 0}
            onClick={async () => {
              await onMarkAllRead();
              onToast("All conversations marked as read");
            }}
            className="w-full px-5 py-4 flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 disabled:opacity-45 transition-colors text-left"
          >
            <CheckCheck className="w-5 h-5 text-[#00a884] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">
                Mark all chats as read
              </p>
              <p className="text-[#667781] dark:text-[#8696a0] text-xs">
                {unreadChatsCount} unread {unreadChatsCount === 1 ? "chat" : "chats"}
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={activeChatsCount === 0}
            onClick={async () => {
              await onArchiveAll();
              onToast("All active chats archived");
            }}
            className="w-full px-5 py-4 flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 disabled:opacity-45 transition-colors text-left"
          >
            <Archive className="w-5 h-5 text-[#54656f] dark:text-[#aebac1] shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">
                Archive all chats
              </p>
              <p className="text-[#667781] dark:text-[#8696a0] text-xs">
                Move {activeChatsCount} active {activeChatsCount === 1 ? "chat" : "chats"} to Archived
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export const NotificationsSettingsView: React.FC<{
  onBack: () => void;
  onToast: (msg: string) => void;
}> = ({ onBack, onToast }) => {
  const [msgAlerts, setMsgAlerts] = useState(
    () => localStorage.getItem("sandesh_notif_messages") !== "false",
  );
  const [groupAlerts, setGroupAlerts] = useState(
    () => localStorage.getItem("sandesh_notif_groups") !== "false",
  );
  const [callAlerts, setCallAlerts] = useState(
    () => localStorage.getItem("sandesh_notif_calls") !== "false",
  );
  const [sounds, setSounds] = useState(
    () => localStorage.getItem("sandesh_notif_sounds") !== "false",
  );
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof Notification !== "undefined" ? Notification.permission : "unsupported",
  );

  const togglePref = (key: string, val: boolean, setter: (v: boolean) => void) => {
    const next = !val;
    setter(next);
    localStorage.setItem(key, String(next));
  };

  const requestDesktopNotifications = async () => {
    if (typeof Notification === "undefined") {
      onToast("Browser notifications are not supported here");
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setBrowserPerm(perm);
      if (perm === "granted") {
        onToast("Desktop notifications enabled");
      } else {
        onToast("Notification permission was not granted");
      }
    } catch {
      onToast("Could not request notification permission");
    }
  };

  return (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      <SubviewHeader title="Notifications" onBack={onBack} />
      <div className="flex-1 overflow-y-auto custom-scrollbar py-3 space-y-3">
        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
          <ToggleRow
            title="Conversation tones"
            subtitle="Play sounds for incoming and outgoing messages"
            checked={sounds}
            onToggle={() => togglePref("sandesh_notif_sounds", sounds, setSounds)}
          />
          <ToggleRow
            title="Messages"
            subtitle="Show real-time alerts for private chats"
            checked={msgAlerts}
            onToggle={() => togglePref("sandesh_notif_messages", msgAlerts, setMsgAlerts)}
          />
          <ToggleRow
            title="Groups & Communities"
            subtitle="Show alerts for group messages and community updates"
            checked={groupAlerts}
            onToggle={() => togglePref("sandesh_notif_groups", groupAlerts, setGroupAlerts)}
          />
          <ToggleRow
            title="Incoming calls"
            subtitle="Ring and display incoming voice and video calls"
            checked={callAlerts}
            onToggle={() => togglePref("sandesh_notif_calls", callAlerts, setCallAlerts)}
          />
        </div>

        <div className="bg-white dark:bg-[#111b21] px-5 py-4 border-y border-gray-100 dark:border-white/5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Bell className="w-5 h-5 text-[#00a884] shrink-0" />
            <div className="min-w-0">
              <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">
                Desktop notifications
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                Status: <span className="capitalize font-medium">{browserPerm}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestDesktopNotifications}
            className="px-4 py-2 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold shrink-0 transition-colors"
          >
            {browserPerm === "granted" ? "Enabled" : "Enable"}
          </button>
        </div>
      </div>
    </div>
  );
};

export const StorageSettingsView: React.FC<{
  onBack: () => void;
  chatsCount: number;
  archivedCount: number;
  contactsCount: number;
  starredCount: number;
  onToast: (msg: string) => void;
}> = ({
  onBack,
  chatsCount,
  archivedCount,
  contactsCount,
  starredCount,
  onToast,
}) => {
  const [autoDownloadImages, setAutoDownloadImages] = useState(
    () => localStorage.getItem("sandesh_autodownload_images") !== "false",
  );
  const [autoDownloadVideos, setAutoDownloadVideos] = useState(
    () => localStorage.getItem("sandesh_autodownload_videos") !== "false",
  );

  return (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      <SubviewHeader title="Storage and data" onBack={onBack} />
      <div className="flex-1 overflow-y-auto custom-scrollbar py-3 space-y-3">
        <div className="bg-white dark:bg-[#111b21] p-5 border-y border-gray-100 dark:border-white/5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <p className="font-semibold text-[#111b21] dark:text-[#e9edef]">
                Cloud sync summary
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                Synced live with Firestore
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33]">
              <p className="text-lg font-bold text-[#111b21] dark:text-[#e9edef] tabular-nums">
                {chatsCount}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">Conversations</p>
            </div>
            <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33]">
              <p className="text-lg font-bold text-[#111b21] dark:text-[#e9edef] tabular-nums">
                {contactsCount}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">Saved contacts</p>
            </div>
            <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33]">
              <p className="text-lg font-bold text-[#111b21] dark:text-[#e9edef] tabular-nums">
                {archivedCount}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">Archived chats</p>
            </div>
            <div className="p-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33]">
              <p className="text-lg font-bold text-[#111b21] dark:text-[#e9edef] tabular-nums">
                {starredCount}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">Starred messages</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
          <p className="px-5 pt-4 pb-2 text-xs font-semibold uppercase tracking-wider text-[#008069] dark:text-[#00a884]">
            Media auto-download
          </p>
          <ToggleRow
            title="Photos"
            subtitle="Automatically load shared photos in chats"
            checked={autoDownloadImages}
            onToggle={() => {
              const next = !autoDownloadImages;
              setAutoDownloadImages(next);
              localStorage.setItem("sandesh_autodownload_images", String(next));
            }}
          />
          <ToggleRow
            title="Videos & Voice Notes"
            subtitle="Preload video and audio metadata automatically"
            checked={autoDownloadVideos}
            onToggle={() => {
              const next = !autoDownloadVideos;
              setAutoDownloadVideos(next);
              localStorage.setItem("sandesh_autodownload_videos", String(next));
            }}
          />
        </div>

        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5">
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem("sandesh_enter_to_send");
              localStorage.removeItem("sandesh_media_visibility");
              localStorage.removeItem("sandesh_autodownload_images");
              localStorage.removeItem("sandesh_autodownload_videos");
              setAutoDownloadImages(true);
              setAutoDownloadVideos(true);
              onToast("Local app cache & preferences reset");
            }}
            className="w-full px-5 py-4 flex items-center gap-3 text-red-500 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 transition-colors text-left"
          >
            <Trash2 className="w-5 h-5" />
            <span className="text-[15px] font-medium">Reset local preferences cache</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const HelpCenterView: React.FC<{
  onBack: () => void;
  onOpenSecurity: () => void;
}> = ({ onBack, onOpenSecurity }) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const faqs = [
    {
      q: "How do real-time chats and status updates work?",
      a: "Messages, typing indicators, read receipts, reactions, and 24-hour status updates sync instantly across all signed-in devices via Firebase Firestore.",
    },
    {
      q: "How do I react to a message or view shared media?",
      a: "Press and hold (or click the smile icon) on any message to pick an emoji reaction. Tap any chat header to open Contact or Group Info and browse all shared photos and videos in the Media section.",
    },
    {
      q: "How do I start a voice or video call?",
      a: "Open any conversation and tap the Phone or Video camera icon in the header to place a real-time WebRTC call.",
    },
  ];

  return (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
      <SubviewHeader title="Help" onBack={onBack} />
      <div className="flex-1 overflow-y-auto custom-scrollbar py-3 space-y-3">
        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
          {faqs.map((item, idx) => (
            <button
              key={item.q}
              type="button"
              onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
              className="w-full px-5 py-4 text-left hover:bg-gray-50 dark:hover:bg-[#202c33]/60 transition-colors"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium text-[15px] text-[#111b21] dark:text-[#e9edef]">
                  {item.q}
                </span>
                <HelpCircle className="w-4 h-4 text-[#00a884] shrink-0" />
              </div>
              {openFaq === idx && (
                <p className="text-xs text-[#667781] dark:text-[#8696a0] mt-2 leading-relaxed">
                  {item.a}
                </p>
              )}
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-[#111b21] border-y border-gray-100 dark:border-white/5">
          <button
            type="button"
            onClick={onOpenSecurity}
            className="w-full px-5 py-4 flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33]/70 transition-colors text-left"
          >
            <ShieldCheck className="w-5 h-5 text-[#00a884]" />
            <div>
              <p className="font-medium text-[15px] text-[#111b21] dark:text-[#e9edef]">
                Encryption & Privacy Overview
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                Learn how Sandesh protects your conversations
              </p>
            </div>
          </button>
        </div>

        <div className="px-5 py-4 text-center text-xs text-[#667781] dark:text-[#8696a0]">
          Sandesh Web • Version 1.2.4
        </div>
      </div>
    </div>
  );
};

export const BroadcastModal: React.FC<{
  users: UserProfile[];
  onClose: () => void;
  onSendBroadcast: (recipients: UserProfile[], message: string) => Promise<void>;
}> = ({ users, onClose, onSendBroadcast }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const toggleUser = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSend = async () => {
    if (selectedIds.length === 0 || !message.trim()) return;
    setSending(true);
    try {
      const recipients = users.filter((u) => selectedIds.includes(u.uid));
      await onSendBroadcast(recipients, message.trim());
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 overflow-hidden flex flex-col max-h-[85vh]"
      >
        <div className="px-5 py-4 bg-[#008069] dark:bg-[#202c33] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Megaphone className="w-5 h-5" />
            <div>
              <h3 className="font-semibold text-base">New Broadcast</h3>
              <p className="text-xs text-white/75">
                {selectedIds.length} recipient{selectedIds.length === 1 ? "" : "s"} selected
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-gray-100 dark:divide-white/5">
          {users.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#667781] dark:text-[#8696a0]">
              No contacts available yet.
            </p>
          ) : (
            users.map((u) => {
              const checked = selectedIds.includes(u.uid);
              return (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => toggleUser(u.uid)}
                  className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-[#1c272d] transition-colors text-left"
                >
                  <img
                    src={u.photoURL}
                    alt={u.displayName}
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-[#111b21] dark:text-[#e9edef] truncate">
                      {u.displayName}
                    </p>
                    <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                      {u.status || u.phoneNumber || "Available on Sandesh"}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0",
                      checked
                        ? "bg-[#00a884] border-[#00a884] text-white"
                        : "border-gray-300 dark:border-gray-600",
                    )}
                  >
                    {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="p-4 border-t border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-[#1c272d] flex items-center gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write broadcast message..."
            className="flex-1 bg-white dark:bg-[#111b21] border border-gray-200 dark:border-white/10 rounded-full px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] outline-none focus:border-[#00a884]"
          />
          <button
            type="button"
            disabled={sending || selectedIds.length === 0 || !message.trim()}
            onClick={handleSend}
            className="w-10 h-10 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const ListsModal: React.FC<{
  chats: Chat[];
  currentUid?: string;
  onClose: () => void;
  onSelectFilter: (filter: "all" | "unread" | "favorites" | "groups") => void;
  onOpenArchived: () => void;
}> = ({ chats, currentUid, onClose, onSelectFilter, onOpenArchived }) => {
  const unreadCount = chats.filter((c) => (c.unreadCount?.[currentUid || ""] || 0) > 0 && !c.archivedBy?.includes(currentUid || "")).length;
  const favCount = chats.filter((c) => c.favoriteBy?.includes(currentUid || "") && !c.archivedBy?.includes(currentUid || "")).length;
  const groupCount = chats.filter((c) => (c.type === "group" || c.type === "community") && !c.archivedBy?.includes(currentUid || "")).length;
  const archivedCount = chats.filter((c) => c.archivedBy?.includes(currentUid || "")).length;

  const items = [
    { label: "All chats", count: chats.length - archivedCount, icon: <MessageSquare className="w-5 h-5 text-[#00a884]" />, action: () => onSelectFilter("all") },
    { label: "Unread", count: unreadCount, icon: <Sparkles className="w-5 h-5 text-[#00a884]" />, action: () => onSelectFilter("unread") },
    { label: "Favorites", count: favCount, icon: <Star className="w-5 h-5 text-amber-500" />, action: () => onSelectFilter("favorites") },
    { label: "Groups & Communities", count: groupCount, icon: <Users className="w-5 h-5 text-blue-500" />, action: () => onSelectFilter("groups") },
    { label: "Archived", count: archivedCount, icon: <Archive className="w-5 h-5 text-[#54656f] dark:text-[#aebac1]" />, action: onOpenArchived },
  ];

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <LayoutList className="w-5 h-5 text-[#00a884]" />
            <h3 className="font-semibold text-[#111b21] dark:text-[#e9edef]">Chat Lists</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-white/5">
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.action();
                onClose();
              }}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-[#1c272d] transition-colors text-left"
            >
              <div className="flex items-center gap-3.5">
                {item.icon}
                <span className="font-medium text-sm text-[#111b21] dark:text-[#e9edef]">
                  {item.label}
                </span>
              </div>
              <span className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] tabular-nums">
                {item.count}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export const ChangePhoneModal: React.FC<{
  currentPhone?: string;
  onClose: () => void;
  onSave: (phone: string) => Promise<void>;
}> = ({ currentPhone, onClose, onSave }) => {
  const [phone, setPhone] = useState(currentPhone || "");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setSaving(true);
    try {
      await onSave(phone.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Phone className="w-5 h-5 text-[#00a884]" />
            <h3 className="font-semibold text-[#111b21] dark:text-[#e9edef]">
              Update Phone Number
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-[#667781] dark:text-[#8696a0]">
          Make your Sandesh account discoverable by your phone number in real time.
        </p>
        <input
          type="tel"
          autoFocus
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="+91 9876543210"
          className="w-full bg-[#f0f2f5] dark:bg-[#111b21] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] outline-none focus:border-[#00a884]"
        />
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !phone.trim()}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
};

export const LanguageModal: React.FC<{
  selected: string;
  onSelect: (lang: string) => void;
  onClose: () => void;
}> = ({ selected, onSelect, onClose }) => {
  const languages = [
    { name: "English", native: "English (device's language)" },
    { name: "Hindi", native: "हिन्दी" },
    { name: "Spanish", native: "Español" },
    { name: "French", native: "Français" },
    { name: "Portuguese", native: "Português" },
  ];

  return (
    <div
      className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-gray-100 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Languages className="w-5 h-5 text-[#00a884]" />
            <h3 className="font-semibold text-[#111b21] dark:text-[#e9edef]">App language</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="divide-y divide-gray-100 dark:divide-white/5">
          {languages.map((lang) => (
            <button
              key={lang.name}
              type="button"
              onClick={() => {
                onSelect(lang.name);
                onClose();
              }}
              className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-[#1c272d] transition-colors text-left"
            >
              <div>
                <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                  {lang.name}
                </p>
                <p className="text-xs text-[#667781] dark:text-[#8696a0]">{lang.native}</p>
              </div>
              {selected === lang.name && (
                <Check className="w-5 h-5 text-[#00a884]" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
