import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, storage } from '../firebase';
import { 
  collection, 
  query, 
  onSnapshot, 
  orderBy, 
  addDoc,
  setDoc,
  serverTimestamp,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  where,
  FieldValue,
  increment,
  arrayUnion,
  arrayRemove,
  limitToLast
} from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { handleFirestoreError, OperationType } from '../services/firestore';
import { Message, UserProfile, Chat } from '../types';
import { Send, Plus, Smile, MoreVertical, Search, Phone, Video, CheckCheck, FileIcon, X, Loader2, Image as ImageIcon, Mic, Paperclip, Camera, ChevronDown, Lock, ArrowLeft, Trash2, Star, Pin, PinOff, Share2, Check, Pencil, Download, Eye, Info, Maximize2, Film, Play, Pause, Clock, Sparkles, BarChart3 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, isToday, isYesterday } from 'date-fns';
import { cn } from '../lib/utils';
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { getGeminiResponse } from '../services/geminiService';
import { SANDESH_AI_BOT_ID } from '../constants';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatDetailsDrawer } from './ChatDetailsDrawer';
import { MediaLightbox, getMediaKind, useChatMedia } from './ChatMediaSection';
import { useTheme } from '../context/ThemeContext';
import { WALLPAPER_PRESETS } from './SettingsSubviews';

interface ChatAreaProps {
  chatId: string;
  onBack?: () => void;
  onStartCall?: (targetUsers: UserProfile[], type: 'voice' | 'video') => void;
}

type OptimisticMessage = Message & { isOptimistic?: boolean };

