import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { storage } from '@/utils/storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';

const { width } = Dimensions.get('window');

interface StatsData {
  well: {
    totalDepth: number;
    streakDays: number;
    totalWorkDays: number;
    averageDailyDepth: number;
    maxDepthDay: number;
    currentLayer: string;
    waterQuality: string;
    depthHistory: number[];
  };
  diary: {
    totalEntries: number;
    entriesThisWeek: number;
    entriesThisMonth: number;
    averageAnswerLength: number;
    moodDistribution: {
      good: number;
      neutral: number;
      bad: number;
    };
    mostUsedTags: { tag: string; count: number }[];
    writingStreak: number;
    totalWords: number;
    longestAnswer: number;
  };
  overall: {
    totalActiveDays: number;
    consistencyRate: number;
    lastActiveDate: Date;
    achievementCount: number;
    totalTimeSpent: number;
    bestDay?: {
      date: string;
      activity: string;
    };
  };
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  unlocked: boolean;
  progress: number;
  total: number;
  unlockedDate?: Date;
}

interface Insight {
  id: string;
  text: string;
  icon: string;
  color: string;
  type: 'positive' | 'neutral' | 'suggestion';
}

export default function StatsScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Состояния
  const [stats, setStats] = useState<StatsData | null>(null);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'achievements' | 'insights'>('overview');
  const [selectedPeriod, setSelectedPeriod] = useState<'week' | 'month' | 'year'>('week');
  
  // Анимации
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const achievementAnim = useRef(new Animated.Value(0)).current;
  const chartAnim = useRef(new Animated.Value(0)).current;
  
  // Загрузка данных
  useEffect(() => {
    loadStats();
    
    // Анимации при загрузке
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  
  // Анимация графиков при смене вкладок
  useEffect(() => {
    Animated.timing(chartAnim, {
      toValue: 1,
      duration: 500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeTab]);
  
  // Функция загрузки статистики
  const loadStats = useCallback(async () => {
    try {
      setIsLoading(true);
      
      const [progressEntries, diaryEntries, streakDays] = await Promise.all([
        storage.getProgress(),
        storage.getDiaryEntries(),
        storage.getStreakDays(),
      ]);
      
      // Проверяем данные
      const safeProgressEntries = progressEntries || [];
      const safeDiaryEntries = diaryEntries || [];
      const safeStreakDays = streakDays || 0;
      
      // Статистика по колодцу
      const totalDepth = safeProgressEntries.reduce((sum, entry) => sum + (entry.depth || 0), 0);
      const totalWorkDays = safeProgressEntries.length;
      const averageDailyDepth = totalWorkDays > 0 ? totalDepth / totalWorkDays : 0;
      const maxDepthDay = totalWorkDays > 0 
        ? Math.max(...safeProgressEntries.map(entry => entry.depth || 0))
        : 0;
      
      // Определение текущего слоя
      const getCurrentLayer = (depth: number): string => {
        if (depth < 10) return 'Үстіңгі топырақ';
        if (depth < 25) return 'Сазды қабат';
        if (depth < 40) return 'Құмды қабат';
        if (depth < 60) return 'Тау жынысы';
        if (depth < 80) return 'Сулы кеуекті қабат';
        return 'Негізгі тау жынысы';
      };
      
      // Определение качества воды
      const getWaterQuality = (depth: number): string => {
        if (depth < 30) return 'Әлі жетілмеген';
        if (depth < 60) return 'Орташа сапа';
        if (depth < 80) return 'Жақсы сапа';
        return 'Тамаша сапа';
      };
      
      // История глубины (последние 7 дней)
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const depthHistory = Array(7).fill(0).map((_, i) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (6 - i));
        date.setHours(0, 0, 0, 0);
        
        const entry = safeProgressEntries.find(e => {
          const entryDate = new Date(e.date);
          entryDate.setHours(0, 0, 0, 0);
          return entryDate.getTime() === date.getTime();
        });
        
        return entry?.depth || 0;
      });
      
      // Статистика по дневнику
      const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
      
      const entriesThisWeek = safeDiaryEntries.filter(entry => {
        const entryDate = new Date(entry.date);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() >= weekAgo.getTime();
      }).length;
      
      const entriesThisMonth = safeDiaryEntries.filter(entry => {
        const entryDate = new Date(entry.date);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() >= monthAgo.getTime();
      }).length;
      
      const averageAnswerLength = safeDiaryEntries.length > 0
        ? Math.round(safeDiaryEntries.reduce((sum, entry) => sum + (entry.answer?.length || 0), 0) / safeDiaryEntries.length)
        : 0;
      
      const totalWords = safeDiaryEntries.reduce((sum, entry) => {
        return sum + (entry.answer?.split(/\s+/).filter(word => word.length > 0).length || 0);
      }, 0);
      
      const longestAnswer = safeDiaryEntries.length > 0
        ? Math.max(...safeDiaryEntries.map(entry => entry.answer?.length || 0))
        : 0;
      
      const moodDistribution = {
        good: safeDiaryEntries.filter(entry => entry.mood === 'good').length,
        neutral: safeDiaryEntries.filter(entry => entry.mood === 'neutral').length,
        bad: safeDiaryEntries.filter(entry => entry.mood === 'bad').length,
      };
      
      // Подсчет тегов
      const tagCounts: Record<string, number> = {};
      safeDiaryEntries.forEach(entry => {
        entry.tags?.forEach(tag => {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        });
      });
      
      const mostUsedTags = Object.entries(tagCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([tag, count]) => ({ tag, count }));
      
      // Определение серии дней письма
      let writingStreak = 0;
      const sortedEntries = [...safeDiaryEntries].sort((a, b) => b.date.getTime() - a.date.getTime());
      let currentDate = new Date();
      currentDate.setHours(0, 0, 0, 0);
      
      for (let i = 0; i < sortedEntries.length; i++) {
        const entryDate = new Date(sortedEntries[i].date);
        entryDate.setHours(0, 0, 0, 0);
        const targetDate = new Date(currentDate);
        targetDate.setDate(targetDate.getDate() - i);
        targetDate.setHours(0, 0, 0, 0);
        
        if (entryDate.getTime() === targetDate.getTime()) {
          writingStreak++;
        } else {
          break;
        }
      }
      
      // Общая статистика
      const allDates = [
        ...safeProgressEntries.map(e => {
          const d = new Date(e.date);
          d.setHours(0, 0, 0, 0);
          return d;
        }),
        ...safeDiaryEntries.map(e => {
          const d = new Date(e.date);
          d.setHours(0, 0, 0, 0);
          return d;
        }),
      ];
      
      const uniqueDates = new Set(allDates.map(date => date.toISOString()));
      const totalActiveDays = uniqueDates.size;
      
      const firstEntryDate = allDates.length > 0
        ? new Date(Math.min(...allDates.map(d => d.getTime())))
        : today;
      
      const totalDays = Math.max(1, Math.ceil((today.getTime() - firstEntryDate.getTime()) / (1000 * 60 * 60 * 24)));
      const consistencyRate = Math.round((totalActiveDays / totalDays) * 100);
      
      // Находим лучший день
      let bestDay = undefined;
      if (safeProgressEntries.length > 0) {
        const maxDepthEntry = safeProgressEntries.reduce((max, entry) => 
          (entry.depth || 0) > (max.depth || 0) ? entry : max
        );
        
        if (maxDepthEntry.depth && maxDepthEntry.depth > 5) {
          bestDay = {
            date: new Date(maxDepthEntry.date).toLocaleDateString('kk-KZ'),
            activity: `+${maxDepthEntry.depth} метр тереңдетті`,
          };
        }
      }
      
      const statsData: StatsData = {
        well: {
          totalDepth,
          streakDays: safeStreakDays,
          totalWorkDays,
          averageDailyDepth: parseFloat(averageDailyDepth.toFixed(1)),
          maxDepthDay,
          currentLayer: getCurrentLayer(totalDepth),
          waterQuality: getWaterQuality(totalDepth),
          depthHistory,
        },
        diary: {
          totalEntries: safeDiaryEntries.length,
          entriesThisWeek,
          entriesThisMonth,
          averageAnswerLength,
          moodDistribution,
          mostUsedTags,
          writingStreak,
          totalWords,
          longestAnswer,
        },
        overall: {
          totalActiveDays,
          consistencyRate,
          lastActiveDate: today,
          achievementCount: 0,
          totalTimeSpent: totalActiveDays * 15, // предполагаем 15 минут в день
          bestDay,
        },
      };
      
      setStats(statsData);
      await loadAchievements(statsData);
      generateInsights(statsData);
      
    } catch (error) {
      console.error('Error loading stats:', error);
      Alert.alert('Қате', 'Статистика жүктелмеді');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);
  
  // Загрузка достижений
  const loadAchievements = useCallback(async (statsData: StatsData) => {
    const newAchievements: Achievement[] = [
      {
        id: '1',
        title: 'Бірінші қадам',
        description: 'Бірінші жұмысты орындау',
        icon: 'flag',
        color: '#4CAF50',
        unlocked: statsData.well.totalWorkDays > 0,
        progress: Math.min(statsData.well.totalWorkDays, 1),
        total: 1,
      },
      {
        id: '2',
        title: 'Төзімділік',
        description: '7 күн үздіксіз жұмыс',
        icon: 'flame',
        color: '#FF9800',
        unlocked: statsData.well.streakDays >= 7,
        progress: Math.min(statsData.well.streakDays, 7),
        total: 7,
      },
      {
        id: '3',
        title: 'Терең ойшыл',
        description: '100 метр тереңдікке жету',
        icon: 'water',
        color: '#2196F3',
        unlocked: statsData.well.totalDepth >= 100,
        progress: Math.min(statsData.well.totalDepth, 100),
        total: 100,
      },
      {
        id: '4',
        title: 'Жазбашы',
        description: '10 жазба жазу',
        icon: 'journal',
        color: '#9C27B0',
        unlocked: statsData.diary.totalEntries >= 10,
        progress: Math.min(statsData.diary.totalEntries, 10),
        total: 10,
      },
      {
        id: '5',
        title: 'Ойшыл',
        description: '500 сөз жазу',
        icon: 'pencil',
        color: '#FFC107',
        unlocked: statsData.diary.totalWords >= 500,
        progress: Math.min(statsData.diary.totalWords, 500),
        total: 500,
      },
      {
        id: '6',
        title: 'Асықпаушылық',
        description: '30 күн белсенділік',
        icon: 'calendar',
        color: '#795548',
        unlocked: statsData.overall.totalActiveDays >= 30,
        progress: Math.min(statsData.overall.totalActiveDays, 30),
        total: 30,
      },
      {
        id: '7',
        title: 'Мастер',
        description: 'Барлық қабаттарды өту',
        icon: 'layers',
        color: '#3F51B5',
        unlocked: statsData.well.totalDepth >= 100,
        progress: Math.min(statsData.well.totalDepth, 100),
        total: 100,
      },
      {
        id: '8',
        title: 'Бақытты күн',
        description: '10 рет жақсы көңіл-күй',
        icon: 'happy',
        color: '#E91E63',
        unlocked: statsData.diary.moodDistribution.good >= 10,
        progress: Math.min(statsData.diary.moodDistribution.good, 10),
        total: 10,
      },
      {
        id: '9',
        title: 'Терең ойлау',
        description: '500 таңба жауап жазу',
        icon: 'chatbubble',
        color: '#00BCD4',
        unlocked: statsData.diary.longestAnswer >= 500,
        progress: Math.min(statsData.diary.longestAnswer, 500),
        total: 500,
      },
      {
        id: '10',
        title: 'Тұрақтылық',
        description: '90% белсенділік көрсеткіші',
        icon: 'trending-up',
        color: '#8BC34A',
        unlocked: statsData.overall.consistencyRate >= 90,
        progress: Math.min(statsData.overall.consistencyRate, 90),
        total: 90,
      },
    ];
    
    const unlockedCount = newAchievements.filter(a => a.unlocked).length;
    
    // Анимация для новых разблокированных достижений
    if (unlockedCount > 0) {
      Animated.sequence([
        Animated.timing(achievementAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(achievementAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
    
    setAchievements(newAchievements);
    
    // Обновляем счетчик достижений в stats
    setStats(prev => prev ? {
      ...prev,
      overall: {
        ...prev.overall,
        achievementCount: unlockedCount,
      },
    } : null);
  }, []);
  
  // Генерация инсайтов
  const generateInsights = useCallback((statsData: StatsData) => {
    const newInsights: Insight[] = [];
    
    if (statsData.well.streakDays >= 3) {
      newInsights.push({
        id: 'streak',
        text: `🎯 Сіз ${statsData.well.streakDays} күн үздіксіз жұмыс істеп жатырсыз! Бұл тамаша төзімділік.`,
        icon: 'flame',
        color: '#FF9800',
        type: 'positive',
      });
    }
    
    if (statsData.diary.totalEntries >= 5) {
      newInsights.push({
        id: 'entries',
        text: `📖 Сіз ${statsData.diary.totalEntries} рет рефлексия жасадыңыз. Бұл өзін-өзі тануға жақсы қадам.`,
        icon: 'journal',
        color: '#9C27B0',
        type: 'positive',
      });
    }
    
    if (statsData.well.totalDepth >= 50) {
      newInsights.push({
        id: 'depth',
        text: `💧 Сіз ${statsData.well.totalDepth.toFixed(1)} метр тереңдікке жеттіңіз! Су сапасы: ${statsData.well.waterQuality}.`,
        icon: 'water',
        color: '#2196F3',
        type: 'positive',
      });
    }
    
    if (statsData.diary.averageAnswerLength >= 100) {
      newInsights.push({
        id: 'length',
        text: `✍️ Сіздің жауаптарыңыздың орташа ұзындығы ${statsData.diary.averageAnswerLength} таңба. Бұл терең ойлайтыныңызды көрсетеді.`,
        icon: 'chatbubble',
        color: '#00BCD4',
        type: 'positive',
      });
    }
    
    if (statsData.overall.consistencyRate >= 70) {
      newInsights.push({
        id: 'consistency',
        text: `📈 Сіздің белсенділік деңгейіңіз ${statsData.overall.consistencyRate}%. Тамаша үйлесім!`,
        icon: 'trending-up',
        color: '#4CAF50',
        type: 'positive',
      });
    }
    
    if (statsData.well.totalDepth < 20 && statsData.well.totalWorkDays > 0) {
      newInsights.push({
        id: 'beginner',
        text: `🌱 Сіз жолдың басындасыз. Әр кішкене қадам маңызды. Жалғастырыңыз!`,
        icon: 'leaf',
        color: '#8BC34A',
        type: 'suggestion',
      });
    }
    
    if (statsData.diary.mostUsedTags.length > 0) {
      const topTag = statsData.diary.mostUsedTags[0];
      newInsights.push({
        id: 'tag',
        text: `🏷️ Сіз көбінесе "${topTag.tag}" тегін қолданасыз.`,
        icon: 'pricetag',
        color: '#FF5722',
        type: 'neutral',
      });
    }
    
    if (statsData.overall.bestDay) {
      newInsights.push({
        id: 'bestday',
        text: `⭐ Ең жақсы күніңіз: ${statsData.overall.bestDay.date} (${statsData.overall.bestDay.activity})`,
        icon: 'star',
        color: '#FFC107',
        type: 'positive',
      });
    }
    
    setInsights(newInsights);
  }, []);
  
  // Поделиться статистикой
  const shareStats = async () => {
    if (!stats) return;
    
    try {
      const message = `🏆 Шыңырау - Менің статистикам:\n\n` +
        `• Жетістіктер: ${stats.overall.achievementCount}/10\n` +
        `• Тереңдік: ${stats.well.totalDepth.toFixed(1)}м\n` +
        `• Жазбалар: ${stats.diary.totalEntries}\n` +
        `• Үздіксіз күн: ${stats.well.streakDays}\n` +
        `• Белсенділік: ${stats.overall.consistencyRate}%\n` +
        `• Уақыт: ${formatTime(stats.overall.totalTimeSpent)}\n\n` +
        `#Шыңырау #ӨзінӨзіТабу #Статистика`;
      
      await Share.share({
        message,
        title: 'Менің Шыңырау статистикам',
      });
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Error sharing stats:', error);
    }
  };
  
  // Форматирование времени
  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${minutes} мин`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}сағ ${mins}мин` : `${hours}сағ`;
  };
  
  // Рендер круговой диаграммы для настроения
  const renderMoodPieChart = () => {
    if (!stats) return null;
    
    const { good, neutral, bad } = stats.diary.moodDistribution;
    const total = good + neutral + bad;
    
    if (total === 0) {
      return (
        <View style={styles.emptyChart}>
          <Text style={[styles.emptyChartText, { color: colors.secondary }]}>
            Деректер жоқ
          </Text>
        </View>
      );
    }
    
    const colorsPie = ['#4CAF50', '#FF9800', '#F44336'];
    const data = [good, neutral, bad].filter(val => val > 0);
    const filteredColors = [good > 0 ? colorsPie[0] : '', neutral > 0 ? colorsPie[1] : '', bad > 0 ? colorsPie[2] : ''].filter(c => c);
    
    const radius = 80;
    const center = radius;
    let startAngle = 0;
    
    return (
      <Svg width={radius * 2} height={radius * 2}>
        <G transform={`translate(${center}, ${center})`}>
          {data.map((value, index) => {
            const percentage = value / total;
            const endAngle = startAngle + percentage * 2 * Math.PI;
            
            // Вычисляем точки для сектора
            const x1 = radius * Math.cos(startAngle);
            const y1 = radius * Math.sin(startAngle);
            const x2 = radius * Math.cos(endAngle);
            const y2 = radius * Math.sin(endAngle);
            
            const largeArcFlag = percentage > 0.5 ? 1 : 0;
            
            const path = `
              M 0 0
              L ${x1} ${y1}
              A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}
              Z
            `;
            
            const result = (
              <Path
                key={index}
                d={path}
                fill={filteredColors[index]}
                stroke="white"
                strokeWidth="2"
              />
            );
            
            startAngle = endAngle;
            return result;
          })}
          
          {/* Легенда */}
          {good > 0 && (
            <SvgText
              x={-60}
              y={-40}
              fill={colorsPie[0]}
              fontSize="12"
              fontWeight="bold"
            >
              Жақсы: {good} (${Math.round((good / total) * 100)}%)
            </SvgText>
          )}
          
          {neutral > 0 && (
            <SvgText
              x={-60}
              y={-20}
              fill={colorsPie[1]}
              fontSize="12"
              fontWeight="bold"
            >
              Қалыпты: {neutral} (${Math.round((neutral / total) * 100)}%)
            </SvgText>
          )}
          
          {bad > 0 && (
            <SvgText
              x={-60}
              y={0}
              fill={colorsPie[2]}
              fontSize="12"
              fontWeight="bold"
            >
              Нашар: {bad} (${Math.round((bad / total) * 100)}%)
            </SvgText>
          )}
        </G>
      </Svg>
    );
  };
  
  // Рендер прогресс-бара
  const renderProgressBar = (progress: number, total: number, color: string, showText = true) => {
    const percentage = total > 0 ? Math.min((progress / total) * 100, 100) : 0;
    
    return (
      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBarTrack, { backgroundColor: colors.border + '40' }]}>
          <View 
            style={[
              styles.progressBarFill, 
              { 
                width: `${percentage}%`,
                backgroundColor: color,
              }
            ]} 
          />
        </View>
        {showText && (
          <Text style={[styles.progressText, { color: colors.text }]}>
            {Math.round(percentage)}%
          </Text>
        )}
      </View>
    );
  };
  
  // Рендер графика истории глубины
  const renderDepthChart = () => {
    if (!stats) return null;
    
    const maxDepth = Math.max(...stats.well.depthHistory, 1);
    const chartHeight = 120;
    const barWidth = (width - 80) / 7;
    const dayNames = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сн', 'Жк'];
    
    return (
      <View style={styles.depthChart}>
        <View style={styles.chartBars}>
          {stats.well.depthHistory.map((depth, index) => {
            const percentage = (depth / maxDepth) * 100;
            const barHeight = (percentage / 100) * chartHeight;
            
            return (
              <View key={index} style={styles.chartBarContainer}>
                <View style={[styles.chartBarWrapper, { height: chartHeight }]}>
                  <View 
                    style={[
                      styles.chartBar, 
                      { 
                        height: barHeight,
                        backgroundColor: depth > 0 ? colors.primary : colors.border,
                      }
                    ]} 
                  />
                  {depth > 0 && (
                    <Text style={[styles.chartBarValue, { color: colors.text }]}>
                      {depth}м
                    </Text>
                  )}
                </View>
                <Text style={[styles.chartDay, { color: colors.secondary }]}>
                  {dayNames[index]}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    );
  };
  
  // Анимированные стили
  const animatedContainerStyle = {
    opacity: fadeAnim,
    transform: [
      { scale: scaleAnim },
      { translateY: slideAnim },
    ],
  };

  const animatedAchievementStyle = {
    transform: [{
      scale: achievementAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.1],
      }),
    }],
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Статистика жүктелуде...
        </Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={loadStats}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      <Animated.View style={[animatedContainerStyle, { flex: 1 }]}>
        {/* Заголовок и кнопка поделиться */}
        <View style={[styles.headerCard, { backgroundColor: colors.card }]}>
          <View style={styles.headerContent}>
            <View style={styles.headerTextContainer}>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                Сіздің статистикаңыз
              </Text>
              <Text style={[styles.headerSubtitle, { color: colors.secondary }]}>
                {stats?.overall.lastActiveDate.toLocaleDateString('kk-KZ', { 
                  day: 'numeric', 
                  month: 'long',
                  year: 'numeric' 
                })}
              </Text>
            </View>
            
            <TouchableOpacity
              style={[styles.shareButton, { backgroundColor: colors.primary + '20' }]}
              onPress={shareStats}
              activeOpacity={0.7}
            >
              <Ionicons name="share" size={20} color={colors.primary} />
            </TouchableOpacity>
          </View>
          
          {/* Общая статистика */}
          <View style={styles.overallStats}>
            <View style={styles.overallStatItem}>
              <View style={[styles.statIconContainer, { backgroundColor: colors.primary + '20' }]}>
                <Ionicons name="trophy" size={24} color={colors.primary} />
              </View>
              <Text style={[styles.statNumber, { color: colors.text }]}>
                {stats?.overall.achievementCount || 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Жетістік
              </Text>
            </View>
            
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            
            <View style={styles.overallStatItem}>
              <View style={[styles.statIconContainer, { backgroundColor: '#4CAF50' + '20' }]}>
                <Ionicons name="flame" size={24} color="#4CAF50" />
              </View>
              <Text style={[styles.statNumber, { color: colors.text }]}>
                {stats?.well.streakDays || 0}
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Үздіксіз күн
              </Text>
            </View>
            
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            
            <View style={styles.overallStatItem}>
              <View style={[styles.statIconContainer, { backgroundColor: '#2196F3' + '20' }]}>
                <Ionicons name="time" size={24} color="#2196F3" />
              </View>
              <Text style={[styles.statNumber, { color: colors.text }]}>
                {stats ? formatTime(stats.overall.totalTimeSpent) : '0 мин'}
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Уақыт
              </Text>
            </View>
            
            <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
            
            <View style={styles.overallStatItem}>
              <View style={[styles.statIconContainer, { backgroundColor: '#9C27B0' + '20' }]}>
                <Ionicons name="trending-up" size={24} color="#9C27B0" />
              </View>
              <Text style={[styles.statNumber, { color: colors.text }]}>
                {stats?.overall.consistencyRate || 0}%
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Белсенділік
              </Text>
            </View>
          </View>
        </View>
        
        {/* Период фильтрации */}
        <View style={[styles.periodContainer, { backgroundColor: colors.card }]}>
          {(['week', 'month', 'year'] as const).map((period) => (
            <TouchableOpacity
              key={period}
              style={[
                styles.periodButton,
                {
                  backgroundColor: selectedPeriod === period ? colors.primary : colors.background,
                },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSelectedPeriod(period);
              }}
            >
              <Text
                style={[
                  styles.periodButtonText,
                  {
                    color: selectedPeriod === period ? 'white' : colors.secondary,
                  },
                ]}
              >
                {period === 'week' ? 'Апта' : 
                 period === 'month' ? 'Ай' : 'Жыл'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        
        {/* Вкладки */}
        <View style={[styles.tabsContainer, { backgroundColor: colors.card }]}>
          {(['overview', 'achievements', 'insights'] as const).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[
                styles.tabButton,
                {
                  borderBottomColor: activeTab === tab ? colors.primary : 'transparent',
                },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setActiveTab(tab);
              }}
            >
              <Text
                style={[
                  styles.tabButtonText,
                  {
                    color: activeTab === tab ? colors.primary : colors.secondary,
                  },
                ]}
              >
                {tab === 'overview' ? 'Шолу' : 
                 tab === 'achievements' ? 'Жетістіктер' : 'Түсініктемелер'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        
        {/* Контент вкладок */}
        <View style={styles.tabContent}>
          {activeTab === 'overview' && stats && (
            <>
              {/* Статистика по колодцу */}
              <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleContainer}>
                    <View style={[styles.sectionIcon, { backgroundColor: colors.primary + '20' }]}>
                      <Ionicons name="water" size={20} color={colors.primary} />
                    </View>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      Шыңырау статистикасы
                    </Text>
                  </View>
                  
                  <View style={[styles.qualityBadge, { backgroundColor: colors.primary + '20' }]}>
                    <Text style={[styles.qualityText, { color: colors.primary }]}>
                      {stats.well.waterQuality}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.wellStatsGrid}>
                  <View style={[styles.wellStat, { borderRightColor: colors.border }]}>
                    <Text style={[styles.wellStatValue, { color: colors.text }]}>
                      {stats.well.totalDepth.toFixed(1)}м
                    </Text>
                    <Text style={[styles.wellStatLabel, { color: colors.secondary }]}>
                      Жалпы тереңдік
                    </Text>
                  </View>
                  
                  <View style={[styles.wellStat, { borderRightColor: colors.border }]}>
                    <Text style={[styles.wellStatValue, { color: colors.text }]}>
                      {stats.well.averageDailyDepth}м
                    </Text>
                    <Text style={[styles.wellStatLabel, { color: colors.secondary }]}>
                      Күнделік орташа
                    </Text>
                  </View>
                  
                  <View style={styles.wellStat}>
                    <Text style={[styles.wellStatValue, { color: colors.text }]}>
                      {stats.well.maxDepthDay}м
                    </Text>
                    <Text style={[styles.wellStatLabel, { color: colors.secondary }]}>
                      Рекорд
                    </Text>
                  </View>
                </View>
                
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                
                <View style={styles.layerInfo}>
                  <Text style={[styles.layerLabel, { color: colors.text }]}>
                    Ағымдағы қабат:
                  </Text>
                  <Text style={[styles.layerValue, { color: colors.primary }]}>
                    {stats.well.currentLayer}
                  </Text>
                </View>
                
                {/* График истории глубины */}
                <View style={styles.historyChart}>
                  <Text style={[styles.chartTitle, { color: colors.text }]}>
                    Соңғы 7 күндегі тереңдік
                  </Text>
                  {renderDepthChart()}
                </View>
              </View>
              
              {/* Статистика по дневнику */}
              <View style={[styles.sectionCard, { backgroundColor: colors.card }]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.sectionTitleContainer}>
                    <View style={[styles.sectionIcon, { backgroundColor: '#9C27B0' + '20' }]}>
                      <Ionicons name="journal" size={20} color="#9C27B0" />
                    </View>
                    <Text style={[styles.sectionTitle, { color: colors.text }]}>
                      Күнделік статистикасы
                    </Text>
                  </View>
                  
                  <View style={[styles.streakBadge, { backgroundColor: '#9C27B0' + '20' }]}>
                    <Ionicons name="flame" size={16} color="#9C27B0" />
                    <Text style={[styles.streakText, { color: '#9C27B0' }]}>
                      {stats.diary.writingStreak} күн
                    </Text>
                  </View>
                </View>
                
                <View style={styles.diaryStatsGrid}>
                  <View style={[styles.diaryStat, { borderRightColor: colors.border }]}>
                    <Text style={[styles.diaryStatValue, { color: colors.text }]}>
                      {stats.diary.totalEntries}
                    </Text>
                    <Text style={[styles.diaryStatLabel, { color: colors.secondary }]}>
                      Жалпы жазба
                    </Text>
                  </View>
                  
                  <View style={[styles.diaryStat, { borderRightColor: colors.border }]}>
                    <Text style={[styles.diaryStatValue, { color: colors.text }]}>
                      {stats.diary.entriesThisWeek}
                    </Text>
                    <Text style={[styles.diaryStatLabel, { color: colors.secondary }]}>
                      Осы апта
                    </Text>
                  </View>
                  
                  <View style={styles.diaryStat}>
                    <Text style={[styles.diaryStatValue, { color: colors.text }]}>
                      {stats.diary.totalWords}
                    </Text>
                    <Text style={[styles.diaryStatLabel, { color: colors.secondary }]}>
                      Сөздер
                    </Text>
                  </View>
                </View>
                
                <View style={[styles.divider, { backgroundColor: colors.border }]} />
                
                <Text style={[styles.chartTitle, { color: colors.text }]}>
                  Көңіл-күй таралуы
                </Text>
                
                <View style={styles.moodChartContainer}>
                  {renderMoodPieChart()}
                </View>
                
                {stats.diary.mostUsedTags.length > 0 && (
                  <>
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    
                    <Text style={[styles.chartTitle, { color: colors.text }]}>
                      Көп қолданылатын тегтер
                    </Text>
                    
                    <View style={styles.tagsContainer}>
                      {stats.diary.mostUsedTags.map((tagItem, index) => (
                        <View
                          key={tagItem.tag}
                          style={[
                            styles.tagItem,
                            { backgroundColor: colors.primary + (index % 2 === 0 ? '20' : '10') },
                          ]}
                        >
                          <Text style={[styles.tagText, { color: colors.primary }]}>
                            #{tagItem.tag}
                          </Text>
                          <View style={[styles.tagCountBadge, { backgroundColor: colors.primary }]}>
                            <Text style={styles.tagCount}>
                              {tagItem.count}
                            </Text>
                          </View>
                        </View>
                      ))}
                    </View>
                  </>
                )}
              </View>
            </>
          )}
          
          {activeTab === 'achievements' && (
            <View style={styles.tabContent}>
              <View style={[styles.achievementsCard, { backgroundColor: colors.card }]}>
                <View style={styles.achievementsHeader}>
                  <View>
                    <Text style={[styles.achievementsTitle, { color: colors.text }]}>
                      Жетістіктер
                    </Text>
                    <Text style={[styles.achievementsSubtitle, { color: colors.secondary }]}>
                      {stats?.overall.achievementCount || 0} / {achievements.length} ашылды
                    </Text>
                  </View>
                  
                  {renderProgressBar(
                    stats?.overall.achievementCount || 0,
                    achievements.length,
                    colors.primary,
                    false
                  )}
                </View>
                
                <View style={styles.achievementsGrid}>
                  {achievements.map((achievement) => (
                    <Animated.View 
                      key={achievement.id} 
                      style={[
                        styles.achievementItem,
                        achievement.unlocked ? animatedAchievementStyle : {},
                        { 
                          backgroundColor: achievement.unlocked 
                            ? achievement.color + '15' 
                            : colors.background,
                          borderColor: achievement.unlocked 
                            ? achievement.color 
                            : colors.border,
                        },
                      ]}
                    >
                      <View style={styles.achievementIconContainer}>
                        <View style={[
                          styles.achievementIconWrapper,
                          { backgroundColor: achievement.unlocked 
                            ? achievement.color + '30' 
                            : colors.border + '30'
                          }
                        ]}>
                          <Ionicons 
                            name={achievement.icon as any} 
                            size={28} 
                            color={achievement.unlocked ? achievement.color : colors.border}
                          />
                          
                          {achievement.unlocked && (
                            <View style={[styles.unlockedBadge, { backgroundColor: achievement.color }]}>
                              <Ionicons name="checkmark" size={12} color="white" />
                            </View>
                          )}
                        </View>
                      </View>
                      
                      <View style={styles.achievementContent}>
                        <Text style={[styles.achievementTitle, { 
                          color: achievement.unlocked ? colors.text : colors.secondary 
                        }]}>
                          {achievement.title}
                        </Text>
                        
                        <Text style={[styles.achievementDesc, { 
                          color: achievement.unlocked ? colors.secondary : colors.border 
                        }]}>
                          {achievement.description}
                        </Text>
                        
                        {renderProgressBar(achievement.progress, achievement.total, achievement.color)}
                      </View>
                    </Animated.View>
                  ))}
                </View>
              </View>
            </View>
          )}
          
          {activeTab === 'insights' && (
            <View style={styles.tabContent}>
              <View style={[styles.insightsCard, { backgroundColor: colors.card }]}>
                <View style={styles.insightsHeader}>
                  <View style={[styles.sectionIcon, { backgroundColor: colors.primary + '20' }]}>
                    <Ionicons name="bulb" size={20} color={colors.primary} />
                  </View>
                  <Text style={[styles.insightsTitle, { color: colors.text }]}>
                    Түсініктемелер
                  </Text>
                </View>
                
                {insights.length > 0 ? (
                  <>
                    <View style={styles.insightsList}>
                      {insights.map((insight) => (
                        <View 
                          key={insight.id} 
                          style={[
                            styles.insightItem, 
                            { 
                              borderLeftColor: insight.color,
                              backgroundColor: colors.background + '20',
                            }
                          ]}
                        >
                          <View style={styles.insightIcon}>
                            <Ionicons name={insight.icon as any} size={20} color={insight.color} />
                          </View>
                          <Text style={[styles.insightText, { color: colors.text }]}>
                            {insight.text}
                          </Text>
                        </View>
                      ))}
                    </View>
                    
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                    
                    <Text style={[styles.insightsTitle, { color: colors.text, marginTop: 20 }]}>
                      Кеңестер
                    </Text>
                    
                    <View style={styles.tipsList}>
                      <View style={styles.tipItem}>
                        <View style={[styles.tipIcon, { backgroundColor: colors.primary + '20' }]}>
                          <Ionicons name="water" size={16} color={colors.primary} />
                        </View>
                        <Text style={[styles.tipText, { color: colors.secondary }]}>
                          Күн сайын бірнеше метр тереңдеп отырыңыз
                        </Text>
                      </View>
                      
                      <View style={styles.tipItem}>
                        <View style={[styles.tipIcon, { backgroundColor: '#9C27B0' + '20' }]}>
                          <Ionicons name="journal" size={16} color="#9C27B0" />
                        </View>
                        <Text style={[styles.tipText, { color: colors.secondary }]}>
                          Күнделікте көңіл-күйіңізді де жазыңыз
                        </Text>
                      </View>
                      
                      <View style={styles.tipItem}>
                        <View style={[styles.tipIcon, { backgroundColor: '#FF9800' + '20' }]}>
                          <Ionicons name="bulb" size={16} color="#FF9800" />
                        </View>
                        <Text style={[styles.tipText, { color: colors.secondary }]}>
                          Әр күн жаңа цитатамен танысыңыз
                        </Text>
                      </View>
                      
                      <View style={styles.tipItem}>
                        <View style={[styles.tipIcon, { backgroundColor: '#4CAF50' + '20' }]}>
                          <Ionicons name="flame" size={16} color="#4CAF50" />
                        </View>
                        <Text style={[styles.tipText, { color: colors.secondary }]}>
                          Үздіксіздікті сақтауға тырысыңыз
                        </Text>
                      </View>
                    </View>
                  </>
                ) : (
                  <View style={styles.emptyInsights}>
                    <Ionicons name="analytics" size={48} color={colors.border} />
                    <Text style={[styles.emptyInsightsText, { color: colors.secondary }]}>
                      Әлі статистика жоқ
                    </Text>
                    <Text style={[styles.emptyInsightsSubtext, { color: colors.secondary }]}>
                      Бірнеше жұмыс жасап, статистиканы көріңіз
                    </Text>
                  </View>
                )}
              </View>
            </View>
          )}
        </View>
        
        {/* Кнопка обновления */}
        <TouchableOpacity
          style={[styles.refreshButton, { backgroundColor: colors.primary }]}
          onPress={loadStats}
          activeOpacity={0.8}
        >
          <LinearGradient
            colors={[colors.primary, colors.primary + 'DD']}
            style={styles.refreshButtonGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Ionicons name="refresh" size={20} color="white" />
            <Text style={styles.refreshButtonText}>
              Статистиканы жаңарту
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  headerCard: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
  },
  shareButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  overallStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  overallStatItem: {
    alignItems: 'center',
    flex: 1,
  },
  statIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
  },
  periodContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    padding: 4,
  },
  periodButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  periodButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  tabsContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabContent: {
    gap: 16,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sectionCard: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sectionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  qualityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  qualityText: {
    fontSize: 12,
    fontWeight: '600',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  streakText: {
    fontSize: 12,
    fontWeight: '600',
  },
  wellStatsGrid: {
    flexDirection: 'row',
  },
  wellStat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRightWidth: 1,
  },
  wellStatValue: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  wellStatLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  diaryStatsGrid: {
    flexDirection: 'row',
  },
  diaryStat: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRightWidth: 1,
  },
  diaryStatValue: {
    fontSize: 22,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  diaryStatLabel: {
    fontSize: 11,
    textAlign: 'center',
  },
  divider: {
    height: 1,
    marginVertical: 16,
  },
  layerInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  layerLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  layerValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  historyChart: {
    marginTop: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  depthChart: {
    height: 150,
  },
  chartBars: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
  },
  chartBarContainer: {
    alignItems: 'center',
    flex: 1,
  },
  chartBarWrapper: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginBottom: 8,
    position: 'relative',
  },
  chartBar: {
    width: 20,
    borderRadius: 10,
  },
  chartBarValue: {
    fontSize: 10,
    position: 'absolute',
    top: -20,
    fontWeight: '600',
  },
  chartDay: {
    fontSize: 12,
    fontWeight: '500',
  },
  moodChartContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  emptyChart: {
    height: 160,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyChartText: {
    fontSize: 14,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 8,
  },
  tagText: {
    fontSize: 13,
    fontWeight: '500',
  },
  tagCountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  tagCount: {
    fontSize: 10,
    color: 'white',
    fontWeight: '600',
  },
  achievementsCard: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  achievementsHeader: {
    marginBottom: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  achievementsTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  achievementsSubtitle: {
    fontSize: 14,
  },
  achievementsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  achievementItem: {
    width: (width - 72) / 2,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  achievementIconContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  achievementIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unlockedBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  achievementContent: {
    alignItems: 'center',
  },
  achievementTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 6,
    textAlign: 'center',
  },
  achievementDesc: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 16,
  },
  progressBarContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBarTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 11,
    fontWeight: '600',
    minWidth: 30,
    textAlign: 'right',
  },
  insightsCard: {
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  insightsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  insightsTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  insightsList: {
    gap: 16,
  },
  insightItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingLeft: 12,
    borderLeftWidth: 4,
    paddingVertical: 8,
    paddingRight: 8,
  },
  insightIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  insightText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  emptyInsights: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyInsightsText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyInsightsSubtext: {
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 20,
  },
  tipsList: {
    gap: 16,
    marginTop: 12,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  tipIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  refreshButton: {
    marginHorizontal: 20,
    marginBottom: 30,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  refreshButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});