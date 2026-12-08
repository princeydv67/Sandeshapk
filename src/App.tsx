import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Login } from './components/Login';
import { Sidebar, SidebarOverview, SidebarQuickAction } from './components/Sidebar';
import { ChatArea } from './components/ChatArea';
import { CallOverlay } from './components/CallOverlay';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Lock, Sparkles, MessageSquarePlus, Users } from 'lucide-react';
import { motion } from 'motion/react';
import { cn } from './lib/utils';
import { db } from './firebase';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { Call, UserProfile } from './types';

const EMPTY_OVERVIEW: SidebarOverview = {
  unreadChats: [],
  onlineUsers: [],
  totalUnread: 0,
};

const MainApp: React.FC = () => {
  const { user, profile, loading } = useAuth();
  const [selectedChatId, setSelectedChatId] = useState<string | undefined>(undefined);
  const [incomingCall, setIncomingCall] = useState<Call | undefined>(undefined);
  const [outgoingCall, setOutgoingCall] = useState<{ targetUsers: UserProfile[]; type: 'voice' | 'video' } | undefined>(undefined);
  const [isStandalone, setIsStandalone] = useState(false);
  const [overview, setOverview] = useState<SidebarOverview>(EMPTY_OVERVIEW);
  const [quickAction, setQuickAction] = useState<SidebarQuickAction | null>(null);

  useEffect(() => {
    const standaloneMode =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standaloneMode);
  }, []);

  // Global Call Listener
  useEffect(() => {
    if (!profile) return;

    const q = query(
      collection(db, 'calls'),
      where('participants', 'array-contains', profile.uid),
      where('status', '==', 'requesting')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const calls = snapshot.docs.map(doc => doc.data() as Call);
      const relevantCalls = calls.filter(c => c.callerId !== profile.uid);
      if (relevantCalls.length > 0 && !outgoingCall) {
        setIncomingCall(relevantCalls[0]);
      } else if (relevantCalls.length === 0) {
        setIncomingCall((prev) => (prev && prev.status === 'requesting' ? undefined : prev));
      }
    });

    return () => unsubscribe();
  }, [profile, outgoingCall]);

  const handleSelectChat = useCallback((id: string) => {
    setSelectedChatId(id || undefined);
  }, []);

  const handleBack = useCallback(() => {
    setSelectedChatId(undefined);
  }, []);

  const handleOverviewChange = useCallback((next: SidebarOverview) => {
    setOverview(next);
  }, []);

  const triggerQuickAction = useCallback(
    (type: SidebarQuickAction['type'], prompt?: string, targetUser?: UserProfile) => {
      setQuickAction({
        type,
        prompt,
        user: targetUser,
        ts: Date.now(),
      });
    },
    []
  );

  if (loading) {
    return (
      <div className="h-[100dvh] w-full flex flex-col items-center justify-center bg-[#f0f2f5] dark:bg-[#0b141a] space-y-4">
        <div className="w-14 h-14 border-4 border-[#00a884] border-t-transparent rounded-full animate-spin" />
        <div className="flex items-center gap-2">
          <img src="/pwa-192x192.png" alt="Sandesh" className="w-6 h-6 rounded-md shadow-sm" />
          <p className="text-[#54656f] dark:text-[#aebac1] text-base font-semibold">Sandesh</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div
      className={cn(
        'h-[100dvh] w-full bg-[#eae6df] dark:bg-[#0c1317] flex items-center justify-center overscroll-none overflow-hidden',
        isStandalone ? 'p-0' : 'p-0 xl:p-4'
      )}
    >
      <div
        className={cn(
          'w-full h-full bg-white dark:bg-[#111b21] shadow-2xl flex max-w-[1600px] relative overflow-hidden',
          isStandalone ? 'rounded-none' : 'xl:rounded-xl xl:h-[96dvh] xl:border xl:border-black/5 dark:xl:border-white/5'
        )}
      >
        {/* Sidebar - Single-pane on mobile (<768px), responsive docked left pane on tablet & desktop (>=768px) */}
        <div
          className={cn(
            'w-full h-full md:w-[330px] lg:w-[376px] xl:w-[410px] shrink-0 transition-all duration-200',
            selectedChatId ? 'hidden md:block' : 'block'
          )}
        >
          <Sidebar
            onSelectChat={handleSelectChat}
            selectedChatId={selectedChatId}
            onStartCall={(targetUsers, type) => setOutgoingCall({ targetUsers, type })}
            onOverviewChange={handleOverviewChange}
            quickAction={quickAction}
          />
        </div>

        {/* Chat Area or Interactive Desktop Home Hub */}
        <div
          className={cn(
            'flex-1 min-w-0 h-full transition-all duration-200',
            !selectedChatId ? 'hidden md:flex' : 'flex'
          )}
        >
          {selectedChatId ? (
            <ChatArea
              key={selectedChatId}
              chatId={selectedChatId}
              onBack={handleBack}
              onStartCall={(targetUsers, type) => setOutgoingCall({ targetUsers, type })}
            />
          ) : (
            <SandeshHomeHub
              overview={overview}
              onSelectChat={handleSelectChat}
              onQuickAction={triggerQuickAction}
            />
          )}
        </div>
      </div>

      {/* Offline Status Toast */}
      <OfflineIndicator />

      {/* Call Overlay */}
      {(incomingCall || outgoingCall) && (
        <CallOverlay
          incomingCall={incomingCall}
          outgoingCall={outgoingCall}
          onClose={() => {
            setIncomingCall(undefined);
            setOutgoingCall(undefined);
          }}
        />
      )}
    </div>
  );
};

