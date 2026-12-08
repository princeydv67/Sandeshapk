import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  X,
  Trash2,
  Eye,
  Send,
  Play,
  Pause,
  ChevronUp,
  Heart,
  Smile,
  Users,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { StatusPost, UserProfile } from '../../types';
import { STATUS_FONTS, formatStatusTimestamp } from './statusUtils';
import { db } from '../../firebase';
import {
  doc,
  updateDoc,
  deleteDoc,
  arrayUnion,
  collection,
  query,
  where,
  getDocs,
} from 'firebase/firestore';

interface StatusViewerModalProps {
  userId: string;
  user: UserProfile | null;
  posts: StatusPost[];
  currentUserId: string;
  onClose: () => void;
  onDeletePost?: (postId: string) => Promise<void>;
  onReplyToStatus?: (targetUserId: string, message: string, statusPost: StatusPost) => Promise<void>;
  onNextUser?: () => void;
  onPrevUser?: () => void;
}

const STORY_DURATION_MS = 5000;
const QUICK_EMOJIS = ['❤️', '😂', '😮', '😢', '🙏', '👏', '🔥', '🎉'];

export const StatusViewerModal: React.FC<StatusViewerModalProps> = ({
  userId,
  user,
  posts,
  currentUserId,
  onClose,
  onDeletePost,
  onReplyToStatus,
  onNextUser,
  onPrevUser,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [showViewersSheet, setShowViewersSheet] = useState(false);
  const [viewerProfiles, setViewerProfiles] = useState<UserProfile[]>([]);
  const [replyText, setReplyText] = useState('');
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const isOwnStatus = userId === currentUserId;
  const post = posts[currentIndex];

  // Mark current status as viewed by current user
  useEffect(() => {
    if (!post || !currentUserId || isOwnStatus) return;

    if (!post.viewers.includes(currentUserId)) {
      updateDoc(doc(db, 'status_posts', post.id), {
        viewers: arrayUnion(currentUserId),
      }).catch((err) => {
        console.error('Error marking status as viewed:', err);
      });
    }
  }, [post?.id, currentUserId, isOwnStatus]);

  // Load viewer profiles for own status
  useEffect(() => {
    if (!isOwnStatus || !post || post.viewers.length === 0) {
      setViewerProfiles([]);
      return;
    }

    const fetchViewers = async () => {
      try {
        // Query users collection for viewer IDs
        const chunks = [];
        for (let i = 0; i < post.viewers.length; i += 30) {
          chunks.push(post.viewers.slice(i, i + 30));
        }

        const profiles: UserProfile[] = [];
        for (const chunk of chunks) {
          const q = query(collection(db, 'users'), where('uid', 'in', chunk));
          const snap = await getDocs(q);
          snap.docs.forEach((d) => profiles.push(d.data() as UserProfile));
        }
        setViewerProfiles(profiles);
      } catch (err) {
        console.error('Error fetching viewer profiles:', err);
      }
    };

    fetchViewers();
  }, [isOwnStatus, post?.id, post?.viewers]);

  // Handle next / prev story navigation
  const handleNext = useCallback(() => {
    if (currentIndex < posts.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setProgress(0);
    } else if (onNextUser) {
      onNextUser();
    } else {
      onClose();
    }
  }, [currentIndex, posts.length, onNextUser, onClose]);

  const handlePrev = useCallback(() => {
    if (progress > 20) {
      // If halfway through, restart current story
      setProgress(0);
    } else if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
      setProgress(0);
    } else if (onPrevUser) {
      onPrevUser();
    }
  }, [progress, currentIndex, onPrevUser]);

  // Auto-advance timer with smooth progress updates
  useEffect(() => {
    if (isPaused || isHolding || showViewersSheet || showDeleteConfirm) return;

    const intervalTime = 50; // update every 50ms
    const increment = (intervalTime / STORY_DURATION_MS) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          handleNext();
          return 0;
        }
        return prev + increment;
      });
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPaused, isHolding, showViewersSheet, showDeleteConfirm, handleNext]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (showViewersSheet || showDeleteConfirm) return;
      if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft') handlePrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setIsPaused((p) => !p);
      } else if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleNext, handlePrev, onClose, showViewersSheet, showDeleteConfirm]);

  if (!post || !user) return null;

  // React to status with emoji
  const handleEmojiReact = async (emoji: string) => {
    if (!currentUserId || !post) return;
    try {
      const reactions = { ...(post.reactions || {}) };
      const currentList = reactions[emoji] || [];
      if (currentList.includes(currentUserId)) {
        reactions[emoji] = currentList.filter((id) => id !== currentUserId);
      } else {
        reactions[emoji] = [...currentList, currentUserId];
      }
      if (reactions[emoji].length === 0) {
        delete reactions[emoji];
      }

      await updateDoc(doc(db, 'status_posts', post.id), {
        reactions,
      });

      // Also send as chat reply if handler provided
      if (onReplyToStatus) {
        await onReplyToStatus(userId, emoji, post);
      }
    } catch (err) {
      console.error('Failed to react:', err);
    }
  };

  // Send textual reply
  const handleSendReply = async () => {
    const text = replyText.trim();
    if (!text || isSendingReply || !onReplyToStatus) return;

    setIsSendingReply(true);
    try {
      await onReplyToStatus(userId, text, post);
      setReplyText('');
    } catch (err) {
      console.error('Failed to send reply:', err);
    } finally {
      setIsSendingReply(false);
    }
  };

  // Delete own status
  const handleDelete = async () => {
    if (!isOwnStatus || !post) return;
    try {
      if (onDeletePost) {
        await onDeletePost(post.id);
      } else {
        await deleteDoc(doc(db, 'status_posts', post.id));
      }
      setShowDeleteConfirm(false);
      if (posts.length <= 1) {
        onClose();
      } else {
        handleNext();
      }
    } catch (err) {
      console.error('Failed to delete status:', err);
    }
  };

  const fontConfig = STATUS_FONTS.find((f) => f.id === post.fontStyle) || STATUS_FONTS[0];

  return (
    <div
      className="fixed inset-0 z-[230] bg-[#0b141a] flex flex-col items-center justify-center select-none overflow-hidden"
      onPointerDown={() => setIsHolding(true)}
      onPointerUp={() => setIsHolding(false)}
      onPointerCancel={() => setIsHolding(false)}
    >
      {/* Top Segmented Story Bars & Header Controls */}
      <div
        className={`absolute top-0 inset-x-0 p-3 sm:p-4 z-40 max-w-xl mx-auto transition-opacity duration-200 ${
          isHolding ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {/* Progress Bars */}
        <div className="flex gap-1.5 mb-3">
          {posts.map((_, i) => (
            <div
              key={i}
              className="flex-1 h-1 bg-white/25 rounded-full overflow-hidden backdrop-blur-xs"
            >
              <div
                className="h-full bg-white transition-all duration-75 ease-linear rounded-full"
                style={{
                  width:
                    i < currentIndex
                      ? '100%'
                      : i === currentIndex
                        ? `${progress}%`
                        : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* User Info & Actions Bar */}
        <div className="flex items-center justify-between text-white">
          <div className="flex items-center gap-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="p-1 hover:bg-white/10 rounded-full transition-colors active:scale-95"
            >
              <ArrowLeft className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <img
              src={user.photoURL}
              alt=""
              className="w-10 h-10 rounded-full object-cover ring-2 ring-white/20"
            />
            <div>
              <div className="font-semibold text-sm sm:text-base leading-tight">
                {isOwnStatus ? 'My status' : user.displayName}
              </div>
              <div className="text-xs text-white/70">
                {formatStatusTimestamp(post.createdAt)} • {currentIndex + 1} of {posts.length}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Play/Pause Toggle */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsPaused((p) => !p);
              }}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              title={isPaused ? 'Resume' : 'Pause'}
            >
              {isPaused ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
            </button>

            {/* Delete button (Own status only) */}
            {isOwnStatus && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowDeleteConfirm(true);
                }}
                className="p-1.5 hover:bg-red-500/30 text-red-300 rounded-full transition-colors"
                title="Delete this update"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}

            {/* Close Button */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
              title="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Status Display Area */}
      <div className="relative w-full h-full max-w-xl mx-auto flex items-center justify-center overflow-hidden">
        {/* Left & Right Tap Zones */}
        <div
          className="absolute inset-y-0 left-0 w-1/3 z-20 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            handlePrev();
          }}
          title="Previous"
        />
        <div
          className="absolute inset-y-0 right-0 w-2/3 z-20 cursor-pointer"
          onClick={(e) => {
            e.stopPropagation();
            handleNext();
          }}
          title="Next"
        />

        {/* Content Display */}
        {post.type === 'image' ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 sm:p-4 relative">
            <img
              src={post.content}
              alt=""
              className="max-h-[85vh] max-w-full object-contain rounded-xl shadow-2xl animate-in zoom-in-95 duration-200"
            />
            {post.caption && (
              <div className="absolute bottom-24 sm:bottom-28 inset-x-4 max-w-lg mx-auto bg-black/60 backdrop-blur-md rounded-2xl p-3 sm:p-4 text-white text-center text-sm sm:text-base ring-1 ring-white/10 shadow-lg z-30">
                {post.caption}
              </div>
            )}
          </div>
        ) : (
          <div
            className="w-full h-full flex items-center justify-center p-8 sm:p-14 text-white text-center select-text transition-colors duration-300"
            style={{
              backgroundColor: post.backgroundColor || '#00a884',
              fontFamily: fontConfig.family,
            }}
          >
            <div className="max-w-md mx-auto text-2xl sm:text-3xl lg:text-4xl font-medium leading-relaxed drop-shadow-md whitespace-pre-wrap break-words">
              {post.content}
            </div>
          </div>
        )}
      </div>

      {/* Reaction Badge Floating on Bottom */}
      {post.reactions && Object.keys(post.reactions).length > 0 && (
        <div className="absolute bottom-24 inset-x-0 flex justify-center gap-2 z-30 pointer-events-none">
          {Object.entries(post.reactions).map(([emoji, users]) => (
            <div
              key={emoji}
              className="bg-black/60 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1.5 ring-1 ring-white/10 shadow-lg animate-in zoom-in-75 duration-200"
            >
              <span className="text-lg">{emoji}</span>
              <span className="text-white text-xs font-semibold">{users.length}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bottom Bar: Either Viewers Sheet Trigger (Own) or Reply / Quick Reactions (Others) */}
      <div
        className={`absolute bottom-0 inset-x-0 p-4 sm:p-6 z-30 max-w-xl mx-auto transition-opacity duration-200 ${
          isHolding ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      >
        {isOwnStatus ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setShowViewersSheet(true);
            }}
            className="flex flex-col items-center gap-1 cursor-pointer group text-white/80 hover:text-white transition-colors"
          >
            <ChevronUp className="w-5 h-5 animate-bounce group-hover:-translate-y-1 transition-transform" />
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md ring-1 ring-white/10">
              <Eye className="w-4 h-4 text-[#00a884]" />
              <span className="text-xs font-semibold tracking-wide">
                {post.viewers.length} {post.viewers.length === 1 ? 'view' : 'views'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {/* Quick Emoji Reaction Buttons */}
            <div className="flex items-center justify-center gap-2 overflow-x-auto no-scrollbar py-1">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleEmojiReact(emoji);
                  }}
                  className="w-10 h-10 rounded-full bg-black/50 hover:bg-black/75 backdrop-blur-md flex items-center justify-center text-xl transition-transform active:scale-90 ring-1 ring-white/10 shadow-md hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* Reply Input Box */}
            <div
              className="flex items-center gap-2 bg-[#202c33]/90 backdrop-blur-md rounded-full px-4 py-2 ring-1 ring-white/10 shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                onFocus={() => setIsPaused(true)}
                onBlur={() => setIsPaused(false)}
                placeholder={`Reply to ${user.displayName}...`}
                className="bg-transparent flex-1 text-white placeholder-[#8696a0] outline-none text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendReply();
                  }
                }}
              />
              <button
                onClick={handleSendReply}
                disabled={!replyText.trim() || isSendingReply}
                className="p-1.5 rounded-full bg-[#00a884] text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#008f6f] transition-all active:scale-95"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            e.stopPropagation();
            setShowDeleteConfirm(false);
          }}
        >
          <div
            className="bg-[#202c33] rounded-2xl p-6 max-w-sm w-full text-white shadow-2xl ring-1 ring-white/10 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-bold text-lg mb-2">Delete status update?</h3>
            <p className="text-sm text-[#8696a0] mb-6">
              This status update will be deleted immediately for everyone.
            </p>
            <div className="flex justify-end gap-3 font-semibold text-sm">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 rounded-full hover:bg-white/10 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                className="px-5 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Up Viewers Sheet for My Status */}
      <AnimatePresence>
        {showViewersSheet && (
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 250 }}
            className="absolute inset-x-0 bottom-0 top-[35%] bg-[#111b21] rounded-t-3xl z-50 overflow-hidden flex flex-col shadow-[0_-8px_32px_rgba(0,0,0,0.6)] ring-1 ring-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between sticky top-0 bg-[#111b21] z-10">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-[#00a884]" />
                <h3 className="font-bold text-white text-base sm:text-lg">
                  Viewed by {post.viewers.length}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowDeleteConfirm(true)}
                  className="p-2 text-red-400 hover:bg-red-500/10 rounded-full transition-colors"
                  title="Delete this update"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
                <button
                  onClick={() => setShowViewersSheet(false)}
                  className="p-2 hover:bg-white/10 rounded-full text-[#8696a0] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {viewerProfiles.map((viewer) => {
                // Check if viewer reacted
                const userReactionMatch = post.reactions
                  ? Object.entries(post.reactions).find(([_, users]) =>
                      users.includes(viewer.uid),
                    )
                  : null;
                const userReaction = userReactionMatch ? userReactionMatch[0] : null;

                return (
                  <div
                    key={viewer.uid}
                    className="flex items-center justify-between p-2 rounded-xl hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={viewer.photoURL}
                        alt=""
                        className="w-11 h-11 rounded-full object-cover ring-1 ring-white/10"
                      />
                      <div>
                        <div className="font-semibold text-white text-sm">
                          {viewer.displayName}
                        </div>
                        <div className="text-xs text-[#8696a0]">Viewed</div>
                      </div>
                    </div>
                    {userReaction && (
                      <span className="text-2xl drop-shadow-sm">{userReaction}</span>
                    )}
                  </div>
                );
              })}

              {viewerProfiles.length === 0 && (
                <div className="flex flex-col items-center justify-center p-12 text-center text-[#8696a0]">
                  <Users className="w-12 h-12 opacity-30 mb-3" />
                  <p className="text-sm font-medium">No views yet</p>
                  <p className="text-xs mt-1 text-[#8696a0]/70">
                    Your status update will be visible to contacts for 24 hours.
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
