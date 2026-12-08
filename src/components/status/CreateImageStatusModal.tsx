import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Smile, Lock, Loader2 } from 'lucide-react';
import EmojiPicker, { Theme as EmojiTheme } from 'emoji-picker-react';
import { compressStatusImage } from './statusUtils';
import { useTheme } from '../../context/ThemeContext';

interface CreateImageStatusModalProps {
  file: File | null;
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (compressedImage: string, caption: string) => Promise<void>;
}

export const CreateImageStatusModal: React.FC<CreateImageStatusModalProps> = ({
  file,
  isOpen,
  onClose,
  onSubmit,
}) => {
  const { theme } = useTheme();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (file && isOpen) {
      setIsProcessing(true);
      setCaption('');
      setShowEmojiPicker(false);

      // Fast preview via object URL while compressing
      const objUrl = URL.createObjectURL(file);
      setPreviewUrl(objUrl);

      // Compress image for safe, optimized storage
      compressStatusImage(file)
        .then((dataUrl) => {
          setPreviewUrl(dataUrl);
        })
        .catch((err) => {
          console.error('Failed to compress image:', err);
        })
        .finally(() => {
          setIsProcessing(false);
          setTimeout(() => inputRef.current?.focus(), 150);
        });

      return () => {
        URL.revokeObjectURL(objUrl);
      };
    } else {
      setPreviewUrl(null);
    }
  }, [file, isOpen]);

  if (!isOpen || !previewUrl) return null;

  const handleSubmit = async () => {
    if (!previewUrl || isSubmitting || isProcessing) return;

    setIsSubmitting(true);
    try {
      await onSubmit(previewUrl, caption.trim());
      onClose();
    } catch (err) {
      console.error('Failed to post photo status:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[220] bg-black flex flex-col justify-between select-none animate-in fade-in duration-200">
      {/* Top Bar */}
      <div className="flex items-center justify-between p-4 sm:p-6 text-white z-20 bg-gradient-to-b from-black/60 to-transparent">
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-sm transition-colors active:scale-95"
          title="Discard"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 backdrop-blur-sm text-xs font-medium text-white/90">
            <Lock className="w-3.5 h-3.5" />
            <span>Disappears in 24h</span>
          </div>
        </div>
      </div>

      {/* Main Image Preview Area */}
      <div className="flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden relative">
        <img
          src={previewUrl}
          alt="Status preview"
          className="max-h-[75vh] max-w-full object-contain rounded-lg shadow-2xl animate-in zoom-in-95 duration-200"
        />

        {isProcessing && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-xs">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
        )}

        {/* Emoji Picker Popover */}
        {showEmojiPicker && (
          <div className="absolute z-50 bottom-16 sm:bottom-20 left-4 sm:left-12">
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowEmojiPicker(false)}
            />
            <div className="relative z-50 shadow-2xl rounded-2xl overflow-hidden ring-1 ring-black/20">
              <EmojiPicker
                onEmojiClick={(emojiData) => {
                  setCaption((prev) => prev + emojiData.emoji);
                  inputRef.current?.focus();
                }}
                theme={theme === 'dark' ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                lazyLoadEmojis={true}
                searchPlaceHolder="Search emoji..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar: Caption Input & WhatsApp Send FAB */}
      <div className="p-4 sm:p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent z-20">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {/* Caption Input Box */}
          <div className="flex-1 flex items-center gap-3 bg-[#202c33]/90 backdrop-blur-md rounded-full px-4 py-2.5 ring-1 ring-white/10 shadow-lg">
            <button
              onClick={() => setShowEmojiPicker((prev) => !prev)}
              className="text-[#aebac1] hover:text-white transition-colors"
              title="Add Emoji"
            >
              <Smile className="w-5 h-5" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={caption}
              maxLength={200}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add a caption..."
              className="bg-transparent flex-1 text-white placeholder-[#8696a0] outline-none text-base"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
          </div>

          {/* Floating WhatsApp Send FAB */}
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || isProcessing}
            className="w-13 h-13 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:bg-white/20 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-xl active:scale-95 transition-all shrink-0"
            title="Send Status"
          >
            {isSubmitting ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <Send className="w-6 h-6 fill-current ml-0.5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
