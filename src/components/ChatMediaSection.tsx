import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  Play,
  X,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { AnimatePresence, motion } from 'motion/react';
import { db } from '../firebase';
import { Message, UserProfile } from '../types';
import { cn } from '../lib/utils';

const IMAGE_EXT_REGEX = /\.(jpe?g|png|gif|webp|bmp|svg|avif|heic|heif)$/i;
const VIDEO_EXT_REGEX = /\.(mp4|webm|mov|m4v|ogv|ogg|avi|mkv|3gp)$/i;

function getCleanPath(url?: string): string {
  if (!url) return '';
  try {
    if (url.startsWith('data:image/')) return 'image.png';
    if (url.startsWith('data:video/')) return 'video.mp4';
    const parsed = new URL(url);
    return decodeURIComponent(parsed.pathname);
  } catch {
    return url.split('?')[0].split('#')[0];
  }
}

export function getMediaKind(
  msg: Pick<Message, 'type' | 'mediaUrl' | 'fileName' | 'isDeleted'>
): 'image' | 'video' | null {
  if (msg.isDeleted || !msg.mediaUrl) return null;
  if (msg.type === 'image') return 'image';
  if (msg.type === 'video') return 'video';

  if (msg.type === 'file') {
    const fileName = msg.fileName || '';
    const cleanPath = getCleanPath(msg.mediaUrl);
    if (VIDEO_EXT_REGEX.test(fileName) || VIDEO_EXT_REGEX.test(cleanPath) || msg.mediaUrl.startsWith('data:video/')) {
      return 'video';
    }
    if (IMAGE_EXT_REGEX.test(fileName) || IMAGE_EXT_REGEX.test(cleanPath) || msg.mediaUrl.startsWith('data:image/')) {
      return 'image';
    }
  }

  return null;
}

export interface ChatMediaItem {
  id: string;
  kind: 'image' | 'video';
  url: string;
  fileName?: string;
  senderId: string;
  timestamp: number;
  message: Message;
}

