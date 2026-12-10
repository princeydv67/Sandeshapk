export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  status?: string;
  lastSeen?: number;
  isOnline: boolean;
  presenceStatus?: 'online' | 'away' | 'offline';
  phoneNumber?: string;
  isBot?: boolean;
  privacySettings?: {
    lastSeen: string;
    profilePhoto: string;
    about: string;
    status: string;
    readReceipts: boolean;
  };
}

export interface Chat {
  id: string;
  participants: string[];
  admins?: string[];
  adminOnly?: boolean;
  inviteCode?: string;
  photoURL?: string;
  createdAt?: number;
  createdBy?: string;
  lastMessage?: string;
  lastMessageAt?: number;
  type: 'private' | 'group' | 'community';
  mutedBy?: string[];
  groupName?: string;
  description?: string;
  unreadCount?: Record<string, number>;
  lastSenderId?: string;
  typing?: string[];
  pinnedBy?: string[]; // IDs of users who pinned this chat
  favoriteBy?: string[]; // IDs of users who favorited this chat
  archivedBy?: string[]; // IDs of users who archived this chat
  disappearingDuration?: number; // Seconds for disappearing messages (0 = off)
}

export interface GroupInvite {
  inviteCode: string;
  chatId: string;
  groupName: string;
  description?: string;
  photoURL?: string;
  participantCount: number;
  createdBy: string;
  createdAt: number;
  active: boolean;
}

export interface Call {
  id: string;
  callerId: string;
  participants: string[]; // List of user IDs invited or actively in the call
  type: 'voice' | 'video';
  status: 'requesting' | 'ongoing' | 'ended' | 'rejected' | 'missed';
  createdAt: number;
  endedAt?: number;
  duration?: number; // In seconds
}

export interface CallSignal {
  id: string;
  from: string;
  to: string;
  signal: any;
  type: 'offer' | 'answer';
  timestamp: number;
}

export interface IceCandidate {
  id: string;
  uid: string;
  candidate: any;
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[];
}

export interface PollData {
  question: string;
  options: PollOption[];
}

export interface Message {
  id: string;
  senderId: string;
  text: string;
  timestamp: number;
  type: 'text' | 'image' | 'video' | 'audio' | 'file' | 'system';
  readBy: string[];
  mediaUrl?: string;
  fileName?: string;
  duration?: number;
  reactions?: Record<string, string[]>; // emoji -> [userIds]
  isDeleted?: boolean;
  starredBy?: string[]; // IDs of users who starred this message
  forwarded?: boolean;
  deletedFor?: string[]; // IDs of users who deleted this message for themselves
  isEdited?: boolean;
  updatedAt?: number;
  replyTo?: { id: string; text: string; senderId: string; senderName?: string; type: string; mediaUrl?: string };
  poll?: PollData;
  isPinned?: boolean;
}

export interface StatusPost {
  id: string;
  userId: string;
  content: string; // text or image url
  type: 'text' | 'image';
  caption?: string;
  backgroundColor?: string;
  fontStyle?: string;
  createdAt: number;
  expiresAt: number;
  viewers: string[];
  reactions?: Record<string, string[]>;
}

export interface Task {
  id: string;
  title: string;
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  createdAt: number;
  userId: string;
}
