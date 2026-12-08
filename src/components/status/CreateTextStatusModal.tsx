import React, { useState, useRef, useEffect } from 'react';
import { X, Send, Palette, Type, Smile, Lock, Loader2 } from 'lucide-react';
import EmojiPicker, { Theme as EmojiTheme } from 'emoji-picker-react';
import { STATUS_BACKGROUND_COLORS, STATUS_FONTS } from './statusUtils';
import { useTheme } from '../../context/ThemeContext';

interface CreateTextStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (text: string, backgroundColor: string, fontStyle: string) => Promise<void>;
}

export const CreateTextStatusModal: React.FC<CreateTextStatusModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const { theme } = useTheme();
  const [content, setContent] = useState('');
  const [colorIndex, setColorIndex] = useState(0);
  const [fontIndex, setFontIndex] = useState(0);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const currentColor = STATUS_BACKGROUND_COLORS[colorIndex];
  const currentFont = STATUS_FONTS[fontIndex];

  useEffect(() => {
    if (isOpen) {
      setContent('');
      setColorIndex(0);
      setFontIndex(0);
      setShowEmojiPicker(false);
      setIsSubmitting(false);
      setTimeout(() => textareaRef.current?.focus(), 150);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleNextColor = () => {
    setColorIndex((prev) => (prev + 1) % STATUS_BACKGROUND_COLORS.length);
  };

  const handleNextFont = () => {
    setFontIndex((prev) => (prev + 1) % STATUS_FONTS.length);
  };

  const handleSubmit = async () => {
    const trimmed = content.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onSubmit(trimmed, currentColor, currentFont.id);
      onClose();
    } catch (err) {
      console.error('Failed to post status:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Dynamically scale text size based on character length
  const textSizeClass =
    content.length < 50
      ? 'text-3xl sm:text-4xl'
      : content.length < 150
        ? 'text-2xl sm:text-3xl'
        : 'text-xl sm:text-2xl';

  return (
    <div
      className="fixed inset-0 z-[220] flex flex-col justify-between select-none animate-in fade-in duration-200"
      style={{ backgroundColor: currentColor, transition: 'background-color 300ms ease' }}
    >
      {/* Top Action Bar */}
      <div className="flex items-center justify-between p-4 sm:p-6 text-white z-20">
        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-black/20 hover:bg-black/30 backdrop-blur-sm transition-colors active:scale-95"
          title="Discard"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* Emoji Toggle */}
          <button
            onClick={() => setShowEmojiPicker((prev) => !prev)}
            className="p-2.5 rounded-full bg-black/20 hover:bg-black/30 backdrop-blur-sm transition-colors active:scale-95"
            title="Emoji"
          >
            <Smile className="w-6 h-6" />
          </button>

          {/* Font Picker */}
          <button
            onClick={handleNextFont}
            className="px-3.5 py-2 rounded-full bg-black/20 hover:bg-black/30 backdrop-blur-sm transition-colors active:scale-95 flex items-center gap-1.5 text-sm font-semibold tracking-wide"
            title={`Font: ${currentFont.name}`}
          >
            <Type className="w-5 h-5" />
            <span className="hidden sm:inline">{currentFont.name}</span>
          </button>

          {/* Color Switcher */}
          <button
            onClick={handleNextColor}
            className="p-2.5 rounded-full bg-black/20 hover:bg-black/30 backdrop-blur-sm transition-colors active:scale-95"
            title="Change Background Color"
          >
            <Palette className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Main Composer Area */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 sm:px-12 max-w-2xl mx-auto w-full relative">
        <textarea
          ref={textareaRef}
          value={content}
          maxLength={700}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Type a status"
          className={`w-full bg-transparent text-white placeholder-white/60 text-center outline-none resize-none overflow-y-auto leading-relaxed ${textSizeClass}`}
          style={{
            fontFamily: currentFont.family,
            minHeight: '160px',
            maxHeight: '50vh',
            textShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              handleSubmit();
            }
          }}
        />

        {content.length > 500 && (
          <div className="text-xs text-white/75 mt-2 font-mono">
            {content.length}/700 characters
          </div>
        )}

        {/* Emoji Picker Popover */}
        {showEmojiPicker && (
          <div className="absolute z-50 bottom-4 sm:bottom-12">
            <div
              className="fixed inset-0 z-40"
              onClick={() => setShowEmojiPicker(false)}
            />
            <div className="relative z-50 shadow-2xl rounded-2xl overflow-hidden ring-1 ring-black/20">
              <EmojiPicker
                onEmojiClick={(emojiData) => {
                  setContent((prev) => prev + emojiData.emoji);
                  textareaRef.current?.focus();
                }}
                theme={theme === 'dark' ? EmojiTheme.DARK : EmojiTheme.LIGHT}
                lazyLoadEmojis={true}
                searchPlaceHolder="Search emoji..."
              />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Bar with WhatsApp Privacy Badge and Send Button */}
      <div className="p-4 sm:p-6 flex items-center justify-between text-white z-20 max-w-4xl mx-auto w-full">
        {/* End-to-end encryption / 24h expiration badge */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/25 backdrop-blur-sm text-xs font-medium text-white/90">
          <Lock className="w-3.5 h-3.5" />
          <span>Status (Contacts) • Disappears in 24 hours</span>
        </div>

        {/* Floating WhatsApp Send FAB */}
        <button
          onClick={handleSubmit}
          disabled={!content.trim() || isSubmitting}
          className="w-14 h-14 rounded-full bg-[#00a884] hover:bg-[#008f6f] disabled:bg-white/20 disabled:cursor-not-allowed text-white flex items-center justify-center shadow-xl active:scale-95 transition-all transform duration-150"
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
  );
};
