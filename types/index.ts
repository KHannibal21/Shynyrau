export interface ProgressEntry {
  id: string;
  date: Date;
  depth: number;
  note?: string;
  mood?: 'good' | 'neutral' | 'bad';
}

export interface DiaryEntry {
  id: string;
  date: Date;
  question: string;
  answer: string;
  mood?: 'good' | 'neutral' | 'bad';
  tags?: string[];
}

export interface Quote {
  id: string;
  text: string;
  source: string;
  author?: string;
  category: 'labor' | 'nature' | 'destiny' | 'human' | 'spiritual' | 'wisdom';
  isFavorite: boolean;
  color?: string;
  timesOpened: number;
}

export interface UserGoal {
  id: string;
  title: string;
  targetDepth: number;
  currentDepth: number;
  createdAt: Date;
  completed: boolean;
}

export interface AppSettings {
  notificationsEnabled: boolean;
  dailyReminderTime: string;
  theme: 'light' | 'dark' | 'auto';
  language: 'kk' | 'ru' | 'en';
  vibrationEnabled: boolean;
}