export function useChatMedia(chatId?: string, currentUid?: string) {
  const [mediaItems, setMediaItems] = useState<ChatMediaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(Boolean(chatId));

  useEffect(() => {
    if (!chatId || !currentUid) {
      setMediaItems([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, 'chats', chatId, 'messages'),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: ChatMediaItem[] = [];
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as Omit<Message, 'id'>;
          const msg: Message = { id: docSnap.id, ...data };
          if (msg.isDeleted) return;
          if (msg.deletedFor?.includes(currentUid)) return;
          const kind = getMediaKind(msg);
          if (!kind || !msg.mediaUrl) return;
          items.push({
            id: msg.id,
            kind,
            url: msg.mediaUrl,
            fileName: msg.fileName,
            senderId: msg.senderId,
            timestamp: msg.timestamp,
            message: msg,
          });
        });
        setMediaItems(items);
        setLoading(false);
      },
      (error) => {
        console.error('Error loading chat media:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [chatId, currentUid]);

  const photos = useMemo(
    () => mediaItems.filter((item) => item.kind === 'image'),
    [mediaItems]
  );
  const videos = useMemo(
    () => mediaItems.filter((item) => item.kind === 'video'),
    [mediaItems]
  );

  return { mediaItems, photos, videos, loading };
}

interface MediaLightboxProps {
  items: ChatMediaItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
  resolveSenderName?: (senderId: string) => string;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({
  items,
  activeIndex,
  onChangeIndex,
  onClose,
  resolveSenderName,
}) => {
  const activeItem = items[activeIndex];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        onChangeIndex(activeIndex - 1);
      } else if (e.key === 'ArrowRight' && activeIndex < items.length - 1) {
        onChangeIndex(activeIndex + 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, items.length, onChangeIndex, onClose]);

  if (!activeItem) return null;

  const senderLabel = resolveSenderName
    ? resolveSenderName(activeItem.senderId)
    : 'Shared media';

  const dateLabel = isToday(activeItem.timestamp)
    ? `Today at ${format(activeItem.timestamp, 'h:mm a')}`
    : isYesterday(activeItem.timestamp)
      ? `Yesterday at ${format(activeItem.timestamp, 'h:mm a')}`
      : format(activeItem.timestamp, 'MMM d, yyyy · h:mm a');

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[250] bg-black/95 backdrop-blur-sm flex flex-col select-none"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="h-16 px-4 sm:px-6 flex items-center justify-between border-b border-white/10 shrink-0 bg-black/60"
      >
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{senderLabel}</p>
          <p className="text-xs text-white/60 truncate">
            {dateLabel}
            {items.length > 1 ? ` · ${activeIndex + 1} of ${items.length}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={activeItem.url}
            download={activeItem.fileName || (activeItem.kind === 'video' ? 'video.mp4' : 'image.jpg')}
            className="w-10 h-10 rounded-full hover:bg-white/10 text-white/85 hover:text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
            title="Download"
            onClick={(e) => e.stopPropagation()}
          >
            <Download className="w-5 h-5" />
          </a>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full hover:bg-white/10 text-white/85 hover:text-white flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
            aria-label="Close media viewer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Viewport */}
      <div className="flex-1 relative flex items-center justify-center p-4 sm:p-10 min-h-0">
        {activeIndex > 0 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(activeIndex - 1);
            }}
            className="absolute left-3 sm:left-6 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
            aria-label="Previous media"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}

        <div
          onClick={(e) => e.stopPropagation()}
          className="max-w-full max-h-full flex items-center justify-center"
        >
          {activeItem.kind === 'video' ? (
            <video
              key={activeItem.id}
              src={activeItem.url}
              controls
              autoPlay
              playsInline
              className="max-w-full max-h-[75vh] rounded-lg shadow-2xl bg-black outline-none"
            />
          ) : (
            <img
              key={activeItem.id}
              src={activeItem.url}
              alt={activeItem.fileName || 'Shared image'}
              className="max-w-full max-h-[75vh] object-contain rounded-lg shadow-2xl"
            />
          )}
        </div>

        {activeIndex < items.length - 1 && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex(activeIndex + 1);
            }}
            className="absolute right-3 sm:right-6 z-10 w-11 h-11 rounded-full bg-black/60 hover:bg-black/80 border border-white/15 text-white flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
            aria-label="Next media"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Bottom Filmstrip */}
      {items.length > 1 && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="h-20 px-4 border-t border-white/10 bg-black/70 flex items-center justify-center gap-2 overflow-x-auto no-scrollbar shrink-0"
        >
          {items.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => onChangeIndex(idx)}
              className={cn(
                'relative w-12 h-12 rounded-md overflow-hidden shrink-0 border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]',
                idx === activeIndex
                  ? 'border-[#00a884] scale-105 opacity-100'
                  : 'border-transparent opacity-50 hover:opacity-85'
              )}
              aria-label={`View ${item.kind} ${idx + 1}`}
            >
              {item.kind === 'video' ? (
                <>
                  <video
                    src={item.url}
                    muted
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <Play className="w-3.5 h-3.5 text-white fill-white" />
                  </div>
                </>
              ) : (
                <img
                  src={item.url}
                  alt={item.fileName || ''}
                  className="w-full h-full object-cover"
                />
              )}
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
};

interface MediaThumbnailTileProps {
  item: ChatMediaItem;
  onClick: () => void;
}

const MediaThumbnailTile: React.FC<MediaThumbnailTileProps> = ({ item, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="group relative aspect-square w-full rounded-lg overflow-hidden bg-gray-200 dark:bg-[#182229] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
    title={item.fileName || (item.kind === 'video' ? 'View video' : 'View image')}
  >
    {item.kind === 'video' ? (
      <>
        <video
          src={item.url}
          muted
          playsInline
          preload="metadata"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
          <div className="w-9 h-9 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white shadow-md">
            <Play className="w-4 h-4 fill-white ml-0.5" />
          </div>
        </div>
        <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-medium text-white drop-shadow">
          <Film className="w-3 h-3" />
          <span>Video</span>
        </div>
      </>
    ) : (
      <img
        src={item.url}
        alt={item.fileName || 'Shared image'}
        loading="lazy"
        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
      />
    )}
  </button>
);

interface ChatMediaSectionProps {
  chatId?: string;
  currentUid?: string;
  partners?: UserProfile[];
  currentUserName?: string;
  onUploadMedia?: () => void;
  /** Render the preview block inline, or full gallery panel */
  mode?: 'preview' | 'full';
  onOpenFullGallery?: () => void;
  onCloseFullGallery?: () => void;
  className?: string;
}

export const ChatMediaSection: React.FC<ChatMediaSectionProps> = ({
  chatId,
  currentUid,
  partners = [],
  currentUserName,
  onUploadMedia,
  mode = 'preview',
  onOpenFullGallery,
  onCloseFullGallery,
  className,
}) => {
  const { mediaItems, photos, videos, loading } = useChatMedia(chatId, currentUid);
  const [filter, setFilter] = useState<'all' | 'image' | 'video'>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [internalFullOpen, setInternalFullOpen] = useState(false);

  const isFullView = mode === 'full' || internalFullOpen;

  const displayedItems = useMemo(() => {
    if (filter === 'image') return photos;
    if (filter === 'video') return videos;
    return mediaItems;
  }, [filter, mediaItems, photos, videos]);

  const groupedItems = useMemo(() => {
    const groups: { label: string; items: ChatMediaItem[] }[] = [];
    const map = new Map<string, ChatMediaItem[]>();

    displayedItems.forEach((item) => {
      const label = isToday(item.timestamp)
        ? 'Today'
        : isYesterday(item.timestamp)
          ? 'Yesterday'
          : format(item.timestamp, 'MMMM yyyy');
      const list = map.get(label);
      if (list) {
        list.push(item);
      } else {
        const nextList = [item];
        map.set(label, nextList);
        groups.push({ label, items: nextList });
      }
    });

    return groups;
  }, [displayedItems]);

  const resolveSenderName = (senderId: string) => {
    if (senderId === currentUid) return currentUserName || 'You';
    const match = partners.find((p) => p.uid === senderId);
    return match?.displayName || 'Participant';
  };

  const openItemInLightbox = (targetItem: ChatMediaItem, list: ChatMediaItem[]) => {
    const idx = list.findIndex((i) => i.id === targetItem.id);
    setLightboxIndex(idx >= 0 ? idx : 0);
  };

  const handleOpenGallery = () => {
    if (onOpenFullGallery) {
      onOpenFullGallery();
    } else {
      setInternalFullOpen(true);
    }
  };

  const handleCloseGallery = () => {
    if (onCloseFullGallery) {
      onCloseFullGallery();
    } else {
      setInternalFullOpen(false);
    }
  };

  const activeLightboxList = isFullView ? displayedItems : mediaItems;

  if (isFullView) {
    return (
      <div className={cn('flex flex-col h-full bg-white dark:bg-[#111b21]', className)}>
        {/* Gallery Header */}
        <div className="h-[60px] sm:h-16 px-4 flex items-center gap-4 border-b border-gray-100 dark:border-white/10 bg-[#f0f2f5] dark:bg-[#202c33] shrink-0">
          <button
            type="button"
            onClick={handleCloseGallery}
            className="w-10 h-10 -ml-2 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-[#54656f] dark:text-[#aebac1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
            aria-label="Back to chat details"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-[#111b21] dark:text-[#e9edef] leading-tight">
              Media
            </h3>
            <p className="text-xs text-[#667781] dark:text-[#8696a0]">
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'} · {videos.length}{' '}
              {videos.length === 1 ? 'video' : 'videos'}
            </p>
          </div>
        </div>

        {/* Segmented Filter Tabs */}
        <div className="px-4 py-3 border-b border-gray-100 dark:border-white/10 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#f0f2f5] dark:bg-[#202c33]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={cn(
                'py-2 px-3 rounded-md text-xs font-semibold transition-colors',
                filter === 'all'
                  ? 'bg-white dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] shadow-sm'
                  : 'text-[#667781] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-[#e9edef]'
              )}
            >
              All ({mediaItems.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('image')}
              className={cn(
                'py-2 px-3 rounded-md text-xs font-semibold transition-colors',
                filter === 'image'
                  ? 'bg-white dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] shadow-sm'
                  : 'text-[#667781] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-[#e9edef]'
              )}
            >
              Photos ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('video')}
              className={cn(
                'py-2 px-3 rounded-md text-xs font-semibold transition-colors',
                filter === 'video'
                  ? 'bg-white dark:bg-[#111b21] text-[#111b21] dark:text-[#e9edef] shadow-sm'
                  : 'text-[#667781] dark:text-[#8696a0] hover:text-[#111b21] dark:hover:text-[#e9edef]'
              )}
            >
              Videos ({videos.length})
            </button>
          </div>
        </div>

        {/* Gallery Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5 custom-scrollbar">
          {loading ? (
            <div className="grid grid-cols-3 gap-1.5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="aspect-square rounded-lg bg-gray-200 dark:bg-[#202c33] animate-pulse"
                />
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="py-16 px-4 text-center flex flex-col items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-[#f0f2f5] dark:bg-[#202c33] flex items-center justify-center text-[#667781] dark:text-[#8696a0]">
                {filter === 'video' ? (
                  <Film className="w-6 h-6" />
                ) : (
                  <ImageIcon className="w-6 h-6" />
                )}
              </div>
              <p className="text-sm font-medium text-[#111b21] dark:text-[#e9edef]">
                {filter === 'video'
                  ? 'No videos shared yet'
                  : filter === 'image'
                    ? 'No photos shared yet'
                    : 'No media shared yet'}
              </p>
              <p className="text-xs text-[#667781] dark:text-[#8696a0] max-w-[230px]">
                Images and videos shared in this conversation will appear here.
              </p>
            </div>
          ) : (
            groupedItems.map((group) => (
              <div key={group.label} className="space-y-2">
                <h4 className="text-xs font-semibold text-[#667781] dark:text-[#8696a0]">
                  {group.label}
                </h4>
                <div className="grid grid-cols-3 gap-1.5">
                  {group.items.map((item) => (
                    <MediaThumbnailTile
                      key={item.id}
                      item={item}
                      onClick={() => openItemInLightbox(item, displayedItems)}
                    />
                  ))}
                </div>
              </div>
            ))
          )}
        </div>

        <AnimatePresence>
          {lightboxIndex !== null && (
            <MediaLightbox
              items={activeLightboxList}
              activeIndex={lightboxIndex}
              onChangeIndex={setLightboxIndex}
              onClose={() => setLightboxIndex(null)}
              resolveSenderName={resolveSenderName}
            />
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Preview Section inside Chat Details
  const previewItems = mediaItems.slice(0, 6);

  return (
    <div
      className={cn(
        'bg-white dark:bg-[#111b21] px-5 py-4 border-t border-b border-gray-100 dark:border-white/5',
        className
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <div>
          <h4 className="text-sm font-semibold text-[#111b21] dark:text-[#e9edef]">
            Media
          </h4>
          {!loading && mediaItems.length > 0 && (
            <p className="text-xs text-[#667781] dark:text-[#8696a0] mt-0.5">
              {photos.length} {photos.length === 1 ? 'photo' : 'photos'} · {videos.length}{' '}
              {videos.length === 1 ? 'video' : 'videos'}
            </p>
          )}
        </div>

        {mediaItems.length > 0 && (
          <button
            type="button"
            onClick={handleOpenGallery}
            className="flex items-center gap-1 text-xs font-semibold text-[#00a884] hover:text-[#008f6f] py-1.5 px-2 -mr-2 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
          >
            <span>{mediaItems.length > 6 ? `View all (${mediaItems.length})` : 'View all'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-square rounded-lg bg-gray-200 dark:bg-[#202c33] animate-pulse"
            />
          ))}
        </div>
      ) : previewItems.length === 0 ? (
        <div className="py-5 px-3 rounded-xl bg-[#f8f9fa] dark:bg-[#182229] flex flex-col items-center text-center gap-2">
          <div className="w-10 h-10 rounded-full bg-white dark:bg-[#202c33] flex items-center justify-center text-[#667781] dark:text-[#8696a0] shadow-sm">
            <ImageIcon className="w-5 h-5" />
          </div>
          <p className="text-xs font-medium text-[#111b21] dark:text-[#e9edef]">
            No media shared in this conversation
          </p>
          <p className="text-[11px] text-[#667781] dark:text-[#8696a0]">
            Photos and videos sent here will appear in this section.
          </p>
          {onUploadMedia && (
            <button
              type="button"
              onClick={onUploadMedia}
              className="mt-1 px-4 py-1.5 rounded-lg bg-[#00a884] hover:bg-[#008f6f] text-white text-xs font-semibold transition-colors"
            >
              Share photo or video
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {previewItems.map((item, idx) => {
            const isLastWithMore = idx === 5 && mediaItems.length > 6;
            return (
              <div key={item.id} className="relative">
                <MediaThumbnailTile
                  item={item}
                  onClick={() =>
                    isLastWithMore
                      ? handleOpenGallery()
                      : openItemInLightbox(item, mediaItems)
                  }
                />
                {isLastWithMore && (
                  <button
                    type="button"
                    onClick={handleOpenGallery}
                    className="absolute inset-0 rounded-lg bg-black/60 hover:bg-black/70 flex items-center justify-center text-white text-sm font-bold transition-colors"
                  >
                    +{mediaItems.length - 5}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <AnimatePresence>
        {lightboxIndex !== null && (
          <MediaLightbox
            items={mediaItems}
            activeIndex={lightboxIndex}
            onChangeIndex={setLightboxIndex}
            onClose={() => setLightboxIndex(null)}
            resolveSenderName={resolveSenderName}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
