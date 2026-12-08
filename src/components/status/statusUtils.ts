// Helper utilities for WhatsApp Status feature

export const STATUS_BACKGROUND_COLORS = [
  '#00a884', // WhatsApp Emerald
  '#795290', // Royal Violet
  '#b23b3b', // Crimson
  '#d97706', // Sunset Amber
  '#0284c7', // Ocean Blue
  '#1e293b', // Midnight Slate
  '#0d9488', // Deep Teal
  '#db2777', // Rose Pink
  '#4338ca', // Indigo
];

export const STATUS_FONTS = [
  { id: 'sans', name: 'Sans', family: 'ui-sans-serif, system-ui, -apple-system, sans-serif' },
  { id: 'serif', name: 'Serif', family: 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif' },
  { id: 'casual', name: 'Casual', family: '"Comic Sans MS", "Caveat", cursive, sans-serif' },
  { id: 'mono', name: 'Monospace', family: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'heavy', name: 'Bold', family: 'Impact, "Arial Black", sans-serif' },
];

/**
 * Resizes and compresses an image file on an HTML5 canvas to guarantee
 * fast loading, smooth performance, and adherence to Firestore document size limits.
 */
export async function compressStatusImage(
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.8,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(e.target?.result as string);
          return;
        }

        // Draw image smoothed
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Export as JPEG with chosen quality
        const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(compressedDataUrl);
      };
      img.onerror = (err) => reject(err);
      img.src = e.target?.result as string;
    };
    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });
}

/**
 * Human-friendly relative timestamp in WhatsApp style
 */
export function formatStatusTimestamp(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;

  if (diff < minute) {
    return 'Just now';
  }
  if (diff < hour) {
    const mins = Math.floor(diff / minute);
    return `${mins}m ago`;
  }

  const date = new Date(timestamp);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  if (isToday) {
    return `Today at ${timeStr}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    return `Yesterday at ${timeStr}`;
  }

  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${timeStr}`;
}
