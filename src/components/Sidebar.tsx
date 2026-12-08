import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { db, auth } from "../firebase";
import {
  collection,
  query,
  where,
  onSnapshot,
  orderBy,
  addDoc,
  getDocs,
  limit,
  updateDoc,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { handleFirestoreError, OperationType } from "../services/firestore";
import { Chat, UserProfile, Call, StatusPost, Message, GroupInvite } from "../types";
import { StatusSection } from "./status/StatusSection";
import { StatusRing } from "./status/StatusRing";
import { ChatMediaSection } from "./ChatMediaSection";
import {
  Search,
  MoreVertical,
  MoreHorizontal,
  Loader2,
  MessageSquarePlus,
  LogOut,
  ArrowLeft,
  Users,
  Camera,
  MessageSquare,
  CircleDashed,
  Plus,
  CheckCheck,
  Phone,
  PhoneIncoming,
  PhoneOutgoing,
  Video,
  PhoneMissed,
  UserPlus,
  UsersRound,
  QrCode,
  Pencil,
  Check,
  Grid,
  X,
  ArrowRight,
  User,
  RefreshCcw,
  ChevronDown,
  ChevronUp,
  Key,
  Lock,
  Megaphone,
  Bell,
  BellOff,
  Mail,
  Database,
  HelpCircle,
  Globe,
  Languages,
  Contact,
  LayoutList,
  Pin,
  PinOff,
  Star,
  Link,
  Mic,
  Moon,
  Sun,
  Sparkles,
  Shield,
  ChevronRight,
  Trash2,
  FileIcon,
  Settings,
  Archive,
  ArchiveRestore,
  Smartphone,
} from "lucide-react";
import { format, isToday, isYesterday } from "date-fns";
import { cn } from "../lib/utils";
import { motion, AnimatePresence, useMotionValue, useAnimation } from "motion/react";
import EmojiPicker, { Theme } from 'emoji-picker-react';
import { SANDESH_AI_BOT_ID } from "../constants";
import { NativeBridge } from "../services/nativeBridge";
import {
  ChatsSettingsView,
  NotificationsSettingsView,
  StorageSettingsView,
  HelpCenterView,
  BroadcastModal,
  ListsModal,
  ChangePhoneModal,
  LanguageModal,
} from "./SettingsSubviews";

export interface SidebarOverview {
  unreadChats: Array<{
    id: string;
    title: string;
    photoURL: string;
    lastMessage: string;
    unreadCount: number;
    lastMessageAt: number;
  }>;
  onlineUsers: UserProfile[];
  totalUnread: number;
  aiChatId?: string;
}

export interface SidebarQuickAction {
  type: "new-chat" | "new-group" | "open-ai" | "updates" | "open-user";
  prompt?: string;
  user?: UserProfile;
  ts: number;
}

interface SidebarProps {
  onSelectChat: (chatId: string) => void;
  selectedChatId?: string;
  onStartCall?: (targetUsers: UserProfile[], type: "voice" | "video") => void;
  onOverviewChange?: (overview: SidebarOverview) => void;
  quickAction?: SidebarQuickAction | null;
}

type SidebarView =
  | "chats"
  | "updates"
  | "communities"
  | "calls"
  | "contacts"
  | "archived"
  | "profile"
  | "profile-account"
  | "profile-edit"
  | "profile-qrcode"
  | "profile-privacy"
  | "profile-security"
  | "profile-chats"
  | "profile-notifications"
  | "profile-storage"
  | "profile-help"
  | "new-group-select"
  | "new-group-info"
  | "new-contact"
  | "new-community-intro"
  | "new-community-info"
  | "starred-messages"
  | "contact-profile";

export const Sidebar: React.FC<SidebarProps> = ({
  onSelectChat,
  selectedChatId,
  onStartCall,
  onOverviewChange,
  quickAction,
}) => {
  const { profile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const [view, setView] = useState<SidebarView>("chats");
  const [chats, setChats] = useState<Chat[]>([]);
  const [chatProfiles, setChatProfiles] = useState<Record<string, UserProfile>>(
    {},
  );
  const [selectedContactProfile, setSelectedContactProfile] = useState<UserProfile | null>(null);
  const [contactProfileMediaOpen, setContactProfileMediaOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [showContactSearch, setShowContactSearch] = useState(false);
  const [specificSearch, setSpecificSearch] = useState("");
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [matchingUsers, setMatchingUsers] = useState<UserProfile[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [pastCalls, setPastCalls] = useState<Call[]>([]);
  const [statusPosts, setStatusPosts] = useState<StatusPost[]>([]);
  const [starredMessages, setStarredMessages] = useState<
    (Message & { chatId: string })[]
  >([]);
  const [editingStatus, setEditingStatus] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingPhoto, setEditingPhoto] = useState(false);
  const [newStatus, setNewStatus] = useState("");
  const [newName, setNewName] = useState("");
  const [newPhotoURL, setNewPhotoURL] = useState("");
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showMobileModal, setShowMobileModal] = useState(false);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "unread" | "favorites" | "groups" | "online" | "offline"
  >("all");
  const [callFilter, setCallFilter] = useState<"all" | "missed">("all");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [pullProgress, setPullProgress] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [privacySettings, setPrivacySettings] = useState({
    lastSeen: "Everyone",
    profilePhoto: "Everyone",
    about: "Everyone",
    status: "My contacts",
    readReceipts: true,
  });

  useEffect(() => {
    if (profile?.privacySettings) {
      setPrivacySettings({
        lastSeen: profile.privacySettings.lastSeen || "Everyone",
        profilePhoto: profile.privacySettings.profilePhoto || "Everyone",
        about: profile.privacySettings.about || "Everyone",
        status: profile.privacySettings.status || "My contacts",
        readReceipts: profile.privacySettings.readReceipts ?? true,
      });
    }
  }, [profile?.privacySettings]);

  const updatePrivacySettings = async (newSettings: typeof privacySettings) => {
    setPrivacySettings(newSettings);
    if (!profile) return;
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        privacySettings: newSettings,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "users");
    }
  };

  const scrollRef = React.useRef<HTMLDivElement>(null);

  // Handle scroll to show/hide scroll-to-top button
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let startY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      if (el.scrollTop === 0) {
        startY = e.touches[0].pageY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (el.scrollTop === 0) {
        const moveY = e.touches[0].pageY;
        const diff = moveY - startY;
        if (diff > 0) {
          setPullProgress(Math.min(diff / 2, 80));
        }
      } else {
        setPullProgress(0);
      }
      setShowScrollTop(el.scrollTop > 500);
      updateScrollProgress();
    };

    const handleTouchEnd = () => {
      if (pullProgress >= 60) {
        setIsRefreshing(true);
        // Simulate refresh
        setTimeout(() => {
          setIsRefreshing(false);
          setPullProgress(0);
        }, 1500);
      } else {
        setPullProgress(0);
      }
    };

    const updateScrollProgress = () => {
      const scrollPx = el.scrollTop;
      const winHeightPx = el.scrollHeight - el.clientHeight;
      if (winHeightPx > 0) {
        setScrollProgress((scrollPx / winHeightPx) * 100);
      }
    };

    const handleScroll = () => {
      setShowScrollTop(el.scrollTop > 500);
      updateScrollProgress();
    };

    el.addEventListener("touchstart", handleTouchStart);
    el.addEventListener("touchmove", handleTouchMove);
    el.addEventListener("touchend", handleTouchEnd);
    el.addEventListener("scroll", handleScroll);

    return () => {
      el.removeEventListener("touchstart", handleTouchStart);
      el.removeEventListener("touchmove", handleTouchMove);
      el.removeEventListener("touchend", handleTouchEnd);
      el.removeEventListener("scroll", handleScroll);
    };
  }, [view, pullProgress]);

  const scrollToTop = () => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Group related state
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<
    UserProfile[]
  >([]);
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");

  // New Contact related state
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactCountryCode, setContactCountryCode] = useState("+91");
  const [newPhone, setNewPhone] = useState("");
  const [syncToPhone, setSyncToPhone] = useState(false);
  const [lookupUser, setLookupUser] = useState<UserProfile | null>(null);
  const [isSearchingPhone, setIsSearchingPhone] = useState(false);
  const [contactSearchLookup, setContactSearchLookup] = useState<UserProfile | null>(null);
  const [isSearchingContactSearch, setIsSearchingContactSearch] = useState(false);

  // New Community related state
  const [communityName, setCommunityName] = useState("");
  const [communityDescription, setCommunityDescription] = useState(
    "Hi everyone! This community is for members to chat in topic-based groups and get important announcements.",
  );
  const [isLoading, setIsLoading] = useState(false);
  const [personalContacts, setPersonalContacts] = useState<any[]>([]);
  const [chatToDelete, setChatToDelete] = useState<Chat | null>(null);
  const [isDeletingChat, setIsDeletingChat] = useState(false);
  const [swipedChatId, setSwipedChatId] = useState<string | null>(null);
  const [toastState, setToastState] = useState<{ text: string; onUndo?: () => void } | null>(null);
  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const [settingsSearch, setSettingsSearch] = useState("");
  const [showSettingsSearch, setShowSettingsSearch] = useState(false);
  const [showBroadcastModal, setShowBroadcastModal] = useState(false);
  const [showListsModal, setShowListsModal] = useState(false);
  const [showChangePhoneModal, setShowChangePhoneModal] = useState(false);
  const [showLanguageModal, setShowLanguageModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);
  const [appLanguage, setAppLanguage] = useState<string>(
    () => localStorage.getItem("sandesh_language") || "English",
  );
  const [contactToDelete, setContactToDelete] = useState<{ id: string; name: string } | null>(null);
  const [groupDisappearingDuration, setGroupDisappearingDuration] = useState<number>(0);
  const [groupAdminOnly, setGroupAdminOnly] = useState<boolean>(false);
  const [isCreatingGroup, setIsCreatingGroup] = useState<boolean>(false);
  const [showCallsMenu, setShowCallsMenu] = useState(false);
  const [showCommunitiesMenu, setShowCommunitiesMenu] = useState(false);
  const [showJoinInviteModal, setShowJoinInviteModal] = useState(false);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [pendingInvite, setPendingInvite] = useState<{
    code: string;
    invite: GroupInvite | null;
    loading: boolean;
    joining?: boolean;
    error?: string;
  } | null>(null);

  const showToast = (msg: string, onUndo?: () => void) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToastState({ text: msg, onUndo });
    toastTimerRef.current = setTimeout(() => {
      setToastState(null);
    }, onUndo ? 4500 : 3000);
  };

  const handleDeleteChat = async (chatId: string) => {
    setIsDeletingChat(true);
    try {
      const chat = chats.find((c) => c.id === chatId);
      if (chat?.participants.includes(SANDESH_AI_BOT_ID) && profile) {
        localStorage.setItem(`sandesh_ai_deleted_${profile.uid}`, 'true');
      }
      await deleteDoc(doc(db, "chats", chatId));
      if (selectedChatId === chatId) {
        onSelectChat("");
      }
      setChatToDelete(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `chats/${chatId}`);
    } finally {
      setIsDeletingChat(false);
    }
  };

  // Initialize Sandesh AI
  useEffect(() => {
    if (!profile) return;

    const initAI = async () => {
      try {
        // 1. Ensure Bot User exists
        const botRef = doc(db, "users", SANDESH_AI_BOT_ID);
        const botSnap = await getDoc(botRef);
        if (!botSnap.exists()) {
          await setDoc(botRef, {
            uid: SANDESH_AI_BOT_ID,
            displayName: "Sandesh AI",
            photoURL:
              "https://img.freepik.com/free-vector/ai-technology-brain-background-digital-transformation-concept_53876-112222.jpg",
            status: "AI Assistant",
            isOnline: true,
            isBot: true,
            email: "ai@sandesh.chat",
          });
        }

        // 2. Ensure Chat with Bot exists
        const chatsRef = collection(db, "chats");
        const aiChatQuery = query(
          chatsRef,
          where("participants", "array-contains", profile.uid),
          where("type", "==", "private"),
        );
        const aiChatSnap = await getDocs(aiChatQuery);
        const existingAiChat = aiChatSnap.docs.find((d) =>
          (d.data() as Chat).participants.includes(SANDESH_AI_BOT_ID),
        );

        const isDismissed = localStorage.getItem(`sandesh_ai_deleted_${profile.uid}`);
        if (!existingAiChat && !isDismissed) {
          const newChatRef = await addDoc(chatsRef, {
            participants: [profile.uid, SANDESH_AI_BOT_ID],
            type: "private",
            lastMessage: "Hi! I am Sandesh AI. How can I help you today?",
            lastMessageAt: Date.now(),
            lastSenderId: SANDESH_AI_BOT_ID,
            unreadCount: { [profile.uid]: 1 },
            createdAt: Date.now(),
            createdBy: profile.uid,
            typing: [],
            pinnedBy: [profile.uid],
          });

          // Add first message to the messages subcollection
          await addDoc(collection(db, "chats", newChatRef.id, "messages"), {
            senderId: SANDESH_AI_BOT_ID,
            text: "Hi! I am Sandesh AI. How can I help you today?",
            timestamp: Date.now(),
            type: "text",
            readBy: [],
          });
        } else {
          // If profile has photoURL missing (legacy), update it
          if (!botSnap.exists() || !botSnap.data().photoURL) {
            await setDoc(
              botRef,
              {
                uid: SANDESH_AI_BOT_ID,
                displayName: "Sandesh AI",
                photoURL:
                  "https://img.freepik.com/free-vector/ai-technology-brain-background-digital-transformation-concept_53876-112222.jpg",
                status: "AI Assistant",
                isOnline: true,
                isBot: true,
                email: "ai@sandesh.chat",
              },
              { merge: true },
            );
          }
        }
      } catch (error) {
        console.error("Error initializing AI:", error);
      }
    };

    initAI();
  }, [profile]);

  // Listen to active chats
  useEffect(() => {
    if (!profile) return;

    const chatsQuery = query(
      collection(db, "chats"),
      where("participants", "array-contains", profile.uid),
      orderBy("lastMessageAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      chatsQuery,
      (snapshot) => {
        const chatList = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() }) as Chat,
        );
        setChats(chatList);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "chats");
      },
    );

    return () => unsubscribe();
  }, [profile]);

  // Real-time profiles sync for all participants in chats, calls, and status updates
  useEffect(() => {
    if (!profile) return;

    const chatParticipantIds = chats.flatMap((c) => c.participants);
    const callParticipantIds = pastCalls.flatMap((c) => c.participants);
    const statusUserIds = statusPosts.map((s) => s.userId);
    const participantIds = Array.from(
      new Set([...chatParticipantIds, ...callParticipantIds, ...statusUserIds]),
    ).filter((id) => id && id !== profile.uid) as string[];

    if (participantIds.length === 0) return;

    const chunks: string[][] = [];
    for (let i = 0; i < participantIds.length; i += 30) {
      chunks.push(participantIds.slice(i, i + 30));
    }

    const unsubscribes = chunks.map((chunk) => {
      const q = query(collection(db, "users"), where("uid", "in", chunk));
      return onSnapshot(
        q,
        (snapshot) => {
          const updated: Record<string, UserProfile> = {};
          snapshot.docs.forEach((docSnap) => {
            const data = docSnap.data() as UserProfile;
            updated[data.uid] = data;
          });
          setChatProfiles((prev) => ({ ...prev, ...updated }));
        },
        (error) => {
          console.error("Error syncing user profiles:", error);
        },
      );
    });

    return () => {
      unsubscribes.forEach((unsub) => unsub());
    };
  }, [chats, pastCalls, statusPosts, profile]);

  // Handle click outside to close dropdown menus
  useEffect(() => {
    const handleOutsideClick = () => {
      if (showMoreMenu) setShowMoreMenu(false);
      if (showCallsMenu) setShowCallsMenu(false);
      if (showCommunitiesMenu) setShowCommunitiesMenu(false);
    };
    window.addEventListener("click", handleOutsideClick);
    return () => window.removeEventListener("click", handleOutsideClick);
  }, [showMoreMenu, showCallsMenu, showCommunitiesMenu]);

  // Listen to call history in real time
  useEffect(() => {
    if (!profile) return;

    const q = query(
      collection(db, "calls"),
      where("participants", "array-contains", profile.uid),
      orderBy("createdAt", "desc"),
      limit(50),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const callsList = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() }) as Call,
        );
        setPastCalls(callsList);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "calls");
      },
    );

    return () => unsubscribe();
  }, [profile]);

  // Real-time users directory for contacts and group creation
  useEffect(() => {
    if (!profile) return;
    const q = query(collection(db, "users"), limit(100));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const usersList = snapshot.docs
          .map((doc) => doc.data() as UserProfile)
          .filter((u) => u.uid && u.uid !== profile.uid && u.uid !== SANDESH_AI_BOT_ID);
        setAllUsers(usersList);
      },
      (error) => {
        console.error("Error fetching users in real time:", error);
      },
    );
    return () => unsubscribe();
  }, [profile]);

  // Continuously sync personal contacts in real time across the app
  useEffect(() => {
    if (!profile) {
      setPersonalContacts([]);
      return;
    }
    const contactsRef = collection(db, "users", profile.uid, "contacts");
    const unsubscribe = onSnapshot(
      contactsRef,
      (snapshot) => {
        const list = snapshot.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }) as any)
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        setPersonalContacts(list);
      },
      (error) => {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `users/${profile.uid}/contacts`,
        );
      },
    );
    return () => unsubscribe();
  }, [profile]);

  const normalizePhone = (phone?: string) => (phone || "").replace(/[\s\-()]/g, "").trim();

  const resolveContactUser = (contact: any): UserProfile | undefined => {
    if (contact.uid) {
      const byUid = allUsers.find((u) => u.uid === contact.uid) || chatProfiles[contact.uid];
      if (byUid) return byUid;
    }
    const emailLower = (contact.email || "").trim().toLowerCase();
    if (emailLower) {
      const byEmail = allUsers.find((u) => (u.email || "").trim().toLowerCase() === emailLower);
      if (byEmail) return byEmail;
    }
    const phoneNorm = normalizePhone(contact.phoneNumber);
    if (phoneNorm.length >= 6) {
      const byPhone = allUsers.find((u) => {
        const uPhone = normalizePhone(u.phoneNumber);
        return uPhone.length >= 6 && (uPhone === phoneNorm || uPhone.endsWith(phoneNorm) || phoneNorm.endsWith(uPhone));
      });
      if (byPhone) return byPhone;
    }
    return undefined;
  };

  // Real-time user lookup by phone or email in New Contact form
  useEffect(() => {
    const cleanPhone = newPhone.trim();
    const fullPhone = cleanPhone.startsWith("+") ? normalizePhone(cleanPhone) : normalizePhone(`${contactCountryCode}${cleanPhone}`);
    const cleanEmail = contactEmail.trim().toLowerCase();

    if (cleanPhone.length < 7 && !cleanEmail.includes("@")) {
      setLookupUser(null);
      setIsSearchingPhone(false);
      return;
    }

    // Immediate match from real-time allUsers stream
    const instantMatch = allUsers.find((u) => {
      if (cleanEmail.includes("@") && (u.email || "").trim().toLowerCase() === cleanEmail) {
        return true;
      }
      if (cleanPhone.length >= 7 && u.phoneNumber) {
        const uPhone = normalizePhone(u.phoneNumber);
        const rawNorm = normalizePhone(cleanPhone);
        return uPhone === fullPhone || uPhone === rawNorm || uPhone.endsWith(rawNorm);
      }
      return false;
    });

    if (instantMatch) {
      setLookupUser(instantMatch);
      setIsSearchingPhone(false);
      return;
    }

    let unsubscribe: (() => void) | null = null;
    setIsSearchingPhone(true);

    const timer = setTimeout(() => {
      const q = cleanEmail.includes("@")
        ? query(collection(db, "users"), where("email", "==", contactEmail.trim()))
        : query(collection(db, "users"), where("phoneNumber", "==", cleanPhone.startsWith("+") ? cleanPhone : fullPhone));

      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          if (!snapshot.empty) {
            const matched = snapshot.docs[0].data() as UserProfile;
            setLookupUser(matched.uid !== profile?.uid ? matched : null);
          } else {
            setLookupUser(null);
          }
          setIsSearchingPhone(false);
        },
        (err) => {
          console.error("Error looking up user:", err);
          setIsSearchingPhone(false);
        },
      );
    }, 350);

    return () => {
      clearTimeout(timer);
      if (unsubscribe) unsubscribe();
    };
  }, [newPhone, contactEmail, contactCountryCode, allUsers, profile?.uid]);

  // Real-time lookup in Contacts Search (phone or email)
  useEffect(() => {
    const trimmed = contactSearch.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    const isPhone = trimmed.length >= 8 && /^\+?\d+$/.test(trimmed);

    if (!isEmail && !isPhone) {
      setContactSearchLookup(null);
      setIsSearchingContactSearch(false);
      return;
    }

    const instantMatch = allUsers.find((u) => {
      if (isEmail) return (u.email || "").trim().toLowerCase() === trimmed.toLowerCase();
      return normalizePhone(u.phoneNumber) === normalizePhone(trimmed);
    });

    if (instantMatch) {
      setContactSearchLookup(instantMatch);
      setIsSearchingContactSearch(false);
      return;
    }

    let unsubscribe: (() => void) | null = null;
    setIsSearchingContactSearch(true);

    const timer = setTimeout(() => {
      const q = isEmail
        ? query(collection(db, "users"), where("email", "==", trimmed))
        : query(collection(db, "users"), where("phoneNumber", "==", trimmed));
      unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          if (!snapshot.empty) {
            const matched = snapshot.docs[0].data() as UserProfile;
            setContactSearchLookup(matched.uid !== profile?.uid ? matched : null);
          } else {
            setContactSearchLookup(null);
          }
          setIsSearchingContactSearch(false);
        },
        (err) => {
          console.error("Error looking up contact:", err);
          setIsSearchingContactSearch(false);
        },
      );
    }, 350);

    return () => {
      clearTimeout(timer);
      if (unsubscribe) unsubscribe();
    };
  }, [contactSearch, allUsers, profile?.uid]);

  const handleSearch = (val: string) => {
    setSearch(val);
    const trimmed = val.trim().toLowerCase();
    if (trimmed.length < 2) {
      setMatchingUsers([]);
      return;
    }

    const matches = allUsers.filter(
      (u) =>
        u.uid !== profile?.uid &&
        (u.displayName?.toLowerCase().includes(trimmed) ||
          (u.phoneNumber || "").toLowerCase().includes(trimmed) ||
          (u.email || "").toLowerCase().includes(trimmed) ||
          (u.status || "").toLowerCase().includes(trimmed)),
    );
    setMatchingUsers(matches);
  };

  // Listen to starred messages across all chats
  useEffect(() => {
    if (!profile || view !== "starred-messages") return;

    if (chats.length === 0) {
      setStarredMessages([]);
      return;
    }

    const unsubscribes: (() => void)[] = [];
    const allStarredMsgs = new Map<string, Message & { chatId: string }>();

    chats.forEach((chat) => {
      const q = query(
        collection(db, "chats", chat.id, "messages"),
        where("starredBy", "array-contains", profile.uid)
      );

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "removed") {
              allStarredMsgs.delete(change.doc.id);
            } else {
              allStarredMsgs.set(change.doc.id, {
                id: change.doc.id,
                chatId: chat.id,
                ...change.doc.data(),
              } as Message & { chatId: string });
            }
          });
          
          const sorted = Array.from(allStarredMsgs.values()).sort(
            (a, b) => b.timestamp - a.timestamp
          );
          setStarredMessages(sorted);
        },
        (error) => {
          console.error("Starred messages error:", error);
        }
      );
      unsubscribes.push(unsub);
    });

    return () => unsubscribes.forEach((unsub) => unsub());
  }, [profile, view, chats]);

  const openAiChat = async (initialPrompt?: string) => {
    if (!profile) return;
    try {
      if (typeof initialPrompt === "string" && initialPrompt.trim()) {
        sessionStorage.setItem("sandesh_pending_ai_prompt", initialPrompt.trim());
      }
      localStorage.removeItem(`sandesh_ai_deleted_${profile.uid}`);
      const aiChat = chats.find((c) =>
        c.participants.includes(SANDESH_AI_BOT_ID),
      );
      if (aiChat) {
        onSelectChat(aiChat.id);
        setView("chats");
        setSearch("");
        return;
      }

      // Ensure bot user exists in Firestore
      const botRef = doc(db, "users", SANDESH_AI_BOT_ID);
      const botSnap = await getDoc(botRef);
      if (!botSnap.exists()) {
        await setDoc(botRef, {
          uid: SANDESH_AI_BOT_ID,
          displayName: "Sandesh AI",
          photoURL:
            "https://img.freepik.com/free-vector/ai-technology-brain-background-digital-transformation-concept_53876-112222.jpg",
          status: "AI Assistant",
          isOnline: true,
          isBot: true,
          email: "ai@sandesh.chat",
        });
      }

      // Create AI chat
      const chatsRef = collection(db, "chats");
      const newChatRef = await addDoc(chatsRef, {
        participants: [profile.uid, SANDESH_AI_BOT_ID],
        type: "private",
        lastMessage: "Hi! I am Sandesh AI. How can I help you today?",
        lastMessageAt: Date.now(),
        lastSenderId: SANDESH_AI_BOT_ID,
        unreadCount: { [profile.uid]: 0 },
        createdAt: Date.now(),
        createdBy: profile.uid,
        typing: [],
        pinnedBy: [profile.uid],
      });

      await addDoc(collection(db, "chats", newChatRef.id, "messages"), {
        senderId: SANDESH_AI_BOT_ID,
        text: "Hi! I am Sandesh AI. How can I help you today?",
        timestamp: Date.now(),
        type: "text",
        readBy: [],
      });

      onSelectChat(newChatRef.id);
      setView("chats");
      setSearch("");
    } catch (error) {
      console.error("Error opening AI chat:", error);
    }
  };

  // Handle quick-launch actions triggered from desktop Welcome Hub
  useEffect(() => {
    if (!quickAction) return;
    if (quickAction.type === "new-chat") {
      setView("contacts");
    } else if (quickAction.type === "new-group") {
      setView("new-group-select");
    } else if (quickAction.type === "updates") {
      setView("updates");
    } else if (quickAction.type === "open-ai") {
      openAiChat(quickAction.prompt);
    } else if (quickAction.type === "open-user" && quickAction.user) {
      startChat(quickAction.user);
    }
  }, [quickAction?.ts]);

  // Keyboard shortcut Ctrl/Cmd + K to focus homepage search
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setView("chats");
        requestAnimationFrame(() => searchInputRef.current?.focus());
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // Sync live homepage overview to desktop Home Hub without extra Firestore listeners
  useEffect(() => {
    if (!onOverviewChange || !profile) return;
    const unreadChats = chats
      .filter((c) => !c.archivedBy?.includes(profile.uid) && (c.unreadCount?.[profile.uid] || 0) > 0)
      .map((c) => {
        const isGrp = c.type === "group" || c.type === "community";
        const otherId = c.participants.find((p) => p !== profile.uid);
        const partner = otherId ? chatProfiles[otherId] : undefined;
        const title = isGrp ? c.groupName || "Group" : partner?.displayName || "Chat";
        const photoURL = isGrp
          ? `https://ui-avatars.com/api/?name=${encodeURIComponent(title)}&background=00a884&color=fff`
          : partner?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(title)}&background=00a884&color=fff`;
        return {
          id: c.id,
          title,
          photoURL,
          lastMessage: c.lastMessage || "New message",
          unreadCount: c.unreadCount?.[profile.uid] || 0,
          lastMessageAt: c.lastMessageAt || 0,
        };
      })
      .sort((a, b) => b.lastMessageAt - a.lastMessageAt)
      .slice(0, 4);

    const totalUnread = chats.reduce(
      (acc, c) => acc + (c.archivedBy?.includes(profile.uid) ? 0 : c.unreadCount?.[profile.uid] || 0),
      0,
    );

    const onlineMap = new Map<string, UserProfile>();
    [...allUsers, ...Object.values(chatProfiles)].forEach((u) => {
      if (u && u.uid && u.uid !== profile.uid && u.uid !== SANDESH_AI_BOT_ID && u.isOnline) {
        onlineMap.set(u.uid, u);
      }
    });

    const aiChatId = chats.find((c) => c.participants.includes(SANDESH_AI_BOT_ID))?.id;

    onOverviewChange({
      unreadChats,
      onlineUsers: Array.from(onlineMap.values()).slice(0, 8),
      totalUnread,
      aiChatId,
    });
  }, [chats, chatProfiles, allUsers, profile, onOverviewChange]);

  const renderStarredMessagesView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 bg-[#008069] dark:bg-[#202c33] flex items-center px-4 gap-5 text-white shrink-0 border-b border-black/5 dark:border-white/5">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => setView("chats")}
        />
        <h1 className="text-lg font-semibold">Starred messages</h1>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
        {starredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-12 text-center space-y-4">
            <div className="w-20 h-20 bg-gray-200 dark:bg-[#202c33] rounded-full flex items-center justify-center">
              <Star className="w-10 h-10 text-gray-400 dark:text-[#8696a0]" />
            </div>
            <p className="text-[#667781] dark:text-[#8696a0] text-sm leading-relaxed">
              No starred messages. Tap and hold any message to star it, so you
              can easily find it later.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {starredMessages.map((msg) => {
              const targetChat = chats.find((c) => c.id === msg.chatId);
              const isGroupChat = targetChat?.type === "group" || targetChat?.type === "community";
              const partnerId = targetChat?.participants.find((p) => p !== profile?.uid);
              const partner = chatProfiles[partnerId || ""];
              const title = isGroupChat
                ? targetChat?.groupName || "Group"
                : partner?.displayName || "Chat";
              return (
                <div
                  key={msg.id}
                  onClick={() => {
                    onSelectChat(msg.chatId);
                    setView("chats");
                  }}
                  className="bg-white dark:bg-[#111b21] p-4 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors border-b border-gray-100 dark:border-white/5"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <img
                      src={
                        isGroupChat
                          ? `https://ui-avatars.com/api/?name=${encodeURIComponent(title)}&background=00a884&color=fff`
                          : partner?.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(title)}&background=00a884&color=fff`
                      }
                      alt=""
                      className="w-7 h-7 rounded-full object-cover"
                    />
                    <span className="text-sm font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                      {title}
                    </span>
                    <span className="text-[11px] text-[#667781] dark:text-[#8696a0] ml-auto shrink-0">
                      {format(msg.timestamp, "MM/dd h:mm a")}
                    </span>
                  </div>
                  <div className="pl-10">
                    <p className="text-[14px] text-[#54656f] dark:text-[#aebac1] line-clamp-2">
                      {msg.text}
                    </p>
                    {(msg.type === "image" || msg.type === "video") && (
                      <p className="text-[12px] text-[#00a884] font-medium mt-1">
                        {msg.type === "video" ? "🎥 Video" : "📷 Photo"}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const startChat = async (targetUser: UserProfile) => {
    const existing = chats.find(
      (c) => c.type === "private" && c.participants.includes(targetUser.uid),
    );
    if (existing) {
      onSelectChat(existing.id);
      setView("chats");
      setSearch("");
      return;
    }

    try {
      const newChatRef = await addDoc(collection(db, "chats"), {
        participants: [profile!.uid, targetUser.uid],
        type: "private",
        lastMessageAt: Date.now(),
        lastMessage: "",
        lastSenderId: profile!.uid,
        unreadCount: { [profile!.uid]: 0, [targetUser.uid]: 0 },
        createdAt: Date.now(),
        createdBy: profile!.uid,
      });

      onSelectChat(newChatRef.id);
      setView("chats");
      setSearch("");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "chats");
    }
  };

  const generateGroupInviteCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    let result = "";
    for (let i = 0; i < 12; i += 1) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const extractInviteCode = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      if (trimmed.includes("joinGroup=")) {
        const url = new URL(trimmed.startsWith("http") ? trimmed : `https://sandesh.app/?${trimmed.split("?")[1] || trimmed}`);
        const param = url.searchParams.get("joinGroup");
        if (param) return param.trim();
      }
    } catch {
      // Fallback to raw parsing
    }
    const cleaned = trimmed.split("/").pop()?.replace(/[^a-zA-Z0-9_-]/g, "") || "";
    return cleaned;
  };

  const openInviteCodePreview = async (rawCodeOrUrl: string) => {
    if (!profile) return;
    const code = extractInviteCode(rawCodeOrUrl);
    if (!code || code.length < 6) {
      setPendingInvite({
        code: rawCodeOrUrl,
        invite: null,
        loading: false,
        error: "Please enter a valid group invite link or code.",
      });
      return;
    }

    setPendingInvite({ code, invite: null, loading: true });
    try {
      const inviteSnap = await getDoc(doc(db, "group_invites", code));
      if (!inviteSnap.exists()) {
        setPendingInvite({
          code,
          invite: null,
          loading: false,
          error: "This invite link is invalid or has expired.",
        });
        return;
      }
      const inviteData = inviteSnap.data() as GroupInvite;
      if (!inviteData.active) {
        setPendingInvite({
          code,
          invite: null,
          loading: false,
          error: "This group invite link was reset by an admin.",
        });
        return;
      }
      setPendingInvite({
        code,
        invite: inviteData,
        loading: false,
      });
    } catch (error) {
      console.error("Failed to fetch group invite:", error);
      setPendingInvite({
        code,
        invite: null,
        loading: false,
        error: "Could not load group invite. Please try again.",
      });
    }
  };

  useEffect(() => {
    if (!profile) return;
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get("joinGroup");
    if (joinCode && joinCode.trim().length >= 6) {
      openInviteCodePreview(joinCode.trim());
    }
  }, [profile?.uid]);

  const handleJoinGroupViaInvite = async () => {
    if (!profile || !pendingInvite?.invite) return;
    const { invite } = pendingInvite;
    const existingChat = chats.find((c) => c.id === invite.chatId && c.participants.includes(profile.uid));
    if (existingChat) {
      onSelectChat(existingChat.id);
      setPendingInvite(null);
      setShowJoinInviteModal(false);
      setInviteCodeInput("");
      window.history.replaceState({}, "", window.location.pathname);
      showToast(`Opened ${invite.groupName}`);
      return;
    }

    setPendingInvite((prev) => (prev ? { ...prev, joining: true, error: undefined } : prev));
    try {
      const now = Date.now();
      const chatRef = doc(db, "chats", invite.chatId);
      const joinNotice = `${profile.displayName} joined via invite link`;
      await updateDoc(chatRef, {
        participants: arrayUnion(profile.uid),
        [`unreadCount.${profile.uid}`]: 0,
        lastMessage: joinNotice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });

      await addDoc(collection(db, "chats", invite.chatId, "messages"), {
        senderId: profile.uid,
        text: joinNotice,
        timestamp: now,
        type: "system",
        readBy: [profile.uid],
      });

      onSelectChat(invite.chatId);
      setView("chats");
      setPendingInvite(null);
      setShowJoinInviteModal(false);
      setInviteCodeInput("");
      window.history.replaceState({}, "", window.location.pathname);
      showToast(`Joined "${invite.groupName}"`);
    } catch (error) {
      console.error("Error joining group:", error);
      setPendingInvite((prev) =>
        prev
          ? {
              ...prev,
              joining: false,
              error: "Unable to join this group. The invite link may have been reset.",
            }
          : prev,
      );
    }
  };

  const createGroupChat = async () => {
    if (!profile || !groupName.trim() || selectedGroupMembers.length === 0 || isCreatingGroup)
      return;

    setIsCreatingGroup(true);
    try {
      const trimmedName = groupName.trim();
      const trimmedDescription = groupDescription.trim();
      const participantIds = Array.from(
        new Set([profile.uid, ...selectedGroupMembers.map((m) => m.uid)]),
      );
      const now = Date.now();
      const inviteCode = generateGroupInviteCode();
      const createdNotice = `${profile.displayName} created group "${trimmedName}"`;

      const newChatRef = await addDoc(collection(db, "chats"), {
        participants: participantIds,
        admins: [profile.uid],
        adminOnly: groupAdminOnly,
        inviteCode,
        type: "group",
        groupName: trimmedName,
        description: trimmedDescription,
        disappearingDuration: groupDisappearingDuration,
        lastMessageAt: now,
        lastMessage: createdNotice,
        lastSenderId: profile.uid,
        unreadCount: participantIds.reduce(
          (acc, id) => ({ ...acc, [id]: 0 }),
          {},
        ),
        createdAt: now,
        createdBy: profile.uid,
      });

      await Promise.all([
        setDoc(doc(db, "group_invites", inviteCode), {
          inviteCode,
          chatId: newChatRef.id,
          groupName: trimmedName,
          description: trimmedDescription,
          participantCount: participantIds.length,
          createdBy: profile.uid,
          createdAt: now,
          active: true,
        }),
        addDoc(collection(db, "chats", newChatRef.id, "messages"), {
          senderId: profile.uid,
          text:
            selectedGroupMembers.length > 0
              ? `${createdNotice} and added ${selectedGroupMembers
                  .slice(0, 3)
                  .map((m) => m.displayName.split(" ")[0])
                  .join(", ")}${
                  selectedGroupMembers.length > 3
                    ? ` +${selectedGroupMembers.length - 3} more`
                    : ""
                }`
              : createdNotice,
          timestamp: now,
          type: "system",
          readBy: [profile.uid],
        }),
      ]);

      onSelectChat(newChatRef.id);
      setView("chats");
      setSearch("");
      setGroupName("");
      setGroupDescription("");
      setGroupDisappearingDuration(0);
      setGroupAdminOnly(false);
      setSelectedGroupMembers([]);
      showToast(`Group "${trimmedName}" created`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "chats");
    } finally {
      setIsCreatingGroup(false);
    }
  };

  const toggleMemberSelection = (user: UserProfile) => {
    setSelectedGroupMembers((prev) => {
      if (prev.find((u) => u.uid === user.uid)) {
        return prev.filter((u) => u.uid !== user.uid);
      }
      return [...prev, user];
    });
  };

  const renderNewGroupSelectView = () => {
    const queryLower = search.trim().toLowerCase();
    const savedContactUsers = Array.from(
      new Map(
        personalContacts
          .map((c) => resolveContactUser(c))
          .filter((u): u is UserProfile => Boolean(u && u.uid !== profile?.uid && u.uid !== SANDESH_AI_BOT_ID))
          .map((u) => [u.uid, u]),
      ).values(),
    );
    const savedIds = new Set(savedContactUsers.map((u) => u.uid));
    const otherSandeshUsers = allUsers.filter(
      (u) => u.uid !== profile?.uid && u.uid !== SANDESH_AI_BOT_ID && !savedIds.has(u.uid),
    );

    const matchesQuery = (u: UserProfile) => {
      if (!queryLower) return true;
      return (
        (u.displayName || "").toLowerCase().includes(queryLower) ||
        (u.email || "").toLowerCase().includes(queryLower) ||
        (u.phoneNumber || "").toLowerCase().includes(queryLower) ||
        (u.status || "").toLowerCase().includes(queryLower)
      );
    };

    const filteredSaved = savedContactUsers.filter(matchesQuery);
    const filteredOther = otherSandeshUsers.filter(matchesQuery);

    const renderSelectableRow = (user: UserProfile) => {
      const isSelected = Boolean(selectedGroupMembers.find((u) => u.uid === user.uid));
      return (
        <div
          key={user.uid}
          onClick={() => toggleMemberSelection(user)}
          className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors"
        >
          <div className="relative shrink-0 w-12 h-12 rounded-full overflow-hidden border border-gray-100 dark:border-white/10 bg-[#dfe5e7] dark:bg-[#202c33] flex items-center justify-center">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              <Users className="w-6 h-6 text-[#54656f] dark:text-[#aebac1]" />
            )}
            {user.isOnline && (
              <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#00a884] border-2 border-white dark:border-[#111b21]" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 className="font-medium text-[#111b21] dark:text-[#e9edef] truncate">
              {user.displayName}
            </h3>
            <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
              {user.status || user.email || user.phoneNumber || "Available on Sandesh"}
            </p>
          </div>
          <div
            className={cn(
              "w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all shrink-0",
              isSelected
                ? "bg-[#00a884] border-[#00a884] text-white scale-105"
                : "border-gray-300 dark:border-gray-600",
            )}
          >
            {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
          </div>
        </div>
      );
    };

    return (
      <div className="w-full h-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-left duration-300 relative">
        <div className="h-16 flex items-center px-4 gap-5 shrink-0 border-b border-gray-100 dark:border-white/5 bg-[#008069] dark:bg-[#202c33] text-white py-2">
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setView("contacts");
            }}
            className="p-1.5 -ml-1.5 rounded-full hover:bg-white/10 transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <div className="flex-1 flex flex-col min-w-0">
            <h2 className="font-semibold text-lg leading-tight truncate">
              New group
            </h2>
            <span className="text-white/80 text-xs font-medium">
              {selectedGroupMembers.length > 0
                ? `${selectedGroupMembers.length} of ${savedContactUsers.length + otherSandeshUsers.length} selected`
                : "Select contacts to invite · Step 1 of 2"}
            </span>
          </div>
        </div>

        <div className="px-4 py-2 shrink-0 border-b border-gray-100 dark:border-white/5 flex items-center gap-3 bg-white dark:bg-[#111b21]">
          <Search className="w-5 h-5 text-[#667781] dark:text-[#8696a0]" />
          <input
            type="text"
            placeholder="Search name, email, or phone..."
            className="bg-transparent border-none outline-none text-[15px] w-full py-2 text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] dark:placeholder:text-[#8696a0]"
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => handleSearch("")}
              className="p-1 rounded-full hover:bg-gray-100 dark:hover:bg-white/10"
              aria-label="Clear search"
            >
              <X className="w-5 h-5 text-[#54656f] dark:text-[#aebac1]" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar pb-24">
          {selectedGroupMembers.length > 0 && (
            <div className="flex gap-4 p-4 overflow-x-auto no-scrollbar border-b border-gray-100 dark:border-white/5 bg-gray-50/60 dark:bg-[#182229]">
              {selectedGroupMembers.map((member) => (
                <div
                  key={member.uid}
                  className="flex flex-col items-center gap-1 shrink-0 relative animate-in zoom-in duration-200"
                >
                  <div className="relative">
                    <img
                      src={member.photoURL}
                      className="w-12 h-12 rounded-full border-2 border-white dark:border-[#2a3942] shadow-sm object-cover"
                      alt={member.displayName}
                    />
                    <button
                      type="button"
                      onClick={() => toggleMemberSelection(member)}
                      className="absolute -top-1 -right-1 bg-gray-500 text-white w-5 h-5 rounded-full flex items-center justify-center hover:bg-gray-600"
                      aria-label={`Remove ${member.displayName}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                  <span className="text-[11px] text-[#667781] dark:text-[#aebac1] font-medium max-w-[54px] truncate">
                    {member.displayName.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          )}

          {filteredSaved.length === 0 && filteredOther.length === 0 ? (
            <div className="px-6 py-10 text-center space-y-3">
              <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                {queryLower
                  ? "No matching contacts or users found"
                  : "No other Sandesh users found yet"}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                {queryLower
                  ? "Try a different name, email, or phone number."
                  : "Add contacts first or wait for friends to sign in to Sandesh."}
              </p>
              {!queryLower && (
                <button
                  type="button"
                  onClick={() => setView("new-contact")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold transition-colors shadow-sm"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add a contact</span>
                </button>
              )}
            </div>
          ) : (
            <>
              {filteredSaved.length > 0 && (
                <div className="py-1">
                  <p className="px-5 py-2.5 text-[12px] text-[#00a884] font-bold uppercase tracking-wider">
                    Contacts on Sandesh ({filteredSaved.length})
                  </p>
                  {filteredSaved.map(renderSelectableRow)}
                </div>
              )}

              {filteredOther.length > 0 && (
                <div className="py-1 border-t border-gray-100 dark:border-white/5">
                  <p className="px-5 py-2.5 text-[12px] text-[#667781] dark:text-[#8696a0] font-bold uppercase tracking-wider">
                    People on Sandesh ({filteredOther.length})
                  </p>
                  {filteredOther.map(renderSelectableRow)}
                </div>
              )}
            </>
          )}
        </div>

        {selectedGroupMembers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setView("new-group-info");
            }}
            className="absolute bottom-6 right-5 w-14 h-14 bg-[#00a884] text-white rounded-2xl shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform z-50 animate-in slide-in-from-bottom duration-300"
            aria-label="Next step"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        )}
      </div>
    );
  };

  const renderNewGroupInfoView = () => {
    const disappearingOptions = [
      { label: "Off", seconds: 0 },
      { label: "24 hours", seconds: 86400 },
      { label: "7 days", seconds: 604800 },
      { label: "90 days", seconds: 7776000 },
    ];
    const currentDisappearingLabel =
      disappearingOptions.find((o) => o.seconds === groupDisappearingDuration)?.label || "Off";

    return (
      <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300 relative">
        <div className="h-16 flex items-center px-4 gap-5 shrink-0 border-b border-gray-100 dark:border-white/5 bg-[#008069] dark:bg-[#202c33] text-white py-2">
          <ArrowLeft
            className="w-6 h-6 cursor-pointer"
            onClick={() => setView("new-group-select")}
          />
          <div className="flex-1 flex flex-col">
            <h2 className="font-semibold text-lg leading-tight">New group info</h2>
            <span className="text-white/80 text-xs font-medium">Step 2 of 2</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#f0f2f5] dark:bg-[#111b21] custom-scrollbar pb-24">
          <div className="bg-white dark:bg-[#111b21] p-6 space-y-6 border-b border-gray-100 dark:border-white/5">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 bg-[#dfe5e7] dark:bg-[#202c33] rounded-full flex items-center justify-center text-[#54656f] dark:text-[#aebac1] shrink-0">
                <Users className="w-7 h-7" />
              </div>
              <div className="flex-1 border-b-2 border-[#00a884] py-1 flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Enter group name"
                  className="bg-transparent border-none outline-none text-lg w-full text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] dark:placeholder:text-[#8696a0]"
                  autoFocus
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-start gap-5">
              <div className="w-16 flex justify-center pt-2">
                <Pencil className="w-5 h-5 text-[#667781] dark:text-[#8696a0]" />
              </div>
              <div className="flex-1 border-b border-gray-200 dark:border-white/10 py-1">
                <textarea
                  placeholder="Group description (optional)"
                  className="bg-transparent border-none outline-none text-sm w-full text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781] dark:placeholder:text-[#8696a0] resize-none min-h-[60px]"
                  value={groupDescription}
                  onChange={(e) => setGroupDescription(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  const idx = disappearingOptions.findIndex(
                    (o) => o.seconds === groupDisappearingDuration,
                  );
                  const next = disappearingOptions[(idx + 1) % disappearingOptions.length];
                  setGroupDisappearingDuration(next.seconds);
                }}
                className="w-full flex items-center justify-between group cursor-pointer text-left py-1"
              >
                <div className="flex flex-col">
                  <span className="text-[#111b21] dark:text-[#e9edef] font-medium">
                    Disappearing messages
                  </span>
                  <span className="text-xs text-[#00a884] font-medium">
                    {currentDisappearingLabel}
                  </span>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400" />
              </button>
              <button
                type="button"
                onClick={() => setGroupAdminOnly((prev) => !prev)}
                className="w-full flex items-center justify-between group cursor-pointer text-left py-1"
              >
                <div className="flex flex-col">
                  <span className="text-[#111b21] dark:text-[#e9edef] font-medium">
                    Group permissions
                  </span>
                  <span className="text-xs text-[#667781] dark:text-[#8696a0]">
                    {groupAdminOnly ? "Only admins can edit group info" : "All members can send & edit"}
                  </span>
                </div>
                <div
                  className={cn(
                    "w-10 h-5 rounded-full p-0.5 transition-colors flex items-center",
                    groupAdminOnly ? "bg-[#00a884] justify-end" : "bg-gray-300 dark:bg-gray-600 justify-start",
                  )}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </div>
              </button>
            </div>
          </div>

          <div className="mt-2 bg-white dark:bg-[#111b21] px-6 py-4 border-y border-gray-100 dark:border-white/5">
            <p className="text-[#667781] dark:text-[#8696a0] text-xs font-semibold uppercase tracking-wider mb-4">
              Members: {selectedGroupMembers.length}
            </p>
            <div className="flex flex-wrap gap-4">
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-14 h-14 bg-[#00a884] rounded-full flex items-center justify-center text-white cursor-pointer hover:scale-105 transition-transform"
                  onClick={() => setView("new-group-select")}
                >
                  <UserPlus className="w-6 h-6" />
                </div>
                <span className="text-xs text-[#667781] dark:text-[#8696a0]">Add</span>
              </div>
              {selectedGroupMembers.map((member) => (
                <div
                  key={`info-${member.uid}`}
                  className="flex flex-col items-center gap-2"
                >
                  <img
                    src={member.photoURL}
                    className="w-14 h-14 rounded-full border border-gray-100 dark:border-white/10 object-cover"
                    alt=""
                  />
                  <span className="text-xs text-[#667781] dark:text-[#8696a0] max-w-[60px] truncate">
                    {member.displayName.split(" ")[0]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={createGroupChat}
          disabled={!groupName.trim() || isCreatingGroup}
          className={cn(
            "absolute bottom-6 right-5 w-14 h-14 text-white rounded-2xl shadow-xl flex items-center justify-center transition-all z-50",
            groupName.trim() && !isCreatingGroup
              ? "bg-[#00a884] hover:scale-105 active:scale-95 translate-y-0"
              : "bg-gray-300 dark:bg-gray-700 cursor-not-allowed opacity-50",
          )}
          aria-label="Create group"
        >
          {isCreatingGroup ? (
            <Loader2 className="w-6 h-6 animate-spin" />
          ) : (
            <Check className="w-7 h-7 stroke-[3]" />
          )}
        </button>
      </div>
    );
  };

  const renderNewCommunityIntroView = () => (
    <div className="w-full h-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-bottom duration-300">
      <div className="p-4 shrink-0">
        <button
          onClick={() => setView("communities")}
          className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
        >
          <X className="w-6 h-6 text-[#54656f] dark:text-[#aebac1]" />
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center px-8 text-center space-y-8 overflow-y-auto custom-scrollbar pt-4">
        <div className="w-60 h-44 bg-[#f5fff9] dark:bg-[#182229] rounded-3xl relative flex items-center justify-center p-6 border border-[#dcf8c6] dark:border-white/10">
          <div className="relative">
            <div className="absolute -top-12 -left-8 w-20 h-20 bg-[#00a884]/10 rounded-full animate-pulse" />
            <div className="absolute -bottom-8 -right-8 w-16 h-16 bg-[#00a884]/10 rounded-full animate-pulse delay-75" />
            <UsersRound className="w-28 h-28 text-[#00a884] relative z-10" />
            <div className="absolute top-2 right-2">
              <Pencil className="w-7 h-7 text-[#1da855] fill-[#dcf8c6]" />
            </div>
            <div className="absolute bottom-4 -left-4">
              <div className="w-11 h-11 bg-[#00a884] text-white rounded-xl shadow-lg flex items-center justify-center">
                <Plus className="w-5 h-5 stroke-[3]" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <h2 className="text-[24px] font-semibold text-[#111b21] dark:text-[#e9edef] leading-tight">
            Create a new community
          </h2>
          <p className="text-[#667781] dark:text-[#8696a0] leading-relaxed text-[15px]">
            Bring together a neighborhood, school or more. Create topic-based
            groups for members, and easily send them admin announcements.
          </p>
          <button
            type="button"
            onClick={() => {
              setCommunityName("Neighborhood Updates");
              setCommunityDescription(
                "Announcements, local events, and helpful neighborhood updates.",
              );
              setView("new-community-info");
            }}
            className="text-[#00a884] font-semibold flex items-center gap-1 mx-auto text-[15px] hover:underline"
          >
            Use community template <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-6 shrink-0">
        <button
          onClick={() => setView("new-community-info")}
          className="w-full bg-[#1da855] text-white font-semibold py-3 rounded-full hover:bg-[#199147] transition-all shadow-md active:scale-95"
        >
          Get started
        </button>
      </div>
    </div>
  );

  const createCommunity = async () => {
    if (!profile || !communityName.trim()) return;

    try {
      const now = Date.now();
      const trimmedName = communityName.trim();
      const trimmedDesc = communityDescription.trim();
      const inviteCode = generateGroupInviteCode();
      const newDoc = await addDoc(collection(db, "chats"), {
        participants: [profile.uid],
        admins: [profile.uid],
        adminOnly: true,
        inviteCode,
        type: "community",
        groupName: trimmedName,
        description: trimmedDesc,
        lastMessageAt: now,
        lastMessage: `${profile.displayName} created community "${trimmedName}"`,
        lastSenderId: profile.uid,
        unreadCount: { [profile.uid]: 0 },
        createdAt: now,
        createdBy: profile.uid,
      });

      await Promise.all([
        setDoc(doc(db, "group_invites", inviteCode), {
          inviteCode,
          chatId: newDoc.id,
          groupName: trimmedName,
          description: trimmedDesc,
          participantCount: 1,
          createdBy: profile.uid,
          createdAt: now,
          active: true,
        }),
        addDoc(collection(db, "chats", newDoc.id, "messages"), {
          senderId: profile.uid,
          text: `${profile.displayName} created community "${trimmedName}"`,
          timestamp: now,
          type: "system",
          readBy: [profile.uid],
        }),
      ]);

      onSelectChat(newDoc.id);
      setView("chats");
      setCommunityName("");
      setCommunityDescription(
        "Hi everyone! This community is for members to chat in topic-based groups and get important announcements.",
      );
      showToast("Community created");
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "chats");
    }
  };

  const renderNewCommunityInfoView = () => (
    <div className="w-full h-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 flex items-center px-4 gap-5 shrink-0 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#202c33]">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1]"
          onClick={() => setView("new-community-intro")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg flex-1">
          New community
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-8 space-y-10 custom-scrollbar">
        <div className="flex flex-col items-center">
          <div className="relative group">
            <div className="w-28 h-28 bg-[#dfe5e7] dark:bg-[#202c33] rounded-3xl flex items-center justify-center text-[#54656f] dark:text-[#aebac1]">
              <UsersRound className="w-14 h-14 opacity-50" />
            </div>
            <div className="absolute -bottom-2 -right-2 bg-[#1da855] text-white w-9 h-9 rounded-full border-4 border-white dark:border-[#111b21] flex items-center justify-center shadow-lg">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <span className="text-[#667781] dark:text-[#8696a0] text-xs font-medium mt-3">
            Community icon
          </span>
        </div>

        <div className="space-y-8">
          <div className="relative group">
            <div className="text-[11px] text-[#00a884] font-medium mb-1">
              Community name
            </div>
            <div className="w-full border-b-2 border-[#00a884] transition-all relative">
              <input
                type="text"
                placeholder="Community name"
                maxLength={100}
                autoFocus
                className="w-full px-1 py-2.5 pr-14 text-[17px] text-[#111b21] dark:text-[#e9edef] outline-none bg-transparent placeholder:text-[#667781] dark:placeholder:text-[#8696a0]"
                value={communityName}
                onChange={(e) => setCommunityName(e.target.value)}
              />
              <div className="absolute right-0 bottom-3 text-[11px] text-[#667781] dark:text-[#8696a0]">
                {communityName.length}/100
              </div>
            </div>
          </div>

          <div className="relative">
            <textarea
              className="w-full border border-gray-200 dark:border-white/10 rounded-2xl p-4 pb-8 text-[15px] text-[#111b21] dark:text-[#e9edef] outline-none focus:border-[#00a884] transition-all min-h-[120px] bg-white dark:bg-[#202c33] resize-none"
              placeholder="Community description"
              maxLength={2048}
              value={communityDescription}
              onChange={(e) => setCommunityDescription(e.target.value)}
            />
            <div className="absolute right-4 bottom-3 text-[11px] text-[#667781] dark:text-[#8696a0]">
              {communityDescription.length}/2048
            </div>
          </div>
        </div>
      </div>

      <div className="p-6 shrink-0 flex justify-end">
        <button
          onClick={createCommunity}
          disabled={!communityName.trim()}
          className={cn(
            "w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all active:scale-90",
            communityName.trim()
              ? "bg-[#1da855] text-white"
              : "bg-gray-200 dark:bg-gray-700 text-gray-400 cursor-not-allowed",
          )}
        >
          <ArrowRight className="w-6 h-6" />
        </button>
      </div>
    </div>
  );

  const handleSaveContact = async () => {
    if (!profile || !firstName.trim() || (!newPhone.trim() && !contactEmail.trim())) return;

    setIsLoading(true);
    try {
      const formattedPhone = newPhone.trim()
        ? (newPhone.trim().startsWith("+") ? newPhone.trim() : `${contactCountryCode}${newPhone.trim()}`)
        : "";

      const matched = lookupUser || allUsers.find((u) => {
        const e = contactEmail.trim().toLowerCase();
        if (e && (u.email || "").trim().toLowerCase() === e) return true;
        if (formattedPhone && u.phoneNumber) {
          return normalizePhone(u.phoneNumber) === normalizePhone(formattedPhone);
        }
        return false;
      });

      const contactsRef = collection(db, "users", profile.uid, "contacts");
      await addDoc(contactsRef, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: formattedPhone,
        email: contactEmail.trim(),
        photoURL: matched?.photoURL || "",
        uid: matched?.uid || "",
        syncedToPhone: syncToPhone,
        createdAt: Date.now(),
      });

      showToast("Contact saved");
      setView("contacts");
      setFirstName("");
      setLastName("");
      setContactEmail("");
      setNewPhone("");
      setSyncToPhone(false);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        `users/${profile.uid}/contacts`,
      );
    } finally {
      setIsLoading(false);
    }
  };

  const renderNewContactView = () => (
    <motion.div
      initial={{ x: "100%" }}
      animate={{ x: 0 }}
      exit={{ x: "100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="h-16 flex items-center px-4 gap-6 shrink-0 bg-white dark:bg-[#202c33] border-b border-gray-100 dark:border-white/5">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
          onClick={() => setView("contacts")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg flex-1">
          New contact
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-5 custom-scrollbar">
        {/* Name Fields */}
        <div className="bg-white dark:bg-[#1c272d] rounded-2xl p-6 shadow-sm ring-1 ring-black/5 dark:ring-white/5 space-y-6">
          <div className="flex gap-5">
            <div className="w-10 h-10 bg-blue-50 dark:bg-blue-900/20 rounded-full flex items-center justify-center shrink-0">
              <User className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 space-y-4 pt-1">
              <div className="relative group">
                <input
                  type="text"
                  placeholder="First name"
                  className="w-full border-b border-gray-200 dark:border-white/5 py-2 focus:border-[#00a884] outline-none transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent placeholder:text-gray-400 dark:placeholder:text-[#8696a0] group-hover:border-gray-300 dark:group-hover:border-white/10"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div className="relative group">
                <input
                  type="text"
                  placeholder="Last name (optional)"
                  className="w-full border-b border-gray-200 dark:border-white/5 py-2 focus:border-[#00a884] outline-none transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent placeholder:text-gray-400 dark:placeholder:text-[#8696a0] group-hover:border-gray-300 dark:group-hover:border-white/10"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Email Field (Google Account Lookup) */}
        <div className="bg-white dark:bg-[#1c272d] rounded-2xl p-6 shadow-sm ring-1 ring-black/5 dark:ring-white/5">
          <div className="flex gap-5">
            <div className="w-10 h-10 bg-amber-50 dark:bg-amber-900/20 rounded-full flex items-center justify-center shrink-0">
              <Plus className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="flex-1 pt-1 relative">
              <input
                type="email"
                placeholder="Google email address"
                className="w-full border-b border-gray-200 dark:border-white/5 py-2 focus:border-[#00a884] outline-none transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent placeholder:text-gray-400 dark:placeholder:text-[#8696a0] group-hover:border-gray-300 dark:group-hover:border-white/10"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
              />
              <p className="text-[11px] text-[#667781] dark:text-[#8696a0] mt-1.5">
                Enter a Google email or phone number below to connect in real time
              </p>
            </div>
          </div>
        </div>

        {/* Phone Fields */}
        <div className="bg-white dark:bg-[#1c272d] rounded-2xl p-6 shadow-sm ring-1 ring-black/5 dark:ring-white/5">
          <div className="flex gap-5">
            <div className="w-10 h-10 bg-green-50 dark:bg-green-900/20 rounded-full flex items-center justify-center shrink-0">
              <Phone className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div className="flex-1 flex gap-3 pt-1">
              <div className="relative w-28 shrink-0">
                <select
                  value={contactCountryCode}
                  onChange={(e) => setContactCountryCode(e.target.value)}
                  className="w-full border-b border-gray-200 dark:border-white/5 py-2 text-sm text-[#111b21] dark:text-[#e9edef] bg-transparent outline-none focus:border-[#00a884] cursor-pointer"
                >
                  <option value="+91" className="dark:bg-[#202c33]">IN +91</option>
                  <option value="+1" className="dark:bg-[#202c33]">US +1</option>
                  <option value="+44" className="dark:bg-[#202c33]">UK +44</option>
                  <option value="+977" className="dark:bg-[#202c33]">NP +977</option>
                  <option value="+971" className="dark:bg-[#202c33]">AE +971</option>
                  <option value="+61" className="dark:bg-[#202c33]">AU +61</option>
                  <option value="+65" className="dark:bg-[#202c33]">SG +65</option>
                </select>
              </div>
              <div className="relative flex-1">
                <input
                  type="tel"
                  placeholder="Phone (optional)"
                  className="w-full border-b border-gray-200 dark:border-white/5 py-2 focus:border-[#00a884] outline-none transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent placeholder:text-gray-400 dark:placeholder:text-[#8696a0] group-hover:border-gray-300 dark:group-hover:border-white/10"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                />
                {isSearchingPhone && (
                  <div className="absolute right-0 bottom-3">
                    <div className="w-4 h-4 border-2 border-[#00a884]/30 border-t-[#00a884] rounded-full animate-spin" />
                  </div>
                )}
              </div>
            </div>
          </div>
          {lookupUser ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-5 p-4 bg-[#f0f2f5] dark:bg-[#111b21] rounded-xl flex items-center gap-4 border border-[#00a884]/25"
            >
              <img
                src={lookupUser.photoURL}
                alt={lookupUser.displayName}
                className="w-12 h-12 rounded-full border-2 border-white dark:border-[#2a3942] object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] text-[#00a884] font-bold uppercase tracking-wider mb-0.5">
                  Account Matched Live
                </p>
                <h3 className="font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                  {lookupUser.displayName}
                </h3>
                <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                  {lookupUser.email || lookupUser.status}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const parts = (lookupUser.displayName || "").split(" ");
                  setFirstName(parts[0] || "");
                  setLastName(parts.slice(1).join(" "));
                  if (lookupUser.email) setContactEmail(lookupUser.email);
                  if (lookupUser.phoneNumber) setNewPhone(lookupUser.phoneNumber);
                }}
                className="bg-[#00a884] text-white px-3 py-1.5 rounded-full text-xs font-semibold shadow-sm hover:bg-[#008f6f] transition-colors shrink-0"
              >
                Use Details
              </button>
            </motion.div>
          ) : (
            !isSearchingPhone &&
            (newPhone.length >= 8 || contactEmail.includes("@")) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-5 p-3.5 bg-[#f0f2f5] dark:bg-[#111b21] rounded-xl text-center border border-black/5 dark:border-white/5"
              >
                <p className="text-xs font-medium text-[#54656f] dark:text-[#8696a0]">
                  Not registered yet — you can still save them and they will link automatically when they join.
                </p>
              </motion.div>
            )
          )}
        </div>

        {/* Sync Toggle */}
        <div className="bg-white dark:bg-[#1c272d] rounded-2xl p-6 shadow-sm ring-1 ring-black/5 dark:ring-white/5">
          <div className="flex items-center gap-5">
            <div className="w-10 h-10 bg-purple-50 dark:bg-purple-900/20 rounded-full flex items-center justify-center shrink-0">
              <RefreshCcw className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div className="flex-1 flex items-center justify-between gap-4">
              <div>
                <span className="text-[#111b21] dark:text-[#e9edef] font-medium block">
                  Real-time sync
                </span>
                <span className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                  Keep presence and profile updates synced live
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSyncToPhone(!syncToPhone)}
                disabled={isLoading}
                className={cn(
                  "w-11 h-6 rounded-full p-1 transition-all duration-200 ease-in-out shrink-0",
                  syncToPhone ? "bg-[#00a884]" : "bg-gray-300 dark:bg-gray-700",
                  isLoading && "opacity-50 cursor-not-allowed",
                )}
              >
                <div
                  className={cn(
                    "w-4 h-4 rounded-full bg-white dark:bg-gray-200 shadow-md transition-transform duration-200 ease-in-out",
                    syncToPhone ? "translate-x-5" : "translate-x-0",
                  )}
                />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Save Button */}
      <div className="p-6 lg:p-4 shrink-0 bg-white dark:bg-[#202c33] border-t border-gray-100 dark:border-white/5">
        <button
          type="button"
          onClick={handleSaveContact}
          disabled={isLoading || !firstName.trim() || (!newPhone.trim() && !contactEmail.trim())}
          className={cn(
            "w-full text-white font-semibold py-4 rounded-2xl transition-all shadow-lg flex items-center justify-center gap-3",
            isLoading || !firstName.trim() || (!newPhone.trim() && !contactEmail.trim())
              ? "bg-slate-200 dark:bg-gray-800 text-slate-400 dark:text-gray-600 cursor-not-allowed shadow-none"
              : "bg-[#1da855] hover:bg-[#199147] hover:shadow-[#1da855]/20 active:scale-[0.98]",
          )}
        >
          {isLoading ? (
            <>
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Saving contact...
            </>
          ) : (
            <>
              <Check className="w-5 h-5 stroke-[3]" />
              Save Contact
            </>
          )}
        </button>
      </div>
    </motion.div>
  );

  const updateStatus = async () => {
    if (!profile || !newStatus.trim()) return;
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        status: newStatus.trim(),
      });
      setEditingStatus(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "users");
    }
  };

  const updateName = async () => {
    if (!profile || !newName.trim()) return;
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        displayName: newName.trim(),
      });
      setEditingName(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "users");
    }
  };

  const updatePhoto = async () => {
    if (!profile || !newPhotoURL.trim()) return;
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        photoURL: newPhotoURL.trim(),
      });
      setEditingPhoto(false);
      setNewPhotoURL("");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "users");
    }
  };

  const renderProfileQrCodeView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 flex items-center px-4 gap-6 shrink-0 bg-white dark:bg-[#202c33] border-b border-gray-100 dark:border-white/5 shadow-sm">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
          onClick={() => setView("profile")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg">QR code</h2>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center p-8 overflow-y-auto">
        <div className="bg-white dark:bg-[#202c33] p-8 rounded-[40px] shadow-sm border border-gray-100 dark:border-white/5 flex flex-col items-center gap-6 w-full max-w-sm mt-8">
          <img
            src={profile?.photoURL}
            alt=""
            className="w-20 h-20 rounded-full border-4 border-white dark:border-[#202c33] shadow-sm -mt-16 bg-white dark:bg-[#202c33]"
          />
          <div className="text-center">
            <h3 className="text-[#111b21] dark:text-[#e9edef] font-bold text-xl">
              {profile?.displayName}
            </h3>
            <p className="text-[#667781] dark:text-[#8696a0] text-sm">Sandesh Contact</p>
          </div>

          <div className="bg-white p-4 border-4 border-[#f0f2f5] dark:border-[#111b21] rounded-3xl">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=sandesh://user/${profile?.uid}`}
              className="w-[200px] h-[200px] rounded-lg mix-blend-multiply"
              alt="QR Code"
            />
          </div>

          <p className="text-[#667781] dark:text-[#8696a0] text-[13px] md:text-sm text-center px-2">
            Your QR code is private. If you share it with someone, they can scan
            it with their Sandesh camera to add you as a contact.
          </p>
        </div>

        <div className="mt-8 flex gap-4 w-full max-w-sm">
          <button
            onClick={inviteFriend}
            className="flex-1 bg-white dark:bg-[#202c33] text-[#00a884] font-bold py-3.5 rounded-full shadow-sm hover:shadow-md border border-gray-100 dark:border-white/5 transition-all flex items-center justify-center gap-2 active:scale-95"
          >
            <Link className="w-5 h-5" /> Share
          </button>
          <button
            onClick={() => window.print()}
            className="flex-1 bg-[#00a884] text-white font-bold py-3.5 rounded-full shadow-sm hover:bg-[#008f6f] transition-all active:scale-95"
          >
            Print
          </button>
        </div>
      </div>
    </div>
  );

  const renderProfileAccountView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 flex items-center px-4 gap-6 shrink-0 bg-white dark:bg-[#202c33] shadow-sm z-10 border-b border-gray-100 dark:border-white/5">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
          onClick={() => setView("profile")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg">Account</h2>
      </div>

      <div className="flex-1 overflow-y-auto pt-4 shadow-sm">
        <div className="bg-white dark:bg-[#111b21] shadow-sm mb-4 border-t border-b border-gray-100 dark:border-white/5">
          <SettingsItem
            onClick={() => setView("profile-security")}
            icon={<Shield className="w-6 h-6" />}
            title="Security notifications"
            subtitle="Show security notifications on this device"
          />
          <SettingsItem
            onClick={() => setShowChangePhoneModal(true)}
            icon={<Phone className="w-6 h-6" />}
            title="Change number"
            subtitle={profile?.phoneNumber || "Add or update your phone number"}
          />
          <SettingsItem
            onClick={() => {
              const report = {
                profile,
                chatsCount: chats.length,
                savedContactsCount: personalContacts.length,
                exportedAt: new Date().toISOString(),
              };
              const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `sandesh-account-info.json`;
              a.click();
              URL.revokeObjectURL(url);
              showToast("Account info report downloaded");
            }}
            icon={<FileIcon className="w-6 h-6" />}
            title="Request account info"
            subtitle="Download a summary of your account info"
          />
        </div>

        <div className="bg-white dark:bg-[#111b21] shadow-sm border-t border-b border-gray-100 dark:border-white/5">
          <div
            onClick={() => setShowDeleteAccountModal(true)}
            className="px-4 py-5 flex items-center gap-7 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors group"
          >
            <div className="w-6 flex justify-center text-red-500 group-hover:scale-110 transition-transform">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-red-500 font-bold text-[16px]">
                Delete my account
              </h3>
              <p className="text-red-400 text-[13px]">
                Sign out and clear local session data
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfilePrivacyView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 flex items-center px-4 gap-6 shrink-0 bg-white dark:bg-[#202c33] shadow-sm z-10 border-b border-gray-100 dark:border-white/5">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
          onClick={() => setView("profile")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg">Privacy</h2>
      </div>

      <div className="flex-1 overflow-y-auto pt-4">
        <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-6 mb-4 shadow-sm border-t border-b border-gray-100 dark:border-white/5">
          <h3 className="text-[#008069] dark:text-[#00a884] text-sm font-medium mb-6 uppercase tracking-wider">
            Who can see my personal info
          </h3>
          <div className="space-y-6">
            <div
              className="flex justify-between items-center cursor-pointer group"
              onClick={() => {
                const options = ["Everyone", "My contacts", "Nobody"];
                const current = options.indexOf(privacySettings.lastSeen);
                updatePrivacySettings({
                  ...privacySettings,
                  lastSeen: options[(current + 1) % 3],
                });
              }}
            >
              <div>
                <p className="text-[#111b21] dark:text-[#e9edef] font-medium">
                  Last seen and online
                </p>
                <p className="text-[#667781] dark:text-[#8696a0] text-sm mt-0.5">
                  {privacySettings.lastSeen}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-400 transition-colors" />
            </div>

            <div
              className="flex justify-between items-center cursor-pointer group"
              onClick={() => {
                const options = ["Everyone", "My contacts", "Nobody"];
                const current = options.indexOf(privacySettings.profilePhoto);
                updatePrivacySettings({
                  ...privacySettings,
                  profilePhoto: options[(current + 1) % 3],
                });
              }}
            >
              <div>
                <p className="text-[#111b21] dark:text-[#e9edef] font-medium">Profile photo</p>
                <p className="text-[#667781] dark:text-[#8696a0] text-sm mt-0.5">
                  {privacySettings.profilePhoto}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-400 transition-colors" />
            </div>

            <div
              className="flex justify-between items-center cursor-pointer group"
              onClick={() => {
                const options = ["Everyone", "My contacts", "Nobody"];
                const current = options.indexOf(privacySettings.about);
                updatePrivacySettings({
                  ...privacySettings,
                  about: options[(current + 1) % 3],
                });
              }}
            >
              <div>
                <p className="text-[#111b21] dark:text-[#e9edef] font-medium">About</p>
                <p className="text-[#667781] dark:text-[#8696a0] text-sm mt-0.5">
                  {privacySettings.about}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-400 transition-colors" />
            </div>

            <div
              className="flex justify-between items-center cursor-pointer group"
              onClick={() => {
                const options = [
                  "Everyone",
                  "My contacts",
                  "My contacts except...",
                  "Nobody",
                ];
                const current = options.indexOf(privacySettings.status);
                updatePrivacySettings({
                  ...privacySettings,
                  status: options[(current + 1) % 4],
                });
              }}
            >
              <div>
                <p className="text-[#111b21] dark:text-[#e9edef] font-medium">Status</p>
                <p className="text-[#667781] dark:text-[#8696a0] text-sm mt-0.5">
                  {privacySettings.status}
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300 dark:text-gray-600 group-hover:text-gray-400 dark:group-hover:text-gray-400 transition-colors" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-6 mb-4 shadow-sm border-t border-b border-gray-100 dark:border-white/5">
          <div className="flex justify-between items-start gap-4">
            <div>
              <p className="text-[#111b21] dark:text-[#e9edef] font-medium">Read receipts</p>
              <p className="text-[#667781] dark:text-[#8696a0] text-sm mt-1 leading-relaxed">
                If you turn off read receipts, you won't be able to see read
                receipts from other people. Read receipts are always sent for
                group chats.
              </p>
            </div>
            <button
              onClick={() =>
                updatePrivacySettings({
                  ...privacySettings,
                  readReceipts: !privacySettings.readReceipts,
                })
              }
              className={cn(
                "w-10 h-5 rounded-full relative transition-colors shrink-0 mt-1",
                privacySettings.readReceipts ? "bg-[#00a884]" : "bg-gray-300 dark:bg-gray-600",
              )}
            >
              <motion.div
                animate={{ x: privacySettings.readReceipts ? 20 : 2 }}
                className="absolute top-0.5 w-4 h-4 bg-white rounded-full shadow-sm"
              />
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-6 shadow-sm border-t border-b border-gray-100 dark:border-white/5 mt-4">
          <div 
             className="flex items-center gap-6 text-red-500 cursor-pointer hover:bg-gray-50 dark:hover:bg-[#202c33] -mx-5 md:-mx-8 px-5 md:px-8 py-2 transition-colors"
             onClick={() => updatePrivacySettings({
                lastSeen: "Everyone",
                profilePhoto: "Everyone",
                about: "Everyone",
                status: "My contacts",
                readReceipts: true,
             })}
          >
            <Trash2 className="w-6 h-6" />
            <span className="font-medium text-[16px]">Clear all privacy data</span>
          </div>
        </div>
      </div>
    </div>
  );

  const renderProfileSecurityView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-16 flex items-center px-4 gap-6 shrink-0 bg-white dark:bg-[#202c33] shadow-sm z-10 border-b border-gray-100 dark:border-white/5">
        <ArrowLeft
          className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
          onClick={() => setView("profile")}
        />
        <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg">Security</h2>
      </div>

      <div className="flex-1 overflow-y-auto p-6 md:p-10 flex flex-col items-center gap-6 md:gap-10">
        <div className="w-32 h-32 bg-white dark:bg-[#111b21] rounded-full flex items-center justify-center shadow-md border-4 border-[#00a884]/10 relative">
          <div className="absolute inset-0 bg-[#00a884]/5 rounded-full animate-pulse" />
          <Lock className="w-16 h-16 text-[#00a884] z-10" />
        </div>

        <div className="text-center space-y-6 max-w-md">
          <h3 className="text-2xl font-bold text-[#111b21] dark:text-[#e9edef]">
            Your chats and calls are private
          </h3>
          <p className="text-[#54656f] dark:text-[#8696a0] text-[15px] leading-relaxed">
            Sandesh uses <strong>End-to-end encryption</strong> (E2EE) which
            ensures that only you and the person you're communicating with can
            read what is sent, and nobody in between, not even Sandesh.
          </p>
          <div className="h-px bg-gray-200 dark:bg-white/10 w-1/2 mx-auto" />
          <p className="text-[#00a884] font-medium text-sm bg-[#dcf8c6] dark:bg-[#00a884]/10 border border-[#00a884]/20 py-2 px-4 rounded-full inline-block">
            Verified Signal Protocol Integration
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
          <SecurityCard
            icon={<MessageSquare className="w-5 h-5" />}
            title="Text messages"
          />
          <SecurityCard
            icon={<Camera className="w-5 h-5" />}
            title="Status updates"
          />
          <SecurityCard
            icon={<Video className="w-5 h-5" />}
            title="Video calls"
          />
          <SecurityCard
            icon={<Mic className="w-5 h-5" />}
            title="Voice calls"
          />
        </div>

        <div className="w-full bg-white dark:bg-[#202c33] p-5 md:p-6 rounded-3xl border border-gray-100 dark:border-white/5 flex items-start gap-4 shadow-sm">
          <div className="w-10 h-10 bg-[#00a884] rounded-full flex items-center justify-center shrink-0 shadow-sm border border-[#008069]">
            <Lock className="w-5 h-5 text-white" />
          </div>
          <div>
            <h4 className="text-[#111b21] dark:text-[#e9edef] font-bold mb-1 text-[15px] md:text-base">
              Security notifications
            </h4>
            <p className="text-[#54656f] dark:text-[#8696a0] text-sm leading-relaxed">
              Get notified when your security code changes for any of your
              contacts' phones.
            </p>
          </div>
        </div>

        <button
          onClick={() => setView("profile-privacy")}
          className="w-full flex items-center justify-between p-5 md:p-6 bg-white dark:bg-[#202c33] rounded-3xl shadow-sm hover:shadow-md border border-gray-50 dark:border-white/5 transition-all group active:scale-[0.98]"
        >
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#00a884]/10 rounded-full flex items-center justify-center text-[#00a884]">
              <Shield className="w-5 h-5" />
            </div>
            <div className="text-left">
              <p className="font-bold text-[#111b21] dark:text-[#e9edef]">
                Manage Privacy Settings
              </p>
              <p className="text-[#667781] dark:text-[#8696a0] text-sm">
                Control who sees your personal info
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-[#54656f] dark:text-[#aebac1] group-hover:translate-x-1 transition-all" />
        </button>
      </div>
    </div>
  );

  const SecurityCard = ({
    icon,
    title,
  }: {
    icon: React.ReactNode;
    title: string;
  }) => (
    <div className="flex items-center gap-4 bg-white dark:bg-[#202c33] p-5 md:p-4 lg:p-5 rounded-2xl md:rounded-3xl shadow-sm border border-gray-100 dark:border-white/5 hover:shadow-md transition-shadow group cursor-default">
      <div className="w-10 h-10 bg-[#00a884]/10 rounded-xl md:rounded-2xl flex items-center justify-center text-[#00a884] group-hover:bg-[#00a884] group-hover:text-white transition-all shadow-sm">
        {icon}
      </div>
      <span className="font-semibold text-[#111b21] dark:text-[#e9edef] text-[15px] md:text-[16px]">{title}</span>
    </div>
  );

  const renderProfileEditView = () => (
    <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
      <div className="h-[108px] bg-[#008069] dark:bg-[#202c33] flex flex-col justify-end p-5 text-white shrink-0 shadow-sm z-10 transition-colors">
        <div className="flex items-center gap-6 mb-2">
          <ArrowLeft
            className="w-6 h-6 cursor-pointer hover:text-gray-200 transition-colors"
            onClick={() => {
              setView("profile");
              setEditingStatus(false);
              setEditingName(false);
              setEditingPhoto(false);
            }}
          />
          <h1 className="text-xl font-medium">Profile</h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
        <div className="py-7 flex flex-col items-center">
          <div
            className="relative group cursor-pointer"
            onClick={() => {
              if (!editingPhoto) {
                setNewPhotoURL(profile?.photoURL || "");
                setEditingPhoto(true);
              }
            }}
          >
            <img
              src={profile?.photoURL}
              alt="Profile"
              className="w-32 h-32 md:w-[200px] md:h-[200px] rounded-full object-cover shadow-md border-[3px] border-white dark:border-[#2a3942]"
            />
            <div className="absolute inset-0 bg-black/40 rounded-full flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs font-bold uppercase tracking-widest gap-2">
              <Camera className="w-8 h-8" />
              <span className="hidden md:inline w-24 text-center leading-tight">Change Profile Photo</span>
            </div>
          </div>
        </div>

        {editingPhoto && (
          <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-4 shadow-sm mb-2 animate-in slide-in-from-top duration-300 border-b border-gray-100 dark:border-white/5">
            <p className="text-[#008069] dark:text-[#00a884] text-sm font-medium mb-3">Photo URL</p>
            <div className="flex items-center gap-4">
              <input
                type="text"
                autoFocus
                className="w-full border-b-2 border-gray-200 dark:border-white/10 outline-none py-1.5 focus:border-[#00a884] dark:focus:border-[#00a884] transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent text-[15px]"
                placeholder="Paste image URL here..."
                value={newPhotoURL}
                onChange={(e) => setNewPhotoURL(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && updatePhoto()}
              />
              <div className="flex items-center gap-2">
                <X
                  className="w-6 h-6 text-[#54656f] dark:text-[#8696a0] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1 rounded-full transition-colors"
                  onClick={() => setEditingPhoto(false)}
                />
                <Check
                  className="w-6 h-6 text-[#00a884] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1 rounded-full transition-colors"
                  onClick={updatePhoto}
                />
              </div>
            </div>
          </div>
        )}

        <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-4 shadow-sm mb-2 border-b border-t border-gray-100 dark:border-white/5">
          <p className="text-[#008069] dark:text-[#00a884] text-sm font-medium mb-3">Your name</p>
          <div className="flex items-center justify-between">
            {editingName ? (
              <div className="flex-1 flex items-center gap-4">
                <input
                  type="text"
                  autoFocus
                  className="w-full border-b-2 border-gray-200 dark:border-white/10 outline-none py-1.5 focus:border-[#00a884] dark:focus:border-[#00a884] transition-colors text-[#111b21] dark:text-[#e9edef] font-medium text-lg bg-transparent"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && updateName()}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <X
                    className="w-7 h-7 text-[#54656f] dark:text-[#8696a0] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1.5 rounded-full transition-colors"
                    onClick={() => setEditingName(false)}
                  />
                  <Check
                    className="w-7 h-7 text-[#00a884] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1.5 rounded-full transition-colors"
                    onClick={updateName}
                  />
                </div>
              </div>
            ) : (
              <>
                <span className="text-[#111b21] dark:text-[#e9edef] font-medium text-lg truncate pr-4">
                  {profile?.displayName}
                </span>
                <Pencil
                  className="w-5 h-5 text-[#8696a0] cursor-pointer hover:text-[#00a884] transition-colors shrink-0"
                  onClick={() => {
                    setNewName(profile?.displayName || "");
                    setEditingName(true);
                  }}
                />
              </>
            )}
          </div>
          <p className="text-[#8696a0] text-[13px] md:text-sm mt-5 mb-2 leading-relaxed">
            This is not your username or pin. This name will be visible to your
            Sandesh contacts.
          </p>
        </div>

        <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-4 shadow-sm border-b border-gray-100 dark:border-white/5">
          <p className="text-[#008069] dark:text-[#00a884] text-sm font-medium mb-3">About</p>
          <div className="flex items-center justify-between group">
            {editingStatus ? (
              <div className="flex-1 flex items-center gap-4">
                <input
                  type="text"
                  autoFocus
                  className="w-full border-b-2 border-gray-200 dark:border-white/10 outline-none py-1.5 focus:border-[#00a884] dark:focus:border-[#00a884] transition-colors text-[#111b21] dark:text-[#e9edef] bg-transparent text-[15px]"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && updateStatus()}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <X
                    className="w-7 h-7 text-[#54656f] dark:text-[#8696a0] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1.5 rounded-full transition-colors"
                    onClick={() => setEditingStatus(false)}
                  />
                  <Check
                    className="w-7 h-7 text-[#00a884] cursor-pointer hover:bg-gray-100 dark:hover:bg-[#202c33] p-1.5 rounded-full transition-colors"
                    onClick={updateStatus}
                  />
                </div>
              </div>
            ) : (
              <>
                <span className="text-[#111b21] dark:text-[#e9edef] text-[15px] md:text-[16px] truncate pr-4">
                  {profile?.status || "Hey there! I am using Sandesh."}
                </span>
                <Pencil
                  className="w-5 h-5 text-[#8696a0] cursor-pointer hover:text-[#00a884] transition-colors shrink-0"
                  onClick={() => {
                    setNewStatus(
                      profile?.status || "Hey there! I am using Sandesh.",
                    );
                    setEditingStatus(true);
                  }}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
  const inviteFriend = () => {
    const inviteText =
      "Let's chat on Sandesh! It is a fast, simple and secure app we can use to message and call each other for free. Get it at https://sandesh.chat";
    if (navigator.share) {
      navigator
        .share({
          title: "Invite to Sandesh",
          text: inviteText,
          url: "https://sandesh.chat",
        })
        .catch(() => {
          navigator.clipboard?.writeText(inviteText).then(() => {
            showToast("Invite link copied to clipboard");
          });
        });
    } else if (navigator.clipboard) {
      navigator.clipboard
        .writeText(inviteText)
        .then(() => {
          showToast("Invite message copied to clipboard");
        })
        .catch(() => {
          showToast("Share https://sandesh.chat with your friends");
        });
    } else {
      showToast("Share https://sandesh.chat with your friends");
    }
  };

  const renderContactProfileView = () => {
    const contactChat = selectedContactProfile
      ? chats.find(
          (c) =>
            c.type === "private" &&
            c.participants.includes(selectedContactProfile.uid)
        )
      : undefined;

    if (contactProfileMediaOpen) {
      return (
        <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
          <ChatMediaSection
            mode="full"
            chatId={contactChat?.id}
            currentUid={profile?.uid}
            partners={selectedContactProfile ? [selectedContactProfile] : []}
            currentUserName={profile?.displayName}
            onCloseFullGallery={() => setContactProfileMediaOpen(false)}
          />
        </div>
      );
    }

    return (
      <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="h-16 flex items-center px-4 gap-6 shrink-0 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#202c33]">
          <ArrowLeft
            className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
            onClick={() => {
              setContactProfileMediaOpen(false);
              setView("chats");
            }}
          />
          <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg flex-1">Contact info</h2>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
          <div className="bg-white dark:bg-[#111b21] flex flex-col items-center pt-8 pb-6 shadow-sm mb-2 border-b border-gray-100 dark:border-white/5">
            <div className="w-40 h-40 md:w-48 md:h-48 rounded-full overflow-hidden mb-4 border-4 border-white dark:border-[#2a3942] relative shadow-md">
              <img 
                src={selectedContactProfile?.photoURL || ''} 
                alt={selectedContactProfile?.displayName} 
                className="w-full h-full object-cover"
              />
              {selectedContactProfile?.isOnline && (
                <div className="absolute bottom-4 right-6 w-6 h-6 bg-[#25d366] border-4 border-white dark:border-[#111b21] rounded-full shadow-sm"></div>
              )}
            </div>
            <h2 className="text-2xl font-medium text-[#111b21] dark:text-[#e9edef] mb-1 text-center px-4">
              {selectedContactProfile?.displayName}
            </h2>
            <p className="text-[#667781] dark:text-[#8696a0] text-[15px]">
              {selectedContactProfile?.phoneNumber || selectedContactProfile?.email || ""}
            </p>
            <div className="flex gap-8 mt-6">
              <div className="flex flex-col items-center gap-2 cursor-pointer group" onClick={() => { if(selectedContactProfile) { startChat(selectedContactProfile); setView('chats'); } }}>
                <div className="w-12 h-12 bg-[#25d366] text-white rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 active:scale-95 shadow-sm">
                  <MessageSquare className="w-6 h-6 fill-current" />
                </div>
                <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Message</span>
              </div>
              {selectedContactProfile && onStartCall && (
                <>
                  <div className="flex flex-col items-center gap-2 cursor-pointer group" onClick={() => onStartCall([selectedContactProfile], "voice")}>
                    <div className="w-12 h-12 bg-[#f0f2f5] dark:bg-[#202c33] text-[#00a884] rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 active:scale-95 border border-gray-100 dark:border-white/5 shadow-sm">
                      <Phone className="w-5 h-5 fill-current" />
                    </div>
                    <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Audio</span>
                  </div>
                  <div className="flex flex-col items-center gap-2 cursor-pointer group" onClick={() => onStartCall([selectedContactProfile], "video")}>
                    <div className="w-12 h-12 bg-[#f0f2f5] dark:bg-[#202c33] text-[#00a884] rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 active:scale-95 border border-gray-100 dark:border-white/5 shadow-sm">
                      <Video className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Video</span>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#111b21] px-5 md:px-8 py-4 shadow-sm mb-2 border-t border-b border-gray-100 dark:border-white/5">
            <p className="text-[14px] text-[#54656f] dark:text-[#8696a0] mb-2 font-medium">About and phone number</p>
            <div className="py-3 border-b border-gray-100 dark:border-white/5">
              <p className="text-[16px] text-[#111b21] dark:text-[#e9edef] font-medium leading-relaxed">{selectedContactProfile?.status || "Hey there! I am using Sandesh."}</p>
            </div>
            {(selectedContactProfile?.phoneNumber || selectedContactProfile?.email) && (
              <div className="py-3 pt-4">
                <div className="flex justify-between items-center">
                  <p className="text-[16px] text-[#111b21] dark:text-[#e9edef]">{selectedContactProfile?.phoneNumber || selectedContactProfile?.email}</p>
                </div>
                <p className="text-[14px] text-[#54656f] dark:text-[#8696a0] mt-1">{selectedContactProfile?.phoneNumber ? "Mobile" : "Email"}</p>
              </div>
            )}
          </div>

          <ChatMediaSection
            mode="preview"
            chatId={contactChat?.id}
            currentUid={profile?.uid}
            partners={selectedContactProfile ? [selectedContactProfile] : []}
            currentUserName={profile?.displayName}
            onOpenFullGallery={() => setContactProfileMediaOpen(true)}
            className="shadow-sm mb-2"
          />
        </div>
      </div>
    );
  };

  const renderProfileView = () => {
    const settingsQuery = settingsSearch.trim().toLowerCase();
    const settingsItems = [
      {
        key: "invite",
        onClick: inviteFriend,
        icon: <UserPlus className="w-6 h-6" />,
        title: "Invite a friend",
        subtitle: "Invite people to chat on Sandesh",
      },
      {
        key: "account",
        onClick: () => setView("profile-account"),
        icon: <Key className="w-6 h-6" />,
        title: "Account",
        subtitle: "Security notifications, change number",
      },
      {
        key: "security",
        onClick: () => setView("profile-security"),
        icon: <Shield className="w-6 h-6" />,
        title: "Security",
        subtitle: "End-to-end encryption, security codes",
      },
      {
        key: "privacy",
        onClick: () => setView("profile-privacy"),
        icon: <Lock className="w-6 h-6" />,
        title: "Privacy",
        subtitle: "Last seen, profile photo, read receipts",
      },
      {
        key: "lists",
        onClick: () => setShowListsModal(true),
        icon: <LayoutList className="w-6 h-6" />,
        title: "Lists",
        subtitle: "Manage chat filters and groups",
      },
      {
        key: "chats",
        onClick: () => setView("profile-chats"),
        icon: <MessageSquare className="w-6 h-6" />,
        title: "Chats",
        subtitle: `Theme (${theme}), enter-to-send, chat history`,
      },
      {
        key: "starred",
        onClick: () => setView("starred-messages"),
        icon: <Star className="w-6 h-6" />,
        title: "Starred messages",
        subtitle: "View your bookmarked messages",
      },
      {
        key: "broadcasts",
        onClick: () => setShowBroadcastModal(true),
        icon: <Megaphone className="w-6 h-6" />,
        title: "Broadcasts",
        subtitle: "Send a message to multiple contacts at once",
      },
      {
        key: "notifications",
        onClick: () => setView("profile-notifications"),
        icon: <Bell className="w-6 h-6" />,
        title: "Notifications",
        subtitle: "Message, group & call tones",
      },
      {
        key: "storage",
        onClick: () => setView("profile-storage"),
        icon: <Database className="w-6 h-6" />,
        title: "Storage and data",
        subtitle: "Network usage, auto-download",
      },
      {
        key: "language",
        onClick: () => setShowLanguageModal(true),
        icon: <Languages className="w-6 h-6" />,
        title: "App language",
        subtitle: appLanguage,
      },
      {
        key: "help",
        onClick: () => setView("profile-help"),
        icon: <HelpCircle className="w-6 h-6" />,
        title: "Help",
        subtitle: "Help center, encryption info, version",
      },
    ].filter(
      (item) =>
        !settingsQuery ||
        item.title.toLowerCase().includes(settingsQuery) ||
        item.subtitle.toLowerCase().includes(settingsQuery),
    );

    return (
      <div className="w-full h-full bg-[#f0f2f5] dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-left duration-300">
        {/* Settings Header */}
        <div className="h-16 flex items-center px-4 gap-4 shrink-0 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#202c33]">
          {showSettingsSearch ? (
            <div className="flex-1 flex items-center gap-3 bg-[#f0f2f5] dark:bg-[#111b21] rounded-lg px-3 py-1.5">
              <ArrowLeft
                className="w-5 h-5 cursor-pointer text-[#54656f] dark:text-[#aebac1]"
                onClick={() => {
                  setShowSettingsSearch(false);
                  setSettingsSearch("");
                }}
              />
              <input
                autoFocus
                type="text"
                placeholder="Search settings..."
                value={settingsSearch}
                onChange={(e) => setSettingsSearch(e.target.value)}
                className="bg-transparent outline-none text-sm flex-1 text-[#111b21] dark:text-[#e9edef]"
              />
              {settingsSearch && (
                <X
                  className="w-4 h-4 cursor-pointer text-[#54656f] dark:text-[#aebac1]"
                  onClick={() => setSettingsSearch("")}
                />
              )}
            </div>
          ) : (
            <>
              <ArrowLeft
                className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
                onClick={() => setView("chats")}
              />
              <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg flex-1">Settings</h2>
              <button
                type="button"
                onClick={() => setShowSettingsSearch(true)}
                className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 text-[#54656f] dark:text-[#aebac1]"
                aria-label="Search settings"
              >
                <Search className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-10">
          {/* User Profile Info Section */}
          {!settingsQuery && (
            <div
              onClick={() => setView("profile-edit")}
              className="px-4 py-3 bg-white dark:bg-[#111b21] flex items-center gap-4 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors border-b border-gray-100 dark:border-white/5 mb-3 shadow-sm"
            >
              <div className="relative group">
                <img
                  src={profile?.photoURL}
                  alt="Profile"
                  className="w-16 h-16 rounded-full object-cover border border-gray-100 dark:border-[#2a3942]"
                />
                <div className="absolute inset-0 bg-black/30 rounded-full opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Camera className="w-6 h-6 text-white" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-[#111b21] dark:text-[#e9edef] font-medium text-[19px] truncate">
                  {profile?.displayName}
                </h3>
                <p className="text-[#667781] dark:text-[#8696a0] text-[14px] truncate">
                  {profile?.status || "Hey there! I am using Sandesh."}
                </p>
              </div>
              <div className="flex items-center gap-4 text-[#00a884]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setView("profile-qrcode");
                  }}
                  className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                  title="Show QR code"
                >
                  <QrCode className="w-6 h-6" />
                </button>
              </div>
            </div>
          )}

          {/* Settings List */}
          <div className="bg-white dark:bg-[#111b21] shadow-sm">
            {settingsItems.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#667781] dark:text-[#8696a0]">
                No settings matching "{settingsSearch}"
              </div>
            ) : (
              settingsItems.map((item) => (
                <SettingsItem
                  key={item.key}
                  onClick={item.onClick}
                  icon={item.icon}
                  title={item.title}
                  subtitle={item.subtitle}
                />
              ))
            )}
          </div>

          <div className="bg-white dark:bg-[#111b21] mt-3 shadow-sm border-t border-b border-gray-100 dark:border-white/5">
            <div
              onClick={() => auth.signOut()}
              className="px-4 py-4 flex items-center gap-6 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors group"
            >
              <div className="w-8 flex justify-center text-[#ea0038] group-hover:scale-110 transition-transform">
                <LogOut className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-[#ea0038] font-medium text-[16px]">Log out</h3>
              </div>
            </div>
          </div>

          <div className="mt-8 text-center text-[#8696a0]">
            <p className="text-xs uppercase tracking-[0.2em] font-medium">from</p>
            <div className="flex items-center justify-center gap-1 mt-1">
              <div className="w-4 h-4 bg-[#25d366] rounded-full flex items-center justify-center">
                <div className="w-2.5 h-2.5 border border-white rounded-full"></div>
              </div>
              <p className="font-bold text-[#111b21] dark:text-[#e9edef] tracking-widest text-[14px]">
                SANDESH
              </p>
            </div>
            <p className="text-[11px] mt-2 mb-8 font-medium">
              Version 1.2.4 (Official Build)
            </p>
          </div>
        </div>
      </div>
    );
  };

  const SettingsItem = ({
    icon,
    title,
    subtitle,
    onClick,
  }: {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onClick?: () => void;
  }) => (
    <div
      onClick={onClick}
      className="px-4 py-3 flex items-center gap-6 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors"
    >
      <div className="w-8 flex justify-center text-[#54656f] dark:text-[#aebac1] shrink-0">
        {icon}
      </div>
      <div className="flex-1 flex flex-col justify-center min-h-[46px] border-b border-gray-100 dark:border-white/5 pb-1">
        <h3 className="text-[#111b21] dark:text-[#e9edef] font-medium text-[16px]">{title}</h3>
        <p className="text-[#54656f] dark:text-[#8696a0] text-[13px]">{subtitle}</p>
      </div>
    </div>
  );

  const [showStatusInput, setShowStatusInput] = useState(false);
  const [newStatusContent, setNewStatusContent] = useState("");

  const [activeStatusUserId, setActiveStatusUserId] = useState<string | null>(
    null,
  );

  // Listen to status posts from last 24 hours
  useEffect(() => {
    if (!profile) return;

    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    const q = query(
      collection(db, "status_posts"),
      where("createdAt", ">", twentyFourHoursAgo),
      orderBy("createdAt", "desc"),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const posts = snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() }) as StatusPost,
        );
        setStatusPosts(posts);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, "status_posts");
      },
    );

    return () => unsubscribe();
  }, [profile]);

  const addStatus = async (
    type: "text" | "image" = "text",
    content?: string,
  ) => {
    if (!profile) return;
    const finalContent = content || newStatusContent.trim();
    if (!finalContent) return;

    try {
      await addDoc(collection(db, "status_posts"), {
        userId: profile.uid,
        content: finalContent,
        type,
        createdAt: Date.now(),
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
        viewers: [],
      });
      setNewStatusContent("");
      setShowStatusInput(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, "status_posts");
    }
  };

  const createCallLink = () => {
    const link = `https://sandesh.chat/call/${Math.random().toString(36).substring(2, 9)}`;
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(link)
        .then(() => showToast("Call link copied to clipboard"))
        .catch(() => showToast(`Call link: ${link}`));
    } else {
      showToast(`Call link: ${link}`);
    }
  };

  const renderUpdatesView = () => {
    return (
      <StatusSection
        profile={profile}
        chatProfiles={chatProfiles}
        chats={chats}
        initialViewerUserId={activeStatusUserId}
        onClearInitialViewer={() => setActiveStatusUserId(null)}
        onOpenChat={(chatId) => {
          onSelectChat(chatId);
          setView("chats");
        }}
      />
    );
  };

  const renderCallsView = () => {
    const sortedCalls = [...pastCalls].sort(
      (a, b) => b.createdAt - a.createdAt,
    );

    const filteredCalls = sortedCalls.filter((call) => {
      let matchesSearch = true;
      if (specificSearch) {
        const targetUid = call.participants.find((uid) => uid !== profile?.uid);
        const user = chatProfiles[targetUid || ""];
        matchesSearch = Boolean(
          user?.displayName?.toLowerCase().includes(specificSearch.toLowerCase()),
        );
      }

      if (!matchesSearch) return false;

      if (callFilter === "missed") {
        const isOutgoing = call.callerId === profile?.uid;
        const isMissed =
          !isOutgoing &&
          (call.status === "rejected" ||
            call.status === "requesting" ||
            (call.status === "ended" && !call.duration));
        return isMissed;
      }

      return true;
    });

    return (
      <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#111b21] animate-in slide-in-from-right duration-300 relative transition-colors">
        <div className="pt-4 pb-2 px-4 flex items-center justify-between shrink-0">
          {showSearchInput ? (
            <div className="flex-1 flex items-center gap-4 bg-gray-100 dark:bg-[#202c33] rounded-lg px-3 py-1 animate-in slide-in-from-left duration-200 ring-1 ring-black/5 dark:ring-white/5">
              <ArrowLeft
                className="w-5 h-5 text-gray-500 dark:text-[#aebac1] cursor-pointer"
                onClick={() => {
                  setShowSearchInput(false);
                  setSpecificSearch("");
                }}
              />
              <input
                autoFocus
                className="bg-transparent outline-none text-sm flex-1 py-1 text-[#111b21] dark:text-[#e9edef]"
                placeholder="Search calls..."
                value={specificSearch}
                onChange={(e) => setSpecificSearch(e.target.value)}
              />
            </div>
          ) : (
            <>
              <h1 className="text-[#111b21] dark:text-[#e9edef] text-2xl font-bold tracking-tight">
                Calls
              </h1>
              <div className="flex items-center gap-2 text-[#111b21] dark:text-[#aebac1] relative">
                <button
                  type="button"
                  onClick={() => setShowSearchInput(true)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                  aria-label="Search calls"
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCallsMenu((prev) => !prev);
                  }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                  aria-label="Calls menu"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>
                {showCallsMenu && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-11 right-0 w-48 bg-white dark:bg-[#233138] rounded-xl shadow-2xl py-1.5 z-[110] border border-gray-100 dark:border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        createCallLink();
                        setShowCallsMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21]"
                    >
                      Create call link
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCallFilter("all");
                        setShowCallsMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21]"
                    >
                      Show all calls
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setView("profile");
                        setShowCallsMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21]"
                    >
                      Settings
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Call Filters */}
        <div className="px-4 py-3 flex gap-2 items-center shrink-0 border-b border-gray-100 dark:border-white/5">
          <button
            onClick={() => setCallFilter("all")}
            className={cn(
              "px-4 py-1.5 rounded-full text-[13.5px] font-bold transition-all active:scale-95",
              callFilter === "all"
                ? "bg-[#dcf8c6] dark:bg-[#005c4b] text-[#014034] dark:text-[#e9edef]"
                : "bg-[#f0f2f5] dark:bg-[#202c33] text-[#667781] dark:text-[#8696a0] hover:bg-gray-200 dark:hover:bg-[#2a3942]",
            )}
          >
            All
          </button>
          <button
            onClick={() => setCallFilter("missed")}
            className={cn(
              "px-4 py-1.5 rounded-full text-[13.5px] font-bold transition-all active:scale-95",
              callFilter === "missed"
                ? "bg-[#dcf8c6] dark:bg-[#005c4b] text-[#014034] dark:text-[#e9edef]"
                : "bg-[#f0f2f5] dark:bg-[#202c33] text-[#667781] dark:text-[#8696a0] hover:bg-gray-200 dark:hover:bg-[#2a3942]",
            )}
          >
            Missed
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar px-4 py-2 pb-24">
          {!specificSearch && callFilter === "all" && (
            <div
              onClick={createCallLink}
              className="flex items-center gap-4 py-4 cursor-pointer group hover:bg-gray-50 dark:hover:bg-[#202c33] -mx-4 px-4 transition-colors"
            >
              <div className="w-12 h-12 bg-[#00a884] rounded-full flex items-center justify-center text-white rotate-45 shadow-sm group-hover:scale-105 transition-transform shrink-0">
                <Link className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-[#111b21] dark:text-[#e9edef]">
                  Create call link
                </h3>
                <p className="text-sm text-[#667781] dark:text-[#8696a0] truncate">
                  Share a link for your Sandesh call
                </p>
              </div>
            </div>
          )}

          <h2 className="text-[16px] font-bold text-[#111b21] dark:text-[#e9edef] mt-4 mb-2 px-1">
            Recent
          </h2>

          <div className="flex flex-col">
            {filteredCalls.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-10 text-gray-400 text-center space-y-4 animate-in fade-in duration-500">
                <div className="w-20 h-20 bg-gray-50 dark:bg-[#202c33] rounded-full flex items-center justify-center shadow-inner">
                  <Phone className="w-10 h-10 opacity-20" />
                </div>
                <div className="space-y-1">
                  <p className="text-[#111b21] dark:text-[#e9edef] font-bold">
                    {specificSearch
                      ? "No calls found"
                      : callFilter === "missed"
                        ? "No missed calls"
                        : "No recent calls"}
                  </p>
                  <p className="text-sm text-[#667781] dark:text-[#8696a0]">
                    {specificSearch
                      ? `No calls found matching "${specificSearch}"`
                      : "To start calling contacts on Sandesh, tap the button below."}
                  </p>
                </div>
              </div>
            ) : (
              filteredCalls.map((call) => (
                <CallLogItem
                  key={call.id}
                  call={call}
                  currentUserId={profile?.uid}
                  onStartCall={onStartCall}
                  partnerProfile={
                    chatProfiles[
                      call.callerId === profile?.uid
                        ? call.participants.find((p) => p !== profile?.uid) ||
                          ""
                        : call.callerId
                    ]
                  }
                />
              ))
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderCommunitiesView = () => {
    const communityChats = chats.filter((c) => {
      const isCommunity = c.type === "community";
      if (!specificSearch) return isCommunity;
      return (
        isCommunity &&
        (c.groupName?.toLowerCase().includes(specificSearch.toLowerCase()) ||
          c.description?.toLowerCase().includes(specificSearch.toLowerCase()))
      );
    });

    return (
      <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-[#111b21] animate-in slide-in-from-right duration-300 relative transition-colors">
        <div className="pt-4 pb-2 px-4 flex items-center justify-between shrink-0 border-b border-gray-100 dark:border-white/5">
          {showSearchInput ? (
            <div className="flex-1 flex items-center gap-4 bg-gray-100 dark:bg-[#202c33] rounded-lg px-3 py-1 animate-in slide-in-from-left duration-200 ring-1 ring-black/5 dark:ring-white/5">
              <ArrowLeft
                className="w-5 h-5 text-gray-500 dark:text-[#aebac1] cursor-pointer"
                onClick={() => {
                  setShowSearchInput(false);
                  setSpecificSearch("");
                }}
              />
              <input
                autoFocus
                className="bg-transparent outline-none text-sm flex-1 py-1 text-[#111b21] dark:text-[#e9edef]"
                placeholder="Search communities..."
                value={specificSearch}
                onChange={(e) => setSpecificSearch(e.target.value)}
              />
            </div>
          ) : (
            <>
              <h1 className="text-[#111b21] dark:text-[#e9edef] text-2xl font-bold tracking-tight">
                Communities
              </h1>
              <div className="flex items-center gap-2 text-[#111b21] dark:text-[#aebac1] relative">
                <button
                  type="button"
                  onClick={() => setShowSearchInput(true)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                  aria-label="Search communities"
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCommunitiesMenu((prev) => !prev);
                  }}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                  aria-label="Communities menu"
                >
                  <MoreVertical className="w-5 h-5" />
                </button>
                {showCommunitiesMenu && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-11 right-0 w-48 bg-white dark:bg-[#233138] rounded-xl shadow-2xl py-1.5 z-[110] border border-gray-100 dark:border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setView("new-community-intro");
                        setShowCommunitiesMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21]"
                    >
                      New community
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setView("profile");
                        setShowCommunitiesMenu(false);
                      }}
                      className="w-full px-4 py-2.5 text-left text-sm text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21]"
                    >
                      Settings
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-16">
          <div
            onClick={() => setView("new-community-intro")}
            className="flex items-center gap-4 px-4 py-4 cursor-pointer hover:bg-gray-50 dark:hover:bg-[#202c33] border-b border-gray-100 dark:border-white/5 group transition-colors"
          >
            <div className="w-12 h-12 bg-[#f0f2f5] dark:bg-[#202c33] rounded-xl flex items-center justify-center text-[#54656f] dark:text-[#aebac1] group-hover:bg-[#00a884] group-hover:text-white transition-all shrink-0">
              <UsersRound className="w-6 h-6" />
            </div>
            <h2 className="font-bold text-[#111b21] dark:text-[#e9edef]">New Community</h2>
            <Plus className="ml-auto w-5 h-5 text-[#00a884]" />
          </div>

          {communityChats.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center space-y-6">
              <div className="w-24 h-24 bg-[#f0f2f5] dark:bg-[#202c33] rounded-[40px] flex items-center justify-center">
                {specificSearch ? (
                  <Search className="w-12 h-12 text-[#54656f] dark:text-[#aebac1] opacity-30" />
                ) : (
                  <Users className="w-12 h-12 text-[#54656f] dark:text-[#aebac1] opacity-30" />
                )}
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold text-[#111b21] dark:text-[#e9edef]">
                  {specificSearch
                    ? "No results found"
                    : "Stay connected with a community"}
                </h3>
                <p className="text-[#667781] dark:text-[#8696a0] text-sm leading-relaxed">
                  {specificSearch
                    ? `No communities found matching "${specificSearch}"`
                    : "Communities bring members together in topic-based groups, and make it easy to get important announcements."}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col">
              {communityChats.map((chat) => (
                <div
                  key={chat.id}
                  onClick={() => {
                    onSelectChat(chat.id);
                    setView("chats");
                  }}
                  className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer border-b border-gray-100 dark:border-white/5 transition-colors"
                >
                  <img
                    src={`https://ui-avatars.com/api/?name=${encodeURIComponent(chat.groupName || "Community")}&background=00a884&color=fff`}
                    className="w-12 h-12 rounded-xl object-cover shrink-0"
                    alt=""
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[#111b21] dark:text-[#e9edef] truncate">
                      {chat.groupName}
                    </h3>
                    <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                      {chat.description || "Community for announcements"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  const isAnyPartnerTyping = (chat: Chat) => {
    const otherIds = chat.participants.filter((pid) => pid !== profile?.uid);
    return (chat.typing || []).some((uid) => otherIds.includes(uid));
  };

  const togglePinChat = async (
    e: React.MouseEvent,
    chatId: string,
    isPinned: boolean,
  ) => {
    e.stopPropagation();
    if (!profile) return;
    try {
      const chatRef = doc(db, "chats", chatId);
      if (isPinned) {
        await updateDoc(chatRef, {
          pinnedBy:
            chats
              .find((c) => c.id === chatId)
              ?.pinnedBy?.filter((id) => id !== profile.uid) || [],
        });
      } else {
        await updateDoc(chatRef, {
          pinnedBy: arrayUnion(profile.uid),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "chats");
    }
  };

  const toggleFavoriteChat = async (
    e: React.MouseEvent,
    chatId: string,
    isFavorited: boolean,
  ) => {
    e.stopPropagation();
    if (!profile) return;
    try {
      const chatRef = doc(db, "chats", chatId);
      if (isFavorited) {
        await updateDoc(chatRef, {
          favoriteBy:
            chats
              .find((c) => c.id === chatId)
              ?.favoriteBy?.filter((id) => id !== profile.uid) || [],
        });
      } else {
        await updateDoc(chatRef, {
          favoriteBy: arrayUnion(profile.uid),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "chats");
    }
  };

  const toggleArchiveChat = async (
    e: React.SyntheticEvent | undefined,
    chatId: string,
    isArchived: boolean,
  ) => {
    e?.stopPropagation?.();
    if (!profile) return;
    setSwipedChatId((prev) => (prev === chatId ? null : prev));
    try {
      const chatRef = doc(db, "chats", chatId);
      await updateDoc(chatRef, {
        archivedBy: isArchived
          ? arrayRemove(profile.uid)
          : arrayUnion(profile.uid),
      });
      showToast(
        isArchived ? "Chat unarchived" : "Chat archived",
        async () => {
          try {
            await updateDoc(chatRef, {
              archivedBy: isArchived
                ? arrayUnion(profile.uid)
                : arrayRemove(profile.uid),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, "chats");
          }
        },
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, "chats");
    }
  };

  const markChatAsRead = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    if (!profile) return;
    try {
      await updateDoc(doc(db, "chats", chatId), {
        [`unreadCount.${profile.uid}`]: 0,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}`);
    }
  };

  const markChatAsUnread = async (e: React.MouseEvent, chatId: string) => {
    e.stopPropagation();
    if (!profile) return;
    try {
      await updateDoc(doc(db, "chats", chatId), {
        [`unreadCount.${profile.uid}`]: 1,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}`);
    }
  };

  const toggleMuteChat = async (e: React.MouseEvent, chatId: string, isCurrentlyMuted: boolean) => {
    e.stopPropagation();
    if (!profile) return;
    try {
      await updateDoc(doc(db, "chats", chatId), {
        mutedBy: isCurrentlyMuted ? arrayRemove(profile.uid) : arrayUnion(profile.uid),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `chats/${chatId}`);
    }
  };

  const deleteContact = (e: React.MouseEvent, contact: { id: string; firstName?: string; lastName?: string }) => {
    e.stopPropagation();
    if (!profile) return;
    setContactToDelete({
      id: contact.id,
      name: `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || "this contact",
    });
  };

  const confirmDeleteContact = async () => {
    if (!profile || !contactToDelete) return;
    try {
      const contactRef = doc(db, "users", profile.uid, "contacts", contactToDelete.id);
      await deleteDoc(contactRef);
      showToast("Contact deleted");
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `users/${profile.uid}/contacts/${contactToDelete.id}`,
      );
    } finally {
      setContactToDelete(null);
    }
  };

  const markAllChatsRead = async () => {
    if (!profile) return;
    const unreadChats = chats.filter(
      (c) => (c.unreadCount?.[profile.uid] || 0) > 0,
    );
    await Promise.all(
      unreadChats.map((c) =>
        updateDoc(doc(db, "chats", c.id), {
          [`unreadCount.${profile.uid}`]: 0,
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `chats/${c.id}`),
        ),
      ),
    );
  };

  const archiveAllChats = async () => {
    if (!profile) return;
    const active = chats.filter((c) => !c.archivedBy?.includes(profile.uid));
    await Promise.all(
      active.map((c) =>
        updateDoc(doc(db, "chats", c.id), {
          archivedBy: arrayUnion(profile.uid),
        }).catch((err) =>
          handleFirestoreError(err, OperationType.UPDATE, `chats/${c.id}`),
        ),
      ),
    );
  };

  const handleSendBroadcast = async (recipients: UserProfile[], text: string) => {
    if (!profile || recipients.length === 0 || !text.trim()) return;
    const now = Date.now();
    await Promise.all(
      recipients.map(async (target) => {
        try {
          let targetChatId = chats.find(
            (c) => c.type === "private" && c.participants.includes(target.uid),
          )?.id;

          if (!targetChatId) {
            const newChatRef = await addDoc(collection(db, "chats"), {
              participants: [profile.uid, target.uid],
              type: "private",
              lastMessageAt: now,
              lastMessage: text,
              lastSenderId: profile.uid,
              unreadCount: { [profile.uid]: 0, [target.uid]: 1 },
              createdAt: now,
              createdBy: profile.uid,
            });
            targetChatId = newChatRef.id;
          } else {
            const existing = chats.find((c) => c.id === targetChatId);
            await updateDoc(doc(db, "chats", targetChatId), {
              lastMessageAt: now,
              lastMessage: text,
              lastSenderId: profile.uid,
              [`unreadCount.${target.uid}`]:
                (existing?.unreadCount?.[target.uid] || 0) + 1,
            });
          }

          await addDoc(collection(db, "chats", targetChatId, "messages"), {
            senderId: profile.uid,
            text,
            timestamp: now,
            type: "text",
            readBy: [profile.uid],
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, "chats");
        }
      }),
    );
    showToast(`Broadcast sent to ${recipients.length} contact${recipients.length === 1 ? "" : "s"}`);
  };

  const handleDeleteAccount = async () => {
    if (!profile) return;
    try {
      await updateDoc(doc(db, "users", profile.uid), {
        isOnline: false,
        lastSeen: Date.now(),
      }).catch(() => {});
      localStorage.removeItem(`sandesh_ai_deleted_${profile.uid}`);
      localStorage.removeItem("sandesh_enter_to_send");
      localStorage.removeItem("sandesh_media_visibility");
      setShowDeleteAccountModal(false);
      await auth.signOut();
    } catch (err) {
      console.error("Error signing out:", err);
      showToast("Could not complete account sign out");
    }
  };

  const sortedChats = [...chats].sort((a, b) => {
    const aPinned = a.pinnedBy?.includes(profile?.uid || "") ? 1 : 0;
    const bPinned = b.pinnedBy?.includes(profile?.uid || "") ? 1 : 0;
    if (aPinned !== bPinned) return bPinned - aPinned;
    return (b.lastMessageAt || 0) - (a.lastMessageAt || 0);
  });

  const archivedChats = sortedChats.filter((c) =>
    c.archivedBy?.includes(profile?.uid || ""),
  );
  const unarchivedChats = sortedChats.filter(
    (c) => !c.archivedBy?.includes(profile?.uid || ""),
  );

  if (view === "contacts") {
    const queryLower = contactSearch.trim().toLowerCase();

    const filteredPersonalContacts = personalContacts.filter((c) => {
      const liveUser = resolveContactUser(c);
      return (
        `${c.firstName || ""} ${c.lastName || ""}`.toLowerCase().includes(queryLower) ||
        (c.phoneNumber || "").toLowerCase().includes(queryLower) ||
        (c.email || "").toLowerCase().includes(queryLower) ||
        (liveUser?.displayName || "").toLowerCase().includes(queryLower) ||
        (liveUser?.status || "").toLowerCase().includes(queryLower)
      );
    });

    const searchCandidateUsers =
      queryLower.length >= 2
        ? allUsers.filter((u) => {
            const alreadySaved = personalContacts.some((c) => resolveContactUser(c)?.uid === u.uid);
            if (alreadySaved) return false;
            return (
              (u.displayName || "").toLowerCase().includes(queryLower) ||
              (u.email || "").toLowerCase().includes(queryLower) ||
              (u.phoneNumber || "").toLowerCase().includes(queryLower)
            );
          })
        : [];

    const handleQuickAddContact = async (user: UserProfile, openChat = false) => {
      if (!profile) return;
      try {
        const parts = (user.displayName || "User").trim().split(" ");
        await addDoc(collection(db, "users", profile.uid, "contacts"), {
          firstName: parts[0] || "User",
          lastName: parts.slice(1).join(" "),
          phoneNumber: user.phoneNumber || "",
          email: user.email || "",
          photoURL: user.photoURL || "",
          uid: user.uid,
          syncedToPhone: true,
          createdAt: Date.now(),
        });
        showToast(`${user.displayName} added to contacts`);
        if (openChat) {
          startChat(user);
          setContactSearch("");
          setShowContactSearch(false);
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `users/${profile.uid}/contacts`);
      }
    };

    return (
      <div className="w-full h-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-left duration-300">
        {/* Header */}
        <div className="h-16 flex items-center px-4 gap-5 shrink-0 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#202c33]">
          <ArrowLeft
            className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
            onClick={() => {
              setView("chats");
              setContactSearch("");
              setShowContactSearch(false);
            }}
          />
          {showContactSearch ? (
            <div className="flex-1 flex items-center gap-3 bg-[#f0f2f5] dark:bg-[#111b21] rounded-lg px-3 py-1.5 animate-in fade-in zoom-in duration-200 border border-transparent focus-within:border-[#00a884] transition-all shadow-inner">
              <input
                autoFocus
                type="text"
                placeholder="Search contacts or add by email / phone"
                className="bg-transparent border-none outline-none text-[15px] w-full text-[#111b21] dark:text-white"
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
              />
              <X
                className="w-5 h-5 text-[#54656f] dark:text-[#aebac1] cursor-pointer"
                onClick={() => {
                  setContactSearch("");
                  setShowContactSearch(false);
                }}
              />
            </div>
          ) : (
            <>
              <div className="flex-1 flex flex-col min-w-0">
                <h2 className="text-[#111b21] dark:text-[#e9edef] font-semibold text-lg leading-tight truncate">
                  Select contact
                </h2>
                <span className="text-[#667781] dark:text-[#8696a0] text-xs font-medium tabular-nums">
                  {personalContacts.length} {personalContacts.length === 1 ? "contact" : "contacts"}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[#54656f] dark:text-[#aebac1]">
                <button
                  type="button"
                  onClick={() => setShowContactSearch(true)}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                  title="Search contacts"
                >
                  <Search className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setView("new-contact")}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                  title="Add new contact"
                >
                  <UserPlus className="w-5 h-5" />
                </button>
              </div>
            </>
          )}
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar bg-[#f0f2f5] dark:bg-[#111b21]">
          {!showContactSearch && (
            <div className="bg-white dark:bg-[#111b21] mb-2 shadow-sm">
              {/* Action Items */}
              <div className="space-y-1 py-2">
                <ContactActionItem
                  icon={<Users className="w-6 h-6" />}
                  label="New group"
                  onClick={() => setView("new-group-select")}
                />
                <ContactActionItem
                  icon={<UserPlus className="w-6 h-6" />}
                  label="New contact"
                  onClick={() => setView("new-contact")}
                />
                <ContactActionItem
                  icon={<UsersRound className="w-6 h-6" />}
                  label="New community"
                  onClick={() => setView("new-community-intro")}
                />
                <ContactActionItem
                  icon={<Link className="w-6 h-6" />}
                  label="Join group via invite"
                  onClick={() => {
                    setInviteCodeInput("");
                    setShowJoinInviteModal(true);
                  }}
                />
              </div>
            </div>
          )}

          {/* AI Assistant */}
          {!showContactSearch && (
            <div className="bg-white dark:bg-[#111b21] mb-2 shadow-sm">
              <p className="px-5 py-3 text-[#00a884] font-bold uppercase tracking-wider text-[11px]">
                AI Assistant
              </p>
              <div
                onClick={() => openAiChat()}
                className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors group"
              >
                <div className="shrink-0 w-12 h-12 rounded-full overflow-hidden border border-gray-100 dark:border-white/5 bg-gradient-to-tr from-[#3b82f6] via-[#a855f7] to-[#14b8a6] p-0.5 shadow-sm group-hover:scale-105 transition-transform">
                  <img
                    src="https://img.freepik.com/free-vector/ai-technology-brain-background-digital-transformation-concept_53876-112222.jpg"
                    alt="Sandesh AI"
                    className="w-full h-full rounded-full object-cover border-2 border-white dark:border-[#111b21]"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-[#111b21] dark:text-[#e9edef] truncate flex items-center gap-1.5">
                    Sandesh AI
                    <div className="w-4 h-4 rounded-full bg-[#00a884] flex items-center justify-center p-0.5">
                      <Check className="w-full h-full text-white stroke-[4]" />
                    </div>
                  </h4>
                  <p className="text-sm text-[#667781] dark:text-[#8696a0] truncate">
                    AI Assistant for Sandesh · Tap to chat
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Real-Time Contacts List */}
          <div className="bg-white dark:bg-[#111b21] mb-2 shadow-sm">
            <div className="px-5 py-3 flex items-center justify-between">
              <p className="text-[#00a884] font-bold uppercase tracking-wider text-[11px]">
                Real-Time Contacts ({filteredPersonalContacts.length})
              </p>
              <span className="text-[11px] text-[#667781] dark:text-[#8696a0]">
                Live status sync
              </span>
            </div>

            {filteredPersonalContacts.length === 0 ? (
              <div className="px-6 py-8 text-center space-y-3">
                <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                  {contactSearch ? "No saved contacts match your search" : "No contacts saved yet"}
                </p>
                <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                  {contactSearch
                    ? "Try a different name, Google email, or phone number."
                    : "Add friends by their Google email or phone number to see their live status and chat."}
                </p>
                {!contactSearch && (
                  <button
                    type="button"
                    onClick={() => setView("new-contact")}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold transition-colors shadow-sm"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Add real-time contact</span>
                  </button>
                )}
              </div>
            ) : (
              filteredPersonalContacts.map((contact) => {
                const liveUser = resolveContactUser(contact);
                const fullName = `${contact.firstName || ""} ${contact.lastName || ""}`.trim() || liveUser?.displayName || "Contact";
                const avatarSrc = liveUser?.photoURL || contact.photoURL;
                const isOnline = Boolean(liveUser?.isOnline);
                const subtitle = liveUser
                  ? liveUser.status || liveUser.email || liveUser.phoneNumber || "Available"
                  : `${contact.email || contact.phoneNumber || "Saved contact"} · Not joined yet`;

                return (
                  <div
                    key={contact.id}
                    className="flex items-center gap-4 px-4 py-3 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors group"
                    onClick={async () => {
                      if (liveUser) {
                        startChat(liveUser);
                        setContactSearch("");
                        setShowContactSearch(false);
                        return;
                      }
                      // Fallback lookup by email or phone just in case user is outside initial 100-doc stream
                      setIsLoading(true);
                      try {
                        let matched: UserProfile | null = null;
                        if (contact.email) {
                          const snapEmail = await getDocs(
                            query(collection(db, "users"), where("email", "==", contact.email)),
                          );
                          if (!snapEmail.empty) matched = snapEmail.docs[0].data() as UserProfile;
                        }
                        if (!matched && contact.phoneNumber) {
                          const snapPhone = await getDocs(
                            query(collection(db, "users"), where("phoneNumber", "==", contact.phoneNumber)),
                          );
                          if (!snapPhone.empty) matched = snapPhone.docs[0].data() as UserProfile;
                        }
                        if (matched) {
                          startChat(matched);
                        } else {
                          showToast("This contact hasn't signed in to Sandesh yet.");
                        }
                      } finally {
                        setIsLoading(false);
                        setContactSearch("");
                        setShowContactSearch(false);
                      }
                    }}
                  >
                    <div className="relative shrink-0 w-12 h-12 rounded-full bg-gray-100 dark:bg-[#202c33] flex items-center justify-center border border-gray-100 dark:border-white/5 overflow-hidden">
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={fullName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-6 h-6 text-[#54656f] dark:text-[#aebac1]" />
                      )}
                      {isOnline && (
                        <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#00a884] border-2 border-white dark:border-[#111b21] rounded-full" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-[#111b21] dark:text-[#e9edef] truncate text-[15px]">
                          {fullName}
                        </h3>
                        {isOnline && (
                          <span className="text-[11px] text-[#00a884] font-semibold">
                            online
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                        {subtitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => deleteContact(e, contact)}
                      className="p-2 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 text-gray-400 hover:text-red-500 transition-all shrink-0"
                      title="Delete contact"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Search lookup to add new real-time contacts by name, Google email, or phone */}
          {(searchCandidateUsers.length > 0 || (contactSearchLookup && !personalContacts.some((c) => resolveContactUser(c)?.uid === contactSearchLookup.uid))) && (
            <div className="bg-white dark:bg-[#111b21] mb-2 shadow-sm">
              <p className="px-5 py-3 text-[#00a884] font-bold uppercase tracking-wider text-[11px]">
                Add from search
              </p>
              {(contactSearchLookup && !searchCandidateUsers.some((u) => u.uid === contactSearchLookup.uid)
                ? [contactSearchLookup, ...searchCandidateUsers]
                : searchCandidateUsers
              ).map((user) => (
                <div
                  key={user.uid}
                  className="px-4 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-[#202c33] transition-colors"
                >
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="w-11 h-11 rounded-full object-cover border border-gray-100 dark:border-white/10 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] truncate">
                      {user.displayName}
                    </h3>
                    <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                      {user.email || user.phoneNumber || user.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickAddContact(user, true)}
                    className="shrink-0 bg-[#00a884] hover:bg-[#008f6f] text-white px-3.5 py-1.5 rounded-full text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add &amp; Chat</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {isSearchingContactSearch && (
            <div className="py-4 flex items-center justify-center gap-2 text-xs text-[#667781] dark:text-[#8696a0]">
              <div className="w-4 h-4 border-2 border-[#00a884]/30 border-t-[#00a884] rounded-full animate-spin" />
              <span>Looking up user...</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderArchivedView = () => {
    return (
      <div className="w-full h-full bg-white dark:bg-[#111b21] flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        <div className="h-16 flex items-center px-4 gap-4 shrink-0 border-b border-gray-100 dark:border-white/5 bg-white dark:bg-[#202c33]">
          <ArrowLeft
            className="w-6 h-6 cursor-pointer text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white transition-colors"
            onClick={() => setView("chats")}
          />
          <div className="flex-1">
            <h1 className="text-xl font-bold text-[#111b21] dark:text-[#e9edef]">
              Archived
            </h1>
            <p className="text-xs text-[#54656f] dark:text-[#aebac1]">
              {archivedChats.length} {archivedChats.length === 1 ? "chat" : "chats"}
            </p>
          </div>
        </div>

        <div className="px-4 py-3 bg-[#f0f2f5] dark:bg-[#182229] border-b border-gray-200 dark:border-white/5 text-[13px] text-[#54656f] dark:text-[#8696a0] flex items-center gap-3">
          <Archive className="w-4 h-4 text-[#00a884] shrink-0" />
          <span>These chats stay archived when new messages are received</span>
        </div>

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {archivedChats.length === 0 ? (
            <div className="p-12 text-center text-gray-400 space-y-3 flex flex-col items-center justify-center h-64">
              <div className="w-16 h-16 rounded-full bg-gray-100 dark:bg-white/5 flex items-center justify-center text-gray-400">
                <Archive className="w-8 h-8 text-[#00a884]" />
              </div>
              <p className="text-base font-semibold text-gray-700 dark:text-[#e9edef]">
                No archived chats
              </p>
              <p className="text-xs text-gray-500 max-w-xs">
                Hover or swipe over any chat in your chats list and tap the archive icon to move it here.
              </p>
            </div>
          ) : (
            archivedChats.map((chat) => (
              <ChatListItem
                key={chat.id}
                chat={chat}
                active={selectedChatId === chat.id}
                isSwipedOpen={swipedChatId === chat.id}
                onSwipeOpen={() => setSwipedChatId(chat.id)}
                onSwipeClose={() => setSwipedChatId((prev) => (prev === chat.id ? null : prev))}
                onFullSwipeArchive={() => toggleArchiveChat(undefined, chat.id, true)}
                onClick={() => {
                  setSwipedChatId(null);
                  onSelectChat(chat.id);
                }}
                isArchived={true}
                onArchiveToggle={(e) => toggleArchiveChat(e, chat.id, true)}
                onPinToggle={(e) =>
                  togglePinChat(
                    e,
                    chat.id,
                    chat.pinnedBy?.includes(profile?.uid || "") || false,
                  )
                }
                onFavoriteToggle={(e) =>
                  toggleFavoriteChat(
                    e,
                    chat.id,
                    chat.favoriteBy?.includes(profile?.uid || "") || false,
                  )
                }
                onMarkAsRead={(e) => markChatAsRead(e, chat.id)}
                onMarkAsUnread={(e) => markChatAsUnread(e, chat.id)}
                onMuteToggle={(e) =>
                  toggleMuteChat(
                    e,
                    chat.id,
                    chat.mutedBy?.includes(profile?.uid || "") || false,
                  )
                }
                onProfileClick={(user) => {
                  setSelectedContactProfile(user);
                  setContactProfileMediaOpen(false);
                  setView("contact-profile");
                }}
                onDeleteChat={(e) => {
                  e.stopPropagation();
                  setChatToDelete(chat);
                }}
              />
            ))
          )}
        </div>
      </div>
    );
  };

  const isPrimaryView = ["chats", "communities", "updates", "calls", "tasks"].includes(
    view,
  );

  const hasUnviewedStatuses = statusPosts.some(
    (p) => p.userId !== profile?.uid && !p.viewers.includes(profile?.uid || ""),
  );

  return (
    <div className="w-full h-full bg-white dark:bg-[#111b21] border-r border-gray-200 dark:border-[#222d34] flex flex-col md:flex-row overflow-hidden relative transition-colors">
      {/* Desktop / Tablet Left Navigation Rail */}
      {isPrimaryView && (
        <div className="hidden md:flex flex-col w-[60px] bg-[#f0f2f5] dark:bg-[#202c33] border-r border-gray-200 dark:border-white/5 py-4 items-center justify-between shrink-0 z-50">
          <div className="flex flex-col gap-4 w-full items-center">
            <NavRailButton
              active={view === "chats"}
              onClick={() => {
                setView("chats");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <MessageSquare
                  className={cn(
                    "w-6 h-6",
                    view === "chats"
                      ? "text-[#00a884] fill-[#00a884]/10"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Chats"
              badge={chats.reduce(
                (acc, c) => acc + (c.unreadCount?.[profile?.uid || ""] || 0),
                0,
              )}
            />
            <NavRailButton
              active={view === "updates"}
              onClick={() => {
                setView("updates");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <CircleDashed
                  className={cn(
                    "w-6 h-6",
                    view === "updates"
                      ? "text-[#00a884] fill-[#00a884]/10"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Status"
              showDot={hasUnviewedStatuses}
            />
            <NavRailButton
              active={view === "communities"}
              onClick={() => {
                setView("communities");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <UsersRound
                  className={cn(
                    "w-6 h-6",
                    view === "communities"
                      ? "text-[#00a884] fill-[#00a884]/10"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Communities"
            />
            <NavRailButton
              active={view === "calls"}
              onClick={() => {
                setView("calls");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <Phone
                  className={cn(
                    "w-6 h-6",
                    view === "calls"
                      ? "text-[#00a884] fill-[#00a884]/10"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Calls"
            />
          </div>
          <div className="flex flex-col gap-3 w-full items-center">
            <NavRailButton
              active={view === "archived"}
              onClick={() => {
                setView("archived");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={<Archive className="w-5 h-5" />}
              label="Archived"
            />
            <NavRailButton
              active={view === "starred-messages"}
              onClick={() => {
                setView("starred-messages");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={<Star className="w-5 h-5" />}
              label="Starred messages"
            />
            <NavRailButton
              active={false}
              onClick={toggleTheme}
              icon={theme === "light" ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              label={theme === "light" ? "Dark mode" : "Light mode"}
            />
            <NavRailButton
              active={view.startsWith("profile")}
              onClick={() => {
                setView("profile");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={<Settings className="w-5 h-5" />}
              label="Settings"
            />
            <div
              onClick={() => setView("profile")}
              className="w-9 h-9 rounded-full overflow-hidden cursor-pointer border border-gray-200 dark:border-white/10 mb-2 hover:ring-2 hover:ring-[#00a884] transition-all"
              title="Profile & Settings"
            >
              <img
                src={profile?.photoURL}
                className="w-full h-full object-cover"
                alt=""
              />
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <div className="flex-1 min-h-0 relative flex flex-col overflow-hidden">
          {/* Render the specific view content */}
        {view === "chats" ? (
          <>
            {/* Scroll Progress Bar */}
            <div
              className="absolute top-0 left-0 h-0.5 bg-[#00a884] z-[110] transition-all duration-150"
              style={{ width: `${scrollProgress}%` }}
            />

            {/* WhatsApp Header */}
            <div className="px-4 flex items-center justify-between shrink-0 bg-white dark:bg-[#111b21] sticky top-0 z-[100] h-[58px] transition-colors">
              {showSearchInput ? (
                <div className="flex-1 flex items-center gap-3 bg-[#f0f2f5] dark:bg-[#202c33] rounded-full px-3.5 py-2 animate-in slide-in-from-left duration-200">
                  <button
                    type="button"
                    onClick={() => {
                      setShowSearchInput(false);
                      setSpecificSearch("");
                    }}
                    className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5"
                    aria-label="Close search"
                  >
                    <ArrowLeft className="w-5 h-5 text-[#54656f] dark:text-[#aebac1]" />
                  </button>
                  <input
                    autoFocus
                    type="text"
                    placeholder="Search chats..."
                    className="bg-transparent border-none outline-none text-[15px] w-full text-[#111b21] dark:text-[#e9edef]"
                    value={specificSearch}
                    onChange={(e) => setSpecificSearch(e.target.value)}
                  />
                  {specificSearch && (
                    <button
                      type="button"
                      onClick={() => setSpecificSearch("")}
                      className="p-1 rounded-full hover:bg-black/5 dark:hover:bg-white/5"
                      aria-label="Clear search"
                    >
                      <X className="w-4 h-4 text-[#54656f] dark:text-[#aebac1]" />
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <div className="flex items-center min-w-0">
                    <h1 className="md:hidden text-[#1daa61] dark:text-[#e9edef] font-bold tracking-tight text-[23px] leading-none whitespace-nowrap">
                      Sandesh
                    </h1>
                    <h1 className="hidden md:block text-[#111b21] dark:text-[#e9edef] font-bold tracking-tight text-[22px] leading-none whitespace-nowrap">
                      Chats
                    </h1>
                  </div>
                  <div className="flex items-center gap-1 text-[#54656f] dark:text-[#aebac1] shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setView("updates");
                        setShowStatusInput(true);
                      }}
                      title="Camera / Status"
                      className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                      aria-label="Camera"
                    >
                      <Camera className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setView("contacts")}
                      title="New chat"
                      className="hidden md:flex min-w-[40px] min-h-[40px] items-center justify-center hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                      aria-label="New chat"
                    >
                      <MessageSquarePlus className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSearchInput(true)}
                      title="Search chats"
                      className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                      aria-label="Search chats"
                    >
                      <Search className="w-5 h-5" />
                    </button>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowMoreMenu(!showMoreMenu);
                        }}
                        title="Menu"
                        className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                        aria-label="Menu"
                      >
                        <MoreVertical className="w-5 h-5" />
                      </button>

                      {showMoreMenu && (
                        <div className="absolute top-11 right-0 w-[230px] bg-white dark:bg-[#233138] rounded-xl shadow-2xl py-2 z-[120] animate-in fade-in zoom-in duration-150 border border-gray-100 dark:border-white/5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setView("new-group-select");
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px]"
                          >
                            New group
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setView("new-community-intro");
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px]"
                          >
                            New community
                          </button>
                          <button
                            onClick={() => {
                              setView("archived");
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px] flex items-center justify-between"
                          >
                            <span>Archived</span>
                            {chats.filter(c => c.archivedBy?.includes(profile?.uid || "")).length > 0 && (
                              <span className="text-xs text-[#00a884] font-semibold tabular-nums">
                                {chats.filter(c => c.archivedBy?.includes(profile?.uid || "")).length}
                              </span>
                            )}
                          </button>
                          <button
                            onClick={() => {
                              setView("starred-messages");
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px]"
                          >
                            Starred messages
                          </button>
                          <button
                            onClick={() => {
                              setShowMobileModal(true);
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px] flex items-center justify-between"
                          >
                            <span>Linked devices</span>
                            <Smartphone className="w-4 h-4 text-[#00a884]" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleTheme();
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px] flex items-center justify-between"
                          >
                            <span>{theme === "light" ? "Dark mode" : "Light mode"}</span>
                            {theme === "light" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                          </button>
                          <button
                            onClick={() => {
                              setView("profile");
                              setShowMoreMenu(false);
                            }}
                            className="w-full px-5 py-2.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] transition-colors text-[14.5px]"
                          >
                            Settings
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Chat List Content */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto overscroll-contain bg-white dark:bg-[#111b21] custom-scrollbar pb-24 md:pb-6 transition-all scroll-smooth relative"
              style={{
                paddingTop: pullProgress > 0 ? `${pullProgress}px` : "0",
              }}
            >
              {/* WhatsApp Pill Search + Filter Chips */}
              <div className="bg-white dark:bg-[#111b21] md:sticky md:top-0 z-20">
                <div className="px-4 pt-1 pb-2.5">
                  <div className="bg-[#f0f2f5] dark:bg-[#202c33] rounded-full flex items-center px-3.5 py-2 gap-3 transition-all focus-within:ring-1 focus-within:ring-[#00a884]/50">
                    <button
                      type="button"
                      onClick={() => openAiChat()}
                      title="Ask Sandesh AI"
                      className="shrink-0 w-5 h-5 rounded-full bg-gradient-to-tr from-[#00a884] via-[#3b82f6] to-[#a855f7] p-[2px] flex items-center justify-center hover:scale-110 transition-transform"
                      aria-label="Ask Sandesh AI"
                    >
                      <span className="w-full h-full rounded-full bg-[#f0f2f5] dark:bg-[#202c33] block" />
                    </button>
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Ask Sandesh AI or Search"
                      className="bg-transparent border-none outline-none text-[14.5px] w-full placeholder:text-[#667781] dark:placeholder:text-[#8696a0] text-[#111b21] dark:text-[#e9edef] min-w-0"
                      value={search}
                      onChange={(e) => handleSearch(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && search.startsWith("@ai")) {
                          openAiChat(search.replace(/^@ai\s*/i, ""));
                        }
                      }}
                    />
                    {search ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          handleSearch("");
                        }}
                        className="p-0.5 text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-white"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    ) : (
                      <kbd className="hidden md:inline-flex items-center px-1.5 py-0.5 text-[10px] font-medium text-[#667781] dark:text-[#8696a0] bg-white/70 dark:bg-[#111b21]/60 rounded border border-gray-200 dark:border-white/10 shrink-0">
                        ⌘K
                      </kbd>
                    )}
                  </div>
                </div>

                {/* WhatsApp Rounded Filter Chips */}
                <div className="px-4 pb-2.5 flex gap-2 items-center overflow-x-auto no-scrollbar">
                  {(["all", "unread", "favorites", "groups", "online"] as const).map((filter) => {
                    const unreadSum =
                      filter === "unread"
                        ? chats.reduce(
                            (acc, c) =>
                              acc +
                              (c.archivedBy?.includes(profile?.uid || "")
                                ? 0
                                : c.unreadCount?.[profile?.uid || ""] || 0),
                            0,
                          )
                        : 0;
                    const onlineCount =
                      filter === "online"
                        ? unarchivedChats.filter((c) => {
                            if (c.type === "group" || c.type === "community") {
                              return c.participants.some(
                                (pid) => pid !== profile?.uid && chatProfiles[pid]?.isOnline,
                              );
                            }
                            const pid = c.participants.find((p) => p !== profile?.uid);
                            return Boolean(pid && chatProfiles[pid]?.isOnline);
                          }).length
                        : 0;
                    return (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setActiveFilter(filter)}
                        className={cn(
                          "px-3.5 py-1.5 min-h-[32px] rounded-full text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer",
                          activeFilter === filter
                            ? "bg-[#d9fdd3] dark:bg-[#0a332c] text-[#008069] dark:text-[#25d366]"
                            : "bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#8696a0] hover:bg-gray-200/80 dark:hover:bg-[#2a3942]",
                        )}
                      >
                        <span>{filter.charAt(0).toUpperCase() + filter.slice(1)}</span>
                        {unreadSum > 0 && (
                          <span className="tabular-nums text-[12px] font-semibold">{unreadSum}</span>
                        )}
                        {onlineCount > 0 && (
                          <span className="tabular-nums text-[12px] font-semibold">{onlineCount}</span>
                        )}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setView("contacts")}
                    title="New Chat"
                    className="w-8 h-8 bg-[#f0f2f5] dark:bg-[#202c33] text-[#54656f] dark:text-[#8696a0] rounded-full shrink-0 flex items-center justify-center hover:bg-gray-200/80 dark:hover:bg-[#2a3942] transition-colors cursor-pointer"
                    aria-label="New chat"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Pull to refresh indicator */}
              <AnimatePresence>
                {(pullProgress > 0 || isRefreshing) && (
                  <motion.div
                    initial={{ opacity: 0, y: -40 }}
                    animate={{
                      opacity: 1,
                      y: Math.min(pullProgress / 1.5, 40),
                    }}
                    exit={{ opacity: 0, y: -40 }}
                    className="absolute top-0 left-1/2 -translate-x-1/2 z-[110] bg-white dark:bg-[#233138] p-2 rounded-full shadow-md border border-gray-100 dark:border-white/5"
                  >
                    <RefreshCcw
                      className={cn(
                        "w-5 h-5 text-[#00a884]",
                        isRefreshing && "animate-spin",
                      )}
                      style={{
                        transform: !isRefreshing
                          ? `rotate(${pullProgress * 3}deg)`
                          : "none",
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* WhatsApp Aligned Archived Row */}
              {!search && !specificSearch && (
                <div
                  onClick={() => setView("archived")}
                  className="flex items-center justify-between px-4 py-2.5 hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] cursor-pointer transition-colors group"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-8 flex items-center justify-center text-[#00a884] shrink-0">
                      <Archive className="w-5 h-5" />
                    </div>
                    <span className="font-semibold text-[15.5px] text-[#111b21] dark:text-[#e9edef]">
                      Archived
                    </span>
                  </div>
                  {chats.filter(c => c.archivedBy?.includes(profile?.uid || "")).length > 0 && (
                    <span className="text-[12px] font-semibold text-[#1daa61] dark:text-[#00a884] tabular-nums pr-1">
                      {chats.filter(c => c.archivedBy?.includes(profile?.uid || "")).length}
                    </span>
                  )}
                </div>
              )}

              {chats.length === 0 && search.length < 2 ? (
                <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] text-gray-400 p-8 text-center space-y-6">
                  <div className="w-16 h-16 bg-[#00a884]/10 dark:bg-[#00a884]/20 rounded-full flex items-center justify-center animate-bounce">
                    <MessageSquare className="w-8 h-8 text-[#00a884]" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[#111b21] dark:text-[#e9edef] font-medium text-lg transition-colors">
                      No chats yet
                    </p>
                    <p className="text-sm dark:text-[#8696a0]">
                      Tap on the button below to start your first conversation
                    </p>
                  </div>
                  <button
                    onClick={() => setView("contacts")}
                    className="bg-[#00a884] text-white px-8 py-3 rounded-full font-semibold hover:bg-[#008f72] transition-all shadow-lg hover:shadow-[#00a884]/20 active:scale-95"
                  >
                    Start Chatting
                  </button>
                </div>
              ) : (
                <>
                  {sortedChats
                    .filter((chat) => {
                      // Filter out archived chats in the main chats list
                      if (chat.archivedBy?.includes(profile?.uid || "")) return false;

                      const activeSearchInput = search || specificSearch;
                      if (activeSearchInput) {
                        const searchLower = activeSearchInput.toLowerCase();
                        let matchesSearch = false;
                        if (
                          chat.type === "group" ||
                          chat.type === "community"
                        ) {
                          matchesSearch =
                            chat.groupName
                              ?.toLowerCase()
                              .includes(searchLower) ||
                            chat.lastMessage?.toLowerCase().includes(searchLower) ||
                            chat.participants.some((pid) =>
                              chatProfiles[pid]?.displayName
                                ?.toLowerCase()
                                .includes(searchLower),
                            );
                        } else {
                          const partnerId = chat.participants.find(
                            (p) => p !== profile?.uid,
                          );
                          const partner = chatProfiles[partnerId || ""];
                          matchesSearch = partner?.displayName
                            ?.toLowerCase()
                            .includes(searchLower) ||
                            chat.lastMessage?.toLowerCase().includes(searchLower);
                        }
                        if (!matchesSearch) return false;
                      }
                      if (
                        activeFilter === "unread" &&
                        !(chat.unreadCount?.[profile?.uid || ""] > 0)
                      )
                        return false;
                      if (
                        activeFilter === "favorites" &&
                        !chat.favoriteBy?.includes(profile?.uid || "")
                      )
                        return false;
                      if (
                        activeFilter === "online"
                      ) {
                        if (chat.type === "group" || chat.type === "community") {
                          const anyOnline = chat.participants.some(
                            (pid) => pid !== profile?.uid && chatProfiles[pid]?.isOnline,
                          );
                          if (!anyOnline) return false;
                        } else {
                          const pid = chat.participants.find((p) => p !== profile?.uid);
                          if (!pid || !chatProfiles[pid]?.isOnline) return false;
                        }
                      }
                      if (
                        activeFilter === "groups" &&
                        chat.type !== "group" &&
                        chat.type !== "community"
                      )
                        return false;
                      return true;
                    })
                    .map((chat) => {
                      const otherId = chat.participants.find((p) => p !== profile?.uid);
                      return (
                      <motion.div layout key={chat.id}>
                        <ChatListItem
                          chat={chat}
                          partnerProfile={otherId ? chatProfiles[otherId] : undefined}
                          active={selectedChatId === chat.id}
                          isSwipedOpen={swipedChatId === chat.id}
                          onSwipeOpen={() => setSwipedChatId(chat.id)}
                          onSwipeClose={() => setSwipedChatId((prev) => (prev === chat.id ? null : prev))}
                          onFullSwipeArchive={() => toggleArchiveChat(undefined, chat.id, false)}
                          onClick={() => {
                            setSwipedChatId(null);
                            onSelectChat(chat.id);
                          }}
                          onPinToggle={(e) =>
                            togglePinChat(
                              e,
                              chat.id,
                              chat.pinnedBy?.includes(profile?.uid || "") ||
                                false,
                            )
                          }
                          onFavoriteToggle={(e) =>
                            toggleFavoriteChat(
                              e,
                              chat.id,
                              chat.favoriteBy?.includes(profile?.uid || "") ||
                                false,
                            )
                          }
                          onMarkAsRead={(e) => markChatAsRead(e, chat.id)}
                          onMarkAsUnread={(e) => markChatAsUnread(e, chat.id)}
                          onMuteToggle={(e) => toggleMuteChat(e, chat.id, chat.mutedBy?.includes(profile?.uid || "") || false)}
                          onArchiveToggle={(e) => toggleArchiveChat(e, chat.id, false)}
                          isArchived={false}
                          onProfileClick={(user) => {
                            setSelectedContactProfile(user);
                            setContactProfileMediaOpen(false);
                            setView("contact-profile");
                          }}
                          onDeleteChat={(e) => {
                            e.stopPropagation();
                            setChatToDelete(chat);
                          }}
                        />
                      </motion.div>
                      );
                    })}

                  {search.trim().length >= 2 && matchingUsers.length > 0 && (
                    <div className="border-t border-gray-100 dark:border-white/5 pt-2 pb-4">
                      <p className="px-4 py-2 text-[11px] font-bold uppercase tracking-wider text-[#00a884]">
                        People matching search
                      </p>
                      {matchingUsers.map((user) => (
                        <div
                          key={user.uid}
                          onClick={() => startChat(user)}
                          className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors"
                        >
                          <img
                            src={user.photoURL}
                            alt={user.displayName}
                            className="w-11 h-11 rounded-full object-cover shrink-0 border border-gray-100 dark:border-white/10"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] truncate">
                              {user.displayName}
                            </p>
                            <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                              {user.status || user.phoneNumber || user.email || "Tap to start chatting"}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="py-8 flex flex-col items-center justify-center gap-1 opacity-50 px-10 text-center">
                    <div className="flex items-center gap-1 text-[11px] font-bold text-gray-500 dark:text-[#aebac1]">
                      <Lock className="w-3 h-3 text-gray-400" />
                      <span>Your personal messages are</span>
                      <span className="text-[#00a884]">
                        end-to-end encrypted
                      </span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </>
        ) : view === "updates" ? (
          renderUpdatesView()
        ) : view === "communities" ? (
          renderCommunitiesView()
        ) : view === "calls" ? (
          renderCallsView()
        ) : view === "profile" ? (
          renderProfileView()
        ) : view === "profile-account" ? (
          renderProfileAccountView()
        ) : view === "profile-privacy" ? (
          renderProfilePrivacyView()
        ) : view === "profile-security" ? (
          renderProfileSecurityView()
        ) : view === "profile-chats" ? (
          <ChatsSettingsView
            onBack={() => setView("profile")}
            theme={theme}
            onToggleTheme={toggleTheme}
            onMarkAllRead={markAllChatsRead}
            onArchiveAll={archiveAllChats}
            unreadChatsCount={chats.filter((c) => (c.unreadCount?.[profile?.uid || ""] || 0) > 0).length}
            activeChatsCount={chats.filter((c) => !c.archivedBy?.includes(profile?.uid || "")).length}
            onToast={showToast}
          />
        ) : view === "profile-notifications" ? (
          <NotificationsSettingsView onBack={() => setView("profile")} onToast={showToast} />
        ) : view === "profile-storage" ? (
          <StorageSettingsView
            onBack={() => setView("profile")}
            chatsCount={chats.length}
            archivedCount={archivedChats.length}
            contactsCount={personalContacts.length}
            starredCount={starredMessages.length}
            onToast={showToast}
          />
        ) : view === "profile-help" ? (
          <HelpCenterView
            onBack={() => setView("profile")}
            onOpenSecurity={() => setView("profile-security")}
          />
        ) : view === "profile-edit" ? (
          renderProfileEditView()
        ) : view === "profile-qrcode" ? (
          renderProfileQrCodeView()
        ) : view === "new-group-select" ? (
          renderNewGroupSelectView()
        ) : view === "new-group-info" ? (
          renderNewGroupInfoView()
        ) : view === "new-contact" ? (
          renderNewContactView()
        ) : view === "new-community-intro" ? (
          renderNewCommunityIntroView()
        ) : view === "new-community-info" ? (
          renderNewCommunityInfoView()
        ) : view === "starred-messages" ? (
          renderStarredMessagesView()
        ) : view === "contact-profile" ? (
          renderContactProfileView()
        ) : view === "archived" ? (
          renderArchivedView()
        ) : null}

        {/* Primary FABs - Positioned inside flex-1 container cleanly above bottom nav */}
        {isPrimaryView && (
          <div className="absolute bottom-4 md:bottom-6 right-4 flex flex-col gap-3 z-30">
            <AnimatePresence>
              {showScrollTop && (
                <motion.button
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0, opacity: 0 }}
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={scrollToTop}
                  className="w-12 h-12 bg-white dark:bg-[#233138] text-[#00a884] rounded-full shadow-2xl flex items-center justify-center border border-gray-100 dark:border-white/10 z-50 mb-1 relative"
                >
                  <ChevronUp className="w-6 h-6 stroke-[3]" />
                  <div className="absolute inset-0 rounded-full bg-[#00a884]/5 animate-ping opacity-20" />
                </motion.button>
              )}
            </AnimatePresence>

            {view === "chats" && (
              <>
                <button
                  type="button"
                  onClick={() => openAiChat()}
                  title="Ask Sandesh AI"
                  className="w-11 h-11 bg-white dark:bg-[#233138] rounded-2xl shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95 border border-gray-100 dark:border-white/10 cursor-pointer"
                  aria-label="Ask Sandesh AI"
                >
                  <span className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#00a884] via-[#3b82f6] to-[#a855f7] p-[2.5px] flex items-center justify-center">
                    <span className="w-full h-full rounded-full bg-white dark:bg-[#233138] block" />
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setView("contacts")}
                  title="New chat"
                  className="w-14 h-14 bg-[#1daa61] hover:bg-[#169253] dark:bg-[#00a884] dark:hover:bg-[#06cf9c] text-white dark:text-[#111b21] rounded-2xl shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  aria-label="New chat"
                >
                  <MessageSquarePlus className="w-6 h-6" />
                </button>
              </>
            )}
            {view === "calls" && (
              <button
                type="button"
                onClick={() => setView("contacts")}
                title="Start call"
                className="w-14 h-14 bg-[#1daa61] hover:bg-[#169253] dark:bg-[#00a884] dark:hover:bg-[#06cf9c] text-white dark:text-[#111b21] rounded-2xl shadow-xl flex items-center justify-center transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                aria-label="Start call"
              >
                <Phone className="w-6 h-6" />
              </button>
            )}
          </div>
        )}
        </div>

        {/* Mobile Bottom Navigation - Exact 4 WhatsApp Tabs */}
        {isPrimaryView && (
          <div className="md:hidden shrink-0 min-h-[62px] pb-[env(safe-area-inset-bottom)] bg-white dark:bg-[#111b21] border-t border-gray-200/80 dark:border-white/5 grid grid-cols-4 items-center px-1 z-50 transition-colors">
            <NavButton
              active={view === "chats"}
              onClick={() => {
                setView("chats");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <MessageSquare
                  className={cn(
                    "w-5 h-5",
                    view === "chats"
                      ? "text-[#008069] dark:text-[#25d366] fill-[#008069]/15 dark:fill-[#25d366]/20"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Chats"
              badge={chats.reduce(
                (acc, c) => acc + (c.unreadCount?.[profile?.uid || ""] || 0),
                0,
              )}
            />
            <NavButton
              active={view === "updates"}
              onClick={() => {
                setView("updates");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <CircleDashed
                  className={cn(
                    "w-5 h-5",
                    view === "updates"
                      ? "text-[#008069] dark:text-[#25d366]"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Updates"
              showDot={hasUnviewedStatuses}
            />
            <NavButton
              active={view === "communities"}
              onClick={() => {
                setView("communities");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <UsersRound
                  className={cn(
                    "w-5 h-5",
                    view === "communities"
                      ? "text-[#008069] dark:text-[#25d366]"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Communities"
            />
            <NavButton
              active={view === "calls"}
              onClick={() => {
                setView("calls");
                setSpecificSearch("");
                setShowSearchInput(false);
              }}
              icon={
                <Phone
                  className={cn(
                    "w-5 h-5",
                    view === "calls"
                      ? "text-[#008069] dark:text-[#25d366]"
                      : "text-[#54656f] dark:text-[#aebac1]",
                  )}
                />
              }
              label="Calls"
            />
          </div>
        )}

        {/* Delete Conversation Confirmation Modal */}
        {chatToDelete && (
          <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 animate-in fade-in zoom-in duration-150">
              <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
                Delete this conversation?
              </h3>
              <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
                Are you sure you want to delete this chat? All messages in this conversation will be permanently removed.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setChatToDelete(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  disabled={isDeletingChat}
                  onClick={() => handleDeleteChat(chatToDelete.id)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md flex items-center gap-2"
                >
                  {isDeletingChat ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  <span>Delete Chat</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Contact Confirmation Modal */}
        {contactToDelete && (
          <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4">
              <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
                Remove contact?
              </h3>
              <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
                Remove {contactToDelete.name} from your personal Sandesh address book?
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setContactToDelete(null)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDeleteContact}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Account / Sign Out Confirmation Modal */}
        {showDeleteAccountModal && (
          <div className="fixed inset-0 z-[300] bg-black/60 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4">
              <h3 className="text-lg font-bold text-red-500">
                Sign out &amp; reset local session?
              </h3>
              <p className="text-sm text-[#54656f] dark:text-[#8696a0] leading-relaxed">
                This will mark you offline, clear your saved device preferences, and sign you out of Sandesh.
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowDeleteAccountModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteAccount}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors shadow-md"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {showBroadcastModal && (
          <BroadcastModal
            users={Array.from(
              new Map(
                personalContacts
                  .map((c) => resolveContactUser(c))
                  .filter((u): u is UserProfile => Boolean(u))
                  .map((u) => [u.uid, u]),
              ).values(),
            )}
            onClose={() => setShowBroadcastModal(false)}
            onSendBroadcast={handleSendBroadcast}
          />
        )}

        {showListsModal && (
          <ListsModal
            chats={chats}
            currentUid={profile?.uid}
            onClose={() => setShowListsModal(false)}
            onSelectFilter={(filter) => {
              setActiveFilter(filter);
              setView("chats");
            }}
            onOpenArchived={() => setView("archived")}
          />
        )}

        {showChangePhoneModal && (
          <ChangePhoneModal
            currentPhone={profile?.phoneNumber}
            onClose={() => setShowChangePhoneModal(false)}
            onSave={async (phone) => {
              if (!profile) return;
              await updateDoc(doc(db, "users", profile.uid), { phoneNumber: phone });
              showToast("Phone number updated");
            }}
          />
        )}

        {showLanguageModal && (
          <LanguageModal
            selected={appLanguage}
            onSelect={(lang) => {
              setAppLanguage(lang);
              localStorage.setItem("sandesh_language", lang);
              showToast(`App language set to ${lang}`);
            }}
            onClose={() => setShowLanguageModal(false)}
          />
        )}

        {/* Join Group via Invite Link / Code Modal */}
        {showJoinInviteModal && !pendingInvite && (
          <div
            onClick={() => setShowJoinInviteModal(false)}
            className="fixed inset-0 z-[310] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 animate-in fade-in zoom-in duration-150"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
                  Join group via invite
                </h3>
                <button
                  type="button"
                  onClick={() => setShowJoinInviteModal(false)}
                  className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#54656f] dark:text-[#aebac1]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <p className="text-xs text-[#667781] dark:text-[#8696a0] leading-relaxed">
                Paste a Sandesh group invite link or invite code shared by a group member.
              </p>
              <input
                type="text"
                autoFocus
                placeholder="Paste invite link or code..."
                value={inviteCodeInput}
                onChange={(e) => setInviteCodeInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && inviteCodeInput.trim()) {
                    openInviteCodePreview(inviteCodeInput);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#111b21] text-sm text-[#111b21] dark:text-[#e9edef] border border-transparent focus:border-[#00a884] outline-none"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowJoinInviteModal(false)}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!inviteCodeInput.trim()}
                  onClick={() => openInviteCodePreview(inviteCodeInput)}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#00a884] hover:bg-[#008f6f] text-white disabled:opacity-50"
                >
                  Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Group Invite Preview & Join Confirmation Modal */}
        {pendingInvite && (
          <div
            onClick={() => {
              if (!pendingInvite.joining) {
                setPendingInvite(null);
                window.history.replaceState({}, "", window.location.pathname);
              }
            }}
            className="fixed inset-0 z-[320] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white dark:bg-[#233138] rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 dark:border-white/10 space-y-4 text-center animate-in fade-in zoom-in duration-150"
            >
              {pendingInvite.loading ? (
                <div className="py-8 flex flex-col items-center gap-3">
                  <Loader2 className="w-8 h-8 text-[#00a884] animate-spin" />
                  <p className="text-sm text-[#54656f] dark:text-[#aebac1]">
                    Checking group invite...
                  </p>
                </div>
              ) : pendingInvite.error ? (
                <>
                  <div className="w-14 h-14 mx-auto rounded-full bg-red-50 dark:bg-red-500/15 text-red-500 flex items-center justify-center">
                    <Users className="w-7 h-7" />
                  </div>
                  <h3 className="text-lg font-bold text-[#111b21] dark:text-[#e9edef]">
                    Invite unavailable
                  </h3>
                  <p className="text-sm text-[#667781] dark:text-[#8696a0]">
                    {pendingInvite.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPendingInvite(null);
                      window.history.replaceState({}, "", window.location.pathname);
                    }}
                    className="w-full py-2.5 rounded-full bg-[#00a884] text-white text-sm font-semibold hover:bg-[#008f6f] transition-colors"
                  >
                    Close
                  </button>
                </>
              ) : pendingInvite.invite ? (
                <>
                  <img
                    src={
                      pendingInvite.invite.photoURL ||
                      `https://ui-avatars.com/api/?name=${encodeURIComponent(pendingInvite.invite.groupName)}&background=00a884&color=fff&size=192`
                    }
                    alt={pendingInvite.invite.groupName}
                    className="w-20 h-20 rounded-full mx-auto object-cover border-2 border-[#00a884]/30 shadow-md"
                  />
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#00a884]">
                      Sandesh Group Invite
                    </p>
                    <h3 className="text-xl font-bold text-[#111b21] dark:text-[#e9edef]">
                      {pendingInvite.invite.groupName}
                    </h3>
                    {pendingInvite.invite.description && (
                      <p className="text-xs text-[#667781] dark:text-[#8696a0] line-clamp-2 pt-0.5">
                        {pendingInvite.invite.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      type="button"
                      disabled={pendingInvite.joining}
                      onClick={() => {
                        setPendingInvite(null);
                        window.history.replaceState({}, "", window.location.pathname);
                      }}
                      className="flex-1 py-2.5 rounded-full bg-gray-100 dark:bg-white/5 text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-200 dark:hover:bg-white/10 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={pendingInvite.joining}
                      onClick={handleJoinGroupViaInvite}
                      className="flex-1 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 shadow-sm"
                    >
                      {pendingInvite.joining && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Join Group</span>
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        )}

        {toastState && (
          <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[320] bg-[#202c33] text-white px-4 py-2.5 rounded-full shadow-2xl text-xs font-medium flex items-center gap-3 border border-white/10 animate-in fade-in slide-in-from-bottom-2 duration-200 max-w-[92vw]">
            <Check className="w-4 h-4 text-[#25d366] shrink-0" />
            <span className="truncate">{toastState.text}</span>
            {toastState.onUndo && (
              <button
                type="button"
                onClick={() => {
                  const undoFn = toastState.onUndo;
                  setToastState(null);
                  undoFn?.();
                }}
                className="text-[#25d366] font-bold uppercase tracking-wide text-[11px] hover:underline shrink-0 cursor-pointer"
              >
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const NavButton = ({
  icon,
  label,
  active,
  onClick,
  badge,
  showDot,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
  showDot?: boolean;
}) => (
  <button
    onClick={onClick}
    className={cn(
      "flex flex-col items-center justify-center gap-0.5 py-1.5 transition-colors flex-1 h-full relative",
      active
        ? "text-[#111b21] dark:text-[#e9edef]"
        : "text-[#54656f] dark:text-[#aebac1]",
    )}
  >
    <div
      className={cn(
        "h-8 w-14 rounded-full transition-colors duration-150 relative flex items-center justify-center",
        active
          ? "bg-[#d9fdd3] dark:bg-[#0a332c]"
          : "bg-transparent",
      )}
    >
      {icon}
      {badge && badge > 0 ? (
        <span className="absolute -top-0.5 right-1.5 bg-[#1daa61] dark:bg-[#00a884] text-white dark:text-[#111b21] text-[10px] font-bold min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center border-2 border-white dark:border-[#111b21] tabular-nums">
          {badge}
        </span>
      ) : showDot ? (
        <span className="absolute top-0.5 right-3 w-2 h-2 bg-[#1daa61] dark:bg-[#00a884] rounded-full ring-2 ring-white dark:ring-[#111b21]" />
      ) : null}
    </div>
    <span
      className={cn(
        "text-[11px] truncate max-w-full",
        active ? "font-semibold" : "font-medium opacity-85",
      )}
    >
      {label}
    </span>
  </button>
);

const NavRailButton = ({
  icon,
  label,
  active,
  onClick,
  badge,
  showDot,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
  showDot?: boolean;
}) => (
  <button
    onClick={onClick}
    title={label}
    className={cn(
      "p-2 rounded-full transition-all relative flex items-center justify-center group",
      active
        ? "bg-[#dcf8c6] dark:bg-[#005c4b]/30 text-[#00a884]"
        : "text-[#54656f] dark:text-[#aebac1] hover:bg-gray-200 dark:hover:bg-[#3b4a54]",
    )}
  >
    {icon}
    {badge && badge > 0 ? (
      <span className="absolute top-0 right-0 bg-[#25d366] text-white text-[10px] font-bold min-w-[20px] h-5 rounded-full flex items-center justify-center border-2 border-[#f0f2f5] dark:border-[#202c33] shadow-sm">
        {badge}
      </span>
    ) : showDot ? (
      <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-[#00a884] rounded-full ring-2 ring-[#f0f2f5] dark:ring-[#202c33]" />
    ) : null}
    <div className="absolute left-full ml-2 px-2 py-1 bg-[#233138] text-white text-xs rounded opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity whitespace-nowrap z-[100]">
      {label}
    </div>
  </button>
);

const ChannelItem: React.FC<{
  avatar: string;
  name: string;
  preview: string;
  time: string;
  unread?: number;
}> = ({ avatar, name, preview, time, unread }) => (
  <div className="flex items-center gap-4 cursor-pointer group">
    <img
      src={avatar}
      alt={name}
      className="w-14 h-14 rounded-full object-cover border border-gray-100 dark:border-white/10 shadow-sm transition-transform group-hover:scale-105"
    />
    <div className="flex-1 min-w-0 border-b border-gray-50 dark:border-white/5 pb-4 h-full flex flex-col justify-center">
      <div className="flex justify-between items-baseline mb-0.5">
        <h3 className="font-bold text-[#111b21] dark:text-[#e9edef] truncate text-[16px] group-hover:text-[#00a884] transition-colors">
          {name}
        </h3>
        <span
          className={cn(
            "text-[12px] font-medium ml-2 shrink-0",
            unread ? "text-[#00a884]" : "text-[#667781] dark:text-[#8696a0]",
          )}
        >
          {time}
        </span>
      </div>
      <div className="flex items-center gap-1 min-w-0">
        <p className="text-[14px] text-[#667781] dark:text-[#8696a0] truncate leading-normal flex-1">
          {preview}
        </p>
        {unread ? (
          <span className="bg-[#00a884] text-white text-[10px] min-w-[20px] h-5 rounded-full flex items-center justify-center font-bold px-1.5 ml-2">
            {unread}
          </span>
        ) : null}
      </div>
    </div>
  </div>
);

const CallLogItem: React.FC<{
  call: Call;
  currentUserId?: string;
  onStartCall?: (targetUsers: UserProfile[], type: "voice" | "video") => void;
  partnerProfile?: UserProfile;
}> = ({ call, currentUserId, onStartCall, partnerProfile }) => {
  const [partner, setPartner] = useState<UserProfile | null>(
    partnerProfile || null,
  );
  const isOutgoing = call.callerId === currentUserId;
  const isMissed =
    !isOutgoing &&
    (call.status === "rejected" ||
      call.status === "requesting" ||
      (call.status === "ended" && !call.duration));
  const partnerId = isOutgoing
    ? call.participants.find((p) => p !== currentUserId)
    : call.callerId;

  useEffect(() => {
    if (partnerProfile) {
      setPartner(partnerProfile);
      return;
    }
    if (!partnerId) return;
    const unsubscribe = onSnapshot(
      doc(db, "users", partnerId),
      (snapshot) => {
        if (snapshot.exists()) {
          setPartner(snapshot.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${partnerId}`);
      },
    );
    return () => unsubscribe();
  }, [partnerId, partnerProfile]);

  const formatDuration = (seconds?: number) => {
    if (!seconds) return null;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    return `${mins}m ${secs}s`;
  };

  return (
    <div className="flex items-center gap-4 py-3.5 group cursor-pointer hover:bg-gray-50 dark:hover:bg-[#202c33] -mx-4 px-4 transition-all duration-200 border-b border-gray-50/50 dark:border-white/5">
      <div className="relative shrink-0">
        <div className="w-14 h-14 rounded-full overflow-hidden border border-gray-100 dark:border-white/5 shadow-sm group-hover:scale-105 transition-transform">
          <img
            src={partner?.photoURL || "https://wa.me/avatar"}
            alt={partner?.displayName}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-[#111b21] p-1 rounded-full border border-gray-100 dark:border-white/10 shadow-sm">
          {call.type === "video" ? (
            <Video className="w-3.5 h-3.5 text-[#00a884]" />
          ) : (
            <Phone className="w-3.5 h-3.5 text-[#00a884]" />
          )}
        </div>
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <h3
            className={cn(
              "font-bold text-[17px] truncate transition-colors",
              isMissed ? "text-red-500" : "text-[#111b21] dark:text-[#e9edef]",
            )}
          >
            {partner?.displayName || "Unknown"}
          </h3>
          <span className="text-[12px] font-medium text-[#667781] dark:text-[#8696a0] shrink-0">
            {format(call.createdAt, "h:mm a")}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[14px] text-[#667781] dark:text-[#8696a0]">
            {isOutgoing ? (
              <PhoneOutgoing className="w-4 h-4 text-[#00a884]" />
            ) : isMissed ? (
              <PhoneMissed className="w-4 h-4 text-red-500" />
            ) : (
              <PhoneIncoming className="w-4 h-4 text-[#00a884]" />
            )}
            <span className="capitalize">{call.type} call</span>
            {call.status === "ended" && call.duration !== undefined && (
              <span className="flex items-center gap-1 before:content-['•'] before:mx-1 opacity-70">
                {formatDuration(call.duration)}
              </span>
            )}
          </div>
          {isMissed && (
            <span className="text-[10px] font-black text-red-500 uppercase tracking-wider bg-red-50 dark:bg-red-500/10 px-1.5 py-0.5 rounded">
              Missed
            </span>
          )}
        </div>
      </div>
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (partner) onStartCall?.([partner], call.type);
        }}
        className="shrink-0 flex items-center justify-center w-10 h-10 text-[#00a884] hover:bg-[#dcf8c6] dark:hover:bg-[#005c4b]/30 rounded-full transition-all opacity-0 group-hover:opacity-100 active:scale-90"
      >
        {call.type === "video" ? (
          <Video className="w-6 h-6" />
        ) : (
          <Phone className="w-6 h-6" />
        )}
      </div>
    </div>
  );
};

const ContactActionItem: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
}> = ({ icon, label, onClick }) => (
  <div
    onClick={onClick}
    className="flex items-center gap-4 px-4 py-2 hover:bg-gray-50 dark:hover:bg-[#202c33] cursor-pointer transition-colors"
  >
    <div className="w-10 h-10 bg-[#00a884] text-white rounded-full flex items-center justify-center shadow-sm">
      {icon}
    </div>
    <span className="font-medium text-[#111b21] dark:text-[#e9edef]">{label}</span>
  </div>
);

const StatusHeaderItem: React.FC<{
  userId: string;
  posts: StatusPost[];
  onClick: () => void;
}> = ({ userId, posts, onClick }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const { profile } = useAuth();

  useEffect(() => {
    onSnapshot(doc(db, "users", userId), (snap) => {
      if (snap.exists()) setUser(snap.data() as UserProfile);
    });
  }, [userId]);

  if (!user) return null;

  const allViewed = posts.every((p) => p.viewers.includes(profile?.uid || ""));

  return (
    <div
      onClick={onClick}
      className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
    >
      <div
        className={cn(
          "w-14 h-14 rounded-full border-[3px] flex items-center justify-center p-0.5 transition-all group-hover:scale-105",
          allViewed ? "border-gray-200" : "border-[#00a884]",
        )}
      >
        <img
          src={user.photoURL}
          className="w-full h-full rounded-full object-cover"
          alt=""
        />
      </div>
      <span
        className={cn(
          "text-[10px] font-bold uppercase truncate max-w-[56px]",
          allViewed ? "text-gray-400" : "text-[#00a884]",
        )}
      >
        {user.displayName.split(" ")[0]}
      </span>
    </div>
  );
};

const ChatListItem: React.FC<{
  chat: Chat;
  partnerProfile?: UserProfile;
  active: boolean;
  isSwipedOpen?: boolean;
  onSwipeOpen?: () => void;
  onSwipeClose?: () => void;
  onFullSwipeArchive?: () => void;
  onClick: () => void;
  onPinToggle: (e: React.MouseEvent) => void;
  onFavoriteToggle: (e: React.MouseEvent) => void;
  onMarkAsRead: (e: React.MouseEvent) => void;
  onMarkAsUnread: (e: React.MouseEvent) => void;
  onMuteToggle: (e: React.MouseEvent) => void;
  onProfileClick: (user: UserProfile) => void;
  isArchived?: boolean;
  onArchiveToggle?: (e: React.MouseEvent) => void;
  onDeleteChat?: (e: React.MouseEvent) => void;
}> = ({
  chat,
  partnerProfile,
  active,
  isSwipedOpen,
  onSwipeOpen,
  onSwipeClose,
  onFullSwipeArchive,
  onClick,
  onPinToggle,
  onFavoriteToggle,
  onMarkAsRead,
  onMarkAsUnread,
  onMuteToggle,
  onProfileClick,
  isArchived,
  onArchiveToggle,
  onDeleteChat,
}) => {
  const { profile } = useAuth();
  const [partner, setPartner] = useState<UserProfile | null>(partnerProfile || null);
  const [showOptions, setShowOptions] = useState(false);
  const [rowMenuOpen, setRowMenuOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [fullSwipeReady, setFullSwipeReady] = useState(false);
  const didDragRef = React.useRef(false);
  const didVibrateRef = React.useRef(false);
  const otherId = chat.participants.find((p) => p !== profile?.uid);
  const isPinned = chat.pinnedBy?.includes(profile?.uid || "");
  const isFavorited = chat.favoriteBy?.includes(profile?.uid || "");
  const isMuted = chat.mutedBy?.includes(profile?.uid || "");
  const hasUnread = (chat.unreadCount?.[profile?.uid || ""] || 0) > 0;

  const dragX = useMotionValue(0);
  const controls = useAnimation();

  useEffect(() => {
    if (!isSwipedOpen) {
      controls.start({
        x: 0,
        transition: { type: "spring", stiffness: 520, damping: 38 },
      });
      setRowMenuOpen(false);
    }
  }, [isSwipedOpen, controls]);

  const handleDragStart = () => {
    didDragRef.current = true;
    didVibrateRef.current = false;
    onSwipeOpen?.();
  };

  const handleDrag = (_event: any, info: any) => {
    const thresholdReached = info.offset.x <= -165;
    if (thresholdReached !== fullSwipeReady) {
      setFullSwipeReady(thresholdReached);
      if (thresholdReached && !didVibrateRef.current) {
        didVibrateRef.current = true;
        try {
          if (typeof navigator !== "undefined" && "vibrate" in navigator) {
            navigator.vibrate(12);
          }
        } catch {
          // Ignore unsupported vibrate
        }
      }
    }
  };

  const handleDragEnd = (_event: any, info: any) => {
    const offset = info.offset.x;
    const velocity = info.velocity.x;
    setFullSwipeReady(false);

    if ((offset <= -165 || velocity <= -700) && onFullSwipeArchive) {
      controls.start({
        x: 0,
        transition: { type: "spring", stiffness: 520, damping: 38 },
      });
      onFullSwipeArchive();
      onSwipeClose?.();
    } else if (offset < -42 || velocity < -300) {
      controls.start({
        x: -148,
        transition: { type: "spring", stiffness: 520, damping: 38 },
      });
      onSwipeOpen?.();
    } else {
      controls.start({
        x: 0,
        transition: { type: "spring", stiffness: 520, damping: 38 },
      });
      onSwipeClose?.();
    }

    setTimeout(() => {
      didDragRef.current = false;
    }, 120);
  };

  const handleAction = (e: React.MouseEvent, action: (e: React.MouseEvent) => void) => {
    e.stopPropagation();
    action(e);
    controls.start({ x: 0, transition: { type: "spring", stiffness: 520, damping: 38 } });
    onSwipeClose?.();
  };

  useEffect(() => {
    if (partnerProfile) {
      setPartner(partnerProfile);
      return;
    }
    if (!otherId || chat.type === "group" || chat.type === "community") return;
    const unsubscribe = onSnapshot(
      doc(db, "users", otherId),
      (snapshot) => {
        if (snapshot.exists()) {
          setPartner(snapshot.data() as UserProfile);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${otherId}`);
      },
    );
    return () => unsubscribe();
  }, [otherId, partnerProfile, chat.type]);

  const isGroup = chat.type === "group" || chat.type === "community";
  const isPartnerTyping = isGroup
    ? (chat.typing || []).some((uid) => uid !== profile?.uid)
    : (chat.typing || []).includes(otherId || "");

  const chatName = isGroup
    ? chat.groupName || (chat.type === "community" ? "Community" : "Group Chat")
    : partner?.displayName || "";
  const chatPhoto = isGroup
    ? `https://ui-avatars.com/api/?name=${encodeURIComponent(chatName)}&background=00a884&color=fff`
    : partner?.photoURL || "";

  if (!partner && !isGroup) return null;

  return (
    <div className="relative group overflow-x-clip">
      {/* WhatsApp Slide-Left Reveal Panels: More + Archive */}
      <div className="absolute inset-0 overflow-hidden bg-[#1daa61] dark:bg-[#00a884] flex justify-end items-stretch">
        {!fullSwipeReady && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMoreSheetOpen(true);
            }}
            className="w-[74px] h-full bg-[#7f8c94] hover:bg-[#6e7b83] dark:bg-[#374248] dark:hover:bg-[#44525a] text-white flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0"
            aria-label="More chat options"
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[11.5px] font-medium leading-none">More</span>
          </button>
        )}

        {onArchiveToggle && (
          <button
            type="button"
            onClick={(e) => handleAction(e, onArchiveToggle)}
            className={cn(
              "h-full bg-[#1daa61] hover:bg-[#169253] dark:bg-[#00a884] dark:hover:bg-[#06cf9c] text-white dark:text-[#111b21] flex flex-col items-center justify-center gap-1 transition-all cursor-pointer shrink-0",
              fullSwipeReady ? "flex-1 items-end pr-6" : "w-[74px]",
            )}
            aria-label={isArchived ? "Unarchive chat" : "Archive chat"}
          >
            <div className="flex flex-col items-center justify-center gap-1">
              {isArchived ? <ArchiveRestore className="w-5 h-5" /> : <Archive className="w-5 h-5" />}
              <span className="text-[11.5px] font-semibold leading-none">
                {isArchived ? "Unarchive" : "Archive"}
              </span>
            </div>
          </button>
        )}
      </div>

      {/* WhatsApp More Action Sheet (triggered from Slide-Left More panel) */}
      <AnimatePresence>
        {moreSheetOpen && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setMoreSheetOpen(false);
            }}
            className="fixed inset-0 z-[330] bg-black/50 backdrop-blur-[1px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-sm bg-white dark:bg-[#233138] rounded-t-3xl sm:rounded-2xl shadow-2xl border border-black/5 dark:border-white/10 overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="w-10 h-1 bg-gray-300 dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />
              <div className="px-5 py-4 border-b border-gray-100 dark:border-white/5 flex items-center gap-3">
                <img src={chatPhoto} alt={chatName} className="w-10 h-10 rounded-full object-cover shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] truncate">
                    {chatName}
                  </p>
                  <p className="text-xs text-[#667781] dark:text-[#8696a0]">Chat actions</p>
                </div>
              </div>

              <div className="py-1 text-[15px]">
                <button
                  type="button"
                  onClick={(e) => {
                    setMoreSheetOpen(false);
                    handleAction(e, hasUnread ? onMarkAsRead : onMarkAsUnread);
                  }}
                  className="w-full px-5 py-3.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3.5 cursor-pointer"
                >
                  {hasUnread ? <CheckCheck className="w-5 h-5 text-[#00a884]" /> : <Mail className="w-5 h-5 text-[#667781] dark:text-[#aebac1]" />}
                  <span>{hasUnread ? "Mark as read" : "Mark as unread"}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setMoreSheetOpen(false);
                    handleAction(e, onMuteToggle);
                  }}
                  className="w-full px-5 py-3.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3.5 cursor-pointer"
                >
                  {isMuted ? <Bell className="w-5 h-5 text-[#00a884]" /> : <BellOff className="w-5 h-5 text-[#667781] dark:text-[#aebac1]" />}
                  <span>{isMuted ? "Unmute notifications" : "Mute notifications"}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setMoreSheetOpen(false);
                    handleAction(e, onPinToggle);
                  }}
                  className="w-full px-5 py-3.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3.5 cursor-pointer"
                >
                  {isPinned ? <PinOff className="w-5 h-5 text-[#667781] dark:text-[#aebac1]" /> : <Pin className="w-5 h-5 text-[#667781] dark:text-[#aebac1]" />}
                  <span>{isPinned ? "Unpin chat" : "Pin chat"}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    setMoreSheetOpen(false);
                    handleAction(e, onFavoriteToggle);
                  }}
                  className="w-full px-5 py-3.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3.5 cursor-pointer"
                >
                  <Star className={cn("w-5 h-5", isFavorited ? "text-[#ffbc00] fill-[#ffbc00]" : "text-[#667781] dark:text-[#aebac1]")} />
                  <span>{isFavorited ? "Remove from favorites" : "Add to favorites"}</span>
                </button>
                {onArchiveToggle && (
                  <button
                    type="button"
                    onClick={(e) => {
                      setMoreSheetOpen(false);
                      handleAction(e, onArchiveToggle);
                    }}
                    className="w-full px-5 py-3.5 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#1c272d] flex items-center gap-3.5 cursor-pointer"
                  >
                    {isArchived ? <ArchiveRestore className="w-5 h-5 text-[#00a884]" /> : <Archive className="w-5 h-5 text-[#00a884]" />}
                    <span>{isArchived ? "Unarchive chat" : "Archive chat"}</span>
                  </button>
                )}
                {onDeleteChat && (
                  <button
                    type="button"
                    onClick={(e) => {
                      setMoreSheetOpen(false);
                      handleAction(e, onDeleteChat);
                    }}
                    className="w-full px-5 py-3.5 text-left text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-3.5 cursor-pointer"
                  >
                    <Trash2 className="w-5 h-5" />
                    <span>Delete chat</span>
                  </button>
                )}
              </div>

              <div className="px-4 py-2 border-t border-gray-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreSheetOpen(false);
                    controls.start({ x: 0, transition: { type: "spring", stiffness: 520, damping: 38 } });
                    onSwipeClose?.();
                  }}
                  className="w-full py-3 rounded-xl text-sm font-semibold text-[#54656f] dark:text-[#aebac1] hover:bg-gray-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -240, right: 0 }}
        dragElastic={{ left: 0.15, right: 0 }}
        dragMomentum={false}
        onDragStart={handleDragStart}
        onDrag={handleDrag}
        onDragEnd={handleDragEnd}
        animate={controls}
        style={{ x: dragX }}
        onClick={() => {
          if (didDragRef.current) return;
          if (isSwipedOpen) {
            controls.start({ x: 0, transition: { type: "spring", stiffness: 520, damping: 38 } });
            onSwipeClose?.();
            return;
          }
          setRowMenuOpen(false);
          onClick();
        }}
        onMouseEnter={() => setShowOptions(true)}
        onMouseLeave={() => {
          setShowOptions(false);
          setRowMenuOpen(false);
        }}
        className={cn(
          "bg-white dark:bg-[#111b21] flex items-center gap-3.5 px-4 py-2.5 cursor-pointer transition-colors relative hover:bg-[#f5f6f6] dark:hover:bg-[#202c33] touch-pan-y select-none",
          active && "bg-[#f0f2f5] dark:bg-[#2a3942]",
        )}
      >
        {/* Contact / Group Avatar */}
        <div
          className="relative shrink-0 z-10 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            if (partner && !isGroup) onProfileClick(partner);
          }}
        >
          <img
            src={chatPhoto}
            alt={chatName}
            className="w-12 h-12 rounded-full border border-black/5 dark:border-white/5 object-cover"
          />
          {partner?.isOnline && !isGroup && (
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-[#25d366] border-2 border-white dark:border-[#111b21] rounded-full" />
          )}
        </div>

        {/* Name, Time, Preview & WhatsApp Right Cluster */}
        <div className="flex-1 min-w-0 py-0.5 flex flex-col justify-center border-b border-gray-100/80 dark:border-white/[0.04]">
          <div className="flex justify-between items-baseline gap-2 mb-0.5">
            <h3
              className={cn(
                "truncate text-[16px] leading-snug flex items-center gap-1.5 transition-colors",
                hasUnread
                  ? "font-semibold text-[#111b21] dark:text-white"
                  : "font-medium text-[#111b21] dark:text-[#e9edef]",
              )}
            >
              <span className="truncate">{chatName}</span>
              {partner?.uid === SANDESH_AI_BOT_ID && (
                <span className="w-4 h-4 rounded-full bg-[#00a884] flex items-center justify-center p-0.5 shrink-0">
                  <Check className="w-full h-full text-white stroke-[4]" />
                </span>
              )}
            </h3>
            <span
              className={cn(
                "text-[12px] tabular-nums shrink-0 transition-colors",
                hasUnread
                  ? "text-[#1daa61] dark:text-[#00a884] font-semibold"
                  : "text-[#667781] dark:text-[#8696a0]",
              )}
            >
              {chat.lastMessageAt
                ? isToday(chat.lastMessageAt)
                  ? format(chat.lastMessageAt, "h:mm a")
                  : isYesterday(chat.lastMessageAt)
                    ? "Yesterday"
                    : format(chat.lastMessageAt, "MM/dd/yy")
                : ""}
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 pb-1">
            {!isPartnerTyping &&
              chat.lastMessage &&
              chat.lastSenderId === profile?.uid && (
                <CheckCheck
                  className={cn(
                    "w-4 h-4 shrink-0",
                    (chat.unreadCount?.[otherId || ""] || 0) > 0
                      ? "text-[#8696a0]"
                      : "text-[#53bdeb]",
                  )}
                />
              )}
            {isPartnerTyping ? (
              <p className="text-[14px] text-[#1daa61] dark:text-[#00a884] font-medium truncate flex-1 min-w-0">
                typing...
              </p>
            ) : (
              <p
                className={cn(
                  "text-[14px] truncate flex-1 min-w-0 transition-colors",
                  hasUnread
                    ? "text-[#111b21] dark:text-[#e9edef] font-medium"
                    : "text-[#667781] dark:text-[#8696a0]",
                )}
              >
                {chat.lastMessage || "New conversation"}
              </p>
            )}

            {/* Right Status Icons & Hover Chevron */}
            <div className="ml-1 flex items-center gap-1.5 shrink-0 relative">
              {isMuted && (
                <BellOff className="w-3.5 h-3.5 text-[#8696a0] shrink-0" />
              )}
              {isPinned && (
                <Pin className="w-3.5 h-3.5 text-[#8696a0] rotate-45 shrink-0" />
              )}
              {isFavorited && !isPinned && (
                <Star className="w-3.5 h-3.5 text-[#ffbc00] fill-[#ffbc00] shrink-0" />
              )}
              {hasUnread && (
                <span className="bg-[#1daa61] dark:bg-[#00a884] text-white dark:text-[#111b21] text-[11px] min-w-[20px] h-5 rounded-full flex items-center justify-center font-bold px-1.5 tabular-nums">
                  {chat.unreadCount?.[profile?.uid || ""]}
                </span>
              )}

              {(showOptions || rowMenuOpen) && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRowMenuOpen((prev) => !prev);
                  }}
                  className="hidden md:flex w-6 h-6 items-center justify-center rounded-full text-[#667781] dark:text-[#aebac1] hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  aria-label="Chat options"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
              )}

              {rowMenuOpen && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-7 w-44 bg-white dark:bg-[#233138] rounded-xl shadow-2xl border border-gray-100 dark:border-white/10 py-1.5 z-[130] text-[13.5px]"
                >
                  {onArchiveToggle && (
                    <button
                      type="button"
                      onClick={(e) => {
                        setRowMenuOpen(false);
                        onArchiveToggle(e);
                      }}
                      className="w-full px-4 py-2 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-2.5"
                    >
                      {isArchived ? <ArchiveRestore className="w-4 h-4 text-[#00a884]" /> : <Archive className="w-4 h-4 text-[#8696a0]" />}
                      <span>{isArchived ? "Unarchive chat" : "Archive chat"}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      setRowMenuOpen(false);
                      onMuteToggle(e);
                    }}
                    className="w-full px-4 py-2 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-2.5"
                  >
                    {isMuted ? <Bell className="w-4 h-4 text-[#8696a0]" /> : <BellOff className="w-4 h-4 text-[#8696a0]" />}
                    <span>{isMuted ? "Unmute" : "Mute notifications"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setRowMenuOpen(false);
                      onPinToggle(e);
                    }}
                    className="w-full px-4 py-2 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-2.5"
                  >
                    {isPinned ? <PinOff className="w-4 h-4 text-[#8696a0]" /> : <Pin className="w-4 h-4 text-[#8696a0]" />}
                    <span>{isPinned ? "Unpin chat" : "Pin chat"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setRowMenuOpen(false);
                      onFavoriteToggle(e);
                    }}
                    className="w-full px-4 py-2 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-2.5"
                  >
                    <Star className={cn("w-4 h-4", isFavorited ? "text-[#ffbc00] fill-[#ffbc00]" : "text-[#8696a0]")} />
                    <span>{isFavorited ? "Remove favorite" : "Add to favorites"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      setRowMenuOpen(false);
                      hasUnread ? onMarkAsRead(e) : onMarkAsUnread(e);
                    }}
                    className="w-full px-4 py-2 text-left text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-[#111b21] flex items-center gap-2.5"
                  >
                    {hasUnread ? <CheckCheck className="w-4 h-4 text-[#00a884]" /> : <Mail className="w-4 h-4 text-[#8696a0]" />}
                    <span>{hasUnread ? "Mark as read" : "Mark as unread"}</span>
                  </button>
                  {onDeleteChat && (
                    <button
                      type="button"
                      onClick={(e) => {
                        setRowMenuOpen(false);
                        onDeleteChat(e);
                      }}
                      className="w-full px-4 py-2 text-left text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2.5"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete chat</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