export const ChatArea: React.FC<ChatAreaProps> = ({ chatId, onBack, onStartCall }) => {
  const { profile } = useAuth();
  const { theme } = useTheme();
  const [messages, setMessages] = useState<Message[]>([]);
  const [optimisticMessages, setOptimisticMessages] = useState<OptimisticMessage[]>([]);
  const [partners, setPartners] = useState<UserProfile[]>([]);
  const [chat, setChat] = useState<Chat | null>(null);
  const [input, setInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewType, setPreviewType] = useState<'image' | 'video' | 'file' | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyingToMessage, setReplyingToMessage] = useState<Message | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showChatDetails, setShowChatDetails] = useState(false);
  const [openInviteOnDetails, setOpenInviteOnDetails] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const isSelectionMode = selectedMessageIds.length > 0;
  const [infoMessage, setInfoMessage] = useState<Message | null>(null);
  const [editInput, setEditInput] = useState('');
  const [deletingMessage, setDeletingMessage] = useState<Message | null>(null);
  const [messagesLimit, setMessagesLimit] = useState(30);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [showDeleteChatModal, setShowDeleteChatModal] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [showLeaveGroupModal, setShowLeaveGroupModal] = useState(false);
  const [isDeletingChat, setIsDeletingChat] = useState(false);
  const [lightboxMediaId, setLightboxMediaId] = useState<string | null>(null);
  const [activeReactionMessageId, setActiveReactionMessageId] = useState<string | null>(null);
  const [reactionEmojiPickerMessageId, setReactionEmojiPickerMessageId] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showE2EEModal, setShowE2EEModal] = useState(false);
  const [isRecordingAudio, setIsRecordingAudio] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const previousMessageCountRef = useRef(0);
  const { mediaItems: chatMediaItems } = useChatMedia(chatId, profile?.uid);

  const [wallpaper, setWallpaper] = useState<string>(() => {
    return localStorage.getItem('sandesh_chat_wallpaper') || 'classic-doodle';
  });

  useEffect(() => {
    const handleWallpaperChange = () => {
      setWallpaper(localStorage.getItem('sandesh_chat_wallpaper') || 'classic-doodle');
    };
    window.addEventListener('storage', handleWallpaperChange);
    window.addEventListener('wallpaper-changed', handleWallpaperChange as EventListener);
    return () => {
      window.removeEventListener('storage', handleWallpaperChange);
      window.removeEventListener('wallpaper-changed', handleWallpaperChange as EventListener);
    };
  }, []);

  const currentPreset = WALLPAPER_PRESETS.find(p => p.id === wallpaper) || WALLPAPER_PRESETS[0];
  const activeBgColor = theme === 'dark' ? currentPreset.darkBg : currentPreset.lightBg;

  const [showPollModal, setShowPollModal] = useState(false);

  const handleCreatePoll = async (question: string, rawOptions: string[]) => {
    if (!profile) return;
    const now = Date.now();
    const options = rawOptions.map((text, idx) => ({
      id: `opt_${now}_${idx}`,
      text,
      votes: []
    }));

    await addDoc(collection(db, 'chats', chatId, 'messages'), {
      senderId: profile.uid,
      text: question,
      timestamp: now,
      type: 'text',
      readBy: [profile.uid],
      poll: { question, options },
    });

    await updateDoc(doc(db, 'chats', chatId), {
      lastMessage: `📊 Poll: ${question}`,
      lastMessageAt: now,
      lastSenderId: profile.uid,
    });
  };

  const handleVotePoll = async (messageId: string, optionId: string) => {
    if (!profile) return;
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      const msgDoc = await getDoc(msgRef);
      if (!msgDoc.exists()) return;
      const data = msgDoc.data() as Message;
      if (!data.poll) return;

      const userId = profile.uid;
      const updatedOptions = data.poll.options.map(opt => {
        const hasVotedThis = opt.votes.includes(userId);
        if (opt.id === optionId) {
          return {
            ...opt,
            votes: hasVotedThis ? opt.votes.filter(id => id !== userId) : [...opt.votes, userId]
          };
        } else {
          return {
            ...opt,
            votes: opt.votes.filter(id => id !== userId)
          };
        }
      });

      await updateDoc(msgRef, {
        poll: {
          ...data.poll,
          options: updatedOptions
        }
      });
    } catch (error) {
      console.error('Error voting on poll:', error);
    }
  };

  const handleTogglePin = async (messageId: string, currentIsPinned?: boolean) => {
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      await updateDoc(msgRef, {
        isPinned: !currentIsPinned
      });
    } catch (error) {
      console.error('Error toggling pin:', error);
    }
  };

  const isBotChat = Boolean(
    chat?.participants?.includes(SANDESH_AI_BOT_ID) ||
      partners.some((p) => p.isBot || p.uid === SANDESH_AI_BOT_ID),
  );

  const jumpToMessage = (targetId: string) => {
    const targetEl = document.getElementById(`msg-${targetId}`);
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMessageId(targetId);
    if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedMessageId((prev) => (prev === targetId ? null : prev));
    }, 1600);
  };

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) clearTimeout(highlightTimeoutRef.current);
    };
  }, []);

  const allMessages = useMemo<OptimisticMessage[]>(() => {
    if (optimisticMessages.length === 0) return messages;
    const confirmedIds = new Set(messages.map((m) => m.id));
    const pending = optimisticMessages.filter((m) => !confirmedIds.has(m.id));
    return pending.length > 0 ? [...messages, ...pending] : messages;
  }, [messages, optimisticMessages]);
  
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showSearch) {
          setShowSearch(false);
          setSearchQuery('');
        }
        setActiveReactionMessageId(null);
        setReactionEmojiPickerMessageId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showSearch]);

  useEffect(() => {
    if (!activeReactionMessageId) return;
    const handlePointerDownOutside = () => {
      setActiveReactionMessageId(null);
    };
    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => document.removeEventListener('pointerdown', handlePointerDownOutside);
  }, [activeReactionMessageId]);

  useEffect(() => {
    setActiveReactionMessageId(null);
    setReactionEmojiPickerMessageId(null);
    setOptimisticMessages([]);
    setInput('');
    if (composerRef.current) {
      composerRef.current.style.height = 'auto';
    }
  }, [chatId]);

  const typingPartnerIds = typingUsers.filter(uid => uid !== profile?.uid);
  const isAnyPartnerTyping = typingPartnerIds.length > 0;

  const typingStatusText = useMemo(() => {
    if (!isAnyPartnerTyping) return null;
    if (chat?.type === 'group' || chat?.type === 'community') {
      const names = typingPartnerIds.map(uid => {
        if (uid === SANDESH_AI_BOT_ID) return 'Sandesh AI';
        const partner = partners.find(p => p.uid === uid);
        return partner?.displayName ? partner.displayName.split(' ')[0] : 'Someone';
      });
      if (names.length === 1) {
        return `${names[0]} is typing...`;
      } else if (names.length === 2) {
        return `${names[0]} and ${names[1]} are typing...`;
      } else {
        return `${names[0]} and ${names.length - 1} others are typing...`;
      }
    }
    return 'typing...';
  }, [isAnyPartnerTyping, chat?.type, typingPartnerIds, partners]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    messagesEndRef.current?.scrollIntoView({ behavior });
  };

  useEffect(() => {
    const currentCount = allMessages.length;
    const prevCount = previousMessageCountRef.current;
    
    if (currentCount <= 1 || prevCount === 0) {
      scrollToBottom('auto');
    } else if (!isScrolledUp) {
      scrollToBottom('smooth');
    }
    previousMessageCountRef.current = currentCount;
  }, [allMessages.length, typingUsers.length, isScrolledUp]);

  useEffect(() => {
    if (!profile) return;

    // Reset unread count for me
    const resetUnread = async () => {
      try {
        await updateDoc(doc(db, 'chats', chatId), {
          [`unreadCount.${profile.uid}`]: 0
        });
      } catch (e) {
        console.error('Error resetting unread:', e);
      }
    };
    resetUnread();

    // Listen to chat info and partners (chunked by 30 to stay within Firestore 'in' limit)
    let unsubscribePartnerChunks: (() => void)[] = [];

    const unsubscribeChat = onSnapshot(doc(db, 'chats', chatId), (chatSnap) => {
      if (chatSnap.exists()) {
        const data = chatSnap.data() as Chat;
        setChat({ id: chatSnap.id, ...data });
        const otherIds = data.participants.filter((p: string) => p !== profile?.uid);
        setTypingUsers(data.typing || []);

        unsubscribePartnerChunks.forEach((unsub) => unsub());
        unsubscribePartnerChunks = [];

        if (otherIds.length > 0) {
          const chunks: string[][] = [];
          for (let i = 0; i < otherIds.length; i += 30) {
            chunks.push(otherIds.slice(i, i + 30));
          }
          const chunkResults: Record<number, UserProfile[]> = {};
          unsubscribePartnerChunks = chunks.map((chunk, idx) => {
            const partnersQuery = query(collection(db, 'users'), where('uid', 'in', chunk));
            return onSnapshot(partnersQuery, (usersSnap) => {
              chunkResults[idx] = usersSnap.docs.map(d => d.data() as UserProfile);
              const merged = Object.values(chunkResults).flat();
              const uniqueByUid = Array.from(new Map(merged.map(u => [u.uid, u])).values());
              setPartners(uniqueByUid);
            }, (error) => {
              handleFirestoreError(error, OperationType.GET, `users/partners`);
            });
          });
        } else {
          setPartners([]);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `chats/${chatId}`);
    });

    return () => {
      unsubscribeChat();
      unsubscribePartnerChunks.forEach((unsub) => unsub());
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (profile?.uid) {
        updateDoc(doc(db, 'chats', chatId), {
          typing: arrayRemove(profile.uid)
        }).catch(() => {});
      }
    };
  }, [chatId, profile]);

  useEffect(() => {
    const handleVisibilityOrUnload = () => {
      if ((document.hidden || !document.hasFocus()) && profile?.uid && isTyping) {
        setIsTyping(false);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        updateDoc(doc(db, 'chats', chatId), {
          typing: arrayRemove(profile.uid)
        }).catch(() => {});
      }
    };
    window.addEventListener('beforeunload', handleVisibilityOrUnload);
    document.addEventListener('visibilitychange', handleVisibilityOrUnload);
    return () => {
      window.removeEventListener('beforeunload', handleVisibilityOrUnload);
      document.removeEventListener('visibilitychange', handleVisibilityOrUnload);
    };
  }, [chatId, profile, isTyping]);

  useEffect(() => {
    if (!profile) return;

    // Listen to messages
    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('timestamp', 'asc'),
      limitToLast(messagesLimit)
    );

    const unsubscribeMessages = onSnapshot(q, (snapshot) => {
      if (!profile) return;
      setHasMoreMessages(snapshot.docs.length >= messagesLimit);
      const msgs = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as Message))
        .filter(m => !m.deletedFor?.includes(profile.uid));
      setMessages(msgs);
      const confirmedIds = new Set(msgs.map(m => m.id));
      setOptimisticMessages(prev => (prev.length > 0 ? prev.filter(m => !confirmedIds.has(m.id)) : prev));

      // Mark unread messages as read
      if (profile && snapshot.docs.length > 0) {
        const unreadDocs = snapshot.docs.filter(d => {
          const data = d.data() as Message;
          return !data.readBy?.includes(profile.uid);
        });

        if (unreadDocs.length > 0) {
          // Zero out unread count for current user
          updateDoc(doc(db, 'chats', chatId), {
            [`unreadCount.${profile.uid}`]: 0
          }).catch(console.error);

          const isPrivateChat = chat?.type === 'private';
          const shouldMarkReadReceipt = !isPrivateChat || profile?.privacySettings?.readReceipts !== false;

          if (shouldMarkReadReceipt) {
            const markAsRead = async () => {
              for (const d of unreadDocs) {
                try {
                  await updateDoc(d.ref, {
                    readBy: arrayUnion(profile.uid)
                  });
                } catch (e) {
                  console.error("Error marking message as read:", e);
                  break;
                }
              }
            };
            markAsRead();
          }
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `chats/${chatId}/messages`);
    });

    return () => {
      unsubscribeMessages();
    };
  }, [chatId, profile, messagesLimit, chat?.type]);

  const addReaction = async (messageId: string, emoji: string) => {
    if (!profile) return;
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      const msgDoc = await getDoc(msgRef);
      if (msgDoc.exists()) {
        const reactions = msgDoc.data().reactions || {};
        const currentEmojiUsers = reactions[emoji] || [];
        
        let newEmojiUsers;
        if (currentEmojiUsers.includes(profile.uid)) {
          newEmojiUsers = currentEmojiUsers.filter(id => id !== profile.uid);
        } else {
          newEmojiUsers = [...currentEmojiUsers, profile.uid];
        }

        const newReactions = { ...reactions };
        if (newEmojiUsers.length > 0) {
          newReactions[emoji] = newEmojiUsers;
        } else {
          delete newReactions[emoji];
        }

        await updateDoc(msgRef, { reactions: newReactions });
      }
    } catch (e) {
      console.error('Error adding reaction:', e);
    }
  };

  const updateTypingState = async (typing: boolean) => {
    if (!profile) return;
    try {
      const chatRef = doc(db, 'chats', chatId);
      // Use setDoc with merge to avoid getDoc if possible, but typing is an array so updateDoc is better with arrayUnion/arrayRemove
      if (typing) {
        await updateDoc(chatRef, {
          typing: arrayUnion(profile.uid)
        });
      } else {
        await updateDoc(chatRef, {
          typing: arrayRemove(profile.uid)
        });
      }
    } catch (e) {
      console.error('Error updating typing state:', e);
    }
  };

  const syncComposerHeight = (el?: HTMLTextAreaElement | null) => {
    const target = el || composerRef.current;
    if (!target) return;
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 128)}px`;
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = e.target.value;
    setInput(nextValue);
    syncComposerHeight(e.target);

    if (nextValue.trim().length > 0) {
      if (!isTyping) {
        setIsTyping(true);
        updateTypingState(true);
      }
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        updateTypingState(false);
      }, 1800);
    } else if (isTyping) {
      setIsTyping(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      updateTypingState(false);
    }
  };

  const handleSend = async (
    e?: React.FormEvent,
    mediaData?: { url: string; type: 'image' | 'video' | 'audio' | 'file'; name: string; duration?: number },
    imageBase64?: string,
    overrideText?: string,
  ) => {
    e?.preventDefault();
    if (!profile) return;
    const rawText = typeof overrideText === 'string' ? overrideText : input;
    const trimmedText = rawText.trim();
    if (!trimmedText && !mediaData) return;

    const text = rawText;
    const currentReply = replyingToMessage;
    if (typeof overrideText !== 'string') {
      setInput('');
      if (composerRef.current) {
        composerRef.current.style.height = 'auto';
      }
    }
    setReplyingToMessage(null);
    setShowEmojiPicker(false);
    setIsTyping(false);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    updateTypingState(false);

    const msgRef = doc(collection(db, 'chats', chatId, 'messages'));
    const now = Date.now();
    const displayText = mediaData
      ? mediaData.type === 'image'
        ? '📷 Image'
        : mediaData.type === 'video'
          ? '🎥 Video'
          : mediaData.type === 'audio'
            ? '🎤 Voice message'
            : `📄 ${mediaData.name}`
      : text;

    const messageData: any = {
      senderId: profile.uid,
      text: displayText,
      timestamp: now,
      type: mediaData ? mediaData.type : 'text',
      readBy: [],
    };

    if (currentReply) {
      messageData.replyTo = {
        id: currentReply.id,
        text: currentReply.text,
        type: currentReply.type,
        senderId: currentReply.senderId,
        senderName:
          currentReply.senderId === profile.uid
            ? 'You'
            : partners.find(p => p.uid === currentReply.senderId)?.displayName || 'Someone',
        mediaUrl: currentReply.mediaUrl,
      };
    }

    if (mediaData?.url) messageData.mediaUrl = mediaData.url;
    if (mediaData?.name) messageData.fileName = mediaData.name;
    if (typeof mediaData?.duration === 'number') messageData.duration = mediaData.duration;

    // Render optimistic bubble immediately for 0ms perceived latency
    const optimisticMsg: OptimisticMessage = {
      id: msgRef.id,
      ...messageData,
      isOptimistic: true,
    };
    setOptimisticMessages(prev => [...prev, optimisticMsg]);
    setIsScrolledUp(false);
    requestAnimationFrame(() => scrollToBottom('smooth'));

    try {
      let participants = chat?.participants;
      if (!participants || participants.length === 0) {
        const chatDoc = await getDoc(doc(db, 'chats', chatId));
        participants = chatDoc.data()?.participants || [];
      }

      const unreadUpdates: Record<string, any> = {};
      participants.forEach((p: string) => {
        if (p !== profile.uid) {
          unreadUpdates[`unreadCount.${p}`] = increment(1);
        }
      });

      const chatSummaryText = mediaData
        ? mediaData.type === 'image'
          ? 'Image'
          : mediaData.type === 'video'
            ? 'Video'
            : mediaData.type === 'audio'
              ? 'Voice message'
              : mediaData.name
        : text;

      await Promise.all([
        setDoc(msgRef, messageData),
        updateDoc(doc(db, 'chats', chatId), {
          lastMessage: chatSummaryText,
          lastMessageAt: now,
          lastSenderId: profile.uid,
          ...unreadUpdates,
        }),
      ]);

      // Check if we need a bot response
      const isBotChat = Boolean(
        participants.includes(SANDESH_AI_BOT_ID) ||
          partners.some(p => p.isBot || p.uid === SANDESH_AI_BOT_ID),
      );
      const botUser: UserProfile =
        partners.find(p => p.isBot || p.uid === SANDESH_AI_BOT_ID) || {
          uid: SANDESH_AI_BOT_ID,
          displayName: 'Sandesh AI',
          photoURL:
            'https://img.freepik.com/free-vector/ai-technology-brain-background-digital-transformation-concept_53876-112222.jpg',
          status: 'AI Assistant',
          isOnline: true,
          isBot: true,
          email: 'ai@sandesh.chat',
        };

      if (isBotChat && (!mediaData || mediaData.type === 'image')) {
        respondWithAI(text, botUser, imageBase64);
      }
    } catch (error) {
      setOptimisticMessages(prev => prev.filter(m => m.id !== msgRef.id));
      if (!mediaData) {
        setInput(prev => prev || text);
      }
      handleFirestoreError(error, OperationType.WRITE, `chats/${chatId}/messages`);
    }
  };

  const respondWithAI = async (text: string, botUser: UserProfile, imageBase64?: string) => {
    const chatRef = doc(db, 'chats', chatId);

    // Show bot typing indicator immediately without blocking the AI request
    updateDoc(chatRef, {
      typing: arrayUnion(botUser.uid),
    }).catch(e => console.warn('Typing indicator update error:', e));

    try {
      // Build clean context history (last 12 turns), avoiding duplicate latest user turn
      const rawFiltered = messages
        .filter(m => !m.isDeleted && m.text && m.text.trim().length > 0)
        .slice(-12);

      const firstUserIndex = rawFiltered.findIndex(m => m.senderId !== botUser.uid);
      const validHistorySlice = firstUserIndex >= 0 ? rawFiltered.slice(firstUserIndex) : [];

      let chatHistory = validHistorySlice.map(m => ({
        role: m.senderId === botUser.uid ? ('model' as const) : ('user' as const),
        parts: [{ text: m.text }],
      }));

      const trimmedPrompt = (text || '').trim();
      const lastTurn = chatHistory[chatHistory.length - 1];
      if (lastTurn && lastTurn.role === 'user' && lastTurn.parts[0]?.text?.trim() === trimmedPrompt) {
        chatHistory = chatHistory.slice(0, -1);
      }

      const aiResponse = await getGeminiResponse(text || 'Look at this image', chatHistory, imageBase64);

      const botMsgRef = doc(collection(db, 'chats', chatId, 'messages'));
      const now = Date.now();
      const botMessageData = {
        senderId: botUser.uid,
        text: aiResponse,
        timestamp: now,
        type: 'text',
        readBy: [botUser.uid],
      };

      const unreadUpdate: Record<string, any> = {};
      if (profile) {
        unreadUpdate[`unreadCount.${profile.uid}`] = increment(1);
      }

      await Promise.all([
        setDoc(botMsgRef, botMessageData),
        updateDoc(chatRef, {
          lastMessage: aiResponse,
          lastMessageAt: now,
          lastSenderId: botUser.uid,
          ...unreadUpdate,
        }).catch(e => console.warn('Chat update after AI response error:', e)),
      ]);
    } catch (error) {
      console.error('Error getting AI response:', error);
    } finally {
      try {
        await updateDoc(chatRef, {
          typing: arrayRemove(botUser.uid),
        });
      } catch (e) {
        console.error('Error removing typing indicator:', e);
      }
    }
  };

  useEffect(() => {
    if (!profile || !chat || !isBotChat) return;
    const pendingPrompt = sessionStorage.getItem('sandesh_pending_ai_prompt');
    if (pendingPrompt && pendingPrompt.trim()) {
      sessionStorage.removeItem('sandesh_pending_ai_prompt');
      handleSend(undefined, undefined, undefined, pendingPrompt.trim());
    }
  }, [chatId, profile?.uid, chat?.id, isBotChat]);

  const clearPendingMedia = () => {
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setPreviewUrl(null);
    setPreviewType(null);
    setPendingFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    setPendingFile(file);
    if (file.type.startsWith('image/')) {
      setPreviewType('image');
      const reader = new FileReader();
      reader.onload = (event) => {
        setPreviewUrl(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else if (file.type.startsWith('video/')) {
      setPreviewType('video');
      setPreviewUrl(URL.createObjectURL(file));
    } else {
      setPreviewType('file');
      setPreviewUrl('file'); // Marker for non-media files
    }
  };

  const handleUploadAndSend = async () => {
    if (!pendingFile) return;

    setUploading(true);
    setUploadProgress(0);

    const file = pendingFile;
    const storageRef = ref(storage, `chats/${chatId}/${Date.now()}_${file.name}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on('state_changed', 
      (snapshot) => {
        const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
        setUploadProgress(progress);
      }, 
      (error) => {
        console.error("Upload error:", error);
        setUploading(false);
        clearPendingMedia();
      }, 
      async () => {
        const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
        const type: 'image' | 'video' | 'file' = file.type.startsWith('image/')
          ? 'image'
          : file.type.startsWith('video/')
            ? 'video'
            : 'file';
        
        let imageBase64: string | undefined;
        if (type === 'image' && previewUrl && previewUrl !== 'file') {
          imageBase64 = previewUrl;
        }
        
        await handleSend(undefined, { url: downloadURL, type, name: file.name }, imageBase64);
        setUploading(false);
        clearPendingMedia();
      }
    );
  };

  const onEmojiClick = (emojiData: any) => {
    setInput(prev => prev + emojiData.emoji);
    setShowEmojiPicker(false);
    requestAnimationFrame(() => {
      syncComposerHeight();
      composerRef.current?.focus();
    });
  };

  const startCamera = async () => {
    setCameraError(null);
    setShowCamera(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('MEDIA_NOT_SUPPORTED');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user' }, 
        audio: false 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err: any) {
      console.error("Camera error:", err);
      setShowCamera(false);
      const isSecure = window.isSecureContext;
      const errorName = err.name || 'Error';
      const errorMsg = err.message || String(err);
      
      if (errorMsg === 'MEDIA_NOT_SUPPORTED') {
        setCameraError("Camera access is not supported in this browser context.");
      } else if (!isSecure) {
        setCameraError("Camera access requires a secure HTTPS connection.");
      } else if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError' || errorMsg.includes('Permission denied')) {
        setCameraError("Camera permission denied. Allow camera access in your browser site settings and try again.");
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        setCameraError("No camera device detected.");
      } else {
        setCameraError(`Could not access camera (${errorName}).`);
      }
    }
  };

  const stopCamera = () => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
    }
    setShowCamera(false);
  };

  const capturePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const context = canvasRef.current.getContext('2d');
      if (context) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        context.drawImage(videoRef.current, 0, 0);
        canvasRef.current.toBlob(async (blob) => {
          if (blob) {
            const file = new File([blob], `camera_${Date.now()}.jpg`, { type: 'image/jpeg' });
            setPendingFile(file);
            setPreviewType('image');
            setPreviewUrl(URL.createObjectURL(blob));
            stopCamera();
          }
        }, 'image/jpeg');
      }
    }
  };

  const cleanupVoiceRecording = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
    mediaRecorderRef.current = null;
    audioChunksRef.current = [];
    setIsRecordingAudio(false);
    setRecordingSeconds(0);
  };

  useEffect(() => {
    return () => {
      cleanupVoiceRecording();
    };
  }, [chatId]);

  const startVoiceRecording = async () => {
    setCameraError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setCameraError("Microphone recording is not supported in this browser.");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecordingAudio(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setCameraError("Microphone permission denied. Allow microphone access in browser settings to send voice messages.");
    }
  };

  const stopAndSendVoiceRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') {
      cleanupVoiceRecording();
      return;
    }
    const finalDuration = Math.max(recordingSeconds, 1);
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    recorder.onstop = async () => {
      recorder.stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
      cleanupVoiceRecording();
      if (blob.size === 0) return;

      setUploading(true);
      setUploadProgress(0);
      const fileName = `voice_${Date.now()}.webm`;
      const storageRef = ref(storage, `chats/${chatId}/${fileName}`);
      const uploadTask = uploadBytesResumable(storageRef, blob);
      uploadTask.on(
        'state_changed',
        (snap) => setUploadProgress((snap.bytesTransferred / snap.totalBytes) * 100),
        (err) => {
          console.error("Voice upload error:", err);
          setUploading(false);
          setCameraError("Failed to upload voice note.");
        },
        async () => {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          await handleSend(undefined, { url, type: 'audio', name: fileName, duration: finalDuration });
          setUploading(false);
        },
      );
    };
    recorder.stop();
  };

  const handleDeleteMessage = async (messageId: string, mode: 'me' | 'everyone') => {
    if (!profile) return;
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      const msgDoc = await getDoc(msgRef);
      if (!msgDoc.exists()) return;
      
      const msgData = msgDoc.data() as Message;
      
      if (mode === 'everyone') {
        if (msgData.senderId !== profile.uid) return;

        await updateDoc(msgRef, { 
          isDeleted: true,
          text: 'This message was deleted',
          mediaUrl: null,
          fileName: null,
          reactions: {}
        });

        // Update chat lastMessage if this was the last message
        const chatRef = doc(db, 'chats', chatId);
        const chatDoc = await getDoc(chatRef);
        if (chatDoc.exists() && chatDoc.data().lastMessageAt === msgData.timestamp) {
          await updateDoc(chatRef, {
            lastMessage: 'This message was deleted'
          });
        }
      } else {
        // Delete for me
        await updateDoc(msgRef, {
          deletedFor: arrayUnion(profile.uid)
        });
      }
      setDeletingMessage(null);
    } catch (e) {
      console.error('Error deleting message:', e);
    }
  };

  const handleEditMessage = async (messageId: string, newText: string) => {
    if (!profile || !newText.trim()) return;
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      await updateDoc(msgRef, { 
        text: newText,
        isEdited: true,
        updatedAt: Date.now()
      });
      
      setEditingMessageId(null);
      setEditInput('');

      // Update chat lastMessage if last
      const chatRef = doc(db, 'chats', chatId);
      const chatDoc = await getDoc(chatRef);
      if (chatDoc.exists()) {
        const chatData = chatDoc.data();
        const msgDoc = await getDoc(msgRef);
        if (chatData.lastMessageAt === msgDoc.data()?.timestamp) {
          await updateDoc(chatRef, { lastMessage: newText });
        }
      }
    } catch (e) {
      console.error('Error editing message:', e);
    }
  };

  const toggleStarMessage = async (messageId: string, isStarred: boolean) => {
    if (!profile) return;
    try {
      const msgRef = doc(db, 'chats', chatId, 'messages', messageId);
      if (isStarred) {
        await updateDoc(msgRef, {
          starredBy: messages.find(m => m.id === messageId)?.starredBy?.filter(id => id !== profile.uid) || []
        });
      } else {
        await updateDoc(msgRef, {
          starredBy: arrayUnion(profile.uid)
        });
      }
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, `chats/${chatId}/messages/${messageId}`);
    }
  };

  const [showForwardModal, setShowForwardModal] = useState(false);

  const forwardMessages = async (targetChatId: string) => {
    try {
      const msgsToForward = isSelectionMode 
        ? messages.filter(m => selectedMessageIds.includes(m.id)).sort((a, b) => a.timestamp - b.timestamp)
        : messages.filter(m => selectedMessageIds.includes(m.id));

      if (msgsToForward.length === 0) return;

      const chatDoc = await getDoc(doc(db, 'chats', targetChatId));
      if (!chatDoc.exists()) return;
      
      const participants = chatDoc.data().participants || [];
      const unreadUpdates: Record<string, any> = {};
      participants.forEach((p: string) => {
        if (p !== profile?.uid) {
          unreadUpdates[`unreadCount.${p}`] = increment(msgsToForward.length);
        }
      });

      let lastMsgText = '';
      for (const msg of msgsToForward) {
        const forwardData = {
          senderId: profile!.uid,
          text: msg.text,
          timestamp: Date.now(),
          type: msg.type,
          readBy: [],
          mediaUrl: msg.mediaUrl || null,
          fileName: msg.fileName || null,
          forwarded: true
        };

        await addDoc(collection(db, 'chats', targetChatId, 'messages'), forwardData);
        lastMsgText =
          msg.type === 'text'
            ? msg.text
            : msg.type === 'image'
              ? '📷 Image'
              : msg.type === 'video'
                ? '🎥 Video'
                : '📄 File';
      }

      await updateDoc(doc(db, 'chats', targetChatId), {
        lastMessage: lastMsgText,
        lastMessageAt: Date.now(),
        ...unreadUpdates
      });
      
      setSelectedMessageIds([]);
      setShowForwardModal(false);
    } catch (e) {
      console.error('Error forwarding messages:', e);
    }
  };

  const [isContact, setIsContact] = useState(false);
  const [showChatMenu, setShowChatMenu] = useState(false);

  useEffect(() => {
    if (!profile || partners.length !== 1) return;
    const partner = partners[0];
    const contactsRef = collection(db, 'users', profile.uid, 'contacts');
    const q = query(contactsRef, where('uid', '==', partner.uid));
    const unsubscribe = onSnapshot(q, (snap) => {
      setIsContact(!snap.empty);
    });
    return unsubscribe;
  }, [profile, partners]);

  const handleConfirmClearMessages = async () => {
    try {
      const msgs = await getDocs(collection(db, 'chats', chatId, 'messages'));
      const batch: Promise<any>[] = [];
      msgs.docs.forEach((d) => {
        batch.push(deleteDoc(d.ref));
      });
      await Promise.all(batch);
      await updateDoc(doc(db, 'chats', chatId), { lastMessage: '' });
      setShowClearModal(false);
      setShowChatMenu(false);
    } catch (e) {
      console.error('Error clearing messages:', e);
    }
  };

  const handleConfirmDeleteChat = async () => {
    setIsDeletingChat(true);
    try {
      if (partners[0]?.uid === SANDESH_AI_BOT_ID && profile) {
        localStorage.setItem(`sandesh_ai_deleted_${profile.uid}`, 'true');
      }
      await deleteDoc(doc(db, 'chats', chatId));
      setShowDeleteChatModal(false);
      setShowChatMenu(false);
      if (onBack) onBack();
    } catch (e) {
      console.error('Error deleting chat:', e);
    } finally {
      setIsDeletingChat(false);
    }
  };

  const handleToggleMute = async () => {
    if (!profile || !chat) return;
    try {
      const isMuted = chat.mutedBy?.includes(profile.uid);
      await updateDoc(doc(db, 'chats', chatId), {
        mutedBy: isMuted ? arrayRemove(profile.uid) : arrayUnion(profile.uid)
      });
    } catch (e) {
      console.error('Error toggling mute:', e);
    }
  };

  const handleAddPartnerContact = async () => {
    if (partners.length !== 1 || !profile) return;
    try {
      const partner = partners[0];
      const contactsRef = collection(db, 'users', profile.uid, 'contacts');
      await addDoc(contactsRef, {
        firstName: partner.displayName.split(' ')[0],
        lastName: partner.displayName.split(' ').slice(1).join(' ') || '',
        phoneNumber: partner.phoneNumber || '',
        email: partner.email || '',
        photoURL: partner.photoURL || '',
        uid: partner.uid,
        createdAt: Date.now()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}/contacts`);
    }
  };

  const handleConfirmLeaveGroup = async () => {
    if (!chat || !profile) return;
    try {
      const now = Date.now();
      const newParticipants = chat.participants.filter(p => p !== profile.uid);
      const currentAdmins =
        chat.admins && chat.admins.length > 0
          ? chat.admins
          : chat.createdBy
            ? [chat.createdBy]
            : [];
      let nextAdmins = currentAdmins.filter(a => a !== profile.uid);
      if (newParticipants.length > 0 && nextAdmins.length === 0) {
        nextAdmins = [newParticipants[0]];
      }
      const leaveNotice = `${profile.displayName} left`;

      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        senderId: profile.uid,
        text: leaveNotice,
        timestamp: now,
        type: 'system',
        readBy: [profile.uid],
      }).catch(() => {});

      await updateDoc(doc(db, 'chats', chatId), {
        participants: newParticipants,
        admins: nextAdmins,
        lastMessage: leaveNotice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      setShowLeaveGroupModal(false);
      setShowChatDetails(false);
      if (onBack) onBack();
    } catch (e) {
      console.error('Error leaving group:', e);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    const scrollBottom = scrollHeight - scrollTop - clientHeight;
    setIsScrolledUp(scrollBottom > 300);

    if (scrollTop < 100 && hasMoreMessages) {
      setMessagesLimit(prev => prev + 30);
    }
  };

  const filteredMessages = allMessages.filter(m => 
    m.text.toLowerCase().includes(searchQuery.toLowerCase()) || 
    (m.fileName && m.fileName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const isChatMuted = Boolean(profile?.uid && chat?.mutedBy?.includes(profile.uid));
  const activeLightboxIndex = lightboxMediaId
    ? chatMediaItems.findIndex((item) => item.id === lightboxMediaId)
    : -1;

  const resolveSenderName = (senderId: string) => {
    if (senderId === profile?.uid) return profile.displayName || 'You';
    const match = partners.find((p) => p.uid === senderId);
    return match?.displayName || 'Participant';
  };

  const isGroupOrCommunity = chat?.type === 'group' || chat?.type === 'community';
  const groupAdmins =
    chat?.admins && chat.admins.length > 0
      ? chat.admins
      : chat?.createdBy
        ? [chat.createdBy]
        : [];
  const canManageGroupMembers = Boolean(
    isGroupOrCommunity && (!chat?.adminOnly || (profile?.uid && groupAdmins.includes(profile.uid)))
  );
  const partnerReadReceiptsEnabled = isGroupOrCommunity || partners[0]?.privacySettings?.readReceipts !== false;

  return (
    <div 
      className="flex-1 flex flex-row h-full text-[#111b21] dark:text-[#e9edef] relative overflow-hidden transition-colors"
      style={{ backgroundColor: activeBgColor }}
    >
      <div className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden">
      {/* Background Pattern Mask */}
      {currentPreset.id === 'classic-doodle' && (
        <div 
          className="absolute inset-0 opacity-[0.06] pointer-events-none bg-repeat"
          style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg width='100' height='20' viewBox='0 0 100 20' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M21.184 20c.357-.95.763-1.87 1.218-2.756C25.438 12.352 30.697 8.358 36.924 8c5.441-.309 10.51 2.223 13.916 6.368.513.626.973 1.298 1.378 2.008.357.626.666 1.282.924 1.956h2.261c-.244-.9-.553-1.785-.924-2.645-.589-1.37-1.332-2.673-2.228-3.877C48.06 6.643 41.341 3.513 34.025 3.992 27.604 4.415 21.849 8.163 18.232 13.56c-.6.897-1.127 1.849-1.576 2.84-.45-1.047-1.002-2.049-1.65-3.003C11.365 7.915 5.518 4.095-.889 3.553-2.155 3.447-3.41 3.5-4.633 3.69v2.102c.811-.122 1.637-.168 2.47-.134 5.385.222 10.329 2.651 13.725 6.668.563.667 1.054 1.391 1.464 2.156.402.75.748 1.536 1.034 2.348h2.094zM-.059 1.48C-1.531 1.636-2.986 1.89-4.414 2.247v2.164c1.196-.289 2.421-.5 3.663-.63 3.868-.405 7.747.039 11.233 1.296.88.318 1.733.702 2.553 1.134v-2.2c-.754-.378-1.534-.712-2.34-1-.8-.285-1.623-.535-2.46-.745C4.78 1.808 2.44 1.42.06 1.48H-.06z' fill='%238696a0' fill-opacity='1' fill-rule='evenodd'/%3E%3C/svg%3E")` }}
        ></div>
      )}
      {currentPreset.id === 'geometric-dots' && (
        <div 
          className="absolute inset-0 opacity-[0.08] pointer-events-none bg-repeat"
          style={{ backgroundImage: `radial-gradient(circle, #8696a0 1.5px, transparent 1.5px)`, backgroundSize: '24px 24px' }}
        ></div>
      )}

      {/* Header */}
      {isSelectionMode ? (
        <div className="h-[60px] sm:h-16 shrink-0 bg-[#f0f2f5] dark:bg-[#202c33] px-2 sm:px-4 flex items-center justify-between border-b border-gray-200 dark:border-white/5 z-10 shadow-sm transition-all animate-in slide-in-from-top-4 duration-200">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setSelectedMessageIds([])}
              className="p-1.5 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-colors shrink-0"
            >
              <X className="w-5 h-5 sm:w-6 sm:h-6 text-[#54656f] dark:text-[#aebac1]" />
            </button>
            <span className="font-semibold text-[#111b21] dark:text-[#e9edef] text-lg">
              {selectedMessageIds.length} selected
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowForwardModal(true)}
              className="p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-colors flex items-center justify-center text-[#54656f] dark:text-[#aebac1]"
              title="Forward selected"
            >
              <Share2 className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : (
      <div className="h-[60px] sm:h-16 shrink-0 bg-[#f0f2f5] dark:bg-[#202c33] px-2 sm:px-4 flex items-center justify-between gap-2 border-b border-gray-200 dark:border-white/5 z-10 shadow-sm transition-all group/header">
        <div className="flex items-center gap-1 sm:gap-2 min-w-0 flex-1 overflow-hidden">
          <button 
            onClick={onBack}
            className="md:hidden p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-colors shrink-0"
            aria-label="Back to chats"
          >
            <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6 text-[#54656f] dark:text-[#aebac1]" />
          </button>
          
          <div 
            onClick={() => {
              setShowChatDetails(true);
              setShowChatMenu(false);
            }}
            className="flex items-center gap-2 sm:gap-3 cursor-pointer min-w-0 overflow-hidden hover:opacity-80 active:opacity-60 transition-opacity"
          >
            <div className="relative shrink-0">
              <img 
                src={
                  isGroupOrCommunity
                    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(chat?.groupName || 'Group')}&background=00a884&color=fff`
                    : partners[0]?.photoURL || "https://ui-avatars.com/api/?name=Chat&background=00a884&color=fff"
                } 
                alt={isGroupOrCommunity ? (chat?.groupName || 'Group') : partners[0]?.displayName} 
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover shadow-sm border border-gray-200 dark:border-white/5" 
              />
              {!isGroupOrCommunity && partners[0]?.isOnline && (
                <div className={cn(
                  "absolute bottom-0 right-0 w-2.5 h-2.5 sm:w-3 sm:h-3 border-2 border-[#f0f2f5] dark:border-[#202c33] rounded-full ring-1 ring-white/20",
                  partners[0].presenceStatus === 'away' ? "bg-amber-500" : "bg-[#00a884]"
                )} />
              )}
            </div>
            <div className="flex flex-col min-w-0 overflow-hidden">
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-[#111b21] dark:text-[#e9edef] leading-tight text-[14px] sm:text-[16px] truncate transition-colors">
                  {isGroupOrCommunity ? (chat?.groupName || (chat?.type === 'community' ? 'Community' : 'Group')) : (partners[0]?.displayName || 'Unknown')}
                </h3>
                {partners[0]?.uid === SANDESH_AI_BOT_ID && (
                  <motion.button 
                    whileHover={{ scale: 1.1 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartCall?.(partners, 'voice');
                    }}
                    className="p-1 px-2 bg-[#00a884] text-white rounded-full flex items-center gap-1.5 shadow-sm hover:shadow-md transition-all ml-1 shrink-0"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    <span className="text-[10px] font-bold uppercase tracking-wider hidden sm:inline">Voice Chat</span>
                  </motion.button>
                )}
              </div>
              <p className={cn(
                "text-[10px] sm:text-[12.5px] truncate transition-colors font-medium h-4",
                isAnyPartnerTyping ? "text-[#00a884] font-semibold" :
                (chat?.type === 'private' && partners[0]?.isOnline) ?
                  (partners[0]?.presenceStatus === 'away' ? "text-amber-500" : "text-[#00a884]")
                : "text-[#667781] dark:text-[#8696a0]"
              )}>
                {isAnyPartnerTyping ? (
                  <span className="flex items-center gap-1.5 text-[#00a884]">
                    <span className="animate-pulse">{typingStatusText}</span>
                    <span className="inline-flex gap-0.5 items-center">
                      <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce [animation-delay:-0.3s]" />
                      <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce [animation-delay:-0.15s]" />
                      <span className="w-1 h-1 rounded-full bg-[#00a884] animate-bounce" />
                    </span>
                  </span>
                ) : isGroupOrCommunity ? (
                  partners.length > 0
                    ? `${partners.slice(0, 3).map(p => p.displayName.split(' ')[0]).join(', ')}${partners.length > 3 ? ` +${partners.length - 3}` : ''}, You`
                    : `${chat?.participants.length || 1} ${(chat?.participants.length || 1) === 1 ? 'member' : 'members'}`
                ) : (chat?.type === 'private' && partners[0]) ? (
                  partners[0].isOnline ? (
                    partners[0].presenceStatus === 'away' ? 'Away' : 'Online'
                  ) : partners[0].lastSeen ? (
                    isToday(partners[0].lastSeen) 
                      ? `last seen today at ${format(partners[0].lastSeen, 'p')}`
                      : isYesterday(partners[0].lastSeen)
                        ? `last seen yesterday at ${format(partners[0].lastSeen, 'p')}`
                        : `last seen ${format(partners[0].lastSeen, 'MM/dd/yy')}`
                  ) : 'Offline'
                ) : null}
              </p>
            </div>
          </div>
        </div>
        
        <div className="flex items-center gap-0.5 sm:gap-3 text-[#54656f] dark:text-[#aebac1] shrink-0">
          <div className="flex items-center gap-0.5 sm:gap-3">
            <button 
              onClick={() => partners.length > 0 && onStartCall?.(partners, 'video')}
              className="p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-all active:scale-90"
              aria-label="Video call"
            >
              <Video className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <button 
              onClick={() => partners.length > 0 && onStartCall?.(partners, 'voice')}
              className="p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-all active:scale-90"
              aria-label="Voice call"
            >
              <Phone className="w-5 h-5" />
            </button>
            <div className="w-[1px] h-6 bg-gray-300 dark:bg-white/10 mx-1 hidden sm:block" />
            <button 
              onClick={() => setShowSearch(true)}
              className={cn(
                "p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-all active:scale-90",
                showSearch && "text-[#00a884]"
              )}
              aria-label="Search messages"
            >
              <Search className="w-5 h-5" />
            </button>
          </div>
          <div className="relative">
            <button 
              onClick={() => setShowChatMenu(!showChatMenu)}
              className="p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full transition-all active:scale-90"
              aria-label="More options"
            >
              <MoreVertical className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            {showChatMenu && (
              <div className="absolute top-10 right-0 w-48 bg-white dark:bg-[#233138] rounded-xl shadow-2xl py-2 z-[100] border border-gray-100 dark:border-white/5 animate-in fade-in zoom-in duration-200">
                <button 
                  onClick={() => {
                    setShowClearModal(true);
                    setShowChatMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors"
                >
                  Clear messages
                </button>
                <button 
                  onClick={() => {
                    setShowDeleteChatModal(true);
                    setShowChatMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  Delete chat
                </button>
                {!isContact && partners.length === 1 && partners[0].uid !== profile?.uid && partners[0].uid !== SANDESH_AI_BOT_ID && (
                  <button 
                    onClick={async () => {
                      await handleAddPartnerContact();
                      setShowChatMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#00a884] font-bold hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors"
                  >
                    Add contact
                  </button>
                )}
                {canManageGroupMembers && (
                  <button
                    onClick={() => {
                      setOpenInviteOnDetails(true);
                      setShowChatDetails(true);
                      setShowChatMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-[#00a884] font-semibold hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors"
                  >
                    Add members
                  </button>
                )}
                {(chat?.type === 'group' || chat?.type === 'community') && chat.participants.includes(profile?.uid || '') && (
                  <button 
                    onClick={() => {
                      setShowLeaveGroupModal(true);
                      setShowChatMenu(false);
                    }}
                    className="w-full px-4 py-2.5 text-left text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  >
                    Leave group
                  </button>
                )}
                <button 
                  onClick={() => {
                    setShowChatDetails(true);
                    setShowChatMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors"
                >
                  {isGroupOrCommunity ? (chat?.type === 'community' ? 'Community info' : 'Group info') : 'Contact info'}
                </button>
                <button 
                  onClick={async () => {
                    await handleToggleMute();
                    setShowChatMenu(false);
                  }}
                  className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors"
                >
                  {isChatMuted ? 'Unmute notifications' : 'Mute notifications'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      <AnimatePresence>
        {showSearch && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="bg-[#f0f2f5] dark:bg-[#202c33] border-b border-gray-200 dark:border-white/5 overflow-hidden z-[20] shadow-md"
          >
            <div className="p-2 px-4 flex items-center gap-3">
              <div className="flex-1 bg-white dark:bg-[#111b21] rounded-lg flex items-center px-3 py-1.5 shadow-sm border border-gray-200 dark:border-[#222d34]">
                <Search className="w-4 h-4 text-gray-400 mr-2" />
                <input 
                  autoFocus
                  type="text" 
                  placeholder="Search messages..." 
                  className="bg-transparent flex-1 outline-none text-sm dark:text-white"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-400 font-medium whitespace-nowrap">
                      {filteredMessages.length} result{filteredMessages.length !== 1 ? 's' : ''}
                    </span>
                    <X 
                      className="w-4 h-4 text-gray-400 cursor-pointer hover:text-gray-600 transition-colors" 
                      onClick={() => setSearchQuery('')}
                    />
                  </div>
                )}
              </div>
              <button 
                onClick={() => {
                  setShowSearch(false);
                  setSearchQuery('');
                }}
                className="text-sm font-bold text-[#00a884] hover:opacity-80 active:scale-95 transition-all px-2"
              >
                Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Pinned Messages Banner */}
      {allMessages.some(m => m.isPinned && !m.isDeleted) && (
        <div 
          onClick={() => {
            const firstPinned = allMessages.find(m => m.isPinned && !m.isDeleted);
            if (firstPinned) jumpToMessage(firstPinned.id);
          }}
          className="bg-[#f0f2f5] dark:bg-[#202c33] border-b border-gray-200 dark:border-white/5 px-4 py-2 flex items-center gap-3 shrink-0 cursor-pointer hover:bg-gray-200/70 dark:hover:bg-[#2a3942] transition-colors z-20 shadow-sm"
        >
          <div className="w-7 h-7 rounded-full bg-[#00a884]/10 text-[#00a884] flex items-center justify-center shrink-0">
            <Pin className="w-4 h-4" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold text-[#00a884] uppercase tracking-wider leading-none mb-0.5">Pinned Message</p>
            <p className="text-[13px] text-[#111b21] dark:text-[#e9edef] truncate font-medium">
              {allMessages.find(m => m.isPinned && !m.isDeleted)?.poll ? `📊 Poll: ${allMessages.find(m => m.isPinned && !m.isDeleted)?.poll?.question}` : (allMessages.find(m => m.isPinned && !m.isDeleted)?.text || 'Pinned item')}
            </p>
          </div>
          <ChevronDown className="w-4 h-4 text-gray-400 rotate-[-90deg] shrink-0" />
        </div>
      )}

      {/* Messages */}
      <div 
        ref={scrollContainerRef}
        onClick={() => {
          setShowEmojiPicker(false);
          setActiveReactionMessageId(null);
        }}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overscroll-contain px-2.5 sm:px-5 lg:px-12 py-4 space-y-2.5 flex flex-col z-10 custom-scrollbar"
      >
        {cameraError && (
          <div className="bg-amber-50 dark:bg-amber-950/70 border border-amber-300/60 dark:border-amber-700/50 text-amber-900 dark:text-amber-100 rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-3 shadow-sm">
            <span>{cameraError}</span>
            <button type="button" onClick={() => setCameraError(null)} className="p-1 hover:bg-black/5 dark:hover:bg-white/10 rounded-full shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex justify-center mb-4">
          <div className="bg-[#fff9c4]/90 dark:bg-[#182229]/90 backdrop-blur-md px-4 py-3 rounded-xl border border-yellow-200/60 dark:border-white/5 shadow-sm max-w-sm text-center flex flex-col items-center gap-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#54656f] dark:text-[#8696a0] uppercase tracking-wider">
              <Lock className="w-3 h-3" />
              <span>End-to-End Encrypted</span>
            </div>
            <p className="text-[12.5px] text-[#54656f] dark:text-[#8696a0] leading-relaxed">
              Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.{' '}
              <button
                type="button"
                onClick={() => setShowE2EEModal(true)}
                className="text-[#00a884] font-bold cursor-pointer hover:underline inline"
              >
                Learn more
              </button>
            </p>
          </div>
        </div>

        {allMessages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-6">
            <div className="w-24 h-24 bg-white/50 dark:bg-[#202c33]/50 backdrop-blur-sm rounded-full flex items-center justify-center shadow-lg animate-in zoom-in duration-500">
               <Video className="w-10 h-10 text-[#00a884]" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-bold text-[#111b21] dark:text-[#e9edef]">Get started</h3>
              <p className="text-[#667781] dark:text-[#8696a0] text-sm max-w-[240px]">
                Say hello or start a video call to connect with {partners.length === 1 ? partners[0].displayName : (partners.length > 1 ? 'the group' : 'your contact')}.
              </p>
            </div>
            <button 
              onClick={() => partners.length > 0 && onStartCall?.(partners, 'video')}
              className="px-8 py-3 bg-[#00a884] text-white rounded-full font-bold shadow-md hover:bg-[#008f6f] active:scale-95 transition-all flex items-center gap-2"
            >
              <Video className="w-5 h-5" />
              Start Call
            </button>
          </div>
        ) : searchQuery && filteredMessages.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-gray-100 dark:bg-[#202c33] rounded-full flex items-center justify-center">
              <Search className="w-8 h-8 text-gray-300" />
            </div>
            <p className="text-[#667781] dark:text-[#8696a0]">No messages found matching "{searchQuery}"</p>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {(searchQuery ? filteredMessages : allMessages)
              .filter(msg => !msg.deletedFor?.includes(profile?.uid || ''))
              .map((msg, idx, displayMessages) => {
                const prevMsg = displayMessages[idx - 1];
              const showDate = !prevMsg || format(msg.timestamp, 'yyyy-MM-dd') !== format(prevMsg.timestamp, 'yyyy-MM-dd');
              const sender = partners.find(p => p.uid === msg.senderId);
              
              return (
                <React.Fragment key={msg.id}>
                  {showDate && (
                    <div className="flex justify-center my-6 sticky top-0 z-[5]">
                       <div className="bg-white/90 dark:bg-[#182229]/90 backdrop-blur-md px-4 py-1.5 rounded-full shadow-sm text-[11px] font-bold text-[#54656f] dark:text-[#8696a0] uppercase tracking-wider border border-gray-100 dark:border-white/5 transition-colors">
                         {isToday(msg.timestamp) ? 'Today' : isYesterday(msg.timestamp) ? 'Yesterday' : format(msg.timestamp, 'MMMM d, yyyy')}
                       </div>
                    </div>
                  )}
                  {msg.type === 'system' ? (
                    <div className="flex justify-center my-2 px-4">
                      <div className="bg-white/85 dark:bg-[#182229]/90 backdrop-blur-sm px-3.5 py-1.5 rounded-xl shadow-xs text-[12px] font-medium text-[#54656f] dark:text-[#8696a0] text-center border border-gray-100 dark:border-white/5 max-w-[85%]">
                        {msg.text}
                      </div>
                    </div>
                  ) : (
                  <MessageBubble 
                    msg={msg} 
                    isMe={msg.senderId === profile?.uid}
                    isConsecutive={idx > 0 && displayMessages[idx-1].senderId === msg.senderId && displayMessages[idx-1].type !== 'system' && !showDate}
                    isGroup={isGroupOrCommunity}
                    onReact={(emoji) => addReaction(msg.id, emoji)}
                    onDelete={() => setDeletingMessage(msg)}
                    onStar={(isStarred) => toggleStarMessage(msg.id, isStarred)}
                    onForward={() => {
                      if (!isSelectionMode) setSelectedMessageIds([msg.id]);
                      setShowForwardModal(true);
                    }}
                    onReply={() => setReplyingToMessage(msg)}
                    onSelectToggle={() => {
                      setSelectedMessageIds(prev => 
                        prev.includes(msg.id) ? prev.filter(id => id !== msg.id) : [...prev, msg.id]
                      );
                    }}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedMessageIds.includes(msg.id)}
                    onInfo={() => setInfoMessage(msg)}
                    onEdit={() => {
                      setEditingMessageId(msg.id);
                      setEditInput(msg.text);
                    }}
                    onViewMedia={(m) => setLightboxMediaId(m.id)}
                    isReactionPickerOpen={activeReactionMessageId === msg.id}
                    onOpenReactionPicker={() => setActiveReactionMessageId(msg.id)}
                    onCloseReactionPicker={() =>
                      setActiveReactionMessageId((prev) => (prev === msg.id ? null : prev))
                    }
                    onOpenFullEmojiPicker={() => {
                      setActiveReactionMessageId(null);
                      setReactionEmojiPickerMessageId(msg.id);
                    }}
                    partnersCount={partners.length}
                    showReadBlue={partnerReadReceiptsEnabled}
                    sender={sender}
                    isHighlighted={highlightedMessageId === msg.id}
                    onJumpToReply={msg.replyTo?.id ? () => jumpToMessage(msg.replyTo!.id) : undefined}
                    onVotePoll={(optionId) => handleVotePoll(msg.id, optionId)}
                    onPin={() => handleTogglePin(msg.id, msg.isPinned)}
                  />
                  )}
                </React.Fragment>
              );
            })}
            
            {/* Typing Indicator in Chat Flow */}
            {typingUsers.filter(uid => uid !== profile?.uid).map(uid => {
              const user = partners.find(p => p.uid === uid);
              if (!user) return null;
              return (
                <motion.div
                  key={`typing-${uid}`}
                  initial={{ opacity: 0, y: 10, scale: 0.8 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="bg-white dark:bg-[#202c33] self-start p-3 px-4 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-1.5"
                >
                  <div className="flex gap-1">
                    <motion.div 
                      animate={{ opacity: [0.4, 1, 0.4] }} 
                      transition={{ duration: 1, repeat: Infinity, delay: 0 }}
                      className="w-1.5 h-1.5 bg-[#8696a0] rounded-full" 
                    />
                    <motion.div 
                      animate={{ opacity: [0.4, 1, 0.4] }} 
                      transition={{ duration: 1, repeat: Infinity, delay: 0.2 }}
                      className="w-1.5 h-1.5 bg-[#8696a0] rounded-full" 
                    />
                    <motion.div 
                      animate={{ opacity: [0.4, 1, 0.4] }} 
                      transition={{ duration: 1, repeat: Infinity, delay: 0.4 }}
                      className="w-1.5 h-1.5 bg-[#8696a0] rounded-full" 
                    />
                  </div>
                </motion.div>
              );
            })}
            
            <div ref={messagesEndRef} className="h-1 pb-2 shrink-0" />
          </AnimatePresence>
        )}
      </div>

      {/* Jump to bottom button */}
      <AnimatePresence>
        {isScrolledUp && !showSearch && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            onClick={() => scrollToBottom()}
            className="absolute bottom-20 right-6 z-20 w-10 h-10 bg-white dark:bg-[#202c33] rounded-full shadow-lg flex items-center justify-center text-[#54656f] dark:text-[#aebac1] hover:bg-gray-50 dark:hover:bg-[#2c3943] transition-all border border-gray-100 dark:border-white/5 active:scale-90"
          >
            <ChevronDown className="w-6 h-6" />
            {(chat?.unreadCount?.[profile?.uid || ''] || 0) > 0 && (
              <div className="absolute -top-1 -right-1 w-5 h-5 bg-[#00a884] text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-[#202c33]">
                {chat?.unreadCount?.[profile?.uid || '']}
              </div>
            )}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Emoji Picker Overlay */}
      {showEmojiPicker && (
        <div className="absolute bottom-20 left-2 sm:left-4 z-50 animate-in slide-in-from-bottom-2 duration-200 max-w-[calc(100vw-1rem)]">
          <EmojiPicker 
            onEmojiClick={onEmojiClick} 
            theme={theme === 'dark' ? Theme.DARK : Theme.LIGHT}
            lazyLoadEmojis={true}
          />
        </div>
      )}

      {/* Full Emoji Picker Modal for Message Reactions */}
      <AnimatePresence>
        {reactionEmojiPickerMessageId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setReactionEmojiPickerMessageId(null)}
            className="fixed inset-0 z-[220] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-2xl overflow-hidden shadow-2xl border border-black/10 dark:border-white/10"
            >
              <EmojiPicker
                onEmojiClick={(emojiData: any) => {
                  addReaction(reactionEmojiPickerMessageId, emojiData.emoji);
                  setReactionEmojiPickerMessageId(null);
                }}
                theme={theme === 'dark' ? Theme.DARK : Theme.LIGHT}
                lazyLoadEmojis={true}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Media Preview Overlay */}
      <AnimatePresence>
        {previewUrl && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="absolute inset-x-4 bottom-20 top-20 z-[60] bg-white dark:bg-[#202c33] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-gray-200 dark:border-white/10"
          >
            <div className="p-4 flex items-center justify-between border-b border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-[#111b21]">
              <div className="flex items-center gap-3">
                <button 
                  onClick={clearPendingMedia}
                  className="p-2 hover:bg-gray-200 dark:hover:bg-white/10 rounded-full transition-colors"
                >
                  <X className="w-6 h-6 text-gray-500 dark:text-[#aebac1]" />
                </button>
                <h3 className="font-semibold text-gray-700 dark:text-[#e9edef]">Preview</h3>
              </div>
              <div className="flex items-center gap-4">
                <button 
                  disabled={uploading}
                  onClick={handleUploadAndSend}
                  className="px-6 py-2 bg-[#00a884] text-white rounded-full font-bold shadow-md hover:bg-[#008f6f] active:scale-95 transition-all disabled:opacity-50 flex items-center gap-2"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {Math.round(uploadProgress)}%
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Send
                    </>
                  )}
                </button>
              </div>
            </div>
            
            <div className="flex-1 bg-gray-900 flex items-center justify-center p-8 min-h-0">
              {previewType === 'file' || previewUrl === 'file' ? (
                <div className="bg-white/10 backdrop-blur-md p-10 rounded-3xl flex flex-col items-center gap-4 border border-white/20">
                  <div className="w-20 h-20 bg-[#00a884] rounded-2xl flex items-center justify-center shadow-2xl">
                    <FileIcon className="w-10 h-10 text-white" />
                  </div>
                  <div className="text-center">
                    <p className="text-white font-medium text-lg">{pendingFile?.name}</p>
                    <p className="text-white/50 text-sm">{(pendingFile!.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                </div>
              ) : previewType === 'video' ? (
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  className="max-w-full max-h-full rounded-lg shadow-2xl bg-black"
                />
              ) : (
                <img 
                  src={previewUrl} 
                  alt="Preview" 
                  className="max-w-full max-h-full object-contain rounded-lg shadow-2xl" 
                />
              )}
            </div>

            <div className="p-4 bg-gray-50 dark:bg-[#111b21] border-t border-gray-200 dark:border-white/10 flex items-center gap-4">
              <div className="flex-1 bg-white dark:bg-[#202c33] rounded-lg px-4 py-2 text-sm text-gray-500 dark:text-[#aebac1] border border-gray-200 dark:border-white/10 italic truncate">
                {pendingFile?.name}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Camera Overlay */}
      <AnimatePresence>
        {showCamera && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[70] bg-black flex flex-col"
          >
            <div className="h-16 flex items-center px-4 justify-between bg-black/50 backdrop-blur-md">
              <button onClick={stopCamera} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white">
                <X className="w-6 h-6" />
              </button>
              <h3 className="text-white font-medium">Camera</h3>
              <div className="w-10 h-10" /> {/* Spacer */}
            </div>
            
            <div className="flex-1 relative overflow-hidden">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                className="w-full h-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />
            </div>

            <div className="h-32 flex items-center justify-center gap-12 bg-black/50 backdrop-blur-md px-10">
              <div className="w-12 h-12" /> {/* Placeholder for flip camera */}
              <button 
                onClick={capturePhoto}
                className="w-16 h-16 rounded-full border-4 border-white flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
              >
                <div className="w-12 h-12 bg-white rounded-full" />
              </button>
              <div className="w-12 h-12" /> {/* Placeholder */}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Forward Modal */}
      <AnimatePresence>
        {showForwardModal && (
          <ForwardModal 
            onClose={() => {
              setShowForwardModal(false);
            }} 
            onSelect={(chatId) => forwardMessages(chatId)}
          />
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deletingMessage && (
          <DeleteConfirmModal 
            message={deletingMessage}
            isMe={deletingMessage.senderId === profile?.uid}
            onClose={() => setDeletingMessage(null)}
            onDeleteMe={() => handleDeleteMessage(deletingMessage.id, 'me')}
            onDeleteEveryone={() => handleDeleteMessage(deletingMessage.id, 'everyone')}
          />
        )}
      </AnimatePresence>

      {/* Message Info Modal */}
      <AnimatePresence>
        {infoMessage && (
          <MessageInfoModal
            msg={infoMessage}
            onClose={() => setInfoMessage(null)}
            partners={partners}
          />
        )}
      </AnimatePresence>

      {/* Create Poll Modal */}
      <AnimatePresence>
        {showPollModal && (
          <CreatePollModal
            onClose={() => setShowPollModal(false)}
            onCreatePoll={handleCreatePoll}
          />
        )}
      </AnimatePresence>

      {/* Input / Edit Overlay */}
      <div className="px-2 sm:px-4 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:pb-3 bg-transparent z-10 shrink-0">
        
        {editingMessageId ? (
          <div className="flex items-center gap-1.5 sm:gap-2 animate-in slide-in-from-bottom-2 duration-200">
            <div className="flex-1 bg-[#e7ffdb] dark:bg-[#005c4b] rounded-[24px] min-h-[48px] px-3 sm:px-4 flex items-center gap-2 sm:gap-3 shadow-md border border-[#00a884]/30 dark:border-[#00a884]/20 overflow-hidden transition-colors">
              <div className="flex-1 min-w-0 py-2">
                <p className="text-[10px] text-[#00a884] dark:text-[#00a884] font-bold uppercase mb-0.5 ml-1">Editing Message</p>
                <input 
                  autoFocus
                  type="text" 
                  className="w-full bg-transparent outline-none text-[#111b21] dark:text-[#e9edef] text-[15px] sm:text-[16px] px-1"
                  value={editInput}
                  onChange={(e) => setEditInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleEditMessage(editingMessageId, editInput);
                    if (e.key === 'Escape') setEditingMessageId(null);
                  }}
                />
              </div>
              <button 
                onClick={() => setEditingMessageId(null)}
                className="p-1.5 sm:p-2 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors"
                title="Cancel"
              >
                <X className="w-5 h-5 text-gray-500 dark:text-[#aebac1]" />
              </button>
            </div>
            <button 
              onClick={() => handleEditMessage(editingMessageId, editInput)}
              className="w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] flex items-center justify-center bg-[#00a884] text-white rounded-full shadow-lg shrink-0 active:scale-90"
              title="Save changes"
            >
              <Check className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 w-full animate-in slide-in-from-bottom-2 duration-300">
            {replyingToMessage && (
              <div className="mx-2 sm:mx-4 flex items-center gap-2 bg-white/60 dark:bg-[#202c33]/60 backdrop-blur-md rounded-xl p-2 border-l-4 border-l-[#00a884] shadow-sm animate-in slide-in-from-bottom-2 duration-200">
                <div className="flex-1 min-w-0 px-2 lg:px-3">
                  <p className="text-[12px] font-bold text-[#00a884]">
                    {replyingToMessage.senderId === profile?.uid ? 'You' : (partners.find(p => p.uid === replyingToMessage.senderId)?.displayName || 'Someone')}
                  </p>
                  <p className="text-[13px] text-[#667781] dark:text-[#8696a0] truncate mt-0.5">
                    {replyingToMessage.type === 'text' ? replyingToMessage.text : `[${replyingToMessage.type}]`}
                  </p>
                </div>
                {replyingToMessage.mediaUrl && (
                  getMediaKind(replyingToMessage) === 'video' ? (
                    <div className="w-10 h-10 rounded-lg bg-black/40 flex items-center justify-center shrink-0">
                      <Film className="w-4 h-4 text-white" />
                    </div>
                  ) : getMediaKind(replyingToMessage) === 'image' ? (
                    <img src={replyingToMessage.mediaUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
                  ) : null
                )}
                <button 
                  onClick={() => setReplyingToMessage(null)}
                  className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-full transition-colors shrink-0"
                >
                  <X className="w-5 h-5 text-[#54656f] dark:text-[#aebac1]" />
                </button>
              </div>
            )}
            {isBotChat && !input.trim() && !replyingToMessage && !isRecordingAudio && !uploading && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar px-1 pb-0.5">
                {[
                  'Who developed Sandesh App?',
                  'Summarize our chat',
                  'Draft a friendly reply',
                  'Give me 3 ideas',
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleSend(undefined, undefined, undefined, prompt)}
                    className="shrink-0 min-h-[34px] px-3 py-1 rounded-lg bg-white/90 dark:bg-[#202c33]/95 border border-black/10 dark:border-white/10 text-xs font-medium text-[#111b21] dark:text-[#e9edef] hover:border-[#00a884] hover:text-[#00a884] flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#00a884]" />
                    <span>{prompt}</span>
                  </button>
                ))}
              </div>
            )}
            <form 
              onSubmit={handleSend}
              className="flex items-end gap-1.5 sm:gap-2 w-full"
            >
              {isRecordingAudio ? (
                <div className="flex-1 bg-white dark:bg-[#202c33] rounded-[24px] min-h-[46px] sm:min-h-[48px] px-4 flex items-center justify-between gap-3 shadow-md border border-red-500/30">
                  <div className="flex items-center gap-3">
                    <span className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
                    <span className="text-sm font-semibold tabular-nums text-[#111b21] dark:text-[#e9edef]">
                      {Math.floor(recordingSeconds / 60)}:{String(recordingSeconds % 60).padStart(2, '0')}
                    </span>
                    <span className="text-xs text-[#667781] dark:text-[#8696a0]">Recording voice note...</span>
                  </div>
                  <button
                    type="button"
                    onClick={cleanupVoiceRecording}
                    className="p-2 rounded-full text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors"
                    title="Discard voice message"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <div className="flex-1 bg-white dark:bg-[#202c33] rounded-[24px] min-h-[46px] sm:min-h-[48px] px-2.5 sm:px-4 py-1 flex items-end gap-1.5 sm:gap-2.5 shadow-md border border-gray-100/50 dark:border-white/5 overflow-hidden transition-colors">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-2 -ml-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0 mb-0.5"
                    aria-label="Toggle emoji picker"
                  >
                    <Smile
                      className={cn(
                        "w-5 h-5 sm:w-6 sm:h-6 transition-colors text-[#54656f] dark:text-[#aebac1]",
                        showEmojiPicker ? "text-[#00a884]" : "hover:text-[#00a884]"
                      )}
                    />
                  </button>

                  <textarea
                    ref={composerRef}
                    rows={1}
                    placeholder={uploading ? "Uploading..." : "Message"}
                    disabled={uploading}
                    className="flex-1 bg-transparent py-2 sm:py-2.5 text-[15px] sm:text-[15.5px] leading-[1.35] outline-none border-none resize-none max-h-32 overflow-y-auto placeholder:text-[#667781] dark:placeholder:text-[#8696a0] min-w-0 text-[#111b21] dark:text-[#e9edef] custom-scrollbar"
                    value={input}
                    onChange={handleInputChange}
                    onFocus={() => {
                      if (input.trim().length > 0 && !isTyping) {
                        setIsTyping(true);
                        updateTypingState(true);
                      }
                    }}
                    onBlur={() => {
                      if (isTyping) {
                        setIsTyping(false);
                        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
                        updateTypingState(false);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        if (localStorage.getItem('sandesh_enter_to_send') === 'false') {
                          return;
                        }
                        e.preventDefault();
                        if (input.trim()) {
                          handleSend();
                        }
                      }
                    }}
                  />

                  <div className="flex items-center gap-0.5 sm:gap-2 text-[#54656f] dark:text-[#aebac1] shrink-0 mb-0.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#00a884] transition-colors"
                      aria-label="Attach file"
                    >
                      <Paperclip className="w-5 h-5 rotate-[-45deg]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPollModal(true)}
                      className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#00a884] transition-colors"
                      aria-label="Create poll"
                      title="Create Poll"
                    >
                      <BarChart3 className="w-5 h-5" />
                    </button>
                    {!input.trim() && (
                      <button
                        type="button"
                        onClick={startCamera}
                        className="p-2 rounded-full hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#00a884] transition-colors"
                        aria-label="Open camera"
                      >
                        <Camera className="w-5 h-5 sm:w-6 sm:h-6" />
                      </button>
                    )}
                    <input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleFileSelect}
                    />
                  </div>
                </div>
              )}

            {isRecordingAudio ? (
              <button
                type="button"
                onClick={stopAndSendVoiceRecording}
                className="w-[46px] h-[46px] sm:w-[48px] sm:h-[48px] flex items-center justify-center transition-all rounded-full shadow-lg shrink-0 active:scale-90 bg-[#00a884] text-white"
                title="Send voice message"
              >
                <Send className="w-5 h-5 ml-0.5" />
              </button>
            ) : input.trim() ? (
              <button 
                type="submit"
                className="w-[46px] h-[46px] sm:w-[48px] sm:h-[48px] flex items-center justify-center transition-all rounded-full shadow-lg shrink-0 active:scale-90 bg-[#00a884] hover:bg-[#009474] text-white"
                title="Send message"
              >
                <Send className="w-5 h-5 ml-0.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={uploading}
                onClick={startVoiceRecording}
                className="w-[46px] h-[46px] sm:w-[48px] sm:h-[48px] flex items-center justify-center transition-all rounded-full shadow-lg shrink-0 active:scale-90 bg-[#00a884] hover:bg-[#009474] text-white disabled:opacity-50"
                title="Record voice note"
              >
                <Mic className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            )}
          </form>
          </div>
        )}
      </div>

      {/* Delete Chat Confirmation Modal */}
      {showDeleteChatModal && (
        <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 animate-in fade-in zoom-in duration-150">
            <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
              Delete this chat?
            </h3>
            <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
              Are you sure you want to delete this conversation? All messages in this chat will be removed permanently.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowDeleteChatModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                disabled={isDeletingChat}
                onClick={handleConfirmDeleteChat}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md flex items-center gap-2"
              >
                {isDeletingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                <span>Delete Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear Messages Confirmation Modal */}
      {showClearModal && (
        <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 animate-in fade-in zoom-in duration-150">
            <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
              Clear all messages?
            </h3>
            <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
              Messages will be deleted from this chat. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowClearModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmClearMessages}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md"
              >
                Clear Messages
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Leave Group Confirmation Modal */}
      {showLeaveGroupModal && (
        <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 animate-in fade-in zoom-in duration-150">
            <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
              Leave this group?
            </h3>
            <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
              You will no longer receive new messages from {chat?.groupName || 'this group'}.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowLeaveGroupModal(false)}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmLeaveGroup}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md"
              >
                Leave Group
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* E2EE Info Modal */}
      {showE2EEModal && (
        <div
          className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowE2EEModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 text-center"
          >
            <div className="w-14 h-14 mx-auto rounded-full bg-[#00a884]/15 text-[#00a884] flex items-center justify-center">
              <Lock className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
              End-to-End Encryption
            </h3>
            <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
              Your personal chats, voice notes, calls, and status updates on Sandesh are private and accessible only to participants in the conversation.
            </p>
            <button
              type="button"
              onClick={() => setShowE2EEModal(false)}
              className="w-full py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white font-semibold text-sm transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Chat Details Drawer with Media Section */}
      <AnimatePresence>
        {showChatDetails && (
          <ChatDetailsDrawer
            chat={chat}
            chatId={chatId}
            partners={partners}
            profile={profile}
            isContact={isContact}
            initialOpenInviteModal={openInviteOnDetails}
            onInviteModalHandled={() => setOpenInviteOnDetails(false)}
            onClose={() => {
              setShowChatDetails(false);
              setOpenInviteOnDetails(false);
            }}
            onStartCall={onStartCall}
            onOpenSearch={() => setShowSearch(true)}
            onUploadMedia={() => {
              setShowChatDetails(false);
              fileInputRef.current?.click();
            }}
            onToggleMute={handleToggleMute}
            onAddContact={handleAddPartnerContact}
            onRequestClearMessages={() => setShowClearModal(true)}
            onRequestDeleteChat={() => setShowDeleteChatModal(true)}
            onRequestLeaveGroup={() => setShowLeaveGroupModal(true)}
          />
        )}
      </AnimatePresence>

      {/* In-app Media Lightbox for message stream */}
      <AnimatePresence>
        {activeLightboxIndex >= 0 && (
          <MediaLightbox
            items={chatMediaItems}
            activeIndex={activeLightboxIndex}
            onChangeIndex={(idx) => {
              const target = chatMediaItems[idx];
              if (target) setLightboxMediaId(target.id);
            }}
            onClose={() => setLightboxMediaId(null)}
            resolveSenderName={resolveSenderName}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

const VoiceNotePlayer: React.FC<{ src: string; duration?: number }> = ({ src, duration }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalSec, setTotalSec] = useState(duration || 0);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  return (
    <div className="flex items-center gap-3 py-1 px-1 min-w-[180px] sm:min-w-[230px] max-w-full">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setTotalSec(Math.round(d));
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (a.duration > 0) {
            setProgress((a.currentTime / a.duration) * 100);
          }
        }}
      />
      <button
        type="button"
        onClick={togglePlay}
        className="w-9 h-9 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0 shadow-sm active:scale-95 transition-transform"
        aria-label={playing ? 'Pause voice message' : 'Play voice message'}
      >
        {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>
      <div className="flex-1 flex flex-col gap-1 min-w-0">
        <div className="h-1.5 bg-black/10 dark:bg-white/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-[#00a884] rounded-full transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="text-[11px] font-medium text-[#667781] dark:text-[#aebac1] tabular-nums">
          {Math.floor(totalSec / 60)}:{String(totalSec % 60).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
};

const MessageBubble: React.FC<{ 
  msg: OptimisticMessage; 
  isMe: boolean; 
  isConsecutive: boolean;
  isGroup?: boolean;
  onReact: (emoji: string) => void;
  onDelete: () => void;
  onStar: (isStarred: boolean) => void;
  onForward: () => void;
  onReply: () => void;
  onEdit: () => void;
  onInfo: () => void;
  onViewMedia?: (msg: Message) => void;
  isReactionPickerOpen: boolean;
  onOpenReactionPicker: () => void;
  onCloseReactionPicker: () => void;
  onOpenFullEmojiPicker: () => void;
  partnersCount: number;
  showReadBlue?: boolean;
  sender?: UserProfile;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onSelectToggle?: () => void;
  isHighlighted?: boolean;
  onJumpToReply?: () => void;
  onVotePoll?: (optionId: string) => void;
  onPin?: () => void;
}> = ({
  msg,
  isMe,
  isConsecutive,
  isGroup,
  onReact,
  onDelete,
  onStar,
  onForward,
  onReply,
  onEdit,
  onInfo,
  onViewMedia,
  isReactionPickerOpen,
  onOpenReactionPicker,
  onCloseReactionPicker,
  onOpenFullEmojiPicker,
  partnersCount,
  showReadBlue = true,
  sender,
  isSelectionMode,
  isSelected,
  onSelectToggle,
  isHighlighted,
  onJumpToReply,
  onVotePoll,
  onPin,
}) => {
  const { profile } = useAuth();
  const [showOptions, setShowOptions] = useState(false);
  const [isPressing, setIsPressing] = useState(false);
  const [pickerPlacement, setPickerPlacement] = useState<'top' | 'bottom'>('top');
  const bubbleRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef(false);
  const commonEmojis = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥'];
  
  const isStarred = msg.starredBy?.includes(profile?.uid || '');
  const isReadByAll = (msg.readBy || []).length >= partnersCount;
  const mediaKind = getMediaKind(msg);

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressStartPosRef.current = null;
    setIsPressing(false);
  };

  useEffect(() => {
    return () => cancelLongPress();
  }, []);

  useEffect(() => {
    if (isReactionPickerOpen && bubbleRef.current) {
      const rect = bubbleRef.current.getBoundingClientRect();
      setPickerPlacement(rect.top < 150 ? 'bottom' : 'top');
    }
  }, [isReactionPickerOpen]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSelectionMode) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, textarea, [data-no-longpress]')) {
      return;
    }

    longPressTriggeredRef.current = false;
    pressStartPosRef.current = { x: e.clientX, y: e.clientY };
    setIsPressing(true);

    longPressTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      longPressTimerRef.current = null;
      pressStartPosRef.current = null;
      setIsPressing(false);
      setShowOptions(false);
      onOpenReactionPicker();
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore vibration errors on unsupported devices
        }
      }
    }, 450);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartPosRef.current || !longPressTimerRef.current) return;
    const distance = Math.hypot(
      e.clientX - pressStartPosRef.current.x,
      e.clientY - pressStartPosRef.current.y
    );
    if (distance > 10) {
      cancelLongPress();
    }
  };

  if (msg.isDeleted) {
    return <DeletedBubble isMe={isMe} isConsecutive={isConsecutive} />;
  }

  // Show sender name if it's a group chat and not me, OR if it's the bot
  const showSenderName = !isMe && !isConsecutive && (Boolean(isGroup) || partnersCount > 1 || sender?.uid === SANDESH_AI_BOT_ID || sender?.isBot);
  const senderColorClass = (() => {
    const uid = sender?.uid || msg.senderId || '';
    if (uid === SANDESH_AI_BOT_ID) return 'text-[#00a884]';
    const palette = [
      'text-sky-600 dark:text-sky-400',
      'text-emerald-600 dark:text-emerald-400',
      'text-amber-600 dark:text-amber-400',
      'text-violet-600 dark:text-violet-400',
      'text-rose-600 dark:text-rose-400',
      'text-indigo-600 dark:text-indigo-400',
    ];
    let hash = 0;
    for (let i = 0; i < uid.length; i += 1) {
      hash = (hash * 31 + uid.charCodeAt(i)) | 0;
    }
    return palette[Math.abs(hash) % palette.length];
  })();

  return (
    <motion.div
      id={`msg-${msg.id}`}
      ref={bubbleRef}
      initial={{ opacity: 0, scale: 0.97, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.14, ease: 'easeOut' }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={cancelLongPress}
      onPointerCancel={cancelLongPress}
      onClickCapture={(e) => {
        if (longPressTriggeredRef.current) {
          e.stopPropagation();
          e.preventDefault();
          longPressTriggeredRef.current = false;
        }
      }}
      onMouseLeave={() => {
        cancelLongPress();
        if (isSelectionMode) return;
        setShowOptions(false);
      }}
      onContextMenu={(e) => {
        if (isSelectionMode) return;
        e.preventDefault();
        if (isPressing || longPressTriggeredRef.current || isReactionPickerOpen) {
          return;
        }
        onCloseReactionPicker();
        setShowOptions(true);
      }}
      onClick={(e) => {
        if (isSelectionMode && onSelectToggle) {
          onSelectToggle();
          return;
        }
        if (isReactionPickerOpen) {
          e.stopPropagation();
        }
      }}
      className={cn(
        "max-w-[88%] sm:max-w-[74%] lg:max-w-[66%] relative text-[14.5px] sm:text-[15px] break-words group transition-transform duration-150 flex items-center [-webkit-touch-callout:none]",
        isSelectionMode && "cursor-pointer",
        isPressing && "scale-[0.98] select-none",
        isReactionPickerOpen && "z-40",
        isMe ? "self-end ml-auto" : "self-start mr-auto",
        isConsecutive ? "mt-0.5" : "mt-3"
      )}
    >
      {isSelectionMode && !isMe && (
        <div className="shrink-0 mr-3">
          <div className={cn(
            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors",
            isSelected ? "bg-[#00a884] border-[#00a884]" : "border-gray-300 dark:border-white/20"
          )}>
            {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
          </div>
        </div>
      )}

      <div className={cn(
        "p-1.5 px-2.5 sm:px-3 rounded-2xl shadow-[0_1px_2px_rgba(0,0,0,0.1)] relative min-w-[76px] max-w-full transition-all duration-150",
        isSelected && "ring-2 ring-[#00a884]",
        isHighlighted && "ring-2 ring-[#00a884] shadow-lg",
        isReactionPickerOpen && "ring-2 ring-[#00a884]/70 shadow-lg",
        isMe 
          ? "bg-[#e7ffdb] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] rounded-tr-none" 
          : "bg-white dark:bg-[#202c33] text-[#111b21] dark:text-[#e9edef] rounded-tl-none",
        isConsecutive && (isMe ? "rounded-tr-2xl" : "rounded-tl-2xl"),
        (mediaKind === 'image' || mediaKind === 'video') && "p-1 pb-1.5",
        showSenderName && "pt-2"
      )}>
        {msg.forwarded && (
          <div className="flex items-center gap-1 text-[11px] text-[#667781] dark:text-[#8696a0] italic mb-1 px-1 opacity-70">
            <Share2 className="w-3 h-3" />
            <span>Forwarded</span>
          </div>
        )}

        {showSenderName && (
          <div className="px-1 mb-1 flex items-center gap-1.5">
            <span className={cn("text-[12.5px] font-bold", senderColorClass)}>
              {sender?.displayName || 'Member'}
            </span>
            {sender?.uid === SANDESH_AI_BOT_ID && (
              <div className="w-3.5 h-3.5 rounded-full bg-[#00a884] flex items-center justify-center p-0.5 shadow-sm">
                <Check className="w-full h-full text-white stroke-[4]" />
              </div>
            )}
          </div>
        )}

        {msg.replyTo && (
          <div
            onClick={(e) => {
              if (onJumpToReply) {
                e.stopPropagation();
                onJumpToReply();
              }
            }}
            className="flex bg-black/5 dark:bg-white/5 rounded-lg mb-1 mx-0.5 mt-0.5 overflow-hidden border-l-4 border-l-[#00a884] opacity-90 text-[12px] p-1.5 gap-2 cursor-pointer hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <div className="flex-1 min-w-0 flex flex-col justify-center">
              <span className="font-bold text-[#00a884] leading-tight flex items-center gap-1">
                {msg.replyTo.senderName || (msg.replyTo.senderId === profile?.uid ? 'You' : 'Someone')}
              </span>
              <span className="text-[#54656f] dark:text-[#aebac1] truncate h-4 line-clamp-1 block text-[12px]">
                {msg.replyTo.type === 'text' ? msg.replyTo.text : `[${msg.replyTo.type}]`}
              </span>
            </div>
            {msg.replyTo.mediaUrl && (
              msg.replyTo.type === 'video' ? (
                <div className="w-8 h-8 rounded bg-black/40 flex items-center justify-center shrink-0">
                  <Film className="w-4 h-4 text-white" />
                </div>
              ) : (
                <img src={msg.replyTo.mediaUrl} alt="" className="w-8 h-8 rounded shrink-0 object-cover" />
              )
            )}
          </div>
        )}

        {/* Dropdown Options */}
        <div className="absolute top-1 right-1 z-30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5">
          <button 
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (isReactionPickerOpen) {
                onCloseReactionPicker();
              } else {
                onOpenReactionPicker();
              }
            }}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-full text-gray-400 dark:text-[#aebac1] transition-colors bg-white/80 dark:bg-[#202c33]/80 backdrop-blur-sm"
            title="React"
          >
            <Smile className="w-4 h-4" />
          </button>
          {isMe && msg.type === 'text' && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-full text-gray-400 dark:text-[#aebac1] transition-colors bg-white/80 dark:bg-[#202c33]/80 backdrop-blur-sm"
              title="Edit message"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
          <button 
            onClick={(e) => {
              e.stopPropagation();
              setShowOptions(!showOptions);
            }}
            className="p-1 hover:bg-black/5 dark:hover:bg-white/5 rounded-full text-gray-400 dark:text-[#aebac1] transition-colors bg-white/80 dark:bg-[#202c33]/80 backdrop-blur-sm"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          
          <AnimatePresence>
            {showOptions && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: -10 }}
                className="absolute top-8 right-0 bg-white dark:bg-[#233138] shadow-2xl rounded-xl border border-gray-100 dark:border-white/10 py-1.5 w-48 z-[100] overflow-hidden"
              >
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onStar(isStarred || false);
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                >
                  <Star className={cn("w-4 h-4", isStarred ? "fill-[#ffbc00] text-[#ffbc00]" : "text-gray-400")} />
                  {isStarred ? 'Unstar' : 'Star'}
                </button>

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onPin?.();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                >
                  {msg.isPinned ? <PinOff className="w-4 h-4 text-gray-400" /> : <Pin className="w-4 h-4 text-gray-400" />}
                  {msg.isPinned ? 'Unpin message' : 'Pin message'}
                </button>
                
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onSelectToggle) onSelectToggle();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                >
                  <CheckCheck className="w-4 h-4 text-gray-400" />
                  Select messages
                </button>
                
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onForward();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                >
                  <Share2 className="w-4 h-4 text-gray-400" />
                  Forward
                </button>

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onReply();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                >
                  <ArrowLeft className="w-4 h-4 text-gray-400" />
                  Reply
                </button>

                {isMe && msg.type === 'text' && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onEdit();
                      setShowOptions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                  >
                    <Pencil className="w-4 h-4 text-gray-400" />
                    Edit
                  </button>
                )}

                {isMe && (
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onInfo();
                      setShowOptions(false);
                    }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3 transition-colors font-medium border-b border-gray-50 dark:border-white/5"
                  >
                    <Info className="w-4 h-4 text-gray-400" />
                    Info
                  </button>
                )}

                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 flex items-center gap-3 transition-colors font-medium"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Triangle hook */}
        {!isConsecutive && (
          <div className={cn(
            "absolute top-0 w-4 h-4 z-[1]",
            isMe 
              ? "right-[-8px] bg-[#e7ffdb] dark:bg-[#005c4b] [clip-path:polygon(0_0,0_100%,100%_0)]" 
              : "left-[-8px] bg-white dark:bg-[#202c33] [clip-path:polygon(100%_0,100%_100%,0_0)]"
          )} />
        )}
        
        <div className="flex flex-col gap-1.5">
          {mediaKind === 'image' && msg.mediaUrl && (
            <div className="relative rounded-xl overflow-hidden group/img aspect-auto min-h-[150px] bg-black/5 dark:bg-white/5">
              <img 
                src={msg.mediaUrl} 
                alt="Sent content" 
                className="w-full h-full max-h-[450px] object-cover cursor-pointer hover:scale-[1.02] transition-transform duration-500"
                onLoad={() => window.dispatchEvent(new Event('resize'))}
                onClick={(e) => {
                  e.stopPropagation();
                  onViewMedia?.(msg);
                }}
              />
              <div className="absolute inset-0 bg-black/0 group-hover/img:bg-black/20 transition-colors pointer-events-none flex items-center justify-center">
                <Eye className="w-8 h-8 text-white opacity-0 group-hover/img:opacity-100 transition-opacity drop-shadow-lg" />
              </div>
              <a 
                href={msg.mediaUrl} 
                download={msg.fileName || 'image.jpg'}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-2 left-2 p-2 bg-black/40 hover:bg-black/60 backdrop-blur-md rounded-full text-white opacity-0 group-hover/img:opacity-100 transition-all transform scale-90 group-hover/img:scale-100"
              >
                <Download className="w-4 h-4" />
              </a>
            </div>
          )}

          {mediaKind === 'video' && msg.mediaUrl && (
            <div className="relative rounded-xl overflow-hidden group/vid bg-black w-full max-w-[280px] sm:max-w-[340px]">
              <video
                src={msg.mediaUrl}
                controls
                playsInline
                preload="metadata"
                onClick={(e) => e.stopPropagation()}
                className="w-full max-h-[380px] rounded-xl bg-black"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onViewMedia?.(msg);
                }}
                title="Open in media viewer"
                className="absolute top-2 left-2 p-2 bg-black/50 hover:bg-black/75 backdrop-blur-md rounded-full text-white opacity-0 group-hover/vid:opacity-100 transition-all"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          )}

          {msg.type === 'audio' && msg.mediaUrl && (
            <VoiceNotePlayer src={msg.mediaUrl} duration={msg.duration} />
          )}

          {msg.type === 'file' && !mediaKind && msg.mediaUrl && (
            <div className="p-1">
              <a 
                href={msg.mediaUrl} 
                download={msg.fileName}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-3 sm:gap-4 p-3 bg-[#f0f2f5]/50 dark:bg-[#111b21]/50 rounded-xl hover:bg-[#e9edef] dark:hover:bg-[#182229] transition-all no-underline text-inherit border border-black/5 dark:border-white/5 group/file"
              >
                <div className="w-11 h-11 sm:w-12 sm:h-12 bg-[#00a884] rounded-xl flex items-center justify-center shadow-lg group-hover/file:rotate-3 transition-transform shrink-0">
                  <FileIcon className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1 min-w-0 pr-8">
                  <p className="text-[14px] font-bold text-[#111b21] dark:text-[#e9edef] truncate">{msg.fileName || 'Document'}</p>
                  <p className="text-[11px] text-[#667781] dark:text-[#8696a0] font-medium uppercase tracking-wider">Document</p>
                </div>
                <div className="absolute right-4 p-2 text-[#00a884] hover:bg-[#00a884]/10 rounded-full transition-colors opacity-0 group-hover/file:opacity-100">
                  <Download className="w-5 h-5" />
                </div>
              </a>
            </div>
          )}

          <div className={cn(
            "flex flex-col gap-1 min-w-0 max-w-full",
            (mediaKind === 'image' || mediaKind === 'video') && "px-1"
          )}>
            {msg.poll && (
              <div className="mt-1 mb-1.5 bg-black/5 dark:bg-white/5 rounded-xl p-3 border border-black/5 dark:border-white/10 space-y-2.5 min-w-[240px]">
                <div className="flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#00a884] shrink-0" />
                  <p className="font-bold text-[14.5px] text-[#111b21] dark:text-[#e9edef] leading-snug">{msg.poll.question}</p>
                </div>
                <div className="space-y-1.5">
                  {msg.poll.options.map((opt) => {
                    const totalVotes = msg.poll!.options.reduce((acc, o) => acc + o.votes.length, 0);
                    const percentage = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;
                    const hasVoted = opt.votes.includes(profile?.uid || '');
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onVotePoll?.(opt.id);
                        }}
                        className={cn(
                          "w-full text-left relative rounded-xl p-2.5 border transition-all overflow-hidden flex flex-col gap-1 group/opt",
                          hasVoted
                            ? "bg-[#00a884]/15 border-[#00a884]"
                            : "bg-white dark:bg-[#111b21] border-black/10 dark:border-white/10 hover:border-[#00a884]/50"
                        )}
                      >
                        <div className="absolute inset-y-0 left-0 bg-[#00a884]/20 transition-all duration-300 pointer-events-none" style={{ width: `${percentage}%` }} />
                        <div className="relative z-10 flex items-center justify-between gap-2">
                          <span className="text-[13.5px] font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center gap-2">
                            <span className={cn(
                              "w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors",
                              hasVoted ? "bg-[#00a884] border-[#00a884] text-white" : "border-gray-400"
                            )}>
                              {hasVoted && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            {opt.text}
                          </span>
                          <span className="text-[11.5px] font-bold text-[#667781] dark:text-[#8696a0] tabular-nums">
                            {opt.votes.length} ({percentage}%)
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10.5px] text-[#667781] dark:text-[#8696a0] text-right font-medium">
                  {msg.poll.options.reduce((acc, o) => acc + o.votes.length, 0)} total votes
                </p>
              </div>
            )}

            {msg.type === 'text' && (
              <div className="leading-relaxed text-[#111b21] dark:text-[#e9edef] whitespace-pre-wrap break-words min-w-0 max-w-full">
                <div className="markdown-body prose dark:prose-invert prose-sm max-w-full min-w-0 overflow-hidden prose-p:leading-relaxed prose-p:my-1 prose-pre:bg-[#111b21] prose-pre:text-gray-100 prose-pre:p-3 prose-pre:rounded-lg prose-pre:overflow-x-auto prose-pre:max-w-full prose-code:text-[#00a884] prose-code:bg-[#00a884]/10 prose-code:px-1 prose-code:rounded prose-a:text-[#00a884] prose-a:no-underline hover:prose-a:underline">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.text}</ReactMarkdown>
                </div>
                {msg.isEdited && (
                  <span className="text-[10px] text-[#667781] dark:text-[#8696a0] ml-1.5 align-baseline opacity-70 italic font-medium">
                    (edited)
                  </span>
                )}
              </div>
            )}
            
            <div className={cn(
              "flex items-center gap-1.5 ml-auto shrink-0 self-end",
              mediaKind === 'image' && "absolute bottom-3 right-3 bg-black/40 px-2 py-0.5 rounded-full backdrop-blur-md"
            )}>
              {isStarred && <Star className={cn("w-3 h-3 fill-[#ffbc00] text-[#ffbc00]", mediaKind === 'image' && "fill-white text-white")} />}
              <span className={cn(
                "text-[10.5px] font-medium leading-none",
                mediaKind === 'image' ? "text-white" : "text-[#667781] dark:text-[#8696a0]"
              )} title={format(msg.timestamp, 'PPPP p')}>
                {format(msg.timestamp, 'h:mm a')}
              </span>
              {isMe && (
                msg.isOptimistic ? (
                  <Clock className={cn(
                    "w-3.5 h-3.5",
                    mediaKind === 'image' ? "text-white/80" : "text-[#8696a0]"
                  )} />
                ) : (
                  <CheckCheck className={cn(
                    "w-4 h-4",
                    isReadByAll && showReadBlue ? "text-[#53bdeb]" : (mediaKind === 'image' ? "text-white" : "text-[#8696a0]")
                  )} />
                )
              )}
            </div>
          </div>

          {/* Reactions */}
          {msg.reactions && Object.keys(msg.reactions).length > 0 && (
            <div className={cn(
              "absolute -bottom-2.5 flex gap-1 bg-white dark:bg-[#202c33] shadow-md rounded-full px-2 py-0.5 border border-gray-100 dark:border-white/5 z-10 transition-transform hover:scale-105 cursor-pointer ring-2 ring-white dark:ring-[#111b21]",
              isMe ? "right-1" : "left-1"
            )}>
              {Object.entries(msg.reactions).map(([emoji, users]) => (
                <button 
                  key={emoji} 
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact(emoji);
                  }}
                  className="text-[12px] flex items-center gap-1 hover:bg-gray-100 dark:hover:bg-[#111b21] px-0.5 rounded transition-colors group/emoji"
                >
                  <span className="group-hover/emoji:scale-125 transition-transform">{emoji}</span>
                  {(users as string[]).length > 1 && <span className="text-[9px] text-[#667781] dark:text-[#8696a0] font-bold">{(users as string[]).length}</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {isSelectionMode && isMe && (
        <div className="shrink-0 ml-3">
          <div className={cn(
            "w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors",
            isSelected ? "bg-[#00a884] border-[#00a884]" : "border-gray-300 dark:border-white/20"
          )}>
            {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
          </div>
        </div>
      )}

      {/* Reaction Picker (Long-press / Click) */}
      <AnimatePresence>
        {isReactionPickerOpen && !showOptions && (
          <motion.div
            data-no-longpress
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: pickerPlacement === 'top' ? 8 : -8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: pickerPlacement === 'top' ? 8 : -8, scale: 0.9 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className={cn(
              "absolute bg-white dark:bg-[#233138] shadow-2xl rounded-full px-2.5 py-1.5 flex items-center gap-1.5 border border-gray-100 dark:border-white/10 z-[60] ring-1 ring-black/10 max-w-[calc(100vw-2rem)] overflow-x-auto no-scrollbar",
              pickerPlacement === 'top' ? "bottom-full mb-2" : "top-full mt-2",
              isMe ? "right-0" : "left-0"
            )}
          >
            {commonEmojis.map((emoji) => {
              const hasReacted = (msg.reactions?.[emoji] || []).includes(profile?.uid || '');
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onReact(emoji);
                    onCloseReactionPicker();
                  }}
                  aria-label={`React with ${emoji}`}
                  className={cn(
                    "w-9 h-9 rounded-full flex items-center justify-center text-xl leading-none transition-transform hover:scale-125 active:scale-110 shrink-0",
                    hasReacted
                      ? "bg-[#00a884]/20 ring-1 ring-[#00a884]"
                      : "hover:bg-black/5 dark:hover:bg-white/10"
                  )}
                >
                  {emoji}
                </button>
              );
            })}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenFullEmojiPicker();
              }}
              aria-label="More emojis"
              title="More emojis"
              className="w-8 h-8 rounded-full flex items-center justify-center bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-[#54656f] dark:text-[#aebac1] transition-colors shrink-0 ml-0.5"
            >
              <Plus className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

const ForwardModal: React.FC<{ onClose: () => void, onSelect: (chatId: string) => void }> = ({ onClose, onSelect }) => {
  const { profile } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [profiles, setProfiles] = useState<Record<string, UserProfile>>({});

  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, 'chats'), where('participants', 'array-contains', profile.uid));
    const unsub = onSnapshot(q, (snap) => {
      setChats(snap.docs.map(d => ({ id: d.id, ...d.data() } as Chat)));
    });
    return unsub;
  }, [profile]);

  useEffect(() => {
    const ids = Array.from(new Set(chats.flatMap(c => c.participants)));
    ids.forEach((id: string) => {
      onSnapshot(doc(db, 'users', id), (snap) => {
        if (snap.exists()) setProfiles(prev => ({ ...prev, [id]: snap.data() as UserProfile }));
      });
    });
  }, [chats]);

  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#233138] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col max-h-[80vh]"
      >
        <div className="p-4 border-b dark:border-white/5 flex items-center justify-between bg-gray-50 dark:bg-[#202c33]">
          <h3 className="font-bold text-[#111b21] dark:text-[#e9edef]">Forward message to</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-200 dark:hover:bg-[#111b21] rounded-full">
            <X className="w-5 h-5 text-gray-500 dark:text-[#aebac1]" />
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
          {chats.map(chat => {
            const partnerId = chat.participants.find(p => p !== profile?.uid);
            const partner = profiles[partnerId || ''];
            return (
              <div 
                key={chat.id}
                onClick={() => onSelect(chat.id)}
                className="flex items-center gap-4 p-3 hover:bg-gray-100 dark:hover:bg-[#111b21] cursor-pointer rounded-xl transition-colors"
              >
                <img 
                  src={chat.type === 'group' ? `https://ui-avatars.com/api/?name=${chat.groupName}&background=00a884&color=fff` : (partner?.photoURL || 'https://www.gravatar.com/avatar/000?d=mp')} 
                  className="w-12 h-12 rounded-full object-cover border border-gray-100 dark:border-white/5" 
                  alt="" 
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-[#111b21] dark:text-[#e9edef] truncate">{chat.type === 'group' ? chat.groupName : (partner?.displayName || 'Chat')}</h4>
                  <p className="text-xs text-[#667781] dark:text-[#8696a0] italic">{chat.type === 'group' ? 'Group' : 'Private'}</p>
                </div>
                <Send className="w-5 h-5 text-[#00a884]" />
              </div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
};

const DeleteConfirmModal: React.FC<{
  message: Message;
  isMe: boolean;
  onClose: () => void;
  onDeleteMe: () => void;
  onDeleteEveryone: () => void;
}> = ({ message, isMe, onClose, onDeleteMe, onDeleteEveryone }) => {
  return (
    <div 
      className="fixed inset-0 z-[110] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" 
      onClick={onClose}
    >
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#233138] rounded-2xl shadow-2xl w-full max-w-[320px] overflow-hidden flex flex-col p-6"
      >
        <h3 className="text-[15px] text-gray-600 dark:text-[#8696a0] mb-6">
          Delete message?
        </h3>
        
        <div className="flex flex-col gap-1">
          {isMe && !message.isDeleted && (
            <button 
              onClick={onDeleteEveryone}
              className="w-full text-left px-4 py-3 text-sm text-[#00a884] font-bold hover:bg-gray-50 dark:hover:bg-[#111b21] rounded-lg transition-colors"
            >
              Delete for everyone
            </button>
          )}
          
          <button 
            onClick={onDeleteMe}
            className="w-full text-left px-4 py-3 text-sm text-[#00a884] font-bold hover:bg-gray-50 dark:hover:bg-[#111b21] rounded-lg transition-colors"
          >
            Delete for me
          </button>
          
          <button 
            onClick={onClose}
            className="w-full text-left px-4 py-3 text-sm text-[#00a884] font-bold hover:bg-gray-50 dark:hover:bg-[#111b21] rounded-lg transition-colors"
          >
            Cancel
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const DeletedBubble: React.FC<{ isMe: boolean, isConsecutive: boolean }> = ({ isMe, isConsecutive }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "max-w-[88%] sm:max-w-[74%] lg:max-w-[66%] p-2 px-3 rounded-xl shadow-sm relative text-[13px] italic text-gray-500 dark:text-[#8696a0] bg-white/60 dark:bg-[#202c33]/60 border border-gray-200/60 dark:border-white/10 mb-1",
        isMe ? "self-end ml-auto" : "self-start mr-auto",
        isConsecutive && "mt-[-4px]"
      )}
    >
      <div className="flex items-center gap-2">
        <Trash2 className="w-3.5 h-3.5 opacity-40 shrink-0" />
        <span>This message was deleted</span>
      </div>
    </motion.div>
  );
};


const MessageInfoModal: React.FC<{
  msg: Message;
  onClose: () => void;
  partners: UserProfile[];
}> = ({ msg, onClose, partners }) => {
  const readByUsers = partners.filter(p => msg.readBy?.includes(p.uid));
  
  return (
    <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-[#233138] rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden"
      >
        <div className="p-4 border-b dark:border-white/5 flex items-center justify-between">
          <h3 className="font-bold text-[#111b21] dark:text-[#e9edef] text-lg">Message info</h3>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 dark:hover:bg-[#111b21] rounded-full transition-colors">
            <X className="w-5 h-5 text-gray-500 dark:text-[#aebac1]" />
          </button>
        </div>
        
        <div className="p-6 pb-2 border-b dark:border-white/5">
          <div className="bg-[#e7ffdb] dark:bg-[#005c4b] text-[#111b21] dark:text-[#e9edef] p-3 rounded-xl rounded-tr-none shadow-sm relative text-[15px] break-words ml-auto w-fit max-w-full">
            {msg.text}
          </div>
          <div className="flex justify-end gap-1 mt-1 text-[11px] text-[#667781] dark:text-[#8696a0]">
            {format(msg.timestamp, 'PPPP p')}
          </div>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[#53bdeb] font-bold text-sm uppercase tracking-wide">
              <CheckCheck className="w-5 h-5 text-[#53bdeb]" />
              Read by
            </div>
            {readByUsers.length > 0 ? (
              <div className="space-y-3 pl-2 max-h-32 overflow-y-auto">
                {readByUsers.map(user => (
                  <div key={user.uid} className="flex items-center gap-3">
                    <img src={user.photoURL} alt={user.displayName} className="w-8 h-8 rounded-full border border-gray-200 dark:border-white/10" />
                    <span className="text-[#111b21] dark:text-[#e9edef] font-medium text-[15px]">{user.displayName}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 dark:text-[#8696a0] pl-2 text-[14px]">No one has read this yet.</p>
            )}
          </div>
          
          <div className="space-y-3 border-t dark:border-white/5 pt-4">
            <div className="flex items-center gap-2 text-gray-500 dark:text-[#8696a0] font-bold text-sm uppercase tracking-wide">
              <CheckCheck className="w-5 h-5" />
              Delivered to
            </div>
            <div className="space-y-3 pl-2">
              <p className="text-[#111b21] dark:text-[#e9edef] text-[14px]">All members</p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

const CreatePollModal: React.FC<{
  onClose: () => void;
  onCreatePoll: (question: string, options: string[]) => Promise<void>;
}> = ({ onClose, onCreatePoll }) => {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [creating, setCreating] = useState(false);

  const handleAddOption = () => {
    if (options.length < 6) {
      setOptions([...options, '']);
    }
  };

  const handleUpdateOption = (index: number, val: string) => {
    const next = [...options];
    next[index] = val;
    setOptions(next);
  };

  const handleRemoveOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedQ = question.trim();
    const validOpts = options.map(o => o.trim()).filter(Boolean);
    if (!trimmedQ || validOpts.length < 2) return;
    setCreating(true);
    try {
      await onCreatePoll(trimmedQ, validOpts);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[260] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-5 h-5 text-[#00a884]" />
            <h3 className="font-semibold text-[#111b21] dark:text-[#e9edef] text-lg">Create Poll</h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] uppercase">Question</label>
          <input
            type="text"
            required
            autoFocus
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="w-full bg-[#f0f2f5] dark:bg-[#111b21] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm text-[#111b21] dark:text-[#e9edef] outline-none focus:border-[#00a884]"
          />
        </div>

        <div className="space-y-2 max-h-[40vh] overflow-y-auto custom-scrollbar pr-1">
          <label className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] uppercase">Options</label>
          {options.map((opt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                required
                value={opt}
                onChange={(e) => handleUpdateOption(idx, e.target.value)}
                placeholder={`Option ${idx + 1}`}
                className="flex-1 bg-[#f0f2f5] dark:bg-[#111b21] border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2 text-sm text-[#111b21] dark:text-[#e9edef] outline-none focus:border-[#00a884]"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  onClick={() => handleRemoveOption(idx)}
                  className="p-2 text-gray-400 hover:text-red-500 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button
              type="button"
              onClick={handleAddOption}
              className="text-xs font-semibold text-[#00a884] hover:underline mt-1 flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Add option
            </button>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t dark:border-white/5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-gray-500 hover:bg-gray-100 dark:hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={creating || !question.trim() || options.filter(o => o.trim()).length < 2}
            className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white shadow-md transition-colors"
          >
            {creating ? 'Creating...' : 'Send Poll'}
          </button>
        </div>
      </form>
    </div>
  );
};

