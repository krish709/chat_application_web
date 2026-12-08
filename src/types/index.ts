
export interface User {
  _id: string;
  username: string;
  email: string;
  profileImage?: string | null;
  isOnline?: boolean;
  lastSeen?: string | null;
}

export interface Message {
  _id: string;
  chat: string;
  sender: User | string;
  content: string;
  createdAt: string;
}

export interface Chat {
  _id: string;
  chatName?: string;
  isGroupChat: boolean;
  members: User[];
  latestMessage?: Message;
}
