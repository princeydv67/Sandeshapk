import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  Copy,
  Link2,
  Loader2,
  LogOut,
  MoreVertical,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Chat, UserProfile } from '../types';
import { ChatMediaSection } from './ChatMediaSection';
import { SANDESH_AI_BOT_ID } from '../constants';
import { cn } from '../lib/utils';

interface ChatDetailsDrawerProps {
  chat: Chat | null;
  chatId: string;
  partners: UserProfile[];
  profile: UserProfile | null;
  isContact: boolean;
  initialOpenInviteModal?: boolean;
  onInviteModalHandled?: () => void;
  onClose: () => void;
  onStartCall?: (targetUsers: UserProfile[], type: 'voice' | 'video') => void;
  onOpenSearch: () => void;
  onUploadMedia: () => void;
  onToggleMute: () => void;
  onAddContact: () => void;
  onRequestClearMessages: () => void;
  onRequestDeleteChat: () => void;
  onRequestLeaveGroup?: () => void;
}

const generateInviteCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 12; i += 1) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const ChatDetailsDrawer: React.FC<ChatDetailsDrawerProps> = ({
  chat,
  chatId,
  partners,
  profile,
  isContact,
  initialOpenInviteModal,
  onInviteModalHandled,
  onClose,
  onStartCall,
  onOpenSearch,
  onUploadMedia,
  onToggleMute,
  onAddContact,
  onRequestClearMessages,
  onRequestDeleteChat,
  onRequestLeaveGroup,
}) => {
  const [subView, setSubView] = useState<'details' | 'media'>('details');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  // Invite link & multi-member modal state
  const [showInviteMembersModal, setShowInviteMembersModal] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<UserProfile[]>([]);
  const [savedContactUids, setSavedContactUids] = useState<Set<string>>(new Set());
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [selectedNewMembers, setSelectedNewMembers] = useState<UserProfile[]>([]);
  const [addingMembers, setAddingMembers] = useState(false);

  const [copiedInvite, setCopiedInvite] = useState(false);
  const [managingInviteLink, setManagingInviteLink] = useState(false);
  const [activeMemberMenuUid, setActiveMemberMenuUid] = useState<string | null>(null);
  const [drawerNotice, setDrawerNotice] = useState<string | null>(null);

  const isGroup = chat?.type === 'group' || chat?.type === 'community';
  const primaryPartner = partners[0];
  const isMuted = Boolean(profile?.uid && chat?.mutedBy?.includes(profile.uid));
  const isBotChat = Boolean(
    primaryPartner?.isBot || primaryPartner?.uid === SANDESH_AI_BOT_ID
  );

  const groupAdmins =
    chat?.admins && chat.admins.length > 0
      ? chat.admins
      : chat?.createdBy
        ? [chat.createdBy]
        : [];
  const isCurrentUserAdmin = Boolean(profile?.uid && groupAdmins.includes(profile.uid));
  const canEditGroupInfo = isGroup && (!chat?.adminOnly || isCurrentUserAdmin);

  const showNotice = (msg: string) => {
    setDrawerNotice(msg);
    setTimeout(() => {
      setDrawerNotice((curr) => (curr === msg ? null : curr));
    }, 2600);
  };

  useEffect(() => {
    if (initialOpenInviteModal && isGroup && canEditGroupInfo) {
      setShowInviteMembersModal(true);
      onInviteModalHandled?.();
    }
  }, [initialOpenInviteModal, isGroup, canEditGroupInfo, onInviteModalHandled]);

  // Load saved contacts + Sandesh directory when Add Members modal opens
  useEffect(() => {
    if (!showInviteMembersModal || !profile) return;
    let active = true;
    const loadCandidates = async () => {
      setLoadingCandidates(true);
      try {
        const [contactsSnap, usersSnap] = await Promise.all([
          getDocs(collection(db, 'users', profile.uid, 'contacts')),
          getDocs(query(collection(db, 'users'), limit(100))),
        ]);
        if (!active) return;

        const existingSet = new Set(chat?.participants || []);
        const contactUids = new Set<string>();
        const contactEmails = new Set<string>();
        contactsSnap.docs.forEach((d) => {
          const data = d.data();
          if (data.uid) contactUids.add(data.uid);
          if (data.email) contactEmails.add(String(data.email).trim().toLowerCase());
        });

        const matchedContactUids = new Set<string>();
        const candidates: UserProfile[] = [];

        usersSnap.docs.forEach((d) => {
          const u = d.data() as UserProfile;
          if (!u.uid || u.uid === profile.uid || u.uid === SANDESH_AI_BOT_ID) return;
          if (existingSet.has(u.uid)) return;
          const emailLower = (u.email || '').trim().toLowerCase();
          const isSaved =
            contactUids.has(u.uid) ||
            (emailLower ? contactEmails.has(emailLower) : false);
          if (isSaved) {
            matchedContactUids.add(u.uid);
            candidates.push(u);
          }
        });

        // Also add any saved contact with UID that wasn't in usersSnap
        contactsSnap.docs.forEach((d) => {
          const data = d.data();
          const uid = data.uid || d.id;
          if (uid && !existingSet.has(uid) && uid !== profile.uid && uid !== SANDESH_AI_BOT_ID && !matchedContactUids.has(uid)) {
            matchedContactUids.add(uid);
            candidates.push({
              uid,
              displayName: [data.firstName, data.lastName].filter(Boolean).join(' ') || 'Contact',
              email: data.email || '',
              phoneNumber: data.phoneNumber || '',
              photoURL: data.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(data.firstName || 'Contact')}&background=00a884&color=fff`,
              status: 'Available on Sandesh',
              isOnline: false,
            });
          }
        });

        candidates.sort((a, b) => (a.displayName || '').localeCompare(b.displayName || ''));

        setSavedContactUids(matchedContactUids);
        setAvailableUsers(candidates);
      } catch (error) {
        console.error('Error loading candidates to invite:', error);
      } finally {
        if (active) setLoadingCandidates(false);
      }
    };
    loadCandidates();
    return () => {
      active = false;
    };
  }, [showInviteMembersModal, profile?.uid, chat?.participants]);

  const displayName = isGroup
    ? chat?.groupName || 'Group'
    : primaryPartner?.displayName || 'Unknown';

  const avatarUrl = isGroup
    ? chat?.photoURL ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=00a884&color=fff&size=256`
    : primaryPartner?.photoURL ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(displayName)}&background=00a884&color=fff&size=256`;

  const participantCount = chat?.participants?.length || partners.length + 1;

  const statusLine = isGroup
    ? `${chat?.type === 'community' ? 'Community' : 'Group'} · ${participantCount} ${participantCount === 1 ? 'member' : 'members'}`
    : primaryPartner?.isOnline
      ? primaryPartner.presenceStatus === 'away'
        ? 'Away'
        : 'Online'
      : primaryPartner?.lastSeen
        ? isToday(primaryPartner.lastSeen)
          ? `last seen today at ${format(primaryPartner.lastSeen, 'p')}`
          : isYesterday(primaryPartner.lastSeen)
            ? `last seen yesterday at ${format(primaryPartner.lastSeen, 'p')}`
            : `last seen ${format(primaryPartner.lastSeen, 'MM/dd/yy')}`
        : 'Offline';

  const infoTitle =
    chat?.type === 'group'
      ? 'Group info'
      : chat?.type === 'community'
        ? 'Community info'
        : 'Contact info';

  const postSystemNotice = async (text: string) => {
    if (!profile) return;
    await addDoc(collection(db, 'chats', chatId, 'messages'), {
      senderId: profile.uid,
      text,
      timestamp: Date.now(),
      type: 'system',
      readBy: [profile.uid],
    });
  };

  const handleSaveGroupName = async () => {
    if (!profile || !chat || !canEditGroupInfo) return;
    const trimmed = nameDraft.trim();
    if (!trimmed || trimmed === chat.groupName) {
      setEditingName(false);
      return;
    }
    setSavingMeta(true);
    try {
      const now = Date.now();
      const notice = `${profile.displayName} changed the group name to "${trimmed}"`;
      await updateDoc(doc(db, 'chats', chatId), {
        groupName: trimmed,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      if (chat.inviteCode) {
        await updateDoc(doc(db, 'group_invites', chat.inviteCode), {
          groupName: trimmed,
        }).catch(() => {});
      }
      await postSystemNotice(notice);
      setEditingName(false);
      showNotice('Group name updated');
    } catch (error) {
      console.error('Failed to update group name:', error);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveDescription = async () => {
    if (!profile || !chat || !canEditGroupInfo) return;
    const trimmed = descDraft.trim();
    if (trimmed === (chat.description || '')) {
      setEditingDesc(false);
      return;
    }
    setSavingMeta(true);
    try {
      const now = Date.now();
      const notice = `${profile.displayName} updated the group description`;
      await updateDoc(doc(db, 'chats', chatId), {
        description: trimmed,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      if (chat.inviteCode) {
        await updateDoc(doc(db, 'group_invites', chat.inviteCode), {
          description: trimmed,
        }).catch(() => {});
      }
      await postSystemNotice(notice);
      setEditingDesc(false);
      showNotice('Group description updated');
    } catch (error) {
      console.error('Failed to update group description:', error);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleToggleAdminOnly = async () => {
    if (!profile || !chat || !isCurrentUserAdmin) return;
    const nextAdminOnly = !chat.adminOnly;
    try {
      const now = Date.now();
      const notice = nextAdminOnly
        ? `${profile.displayName} restricted group edits & invites to admins`
        : `${profile.displayName} allowed all members to edit group info & invite`;
      await updateDoc(doc(db, 'chats', chatId), {
        adminOnly: nextAdminOnly,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      await postSystemNotice(notice);
      showNotice(nextAdminOnly ? 'Restricted to admins' : 'Open to all members');
    } catch (error) {
      console.error('Failed to toggle group permissions:', error);
    }
  };

  const ensureInviteCode = async (forceReset = false): Promise<string | null> => {
    if (!profile || !chat || !canEditGroupInfo) return chat?.inviteCode || null;
    if (chat.inviteCode && !forceReset) return chat.inviteCode;

    setManagingInviteLink(true);
    try {
      const oldCode = chat.inviteCode;
      const nextCode = generateInviteCode();
      const now = Date.now();
      await updateDoc(doc(db, 'chats', chatId), {
        inviteCode: nextCode,
      });
      await setDoc(doc(db, 'group_invites', nextCode), {
        inviteCode: nextCode,
        chatId,
        groupName: chat.groupName || 'Group',
        description: chat.description || '',
        photoURL: chat.photoURL || '',
        participantCount: chat.participants.length,
        createdBy: profile.uid,
        createdAt: now,
        active: true,
      });
      if (oldCode && forceReset) {
        await updateDoc(doc(db, 'group_invites', oldCode), {
          active: false,
        }).catch(() => {});
      }
      return nextCode;
    } catch (error) {
      console.error('Failed to manage invite link:', error);
      return null;
    } finally {
      setManagingInviteLink(false);
    }
  };

  const handleCopyInviteLink = async () => {
    const code = await ensureInviteCode(false);
    if (!code) return;
    const inviteUrl = `${window.location.origin}/?joinGroup=${code}`;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      showNotice('Invite link copied');
      setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      showNotice(`Invite code: ${code}`);
    }
  };

  const handleShareInviteLink = async () => {
    const code = await ensureInviteCode(false);
    if (!code) return;
    const inviteUrl = `${window.location.origin}/?joinGroup=${code}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join "${displayName}" on Sandesh`,
          text: `You are invited to join the group "${displayName}" on Sandesh.`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyInviteLink();
  };

  const handleResetInviteLink = async () => {
    if (!canEditGroupInfo) return;
    const newCode = await ensureInviteCode(true);
    if (newCode) {
      showNotice('Previous invite link revoked; new link ready');
    }
  };

  const handleAddSelectedMembers = async () => {
    if (!profile || !chat || selectedNewMembers.length === 0 || addingMembers) return;
    setAddingMembers(true);
    try {
      const now = Date.now();
      const newIds = selectedNewMembers.map((u) => u.uid);
      const unreadInit: Record<string, number> = {};
      newIds.forEach((id) => {
        unreadInit[`unreadCount.${id}`] = 0;
      });
      const namesSummary =
        selectedNewMembers.length <= 3
          ? selectedNewMembers.map((u) => u.displayName.split(' ')[0]).join(', ')
          : `${selectedNewMembers
              .slice(0, 2)
              .map((u) => u.displayName.split(' ')[0])
              .join(', ')} and ${selectedNewMembers.length - 2} others`;
      const notice = `${profile.displayName} added ${namesSummary}`;

      await updateDoc(doc(db, 'chats', chatId), {
        participants: arrayUnion(...newIds),
        ...unreadInit,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });

      if (chat.inviteCode) {
        await updateDoc(doc(db, 'group_invites', chat.inviteCode), {
          participantCount: chat.participants.length + newIds.length,
        }).catch(() => {});
      }

      await postSystemNotice(notice);
      setShowInviteMembersModal(false);
      setSelectedNewMembers([]);
      setMemberSearch('');
      showNotice(`Added ${newIds.length} ${newIds.length === 1 ? 'member' : 'members'}`);
    } catch (error) {
      console.error('Error adding members:', error);
    } finally {
      setAddingMembers(false);
    }
  };

  const handleToggleMemberAdmin = async (member: UserProfile) => {
    if (!profile || !chat || !isCurrentUserAdmin) return;
    const isTargetAdmin = groupAdmins.includes(member.uid);
    if (isTargetAdmin && groupAdmins.length <= 1) {
      showNotice('Group must keep at least one admin');
      return;
    }
    try {
      const now = Date.now();
      const nextAdmins = isTargetAdmin
        ? groupAdmins.filter((id) => id !== member.uid)
        : Array.from(new Set([...groupAdmins, member.uid]));
      const notice = isTargetAdmin
        ? `${profile.displayName} dismissed ${member.displayName} as admin`
        : `${profile.displayName} made ${member.displayName} a group admin`;

      await updateDoc(doc(db, 'chats', chatId), {
        admins: nextAdmins,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      await postSystemNotice(notice);
      setActiveMemberMenuUid(null);
      showNotice(isTargetAdmin ? 'Admin dismissed' : 'Promoted to admin');
    } catch (error) {
      console.error('Failed to update admin status:', error);
    }
  };

  const handleRemoveMember = async (member: UserProfile) => {
    if (!profile || !chat || !isCurrentUserAdmin || member.uid === profile.uid) return;
    try {
      const now = Date.now();
      const nextParticipants = chat.participants.filter((id) => id !== member.uid);
      const nextAdmins = groupAdmins.filter((id) => id !== member.uid);
      const safeAdmins =
        nextAdmins.length > 0
          ? nextAdmins
          : nextParticipants.length > 0
            ? [nextParticipants[0]]
            : [];
      const notice = `${profile.displayName} removed ${member.displayName}`;

      await updateDoc(doc(db, 'chats', chatId), {
        participants: arrayRemove(member.uid),
        admins: safeAdmins,
        lastMessage: notice,
        lastMessageAt: now,
        lastSenderId: profile.uid,
      });
      await postSystemNotice(notice);
      setActiveMemberMenuUid(null);
      showNotice(`${member.displayName} removed`);
    } catch (error) {
      console.error('Failed to remove member:', error);
    }
  };

  const filteredCandidates = availableUsers.filter((u) => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (u.displayName || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phoneNumber || '').toLowerCase().includes(q)
    );
  });

  return (
    <motion.aside
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ duration: 0.2, ease: 'easeOut' }}
      className="fixed inset-0 lg:static lg:inset-auto w-full lg:w-[360px] xl:w-[390px] shrink-0 bg-[#f0f2f5] dark:bg-[#0b141a] lg:border-l border-gray-200 dark:border-white/10 z-[75] flex flex-col h-full overflow-hidden transition-colors relative"
    >
      {subView === 'media' ? (
        <ChatMediaSection
          mode="full"
          chatId={chatId}
          currentUid={profile?.uid}
          partners={partners}
          currentUserName={profile?.displayName}
          onUploadMedia={onUploadMedia}
          onCloseFullGallery={() => setSubView('details')}
        />
      ) : (
        <>
          {/* Drawer Header */}
          <div className="h-[60px] sm:h-16 px-4 flex items-center gap-4 border-b border-gray-200 dark:border-white/10 bg-white dark:bg-[#202c33] shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 flex items-center justify-center text-[#54656f] dark:text-[#aebac1] hover:text-[#111b21] dark:hover:text-[#e9edef] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
              aria-label="Close chat details"
            >
              <ArrowLeft className="w-5 h-5 lg:hidden" />
              <X className="w-5 h-5 hidden lg:block" />
            </button>
            <h3 className="text-base font-semibold text-[#111b21] dark:text-[#e9edef] truncate flex-1">
              {infoTitle}
            </h3>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto custom-scrollbar space-y-2 pb-10">
            {/* Hero Card */}
            <div className="bg-white dark:bg-[#111b21] px-6 pt-7 pb-6 flex flex-col items-center text-center border-b border-gray-200/70 dark:border-white/5">
              <div className="relative mb-4">
                <img
                  src={avatarUrl}
                  alt={displayName}
                  className="w-32 h-32 sm:w-36 sm:h-36 rounded-full object-cover border-4 border-gray-100 dark:border-[#2a3942] shadow-xl"
                />
                {!isGroup && primaryPartner?.isOnline && (
                  <span
                    className={cn(
                      'absolute bottom-2 right-2 w-4 h-4 rounded-full border-2 border-white dark:border-[#111b21]',
                      primaryPartner.presenceStatus === 'away'
                        ? 'bg-amber-500'
                        : 'bg-[#00a884]'
                    )}
                  />
                )}
              </div>

              {isGroup && editingName ? (
                <div className="w-full max-w-xs flex items-center gap-2 border-b-2 border-[#00a884] pb-1">
                  <input
                    type="text"
                    autoFocus
                    maxLength={100}
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveGroupName();
                      if (e.key === 'Escape') setEditingName(false);
                    }}
                    className="flex-1 bg-transparent outline-none text-center text-lg font-semibold text-[#111b21] dark:text-[#e9edef]"
                  />
                  <button
                    type="button"
                    disabled={savingMeta}
                    onClick={handleSaveGroupName}
                    className="p-1.5 rounded-full bg-[#00a884] text-white hover:bg-[#008f6f]"
                    aria-label="Save group name"
                  >
                    {savingMeta ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 max-w-full">
                  <h2 className="text-xl font-semibold text-[#111b21] dark:text-[#e9edef] break-words">
                    {displayName}
                  </h2>
                  {canEditGroupInfo && (
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(chat?.groupName || '');
                        setEditingName(true);
                      }}
                      className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#667781] dark:text-[#8696a0]"
                      title="Edit group name"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {!isGroup && (primaryPartner?.phoneNumber || primaryPartner?.email) && (
                <p className="text-sm text-[#667781] dark:text-[#8696a0] mt-1 break-all">
                  {primaryPartner.phoneNumber || primaryPartner.email}
                </p>
              )}

              <p
                className={cn(
                  'text-xs font-medium mt-1',
                  !isGroup && primaryPartner?.isOnline
                    ? primaryPartner.presenceStatus === 'away'
                      ? 'text-amber-500 dark:text-amber-400'
                      : 'text-[#00a884]'
                    : 'text-[#667781] dark:text-[#8696a0]'
                )}
              >
                {statusLine}
              </p>

              {/* Quick Actions */}
              <div className="flex items-center justify-center gap-5 sm:gap-6 mt-6">
                {canEditGroupInfo && (
                  <button
                    type="button"
                    onClick={() => setShowInviteMembersModal(true)}
                    className="flex flex-col items-center gap-1.5 group"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#d9fdd3] dark:bg-[#0a332c] group-hover:bg-[#c5f7bd] dark:group-hover:bg-[#0d4239] border border-[#00a884]/20 flex items-center justify-center text-[#008069] dark:text-[#00a884] transition-colors">
                      <UserPlus className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Add</span>
                  </button>
                )}

                {partners.length > 0 && onStartCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(partners, 'voice')}
                      className="flex flex-col items-center gap-1.5 group"
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] group-hover:bg-gray-200 dark:group-hover:bg-[#2a3942] border border-gray-200/70 dark:border-white/5 flex items-center justify-center text-[#00a884] transition-colors">
                        <Phone className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Audio</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartCall(partners, 'video')}
                      className="flex flex-col items-center gap-1.5 group"
                    >
                      <div className="w-11 h-11 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] group-hover:bg-gray-200 dark:group-hover:bg-[#2a3942] border border-gray-200/70 dark:border-white/5 flex items-center justify-center text-[#00a884] transition-colors">
                        <Video className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Video</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onOpenSearch();
                    onClose();
                  }}
                  className="flex flex-col items-center gap-1.5 group"
                >
                  <div className="w-11 h-11 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] group-hover:bg-gray-200 dark:group-hover:bg-[#2a3942] border border-gray-200/70 dark:border-white/5 flex items-center justify-center text-[#00a884] transition-colors">
                    <Search className="w-5 h-5" />
                  </div>
                  <span className="text-xs font-medium text-[#54656f] dark:text-[#aebac1]">Search</span>
                </button>
              </div>
            </div>

            {/* About / Description */}
            <div className="bg-white dark:bg-[#111b21] px-5 py-4 border-t border-b border-gray-200/70 dark:border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider">
                  {isGroup ? 'Description' : 'About'}
                </p>
                {canEditGroupInfo && !editingDesc && (
                  <button
                    type="button"
                    onClick={() => {
                      setDescDraft(chat?.description || '');
                      setEditingDesc(true);
                    }}
                    className="text-xs font-semibold text-[#00a884] hover:underline flex items-center gap-1"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{chat?.description ? 'Edit' : 'Add'}</span>
                  </button>
                )}
              </div>

              {isGroup && editingDesc ? (
                <div className="space-y-2">
                  <textarea
                    autoFocus
                    maxLength={2048}
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    placeholder="Add a group description..."
                    className="w-full p-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] text-sm text-[#111b21] dark:text-[#e9edef] border border-[#00a884] outline-none resize-none min-h-[72px]"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingDesc(false)}
                      className="px-3 py-1 rounded-lg text-xs font-semibold text-[#667781] hover:bg-gray-100 dark:hover:bg-white/5"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingMeta}
                      onClick={handleSaveDescription}
                      className="px-3.5 py-1 rounded-lg text-xs font-semibold bg-[#00a884] text-white hover:bg-[#008f6f]"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[#111b21] dark:text-[#e9edef] leading-relaxed">
                  {isGroup
                    ? chat?.description || 'No group description added yet.'
                    : primaryPartner?.status || 'Hey there! I am using Sandesh.'}
                </p>
              )}

              {!isGroup && primaryPartner?.email && primaryPartner?.phoneNumber && (
                <div className="pt-2 border-t border-gray-100 dark:border-white/5">
                  <p className="text-xs text-[#667781] dark:text-[#8696a0]">Email</p>
                  <p className="text-sm text-[#111b21] dark:text-[#e9edef] mt-0.5 break-all">
                    {primaryPartner.email}
                  </p>
                </div>
              )}
            </div>

            {/* Media Section */}
            <ChatMediaSection
              mode="preview"
              chatId={chatId}
              currentUid={profile?.uid}
              partners={partners}
              currentUserName={profile?.displayName}
              onUploadMedia={onUploadMedia}
              onOpenFullGallery={() => setSubView('media')}
            />

            {/* Group Invite Link & Permissions */}
            {isGroup && (
              <div className="bg-white dark:bg-[#111b21] border-t border-b border-gray-200/70 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
                <div className="px-5 py-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-[#00a884]" />
                      <span>Invite to group via link</span>
                    </span>
                    {managingInviteLink && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#00a884]" />}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleCopyInviteLink}
                      className="flex-1 min-w-[110px] py-2 px-3 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-gray-200/80 dark:hover:bg-[#2a3942] text-xs font-semibold text-[#111b21] dark:text-[#e9edef] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      {copiedInvite ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#00a884]" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-[#00a884]" />
                          <span>Copy link</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareInviteLink}
                      className="py-2 px-3 rounded-xl bg-[#00a884]/10 hover:bg-[#00a884]/20 text-xs font-semibold text-[#008069] dark:text-[#00a884] flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Share</span>
                    </button>
                    {canEditGroupInfo && (
                      <button
                        type="button"
                        onClick={handleResetInviteLink}
                        title="Reset invite link"
                        className="py-2 px-2.5 rounded-xl bg-[#f0f2f5] dark:bg-[#202c33] hover:bg-gray-200/80 dark:hover:bg-[#2a3942] text-xs font-semibold text-[#667781] dark:text-[#aebac1] flex items-center justify-center transition-colors"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {isCurrentUserAdmin && (
                  <button
                    type="button"
                    onClick={handleToggleAdminOnly}
                    className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3.5 pr-3">
                      <Shield className="w-5 h-5 text-[#00a884] shrink-0" />
                      <div>
                        <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                          Admin-only settings &amp; invites
                        </p>
                        <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                          {chat?.adminOnly
                            ? 'Only admins can edit group info or add members'
                            : 'All members can edit group info & add members'}
                        </p>
                      </div>
                    </div>
                    <div
                      className={cn(
                        'w-9 h-5 rounded-full p-0.5 transition-colors flex items-center shrink-0',
                        chat?.adminOnly ? 'bg-[#00a884] justify-end' : 'bg-gray-300 dark:bg-[#2a3942] justify-start'
                      )}
                    >
                      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                    </div>
                  </button>
                )}
              </div>
            )}

            {/* Participants List (Groups & Communities) */}
            {isGroup && (
              <div className="bg-white dark:bg-[#111b21] px-5 py-4 border-t border-b border-gray-200/70 dark:border-white/5">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-semibold text-[#667781] dark:text-[#8696a0] uppercase tracking-wider flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" />
                    <span>{participantCount} participants</span>
                  </h4>
                  {canEditGroupInfo && (
                    <button
                      type="button"
                      onClick={() => setShowInviteMembersModal(true)}
                      className="text-xs font-semibold text-[#00a884] hover:underline flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Add members</span>
                    </button>
                  )}
                </div>

                {canEditGroupInfo && (
                  <button
                    type="button"
                    onClick={() => setShowInviteMembersModal(true)}
                    className="w-full flex items-center gap-3 py-2.5 mb-2 rounded-xl hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
                  >
                    <div className="w-9 h-9 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                      Add participants
                    </span>
                  </button>
                )}

                <div className="space-y-3">
                  {profile && (
                    <div className="flex items-center gap-3">
                      <img
                        src={profile.photoURL}
                        alt={profile.displayName}
                        className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-white/10 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                            {profile.displayName} (You)
                          </p>
                          {isCurrentUserAdmin && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#d9fdd3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] shrink-0">
                              Group admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                          {profile.status || 'Hey there! I am using Sandesh.'}
                        </p>
                      </div>
                    </div>
                  )}

                  {partners.map((member) => {
                    const memberIsAdmin = groupAdmins.includes(member.uid);
                    const menuOpen = activeMemberMenuUid === member.uid;
                    return (
                      <div key={member.uid} className="flex items-center gap-3 relative">
                        <div className="relative shrink-0">
                          <img
                            src={member.photoURL}
                            alt={member.displayName}
                            className="w-9 h-9 rounded-full object-cover border border-gray-200 dark:border-white/10"
                          />
                          {member.isOnline && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#00a884] border-2 border-white dark:border-[#111b21]" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                              {member.displayName}
                            </p>
                            {memberIsAdmin && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-[#d9fdd3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] shrink-0">
                                Group admin
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                            {member.status || 'Hey there! I am using Sandesh.'}
                          </p>
                        </div>

                        {isCurrentUserAdmin && member.uid !== profile?.uid && (
                          <div className="relative shrink-0">
                            <button
                              type="button"
                              onClick={() => setActiveMemberMenuUid(menuOpen ? null : member.uid)}
                              className="p-1.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-[#667781] dark:text-[#8696a0]"
                              aria-label={`Manage ${member.displayName}`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {menuOpen && (
                              <div className="absolute right-0 top-8 w-44 bg-white dark:bg-[#233138] rounded-xl shadow-xl border border-gray-100 dark:border-white/10 py-1 z-30">
                                <button
                                  type="button"
                                  onClick={() => handleToggleMemberAdmin(member)}
                                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-white/5 flex items-center gap-2"
                                >
                                  <ShieldCheck className="w-4 h-4 text-[#00a884]" />
                                  <span>{memberIsAdmin ? 'Dismiss as admin' : 'Make group admin'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(member)}
                                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-2"
                                >
                                  <UserMinus className="w-4 h-4" />
                                  <span>Remove from group</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chat Preferences & Actions */}
            <div className="bg-white dark:bg-[#111b21] border-t border-b border-gray-200/70 dark:border-white/5 divide-y divide-gray-100 dark:divide-white/5">
              <button
                type="button"
                onClick={onToggleMute}
                className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
              >
                <div className="flex items-center gap-3.5 text-[#111b21] dark:text-[#e9edef]">
                  {isMuted ? (
                    <BellOff className="w-5 h-5 text-[#667781] dark:text-[#8696a0]" />
                  ) : (
                    <Bell className="w-5 h-5 text-[#667781] dark:text-[#8696a0]" />
                  )}
                  <span className="text-sm font-medium">Mute notifications</span>
                </div>
                <div
                  className={cn(
                    'w-9 h-5 rounded-full p-0.5 transition-colors flex items-center',
                    isMuted ? 'bg-[#00a884] justify-end' : 'bg-gray-300 dark:bg-[#2a3942] justify-start'
                  )}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                </div>
              </button>

              {!isGroup &&
                !isContact &&
                !isBotChat &&
                primaryPartner &&
                primaryPartner.uid !== profile?.uid && (
                  <button
                    type="button"
                    onClick={onAddContact}
                    className="w-full px-5 py-3.5 flex items-center gap-3.5 text-[#00a884] hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
                  >
                    <UserPlus className="w-5 h-5" />
                    <span className="text-sm font-medium">Add to contacts</span>
                  </button>
                )}

              <button
                type="button"
                onClick={onRequestClearMessages}
                className="w-full px-5 py-3.5 flex items-center gap-3.5 text-[#111b21] dark:text-[#e9edef] hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
              >
                <Trash2 className="w-5 h-5 text-[#667781] dark:text-[#8696a0]" />
                <span className="text-sm font-medium">Clear messages</span>
              </button>

              {isGroup && onRequestLeaveGroup && (
                <button
                  type="button"
                  onClick={onRequestLeaveGroup}
                  className="w-full px-5 py-3.5 flex items-center gap-3.5 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors text-left"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="text-sm font-medium">Leave group</span>
                </button>
              )}

              <button
                type="button"
                onClick={onRequestDeleteChat}
                className="w-full px-5 py-3.5 flex items-center gap-3.5 text-red-500 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors text-left"
              >
                <Trash2 className="w-5 h-5" />
                <span className="text-sm font-medium">Delete chat</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Multi-Contact Invite Members Modal */}
      <AnimatePresence>
        {showInviteMembersModal && (
          <div
            onClick={() => !addingMembers && setShowInviteMembersModal(false)}
            className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.16 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[82dvh] bg-white dark:bg-[#233138] rounded-2xl shadow-2xl border border-gray-100 dark:border-white/10 flex flex-col overflow-hidden"
            >
              <div className="px-5 py-4 bg-[#008069] dark:bg-[#202c33] text-white flex items-center justify-between shrink-0">
                <div>
                  <h3 className="text-base font-bold leading-tight">Add participants</h3>
                  <p className="text-xs text-white/80">
                    {selectedNewMembers.length > 0
                      ? `${selectedNewMembers.length} selected for ${displayName}`
                      : `Invite contacts to ${displayName}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowInviteMembersModal(false)}
                  className="p-1.5 rounded-full hover:bg-white/10"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="px-4 py-2.5 border-b border-gray-100 dark:border-white/10 flex items-center gap-2.5 bg-white dark:bg-[#111b21] shrink-0">
                <Search className="w-4 h-4 text-[#667781] dark:text-[#8696a0]" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search contacts..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="flex-1 bg-transparent outline-none text-sm text-[#111b21] dark:text-[#e9edef] placeholder:text-[#667781]"
                />
                {memberSearch && (
                  <button
                    type="button"
                    onClick={() => setMemberSearch('')}
                    className="p-1 text-[#667781] hover:text-[#111b21] dark:hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {selectedNewMembers.length > 0 && (
                <div className="px-4 py-2.5 bg-gray-50 dark:bg-[#182229] border-b border-gray-100 dark:border-white/10 flex gap-2.5 overflow-x-auto no-scrollbar shrink-0">
                  {selectedNewMembers.map((member) => (
                    <div
                      key={member.uid}
                      className="flex items-center gap-1.5 bg-white dark:bg-[#233138] border border-gray-200 dark:border-white/10 pl-1 pr-2 py-1 rounded-full shrink-0"
                    >
                      <img
                        src={member.photoURL}
                        alt={member.displayName}
                        className="w-5 h-5 rounded-full object-cover"
                      />
                      <span className="text-xs font-medium text-[#111b21] dark:text-[#e9edef] max-w-[90px] truncate">
                        {member.displayName.split(' ')[0]}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedNewMembers((prev) => prev.filter((m) => m.uid !== member.uid))
                        }
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-gray-50 dark:divide-white/5">
                {loadingCandidates ? (
                  <div className="py-12 flex flex-col items-center gap-2 text-xs text-[#667781] dark:text-[#8696a0]">
                    <Loader2 className="w-6 h-6 text-[#00a884] animate-spin" />
                    <span>Loading contacts...</span>
                  </div>
                ) : filteredCandidates.length === 0 ? (
                  <div className="py-12 px-6 text-center space-y-2">
                    <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                      {memberSearch ? 'No matching contacts found' : 'Everyone available is already in this group'}
                    </p>
                    <p className="text-xs text-[#667781] dark:text-[#8696a0]">
                      You can also copy and share the group invite link with anyone.
                    </p>
                  </div>
                ) : (
                  filteredCandidates.map((user) => {
                    const isSelected = selectedNewMembers.some((m) => m.uid === user.uid);
                    const isSaved = savedContactUids.has(user.uid);
                    return (
                      <button
                        key={user.uid}
                        type="button"
                        onClick={() =>
                          setSelectedNewMembers((prev) =>
                            isSelected ? prev.filter((m) => m.uid !== user.uid) : [...prev, user]
                          )
                        }
                        className="w-full px-4 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-left"
                      >
                        <img
                          src={user.photoURL}
                          alt={user.displayName}
                          className="w-10 h-10 rounded-full object-cover border border-gray-100 dark:border-white/10 shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef] truncate">
                              {user.displayName}
                            </p>
                            {isSaved && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#d9fdd3] dark:bg-[#0a332c] text-[#008069] dark:text-[#00a884] shrink-0">
                                Contact
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#667781] dark:text-[#8696a0] truncate">
                            {user.status || user.email || user.phoneNumber || 'Available on Sandesh'}
                          </p>
                        </div>
                        <div
                          className={cn(
                            'w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                            isSelected
                              ? 'bg-[#00a884] border-[#00a884] text-white'
                              : 'border-gray-300 dark:border-gray-600'
                          )}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="p-4 border-t border-gray-100 dark:border-white/10 bg-gray-50 dark:bg-[#202c33] flex items-center justify-between gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowInviteMembersModal(false);
                    handleCopyInviteLink();
                  }}
                  className="text-xs font-semibold text-[#00a884] hover:underline flex items-center gap-1.5"
                >
                  <Link2 className="w-4 h-4" />
                  <span>Copy invite link</span>
                </button>
                <button
                  type="button"
                  disabled={selectedNewMembers.length === 0 || addingMembers}
                  onClick={handleAddSelectedMembers}
                  className="px-5 py-2.5 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:opacity-50 text-white text-sm font-semibold flex items-center gap-2 transition-colors shadow-sm"
                >
                  {addingMembers && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>
                    Add {selectedNewMembers.length > 0 ? `(${selectedNewMembers.length})` : ''}
                  </span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Inline Drawer Feedback Toast */}
      <AnimatePresence>
        {drawerNotice && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="absolute bottom-5 left-1/2 -translate-x-1/2 z-[250] bg-[#202c33] text-white px-4 py-2 rounded-full shadow-xl text-xs font-medium flex items-center gap-2 border border-white/10 whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5 text-[#25d366]" />
            <span>{drawerNotice}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.aside>
  );
};
