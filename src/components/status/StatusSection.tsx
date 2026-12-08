import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Camera,
  Pencil,
  Search,
  ArrowLeft,
  Lock,
  Plus,
  Eye,
  ChevronRight,
  ChevronDown,
  Sparkles,
  Smile,
  CheckCheck,
} from 'lucide-react';
import { StatusPost, UserProfile, Chat } from '../../types';
import { StatusRing } from './StatusRing';
import { CreateTextStatusModal } from './CreateTextStatusModal';
import { CreateImageStatusModal } from './CreateImageStatusModal';
import { StatusViewerModal } from './StatusViewerModal';
import { formatStatusTimestamp } from './statusUtils';
import { db } from '../../firebase';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { handleFirestoreError, OperationType } from '../../services/firestore';

interface StatusSectionProps {
  profile: UserProfile | null;
  chatProfiles: Record<string, UserProfile>;
  chats: Chat[];
  initialViewerUserId?: string | null;
  onClearInitialViewer?: () => void;
  onOpenChat?: (chatId: string) => void;
}

export const StatusSection: React.FC<StatusSectionProps> = ({
  profile,
  chatProfiles,
  chats,
  initialViewerUserId,
  onClearInitialViewer,
  onOpenChat,
}) => {
  const [statusPosts, setStatusPosts] = useState<StatusPost[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  // Modals & Active Viewers
  const [showTextModal, setShowTextModal] = useState(false);
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [showImageModal, setShowImageModal] = useState(false);
  const [activeViewerUserId, setActiveViewerUserId] = useState<string | null>(
    initialViewerUserId || null,
  );
  const [viewedSectionOpen, setViewedSectionOpen] = useState(true);

  useEffect(() => {
    if (initialViewerUserId) {
      setActiveViewerUserId(initialViewerUserId);
    }
  }, [initialViewerUserId]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. Listen in real-time to active status posts (within 24 hours)
  useEffect(() => {
    if (!profile) return;

    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    const q = query(
      collection(db, 'status_posts'),
      where('createdAt', '>', twentyFourHoursAgo),
      orderBy('createdAt', 'desc'),
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const now = Date.now();
        const posts = snapshot.docs
          .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() } as StatusPost))
          .filter((p) => p.expiresAt > now); // Strict 24h filter
        setStatusPosts(posts);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'status_posts');
      },
    );

    return () => unsubscribe();
  }, [profile]);

  // Current user's statuses
  const myStatuses = useMemo(() => {
    if (!profile) return [];
    return statusPosts.filter((p) => p.userId === profile.uid);
  }, [statusPosts, profile]);

  // Group other users' statuses
  const { recentUsers, viewedUsers } = useMemo(() => {
    if (!profile) return { recentUsers: [], viewedUsers: [] };

    const grouped: Record<string, StatusPost[]> = {};
    statusPosts.forEach((post) => {
      if (post.userId === profile.uid) return;
      if (!grouped[post.userId]) grouped[post.userId] = [];
      grouped[post.userId].push(post);
    });

    const recent: { userId: string; posts: StatusPost[]; user: UserProfile | null }[] = [];
    const viewed: { userId: string; posts: StatusPost[]; user: UserProfile | null }[] = [];

    Object.entries(grouped).forEach(([uid, posts]) => {
      const user = chatProfiles[uid] || null;
      // Filter by search query if present
      if (searchQuery.trim()) {
        const name = (user?.displayName || '').toLowerCase();
        if (!name.includes(searchQuery.trim().toLowerCase())) return;
      }

      // Check if all posts were viewed by current user
      const hasUnviewed = posts.some((p) => !p.viewers.includes(profile.uid));
      if (hasUnviewed) {
        recent.push({ userId: uid, posts, user });
      } else {
        viewed.push({ userId: uid, posts, user });
      }
    });

    return { recentUsers: recent, viewedUsers: viewed };
  }, [statusPosts, profile, chatProfiles, searchQuery]);

  // Handle post creation (Text)
  const handleCreateTextStatus = async (
    text: string,
    backgroundColor: string,
    fontStyle: string,
  ) => {
    if (!profile) return;
    try {
      const now = Date.now();
      await addDoc(collection(db, 'status_posts'), {
        userId: profile.uid,
        content: text,
        type: 'text',
        caption: '',
        backgroundColor: backgroundColor || '#00a884',
        fontStyle: fontStyle || 'sans',
        createdAt: now,
        expiresAt: now + 24 * 60 * 60 * 1000,
        viewers: [],
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'status_posts');
    }
  };

  // Handle post creation (Image)
  const handleCreateImageStatus = async (
    compressedImage: string,
    caption: string,
  ) => {
    if (!profile) return;
    try {
      const now = Date.now();
      await addDoc(collection(db, 'status_posts'), {
        userId: profile.uid,
        content: compressedImage,
        type: 'image',
        caption: caption || '',
        backgroundColor: '#000000',
        fontStyle: 'sans',
        createdAt: now,
        expiresAt: now + 24 * 60 * 60 * 1000,
        viewers: [],
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'status_posts');
    }
  };

  // Handle delete status
  const handleDeleteStatus = async (postId: string) => {
    try {
      await deleteDoc(doc(db, 'status_posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'status_posts');
    }
  };

  // Handle status reply (Sends direct WhatsApp message to that contact)
  const handleReplyToStatus = async (
    targetUserId: string,
    replyMessage: string,
    statusPost: StatusPost,
  ) => {
    if (!profile) return;

    try {
      // Find or create private chat
      let chat = chats.find(
        (c) =>
          c.type === 'private' &&
          c.participants.includes(profile.uid) &&
          c.participants.includes(targetUserId),
      );

      let chatId = chat?.id;

      if (!chatId) {
        // Create new private chat
        const newChatRef = await addDoc(collection(db, 'chats'), {
          participants: [profile.uid, targetUserId],
          type: 'private',
          createdAt: Date.now(),
          createdBy: profile.uid,
          lastMessage: replyMessage,
          lastMessageAt: Date.now(),
          lastSenderId: profile.uid,
          unreadCount: { [targetUserId]: 1 },
        });
        chatId = newChatRef.id;
      }

      // Add message referencing the status
      const quoteText =
        statusPost.type === 'image'
          ? statusPost.caption || '📷 Photo status'
          : statusPost.content;

      await addDoc(collection(db, 'chats', chatId, 'messages'), {
        senderId: profile.uid,
        text: replyMessage,
        timestamp: Date.now(),
        type: 'text',
        readBy: [profile.uid],
        replyTo: {
          id: statusPost.id,
          text: quoteText.substring(0, 100),
          senderId: targetUserId,
          type: statusPost.type,
          mediaUrl: statusPost.type === 'image' ? statusPost.content : undefined,
        },
      });

      // Update chat meta
      await updateDoc(doc(db, 'chats', chatId), {
        lastMessage: replyMessage,
        lastMessageAt: Date.now(),
        lastSenderId: profile.uid,
      });

      if (onOpenChat) {
        onOpenChat(chatId);
      }
    } catch (err) {
      console.error('Failed to send status reply message:', err);
    }
  };

  // Handle image input selection
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedImageFile(file);
      setShowImageModal(true);
      // Reset input value so same file can be re-selected if cancelled
      e.target.value = '';
    }
  };

  // Calculate next and prev users for viewer modal transitions
  const allViewerList = useMemo(() => {
    const list: { userId: string; posts: StatusPost[]; user: UserProfile | null }[] = [];
    if (myStatuses.length > 0 && profile) {
      list.push({ userId: profile.uid, posts: myStatuses, user: profile });
    }
    list.push(...recentUsers);
    list.push(...viewedUsers);
    return list;
  }, [myStatuses, recentUsers, viewedUsers, profile]);

  const activeViewerIndex = allViewerList.findIndex(
    (item) => item.userId === activeViewerUserId,
  );

  const handleNextUser = () => {
    if (activeViewerIndex >= 0 && activeViewerIndex < allViewerList.length - 1) {
      setActiveViewerUserId(allViewerList[activeViewerIndex + 1].userId);
    } else {
      setActiveViewerUserId(null);
    }
  };

  const handlePrevUser = () => {
    if (activeViewerIndex > 0) {
      setActiveViewerUserId(allViewerList[activeViewerIndex - 1].userId);
    }
  };

  const activeViewerItem = allViewerList.find((item) => item.userId === activeViewerUserId);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-white dark:bg-[#111b21] animate-in slide-in-from-right duration-200 select-none">
      {/* Hidden File Input for Image Upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleImageFileChange}
      />

      {/* Top Header */}
      <div className="pt-4 pb-2 px-4 flex items-center justify-between shrink-0 border-b border-gray-100 dark:border-white/5">
        {showSearch ? (
          <div className="flex-1 flex items-center gap-3 bg-gray-100 dark:bg-[#202c33] rounded-lg px-3 py-1.5 animate-in slide-in-from-left duration-150">
            <ArrowLeft
              className="w-5 h-5 text-gray-500 dark:text-[#aebac1] cursor-pointer"
              onClick={() => {
                setShowSearch(false);
                setSearchQuery('');
              }}
            />
            <input
              autoFocus
              className="bg-transparent outline-none text-sm flex-1 text-[#111b21] dark:text-[#e9edef]"
              placeholder="Search status..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        ) : (
          <>
            <h1 className="text-[#111b21] dark:text-[#e9edef] text-2xl font-bold tracking-tight">
              Status
            </h1>
            <div className="flex items-center gap-2 text-[#54656f] dark:text-[#aebac1]">
              <button
                onClick={() => setShowSearch(true)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors"
                title="Search statuses"
              >
                <Search className="w-5 h-5" />
              </button>
              <button
                onClick={() => setShowTextModal(true)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors text-[#00a884]"
                title="Text status"
              >
                <Pencil className="w-5 h-5" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/5 rounded-full transition-colors text-[#00a884]"
                title="Photo status"
              >
                <Camera className="w-5 h-5" />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Status List Scrollable Container */}
      <div className="flex-1 overflow-y-auto no-scrollbar py-3 px-3 sm:px-4 pb-24 space-y-5">
        {/* My Status Card */}
        <div>
          <div
            onClick={() => {
              if (myStatuses.length > 0) {
                setActiveViewerUserId(profile?.uid || null);
              } else {
                setShowTextModal(true);
              }
            }}
            className="flex items-center justify-between p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-[#202c33]/50 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3.5">
              <StatusRing
                photoURL={profile?.photoURL}
                name={profile?.displayName}
                postsCount={myStatuses.length}
                hasUnviewed={myStatuses.length > 0}
                isOwnEmpty={myStatuses.length === 0}
                size="md"
              />
              <div>
                <h3 className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] leading-tight">
                  My status
                </h3>
                <p className="text-xs text-[#667781] dark:text-[#8696a0] mt-0.5">
                  {myStatuses.length > 0
                    ? `${formatStatusTimestamp(myStatuses[0].createdAt)} • ${myStatuses.length} update${myStatuses.length > 1 ? 's' : ''}`
                    : 'Tap to add status update'}
                </p>
              </div>
            </div>

            {/* Quick Actions for My Status */}
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setShowTextModal(true)}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors text-gray-500 dark:text-[#aebac1]"
                title="Add text status"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-2 hover:bg-gray-100 dark:hover:bg-white/10 rounded-full transition-colors text-[#00a884]"
                title="Add photo status"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Recent Updates (Unread by current user) */}
        {recentUsers.length > 0 && (
          <div>
            <div className="text-[12px] font-bold uppercase tracking-wider text-[#00a884] dark:text-[#00a884] px-2 mb-2">
              Recent updates
            </div>
            <div className="space-y-1">
              {recentUsers.map(({ userId, posts, user }) => {
                const latestPost = posts[0];
                return (
                  <div
                    key={userId}
                    onClick={() => setActiveViewerUserId(userId)}
                    className="flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-[#202c33]/50 transition-colors cursor-pointer"
                  >
                    <StatusRing
                      photoURL={user?.photoURL}
                      name={user?.displayName}
                      postsCount={posts.length}
                      hasUnviewed={true}
                      size="md"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] truncate">
                        {user?.displayName || 'Contact'}
                      </div>
                      <div className="text-xs text-[#667781] dark:text-[#8696a0] mt-0.5 flex items-center gap-1">
                        <span>{formatStatusTimestamp(latestPost.createdAt)}</span>
                        {latestPost.type === 'image' && <span>• 📷 Photo</span>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Viewed Updates (Already seen by current user) */}
        {viewedUsers.length > 0 && (
          <div>
            <button
              onClick={() => setViewedSectionOpen((prev) => !prev)}
              className="flex items-center justify-between w-full text-[12px] font-bold uppercase tracking-wider text-[#667781] dark:text-[#8696a0] px-2 mb-2 hover:text-[#111b21] dark:hover:text-[#e9edef] transition-colors"
            >
              <span>Viewed updates ({viewedUsers.length})</span>
              {viewedSectionOpen ? (
                <ChevronDown className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
            {viewedSectionOpen && (
              <div className="space-y-1">
                {viewedUsers.map(({ userId, posts, user }) => {
                  const latestPost = posts[0];
                  return (
                    <div
                      key={userId}
                      onClick={() => setActiveViewerUserId(userId)}
                      className="flex items-center gap-3.5 p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-[#202c33]/50 transition-colors cursor-pointer opacity-80 hover:opacity-100"
                    >
                      <StatusRing
                        photoURL={user?.photoURL}
                        name={user?.displayName}
                        postsCount={posts.length}
                        hasUnviewed={false}
                        size="md"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-[15px] text-[#111b21] dark:text-[#e9edef] truncate">
                          {user?.displayName || 'Contact'}
                        </div>
                        <div className="text-xs text-[#667781] dark:text-[#8696a0] mt-0.5 flex items-center gap-1">
                          <span>{formatStatusTimestamp(latestPost.createdAt)}</span>
                          {latestPost.type === 'image' && <span>• 📷 Photo</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Empty state when no friends have active statuses */}
        {recentUsers.length === 0 && viewedUsers.length === 0 && (
          <div className="py-8 px-4 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#00a884]/10 dark:bg-[#00a884]/20 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-[#00a884]" />
            </div>
            <div className="space-y-1 max-w-xs">
              <h4 className="font-semibold text-[#111b21] dark:text-[#e9edef] text-base">
                Disappearing status updates
              </h4>
              <p className="text-xs text-[#667781] dark:text-[#8696a0] leading-relaxed">
                Post text, photos, or updates to share with your contacts. They automatically disappear after 24 hours.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowTextModal(true)}
                className="px-4 py-2 bg-[#00a884] text-white text-xs font-semibold rounded-full hover:bg-[#008f6f] transition-colors shadow-sm active:scale-95"
              >
                Create Status
              </button>
            </div>
          </div>
        )}

        {/* End-to-end encryption / Privacy Notice */}
        <div className="pt-4 pb-8 flex items-center justify-center gap-1 text-[11px] text-[#8696a0] dark:text-[#8696a0] text-center">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>Your status updates are</span>
          <span className="text-[#00a884] font-medium">end-to-end encrypted</span>
        </div>
      </div>

      {/* Floating Action Buttons for quick creation (Mobile & Desktop) */}
      <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 flex flex-col items-center gap-3 z-30">
        <button
          onClick={() => setShowTextModal(true)}
          className="w-11 h-11 bg-white dark:bg-[#202c33] text-gray-700 dark:text-gray-200 rounded-full shadow-lg flex items-center justify-center hover:scale-105 active:scale-95 transition-transform ring-1 ring-black/5 dark:ring-white/10"
          title="Type a status update"
        >
          <Pencil className="w-5 h-5 text-gray-600 dark:text-gray-300" />
        </button>
        <button
          onClick={() => fileInputRef.current?.click()}
          className="w-14 h-14 bg-[#00a884] text-white rounded-full shadow-xl flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
          title="Take or upload a photo"
        >
          <Camera className="w-6 h-6" />
        </button>
      </div>

      {/* Modal 1: Text Status Composer */}
      <CreateTextStatusModal
        isOpen={showTextModal}
        onClose={() => setShowTextModal(false)}
        onSubmit={handleCreateTextStatus}
      />

      {/* Modal 2: Image Status Composer */}
      <CreateImageStatusModal
        file={selectedImageFile}
        isOpen={showImageModal}
        onClose={() => {
          setShowImageModal(false);
          setSelectedImageFile(null);
        }}
        onSubmit={handleCreateImageStatus}
      />

      {/* Modal 3: Full Screen WhatsApp Status Story Viewer */}
      {activeViewerItem && (
        <StatusViewerModal
          userId={activeViewerItem.userId}
          user={activeViewerItem.user}
          posts={activeViewerItem.posts}
          currentUserId={profile?.uid || ''}
          onClose={() => {
            setActiveViewerUserId(null);
            onClearInitialViewer?.();
          }}
          onDeletePost={handleDeleteStatus}
          onReplyToStatus={handleReplyToStatus}
          onNextUser={handleNextUser}
          onPrevUser={handlePrevUser}
        />
      )}
    </div>
  );
};
