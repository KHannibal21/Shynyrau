import { DiaryEntry, ProgressEntry } from '@/types';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  GOAL: '@goal',
  PROGRESS: '@progress',
  DIARY_ENTRIES: '@diary_entries',
  FAVORITE_QUOTES: '@favorite_quotes',
  USER_GOALS: '@user_goals',
  SETTINGS: '@settings',
  STREAK_DAYS: '@streak_days',
  LAST_ACTIVE_DATE: '@last_active_date',
};

export const storage = {
  // Goal
  async saveGoal(goal: string): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.GOAL, goal);
    } catch (error) {
      console.error('Error saving goal:', error);
    }
  },

  async getGoal(): Promise<string> {
    try {
      const goal = await AsyncStorage.getItem(STORAGE_KEYS.GOAL);
      return goal || 'Шыңырау тереңдігін 100 метрге жеткізу';
    } catch (error) {
      console.error('Error getting goal:', error);
      return 'Шыңырау тереңдігін 100 метрге жеткізу';
    }
  },

  // Progress
  async saveProgress(progress: ProgressEntry[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
    } catch (error) {
      console.error('Error saving progress:', error);
    }
  },

  async getProgress(): Promise<ProgressEntry[]> {
    try {
      const progress = await AsyncStorage.getItem(STORAGE_KEYS.PROGRESS);
      if (progress) {
        const parsed = JSON.parse(progress);
        return parsed.map((entry: any) => ({
          ...entry,
          date: new Date(entry.date),
        }));
      }
    } catch (error) {
      console.error('Error getting progress:', error);
    }
    return [];
  },

  // Diary
  async saveDiaryEntries(entries: DiaryEntry[]): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.DIARY_ENTRIES, JSON.stringify(entries));
    } catch (error) {
      console.error('Error saving diary entries:', error);
    }
  },

  async getDiaryEntries(): Promise<DiaryEntry[]> {
    try {
      const entries = await AsyncStorage.getItem(STORAGE_KEYS.DIARY_ENTRIES);
      if (entries) {
        const parsed = JSON.parse(entries);
        return parsed.map((entry: any) => ({
          ...entry,
          date: new Date(entry.date),
        }));
      }
    } catch (error) {
      console.error('Error getting diary entries:', error);
    }
    return [];
  },

  // Streak
  async saveStreakDays(days: number): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.STREAK_DAYS, days.toString());
    } catch (error) {
      console.error('Error saving streak days:', error);
    }
  },

  async getStreakDays(): Promise<number> {
    try {
      const days = await AsyncStorage.getItem(STORAGE_KEYS.STREAK_DAYS);
      return days ? parseInt(days, 10) : 0;
    } catch (error) {
      console.error('Error getting streak days:', error);
      return 0;
    }
  },

  // Last active date
  async saveLastActiveDate(date: Date): Promise<void> {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_DATE, date.toISOString());
    } catch (error) {
      console.error('Error saving last active date:', error);
    }
  },

  async getLastActiveDate(): Promise<Date | null> {
    try {
      const dateStr = await AsyncStorage.getItem(STORAGE_KEYS.LAST_ACTIVE_DATE);
      return dateStr ? new Date(dateStr) : null;
    } catch (error) {
      console.error('Error getting last active date:', error);
      return null;
    }
  },
};