interface SandeshHomeHubProps {
  overview: SidebarOverview;
  onSelectChat: (chatId: string) => void;
  onQuickAction: (type: SidebarQuickAction['type'], prompt?: string, targetUser?: UserProfile) => void;
}

const SandeshHomeHub: React.FC<SandeshHomeHubProps> = ({
  overview,
  onSelectChat,
  onQuickAction,
}) => {
  return (
    <div className="flex-1 bg-[#f0f2f5] dark:bg-[#222e35] border-b-[6px] border-[#00a884] flex flex-col items-center justify-between p-8 lg:p-12 text-center select-none relative overflow-y-auto">
      <div className="flex-1 flex flex-col items-center justify-center max-w-[560px] w-full space-y-6 my-auto">
        {/* Clean WhatsApp Web Multi-Device Graphic */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
          className="relative flex items-center justify-center py-2"
        >
          <div className="w-[260px] h-[146px] relative flex items-center justify-center">
            {/* Laptop Frame */}
            <div className="w-[206px] h-[126px] bg-white dark:bg-[#111b21] rounded-t-xl border-[5px] border-b-0 border-[#d1d7db] dark:border-[#374248] shadow-sm flex flex-col overflow-hidden">
              <div className="h-5 bg-[#008069] dark:bg-[#202c33] flex items-center px-2.5 gap-1.5">
                <span className="w-2 h-2 rounded-full bg-white/80 dark:bg-[#00a884]" />
                <span className="h-1.5 w-12 rounded-full bg-white/40 dark:bg-white/20" />
              </div>
              <div className="flex-1 flex">
                <div className="w-16 border-r border-black/5 dark:border-white/5 p-1.5 space-y-1.5">
                  <div className="h-2.5 w-full rounded bg-[#f0f2f5] dark:bg-[#202c33]" />
                  <div className="h-2.5 w-4/5 rounded bg-[#f0f2f5] dark:bg-[#202c33]" />
                  <div className="h-2.5 w-full rounded bg-[#f0f2f5] dark:bg-[#202c33]" />
                </div>
                <div className="flex-1 bg-[#efeae2] dark:bg-[#0b141a] p-2 flex flex-col justify-end gap-1.5">
                  <div className="h-2.5 w-20 rounded-md bg-white dark:bg-[#202c33]" />
                  <div className="h-2.5 w-16 rounded-md bg-[#d9fdd3] dark:bg-[#005c4b] self-end" />
                  <div className="h-2.5 w-24 rounded-md bg-white dark:bg-[#202c33]" />
                </div>
              </div>
            </div>
            {/* Laptop Base */}
            <div className="absolute bottom-2 w-[238px] h-2.5 bg-[#d1d7db] dark:bg-[#374248] rounded-b-lg shadow-sm" />

            {/* Phone Overlay */}
            <div className="absolute bottom-1 right-2 w-[56px] h-[98px] bg-[#111b21] dark:bg-[#0b141a] rounded-xl border-[3px] border-[#d1d7db] dark:border-[#374248] shadow-lg p-1 flex flex-col overflow-hidden">
              <div className="w-5 h-1 bg-white/25 rounded-full mx-auto mb-1" />
              <div className="flex-1 bg-[#efeae2] dark:bg-[#111b21] rounded-md p-1 flex flex-col justify-end gap-1">
                <div className="w-7 h-1.5 bg-white dark:bg-[#202c33] rounded-sm" />
                <div className="w-6 h-1.5 bg-[#d9fdd3] dark:bg-[#005c4b] rounded-sm self-end" />
              </div>
            </div>
          </div>
        </motion.div>

        <div className="space-y-3">
          <h1 className="text-[32px] font-light text-[#41525d] dark:text-[#e9edef] tracking-tight leading-tight">
            Sandesh Web
          </h1>
          <p className="text-[14px] text-[#667781] dark:text-[#8696a0] leading-relaxed max-w-[440px] mx-auto">
            Send and receive messages without keeping your phone online.
            <br className="hidden sm:inline" /> Use Sandesh seamlessly across your devices at the same time.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onQuickAction('new-chat')}
            className="min-h-[42px] px-6 py-2.5 rounded-full bg-[#008069] hover:bg-[#017561] dark:bg-[#00a884] dark:hover:bg-[#06cf9c] text-white dark:text-[#111b21] text-sm font-semibold transition-colors shadow-xs cursor-pointer flex items-center gap-2"
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Start a new chat</span>
          </button>

          <button
            type="button"
            onClick={() => onQuickAction('new-group')}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-white dark:bg-[#111b21] border border-black/10 dark:border-white/10 hover:border-[#00a884] text-[#111b21] dark:text-[#e9edef] text-sm font-medium transition-colors cursor-pointer flex items-center gap-2"
          >
            <Users className="w-4 h-4 text-[#00a884]" />
            <span>New group</span>
          </button>

          <button
            type="button"
            onClick={() => (overview.aiChatId ? onSelectChat(overview.aiChatId) : onQuickAction('open-ai'))}
            className="min-h-[42px] px-5 py-2.5 rounded-full bg-white dark:bg-[#111b21] border border-black/10 dark:border-white/10 hover:border-[#00a884] text-[#008069] dark:text-[#00a884] text-sm font-medium transition-colors cursor-pointer flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Ask Sandesh AI</span>
          </button>
        </div>
      </div>

      {/* Bottom Encrypted Note */}
      <div className="pt-6 flex items-center justify-center gap-1.5 text-[#8696a0] dark:text-[#667781] text-[13px]">
        <Lock className="w-3.5 h-3.5" />
        <span>Your personal messages are end-to-end encrypted</span>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
