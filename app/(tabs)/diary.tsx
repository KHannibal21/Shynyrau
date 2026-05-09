import { AppStyles, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { DiaryEntry } from '@/types';
import { storage } from '@/utils/storage';
import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';

const { width } = Dimensions.get('window');

interface DailyQuestion {
  id: string;
  question: string;
  category: string;
  hint: string;
  icon: string;
  color: string;
}

interface MoodData {
  type: 'good' | 'neutral' | 'bad';
  label: string;
  icon: string;
  color: string;
  gradient: string[];
}

export default function DiaryScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Основные состояния
  const [currentEntry, setCurrentEntry] = useState<DiaryEntry>({
    id: '',
    date: new Date(),
    question: '',
    answer: '',
    mood: 'neutral',
    tags: [],
  });
  
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [characterCount, setCharacterCount] = useState(0);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showCalendar, setShowCalendar] = useState(false);
  const [showQuestionModal, setShowQuestionModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [showAllEntries, setShowAllEntries] = useState(false);
  
  // Анимации
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(30)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;
  const moodPulse = useRef(new Animated.Value(1)).current;
  
  // Настроения
  const moods: MoodData[] = [
    {
      type: 'good',
      label: 'Жақсы',
      icon: 'smile',
      color: '#4CAF50',
      gradient: ['#4CAF50', '#8BC34A'],
    },
    {
      type: 'neutral',
      label: 'Қалыпты',
      icon: 'meh',
      color: '#FF9800',
      gradient: ['#FF9800', '#FFB74D'],
    },
    {
      type: 'bad',
      label: 'Нашар',
      icon: 'frown',
      color: '#F44336',
      gradient: ['#F44336', '#EF5350'],
    },
  ];
  
  // Вопросы для размышления
  const dailyQuestions: DailyQuestion[] = [
    {
      id: '1',
      question: 'Бүгін жолыңда қандай кедергілер болды?',
      category: 'Кедергілер',
      hint: 'Сізді тоқтатқан нәрселер туралы ойланыңыз',
      icon: 'ban',
      color: '#FF6B6B',
    },
    {
      id: '2',
      question: 'Өз күшіңе шектен тыс сену қауіпті ме?',
      category: 'Өзін-өзі тану',
      hint: 'Сенім мен тәкаппарлық арасындағы шек',
      icon: 'balance-scale',
      color: '#4ECDC4',
    },
    {
      id: '3',
      question: 'Табиғатпен үйлесімді өмір сүру деген не?',
      category: 'Үйлесім',
      hint: 'Адам мен қоршаған орта қатынасы',
      icon: 'leaf',
      color: '#45B7D1',
    },
    {
      id: '4',
      question: 'Еңбек тек тіршілік көзі ғана ма?',
      category: 'Еңбек',
      hint: 'Еңбектің рухани мәні',
      icon: 'hammer',
      color: '#96CEB4',
    },
    {
      id: '5',
      question: 'Мақсатқа жету үшін қандай құндылықтарды сақтау керек?',
      category: 'Құндылықтар',
      hint: 'Жолда адаспау үшін нені сақтау керек',
      icon: 'gem',
      color: '#FFEAA7',
    },
    // НОВЫЕ ВОПРОСЫ на основе научной работы
    {
      id: '6',
      question: 'Еңбек арқылы адам өзін қалай тани алады?',
      category: 'Өзін-өзі тану',
      hint: 'Еңбектің өзін-өзі танудағы рөлі',
      icon: 'user-cog',
      color: '#A78BFA',
    },
    {
      id: '7',
      question: 'Тағдыр алдында адамның шегі қандай?',
      category: 'Тағдыр',
      hint: 'Адамның қолынан келетін мен келмейтін нәрселер',
      icon: 'fate',
      color: '#F472B6',
    },
    {
      id: '8',
      question: 'Тәкаппарлық пен сенім арасындағы шек қайда?',
      category: 'Мораль',
      hint: 'Денімділік пен тәкаппарлықты ажырату',
      icon: 'shield-alt',
      color: '#60A5FA',
    },
    {
      id: '9',
      question: 'Адам мүмкіндігінің шегі физикалық па, рухани па?',
      category: 'Шектер',
      hint: 'Шектердің физикалық және рухани түрлері',
      icon: 'brain',
      color: '#34D399',
    },
    {
      id: '10',
      question: 'Қиындықтар алдында төзімділік қалай дамиды?',
      category: 'Төзімділік',
      hint: 'Төзімділікті дамыту жолдары',
      icon: 'mountain',
      color: '#FBBF24',
    },
    {
      id: '11',
      question: 'Өз шектеріңді білу - бұл әлсіздік бе, күш бе?',
      category: 'Өзін-өзі тану',
      hint: 'Шектерді білудің құндылығы',
      icon: 'lightbulb',
      color: '#FB923C',
    },
    {
      id: '12',
      question: 'Табиғат заңдарына қарсы тұру қаншалықты дұрыс?',
      category: 'Табиғат',
      hint: 'Табиғатпен үйлесімді өмір сүру',
      icon: 'tree',
      color: '#10B981',
    },
    {
      id: '13',
      question: 'Өмірдегі мақсат пен рухани тыныштық арасындағы тепе-теңдік',
      category: 'Тепе-теңдік',
      hint: 'Мақсатқа жету мен ішкі тыныштық',
      icon: 'yin-yang',
      color: '#8B5CF6',
    },
    {
      id: '14',
      question: 'Қоғам адам мүмкіндіктерін қалай әсер етеді?',
      category: 'Қоғам',
      hint: 'Қоғамдық қысым мен еркіндік',
      icon: 'users',
      color: '#3B82F6',
    },
    {
      id: '15',
      question: 'Өмірдегі таңдауларды жасауда қандай факторлар маңызды?',
      category: 'Таңдау',
      hint: 'Дұрыс таңдау жасау критерийлері',
      icon: 'route',
      color: '#EF4444',
    },
    {
      id: '16',
      question: 'Рухани өсу үшін қандай кедергілерді жеңу керек?',
      category: 'Руханилық',
      hint: 'Рухани дамудың кедергілері',
      icon: 'spa',
      color: '#14B8A6',
    },
    {
      id: '17',
      question: 'Өз мүмкіндіктеріңді сынау қажет пе?',
      category: 'Сынақ',
      hint: 'Мүмкіндіктерді сынаудың маңызы',
      icon: 'flask',
      color: '#6366F1',
    },
    {
      id: '18',
      question: 'Табыс пен бақыт арасындағы байланыс',
      category: 'Бақыт',
      hint: 'Материалдық табыс пен ішкі бақыт',
      icon: 'medal',
      color: '#F59E0B',
    },
    {
      id: '19',
      question: 'Өткен тәжірибелер болашақ шешімдерге қалай әсер етеді?',
      category: 'Тәжірибе',
      hint: 'Өткеннен сабақ алу',
      icon: 'history',
      color: '#6B7280',
    },
    {
      id: '20',
      question: 'Өз армандарыңды іске асыруда қандай қауіптер бар?',
      category: 'Арман',
      hint: 'Арманға жету жолындағы қауіптер',
      icon: 'star',
      color: '#EC4899',
    },
  ];
  
  // Теги для записей
  const availableTags = [
    'төзімділік', 'асығу', 'сенім', 'тепе-теңдік', 'табиғат', 
    'үйлесім', 'еңбек', 'мағына', 'құндылық', 'шектер', 
    'көмек', 'рефлексия', 'жоспар', 'мақсат', 'тәжірибе',
    // Новые теги на основе повести
    'шыңырау', 'енсеп', 'тағдыр', 'рух', 'мораль',
    'тәкаппарлық', 'жауапкершілік', 'тәуекел', 'шектеу',
    'мүмкіндік', 'философия', 'күрес', 'табиғат заңы'
  ];
  
  // Загрузка данных
  useEffect(() => {
    loadDiaryEntries();
    
    // Анимации при загрузке
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slideUpAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  
  // Анимация пульсации для выбранного настроения
  useEffect(() => {
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(moodPulse, {
          toValue: 1.1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(moodPulse, {
          toValue: 1,
          duration: 1000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    pulseAnimation.start();
    
    return () => {
      pulseAnimation.stop();
    };
  }, [currentEntry.mood]);
  
  // Загрузка записей из хранилища
  const loadDiaryEntries = async () => {
    try {
      setIsLoading(true);
      const entries = await storage.getDiaryEntries();
      setDiaryEntries(entries || []);
      
      // Установка сегодняшнего вопроса если нет записи на сегодня
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const hasEntryToday = entries?.some(entry => {
        const entryDate = new Date(entry.date);
        entryDate.setHours(0, 0, 0, 0);
        return entryDate.getTime() === today.getTime();
      });
      
      if (!hasEntryToday || entries?.length === 0) {
        const randomQuestion = getRandomQuestion();
        setCurrentEntry({
          id: Date.now().toString(),
          date: today,
          question: randomQuestion.question,
          answer: '',
          mood: 'neutral',
          tags: [],
        });
      }
    } catch (error) {
      console.error('Error loading diary entries:', error);
      Alert.alert('Қате', 'Журнал жүктелмеді');
    } finally {
      setIsLoading(false);
    }
  };
  
  // Получение случайного вопроса
  const getRandomQuestion = (): DailyQuestion => {
    const randomIndex = Math.floor(Math.random() * dailyQuestions.length);
    return dailyQuestions[randomIndex];
  };
  
  // Фильтрация записей по поиску
  const getFilteredEntries = () => {
    if (!searchQuery.trim()) return diaryEntries;
    
    const query = searchQuery.toLowerCase();
    return diaryEntries.filter(entry =>
      entry.question.toLowerCase().includes(query) ||
      entry.answer.toLowerCase().includes(query) ||
      entry.tags?.some(tag => tag.toLowerCase().includes(query))
    );
  };
  
  // Получение записей за выбранную дату
  const getEntriesForDate = (date: Date) => {
    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    
    return diaryEntries.filter(entry => {
      const entryDate = new Date(entry.date);
      entryDate.setHours(0, 0, 0, 0);
      return entryDate.getTime() === targetDate.getTime();
    });
  };
  
  // Обработчик изменения ответа
  const handleAnswerChange = (text: string) => {
    setCurrentEntry(prev => ({ ...prev, answer: text }));
    setCharacterCount(text.length);
  };
  
  // Выбор настроения
  const handleMoodSelect = (moodType: 'good' | 'neutral' | 'bad') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCurrentEntry(prev => ({ ...prev, mood: moodType }));
  };
  
  // Выбор тега
  const handleTagSelect = (tag: string) => {
    setCurrentEntry(prev => {
      const currentTags = prev.tags || [];
      if (currentTags.includes(tag)) {
        return {
          ...prev,
          tags: currentTags.filter(t => t !== tag),
        };
      } else {
        return {
          ...prev,
          tags: [...currentTags, tag],
        };
      }
    });
  };
  
  // Сохранение записи
  const handleSaveEntry = async () => {
    if (!currentEntry.answer.trim()) {
      Alert.alert('Ескерту', 'Жауапты толтырыңыз');
      return;
    }
    
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      
      const entryDate = new Date(currentEntry.date);
      entryDate.setHours(12, 0, 0, 0); // Устанавливаем полдень для единообразия
      
      const newEntry: DiaryEntry = {
        ...currentEntry,
        id: editingEntryId || Date.now().toString(),
        date: entryDate,
      };
      
      let updatedEntries: DiaryEntry[];
      
      if (editingEntryId) {
        // Редактирование существующей записи
        updatedEntries = diaryEntries.map(entry =>
          entry.id === editingEntryId ? newEntry : entry
        );
        setEditingEntryId(null);
      } else {
        // Добавление новой записи
        updatedEntries = [newEntry, ...diaryEntries];
      }
      
      setDiaryEntries(updatedEntries);
      await storage.saveDiaryEntries(updatedEntries);
      
      // Сброс формы
      const randomQuestion = getRandomQuestion();
      setCurrentEntry({
        id: Date.now().toString(),
        date: new Date(),
        question: randomQuestion.question,
        answer: '',
        mood: 'neutral',
        tags: [],
      });
      setCharacterCount(0);
      
      // Анимация кнопки
      Animated.sequence([
        Animated.timing(buttonScale, {
          toValue: 0.9,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(buttonScale, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
      
      Alert.alert('Сәтті!', 'Журналға жазба сақталды');
      
    } catch (error) {
      console.error('Error saving entry:', error);
      Alert.alert('Қате', 'Жазба сақталмады');
    }
  };
  
  // Редактирование записи
  const handleEditEntry = (entry: DiaryEntry) => {
    const entryWithProperDate = {
      ...entry,
      date: new Date(entry.date)
    };
    
    setCurrentEntry(entryWithProperDate);
    setEditingEntryId(entry.id);
    setCharacterCount(entry.answer.length);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  
  // Удаление записи
  const handleDeleteEntry = (entryId: string) => {
    Alert.alert(
      'Жазбаны жою',
      'Бұл жазбаны жойғыңыз келе ме?',
      [
        { text: 'Болдырмау', style: 'cancel' },
        {
          text: 'Жою',
          style: 'destructive',
          onPress: async () => {
            try {
              const updatedEntries = diaryEntries.filter(entry => entry.id !== entryId);
              setDiaryEntries(updatedEntries);
              await storage.saveDiaryEntries(updatedEntries);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              
              if (editingEntryId === entryId) {
                setEditingEntryId(null);
                const randomQuestion = getRandomQuestion();
                setCurrentEntry({
                  id: Date.now().toString(),
                  date: new Date(),
                  question: randomQuestion.question,
                  answer: '',
                  mood: 'neutral',
                  tags: [],
                });
                setCharacterCount(0);
              }
              
              Alert.alert('Жойылды', 'Жазба сәтті жойылды');
            } catch (error) {
              console.error('Error deleting entry:', error);
              Alert.alert('Қате', 'Жазбаны жою сәтсіз аяқталды');
            }
          },
        },
      ]
    );
  };
  
  // Копирование в буфер обмена
  const handleCopyToClipboard = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Көшірілді', 'Текст буферге көшірілді');
    } catch (error) {
      console.error('Error copying to clipboard:', error);
      Alert.alert('Қате', 'Текстті көшіру сәтсіз аяқталды');
    }
  };
  
  // Форматирование даты
  const formatDate = (date: Date | string): string => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const targetDate = new Date(dateObj);
    targetDate.setHours(0, 0, 0, 0);
    
    if (targetDate.getTime() === today.getTime()) {
      return 'Бүгін';
    } else if (targetDate.getTime() === yesterday.getTime()) {
      return 'Кеше';
    } else {
      return targetDate.toLocaleDateString('kk-KZ', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  };
  
  // Получение статистики
  const getStatistics = () => {
    const totalEntries = diaryEntries.length;
    
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const entriesThisWeek = diaryEntries.filter(entry => {
      const entryDate = new Date(entry.date);
      return entryDate >= weekAgo;
    }).length;
    
    const moodCounts = {
      good: diaryEntries.filter(entry => entry.mood === 'good').length,
      neutral: diaryEntries.filter(entry => entry.mood === 'neutral').length,
      bad: diaryEntries.filter(entry => entry.mood === 'bad').length,
    };
    
    const avgAnswerLength = totalEntries > 0
      ? Math.round(diaryEntries.reduce((sum, entry) => sum + entry.answer.length, 0) / totalEntries)
      : 0;
    
    // Уникальные дни с записями
    const uniqueDays = new Set(
      diaryEntries.map(entry => {
        const date = new Date(entry.date);
        date.setHours(0, 0, 0, 0);
        return date.toISOString().split('T')[0];
      })
    ).size;
    
    return { 
      totalEntries, 
      entriesThisWeek, 
      moodCounts, 
      avgAnswerLength,
      uniqueDays 
    };
  };
  
  // Получение отформатированных дат для календаря
  const getMarkedDates = () => {
    const marked: any = {};
    
    diaryEntries.forEach(entry => {
      const dateStr = new Date(entry.date).toISOString().split('T')[0];
      const moodColor = moods.find(m => m.type === entry.mood)?.color || '#FF9800';
      
      if (marked[dateStr]) {
        marked[dateStr].dots = [...(marked[dateStr].dots || []), { color: moodColor }];
      } else {
        marked[dateStr] = {
          dots: [{ color: moodColor }],
          selected: true,
        };
      }
    });
    
    // Отмечаем выбранную дату
    const selectedDateStr = selectedDate.toISOString().split('T')[0];
    if (!marked[selectedDateStr]) {
      marked[selectedDateStr] = { selected: true, selectedColor: colors.primary };
    } else {
      marked[selectedDateStr] = {
        ...marked[selectedDateStr],
        selected: true,
        selectedColor: colors.primary,
      };
    }
    
    return marked;
  };
  
  // Обработчик выбора даты в календаре
  const handleDateSelect = (day: DateData) => {
    const selected = new Date(day.dateString);
    setSelectedDate(selected);
    
    const entriesForDate = getEntriesForDate(selected);
    
    if (entriesForDate.length > 0) {
      Alert.alert(
        `${formatDate(selected)}`,
        `Осы күнде ${entriesForDate.length} жазба бар`,
        [
          { text: 'OK', style: 'cancel' },
          { 
            text: 'Соңғысын көру', 
            onPress: () => {
              handleEditEntry(entriesForDate[0]);
              setShowCalendar(false);
            }
          }
        ]
      );
    } else {
      Alert.alert('Жазба жоқ', 'Осы күнде жазба жоқ');
    }
  };
  
  // Очистка формы
  const handleClearForm = () => {
    const randomQuestion = getRandomQuestion();
    setCurrentEntry({
      id: Date.now().toString(),
      date: new Date(),
      question: randomQuestion.question,
      answer: '',
      mood: 'neutral',
      tags: [],
    });
    setCharacterCount(0);
    setEditingEntryId(null);
  };
  
  const stats = getStatistics();
  const filteredEntries = getFilteredEntries();
  const selectedQuestion = dailyQuestions.find(q => q.question === currentEntry.question) || dailyQuestions[0];
  const displayedEntries = showAllEntries ? filteredEntries : filteredEntries.slice(0, 5);
  const markedDates = getMarkedDates();
  
  // Анимации
  const animatedButtonStyle = {
    transform: [{ scale: buttonScale }],
  };

  const moodPulseStyle = {
    transform: [{ scale: moodPulse }],
  };

  const containerStyle = {
    opacity: fadeAnim,
    transform: [{ translateY: slideUpAnim }],
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Журнал жүктелуде...
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      <Animated.View style={[containerStyle, { flex: 1 }]}>
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Статистика вверху */}
          <TouchableOpacity
            style={[styles.statsCard, { backgroundColor: colors.card }]}
            onPress={() => setShowStats(true)}
            activeOpacity={0.8}
          >
            <View style={styles.statsHeader}>
              <Ionicons name="stats-chart" size={24} color={colors.primary} />
              <Text style={[styles.statsTitle, { color: colors.text }]}>
                Журнал статистикасы
              </Text>
              <Ionicons name="chevron-forward" size={20} color={colors.secondary} />
            </View>
            
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {stats.totalEntries}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Жалпы жазба
                </Text>
              </View>
              
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {stats.entriesThisWeek}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Осы апта
                </Text>
              </View>
              
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {stats.avgAnswerLength}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Орташа сым
                </Text>
              </View>
            </View>
          </TouchableOpacity>
          
          {/* Поиск */}
          <View style={[styles.searchContainer, { backgroundColor: colors.card }]}>
            <Ionicons name="search" size={20} color={colors.secondary} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Жазбаларды іздеу..."
              placeholderTextColor={colors.secondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              returnKeyType="search"
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={20} color={colors.secondary} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity onPress={() => setShowCalendar(true)}>
                <Ionicons name="calendar" size={20} color={colors.secondary} />
              </TouchableOpacity>
            )}
          </View>
          
          {/* Текущая запись */}
          <View style={[styles.currentEntryCard, { backgroundColor: colors.card }]}>
            <View style={styles.entryHeader}>
              <TouchableOpacity
                style={styles.questionSelector}
                onPress={() => setShowQuestionModal(true)}
                activeOpacity={0.7}
              >
                <View style={[styles.questionIcon, { backgroundColor: selectedQuestion.color + '20' }]}>
                  <FontAwesome5 name={selectedQuestion.icon as any} size={16} color={selectedQuestion.color} />
                </View>
                <View style={styles.questionInfo}>
                  <Text style={[styles.questionCategory, { color: selectedQuestion.color }]}>
                    {selectedQuestion.category}
                  </Text>
                  <Text style={[styles.questionText, { color: colors.text }]} numberOfLines={2}>
                    {currentEntry.question}
                  </Text>
                </View>
                <Ionicons name="chevron-down" size={20} color={colors.secondary} />
              </TouchableOpacity>
              
              {editingEntryId && (
                <TouchableOpacity
                  style={[styles.cancelEditButton, { borderColor: colors.border }]}
                  onPress={handleClearForm}
                >
                  <Text style={[styles.cancelEditText, { color: colors.secondary }]}>
                    Болдырмау
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            
            {/* Выбор настроения */}
            <View style={styles.moodSection}>
              <Text style={[styles.moodTitle, { color: colors.text }]}>
                Бүгінгі көңіл-күйіңіз
              </Text>
              
              <View style={styles.moodButtons}>
                {moods.map((mood) => {
                  const isSelected = currentEntry.mood === mood.type;
                  return (
                    <TouchableOpacity
                      key={mood.type}
                      style={[
                        styles.moodButton,
                        {
                          borderColor: isSelected ? mood.color : colors.border,
                          backgroundColor: isSelected ? mood.color + '20' : colors.background,
                        },
                      ]}
                      onPress={() => handleMoodSelect(mood.type)}
                    >
                      {isSelected && (
                        <Animated.View 
                          style={[
                            styles.moodPulse, 
                            moodPulseStyle, 
                            { borderColor: mood.color }
                          ]} 
                        />
                      )}
                      <LinearGradient
                        colors={mood.gradient}
                        style={styles.moodGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <FontAwesome5 name={mood.icon as any} size={24} color="white" />
                      </LinearGradient>
                      <Text style={[
                        styles.moodLabel,
                        { color: isSelected ? mood.color : colors.secondary }
                      ]}>
                        {mood.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            
            {/* Поле для ответа */}
            <View style={styles.answerSection}>
              <View style={styles.answerHeader}>
                <Text style={[styles.answerTitle, { color: colors.text }]}>
                  Жауабыңыз
                </Text>
                <Text style={[styles.charCount, { 
                  color: characterCount > 0 ? colors.primary : colors.secondary 
                }]}>
                  {characterCount} таңба
                </Text>
              </View>
              
              <TextInput
                style={[
                  styles.answerInput,
                  {
                    backgroundColor: colors.background,
                    color: colors.text,
                    borderColor: colors.border,
                  }
                ]}
                placeholder="Бүгін туралы ойларыңызды осында жазыңыз..."
                placeholderTextColor={colors.tabIconDefault}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
                value={currentEntry.answer}
                onChangeText={handleAnswerChange}
                maxLength={2000}
              />
            </View>
            
            {/* Выбор тегов */}
            {currentEntry.tags && currentEntry.tags.length > 0 && (
              <View style={styles.selectedTags}>
                {currentEntry.tags.map((tag, index) => (
                  <View
                    key={index}
                    style={[styles.selectedTag, { backgroundColor: colors.primary + '20' }]}
                  >
                    <Text style={[styles.selectedTagText, { color: colors.primary }]}>
                      {tag}
                    </Text>
                    <TouchableOpacity onPress={() => handleTagSelect(tag)}>
                      <Ionicons name="close" size={14} color={colors.primary} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            
            <View style={styles.tagsSection}>
              <Text style={[styles.tagsTitle, { color: colors.text }]}>
                Тегтер (міндетті емес)
              </Text>
              
              <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                style={styles.tagsContainer}
                contentContainerStyle={styles.tagsContent}
              >
                {availableTags.map((tag) => {
                  const isSelected = currentEntry.tags?.includes(tag) || false;
                  return (
                    <TouchableOpacity
                      key={tag}
                      style={[
                        styles.tag,
                        {
                          backgroundColor: isSelected
                            ? colors.primary + '30'
                            : colors.background,
                          borderColor: isSelected
                            ? colors.primary
                            : colors.border,
                        }
                      ]}
                      onPress={() => handleTagSelect(tag)}
                    >
                      <Text style={[
                        styles.tagText,
                        {
                          color: isSelected
                            ? colors.primary
                            : colors.secondary,
                        }
                      ]}>
                        {tag}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
            
            {/* Кнопка сохранения */}
            <Animated.View style={animatedButtonStyle}>
              <TouchableOpacity
                style={[
                  styles.saveButton,
                  {
                    backgroundColor: currentEntry.answer.trim().length > 0
                      ? colors.primary
                      : colors.border,
                  }
                ]}
                onPress={handleSaveEntry}
                disabled={currentEntry.answer.trim().length === 0}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={
                    currentEntry.answer.trim().length > 0
                      ? [colors.primary, colors.primary + 'DD']
                      : [colors.border, colors.border]
                  }
                  style={styles.saveButtonGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Ionicons 
                    name={editingEntryId ? "refresh" : "save"} 
                    size={20} 
                    color="white" 
                  />
                  <Text style={styles.saveButtonText}>
                    {editingEntryId ? 'Жаңарту' : 'Сақтау'}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          </View>
          
          {/* История записей */}
          <View style={[styles.historyCard, { backgroundColor: colors.card }]}>
            <View style={styles.historyHeader}>
              <Text style={[styles.historyTitle, { color: colors.text }]}>
                {searchQuery ? 'Іздеу нәтижелері' : 'Соңғы жазбалар'}
                {searchQuery && ` (${filteredEntries.length})`}
              </Text>
              
              <View style={styles.historyActions}>
                <TouchableOpacity
                  style={[styles.historyActionButton, { borderColor: colors.border }]}
                  onPress={() => setShowCalendar(true)}
                >
                  <Ionicons name="calendar" size={16} color={colors.secondary} />
                </TouchableOpacity>
                
                {searchQuery && (
                  <TouchableOpacity
                    style={[styles.historyActionButton, { borderColor: colors.border }]}
                    onPress={() => setSearchQuery('')}
                  >
                    <Ionicons name="close" size={16} color={colors.secondary} />
                  </TouchableOpacity>
                )}
              </View>
            </View>
            
            {displayedEntries.length > 0 ? (
              <>
                <FlatList
                  data={displayedEntries}
                  scrollEnabled={false}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => {
                    const moodData = moods.find(m => m.type === item.mood) || moods[1];
                    const entryDate = formatDate(item.date);
                    
                    return (
                      <View style={[styles.historyItem, { borderBottomColor: colors.border }]}>
                        <View style={styles.historyItemHeader}>
                          <View style={styles.historyDateMood}>
                            <Text style={[styles.historyDate, { color: colors.text }]}>
                              {entryDate}
                            </Text>
                            <View style={[styles.historyMood, { backgroundColor: moodData.color + '20' }]}>
                              <FontAwesome5 
                                name={moodData.icon as any} 
                                size={12} 
                                color={moodData.color} 
                              />
                            </View>
                          </View>
                          
                          <View style={styles.historyActions}>
                            <TouchableOpacity
                              style={[styles.historyItemAction, { borderColor: colors.border }]}
                              onPress={() => handleEditEntry(item)}
                            >
                              <Ionicons name="create-outline" size={14} color={colors.secondary} />
                            </TouchableOpacity>
                            
                            <TouchableOpacity
                              style={[styles.historyItemAction, { borderColor: colors.border }]}
                              onPress={() => handleDeleteEntry(item.id)}
                            >
                              <Ionicons name="trash-outline" size={14} color="#F44336" />
                            </TouchableOpacity>
                          </View>
                        </View>
                        
                        <Text style={[styles.historyQuestion, { color: colors.text }]} numberOfLines={1}>
                          {item.question}
                        </Text>
                        
                        <Text
                          style={[styles.historyAnswer, { color: colors.secondary }]}
                          numberOfLines={2}
                        >
                          {item.answer}
                        </Text>
                        
                        {item.tags && item.tags.length > 0 && (
                          <View style={styles.historyTags}>
                            {item.tags.slice(0, 3).map((tag, index) => (
                              <View
                                key={index}
                                style={[styles.historyTag, { backgroundColor: colors.primary + '10' }]}
                              >
                                <Text style={[styles.historyTagText, { color: colors.primary }]}>
                                  {tag}
                                </Text>
                              </View>
                            ))}
                            {item.tags.length > 3 && (
                              <View style={[styles.historyTag, { backgroundColor: colors.secondary + '10' }]}>
                                <Text style={[styles.historyTagText, { color: colors.secondary }]}>
                                  +{item.tags.length - 3}
                                </Text>
                              </View>
                            )}
                          </View>
                        )}
                        
                        <TouchableOpacity
                          style={[styles.copyButton, { borderColor: colors.border }]}
                          onPress={() => handleCopyToClipboard(`${item.question}\n\n${item.answer}`)}
                        >
                          <Ionicons name="copy-outline" size={14} color={colors.secondary} />
                          <Text style={[styles.copyButtonText, { color: colors.secondary }]}>
                            Көшіру
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  }}
                />
                
                {filteredEntries.length > 5 && (
                  <TouchableOpacity
                    style={[styles.seeAllButton, { borderColor: colors.border }]}
                    onPress={() => setShowAllEntries(!showAllEntries)}
                  >
                    <Text style={[styles.seeAllText, { color: colors.primary }]}>
                      {showAllEntries 
                        ? 'Азырақ көрсету' 
                        : `Барлығын көру (${filteredEntries.length})`
                      }
                    </Text>
                    <Ionicons 
                      name={showAllEntries ? "chevron-up" : "chevron-down"} 
                      size={16} 
                      color={colors.primary} 
                    />
                  </TouchableOpacity>
                )}
              </>
            ) : (
              <View style={styles.emptyHistory}>
                <Ionicons name="document-text" size={48} color={colors.border} />
                <Text style={[styles.emptyHistoryText, { color: colors.secondary }]}>
                  {searchQuery ? 'Жазбалар табылмады' : 'Әлі жазба жоқ. Бірінші жазбаны бастаңыз!'}
                </Text>
              </View>
            )}
          </View>
          
          {/* Мотивационное сообщение */}
          {diaryEntries.length === 0 && (
            <View style={[styles.motivationCard, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name="bulb" size={24} color={colors.primary} />
              <View style={styles.motivationContent}>
                <Text style={[styles.motivationTitle, { color: colors.text }]}>
                  Журналды бастау кеңестері
                </Text>
                <Text style={[styles.motivationText, { color: colors.secondary }]}>
                  • Әр күн 5-10 минут бөліп, ойларыңызды жазыңыз{'\n'}
                  • Шынайы болыңыз, өзіңізді басқалар үшін жазып жатқан жоқсыз{'\n'}
                  • Көңіл-күйіңізді жазбаңызға қосыңыз{'\n'}
                  • Әр сұраққа тереңірек ойланыңыз
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      </Animated.View>
      
      {/* Модальное окно выбора вопроса */}
      <Modal
        visible={showQuestionModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowQuestionModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Сұрақты таңдау
              </Text>
              <TouchableOpacity onPress={() => setShowQuestionModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={dailyQuestions}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.questionOption,
                    {
                      backgroundColor: currentEntry.question === item.question
                        ? item.color + '20'
                        : colors.background,
                      borderLeftColor: currentEntry.question === item.question
                        ? item.color
                        : 'transparent',
                      borderLeftWidth: 4,
                    }
                  ]}
                  onPress={() => {
                    setCurrentEntry(prev => ({ ...prev, question: item.question }));
                    setShowQuestionModal(false);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={styles.questionOptionHeader}>
                    <View style={[styles.questionOptionIcon, { backgroundColor: item.color + '20' }]}>
                      <FontAwesome5 name={item.icon as any} size={16} color={item.color} />
                    </View>
                    <Text style={[styles.questionOptionText, { color: colors.text }]}>
                      {item.question}
                    </Text>
                  </View>
                  
                  <View style={styles.questionOptionFooter}>
                    <View style={[styles.questionOptionCategory, { backgroundColor: item.color + '10' }]}>
                      <Text style={[styles.questionOptionCategoryText, { color: item.color }]}>
                        {item.category}
                      </Text>
                    </View>
                    
                    <Text style={[styles.questionOptionHint, { color: colors.secondary }]}>
                      {item.hint}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.modalList}
            />
            
            <TouchableOpacity
              style={[styles.randomButton, { backgroundColor: colors.primary }]}
              onPress={() => {
                const randomQuestion = getRandomQuestion();
                setCurrentEntry(prev => ({ ...prev, question: randomQuestion.question }));
                setShowQuestionModal(false);
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }}
            >
              <Ionicons name="shuffle" size={20} color="white" />
              <Text style={styles.randomButtonText}>
                Кездейсоқ сұрақ
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      
      {/* Модальное окно календаря */}
      <Modal
        visible={showCalendar}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCalendar(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, maxHeight: '60%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Күнтізбе
              </Text>
              <TouchableOpacity onPress={() => setShowCalendar(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <Calendar
              current={selectedDate.toISOString().split('T')[0]}
              theme={{
                backgroundColor: colors.card,
                calendarBackground: colors.card,
                textSectionTitleColor: colors.secondary,
                selectedDayBackgroundColor: colors.primary,
                selectedDayTextColor: '#ffffff',
                todayTextColor: colors.primary,
                dayTextColor: colors.text,
                textDisabledColor: colors.border,
                monthTextColor: colors.text,
                arrowColor: colors.primary,
                dotColor: colors.primary,
                selectedDotColor: '#ffffff',
              }}
              markedDates={markedDates}
              markingType={'multi-dot'}
              onDayPress={handleDateSelect}
            />
          </View>
        </View>
      </Modal>
      
      {/* Модальное окно статистики */}
      <Modal
        visible={showStats}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowStats(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, maxHeight: '70%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Толық статистика
              </Text>
              <TouchableOpacity onPress={() => setShowStats(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.statsModalContent} showsVerticalScrollIndicator={false}>
              <View style={styles.statRow}>
                <View style={styles.statItemLarge}>
                  <Text style={[styles.statNumberLarge, { color: colors.primary }]}>
                    {stats.totalEntries}
                  </Text>
                  <Text style={[styles.statLabelLarge, { color: colors.secondary }]}>
                    Жалпы жазбалар
                  </Text>
                </View>
                
                <View style={styles.statItemLarge}>
                  <Text style={[styles.statNumberLarge, { color: colors.primary }]}>
                    {stats.entriesThisWeek}
                  </Text>
                  <Text style={[styles.statLabelLarge, { color: colors.secondary }]}>
                    Осы апта
                  </Text>
                </View>
              </View>
              
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              
              <Text style={[styles.statsSectionTitle, { color: colors.text }]}>
                Көңіл-күй бойынша
              </Text>
              
              <View style={styles.moodStats}>
                {moods.map((mood) => {
                  const count = stats.moodCounts[mood.type];
                  const percentage = stats.totalEntries > 0 
                    ? Math.round((count / stats.totalEntries) * 100) 
                    : 0;
                  
                  return (
                    <View key={mood.type} style={styles.moodStatItem}>
                      <LinearGradient
                        colors={mood.gradient}
                        style={styles.moodStatIcon}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                      >
                        <FontAwesome5 name={mood.icon as any} size={20} color="white" />
                      </LinearGradient>
                      
                      <View style={styles.moodStatInfo}>
                        <Text style={[styles.moodStatLabel, { color: colors.text }]}>
                          {mood.label}
                        </Text>
                        <Text style={[styles.moodStatCount, { color: mood.color }]}>
                          {count} ({percentage}%)
                        </Text>
                      </View>
                      
                      <View style={[styles.moodStatBar, { backgroundColor: colors.border }]}>
                        <View 
                          style={[
                            styles.moodStatBarFill, 
                            { 
                              width: `${percentage}%`,
                              backgroundColor: mood.color,
                            }
                          ]} 
                        />
                      </View>
                    </View>
                  );
                })}
              </View>
              
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              
              <View style={styles.additionalStats}>
                <Text style={[styles.statsSectionTitle, { color: colors.text }]}>
                  Қосымша статистика
                </Text>
                
                <View style={styles.additionalStat}>
                  <Ionicons name="text" size={24} color={colors.primary} />
                  <View style={styles.additionalStatInfo}>
                    <Text style={[styles.additionalStatLabel, { color: colors.text }]}>
                      Орташа жауап ұзындығы
                    </Text>
                    <Text style={[styles.additionalStatValue, { color: colors.primary }]}>
                      {stats.avgAnswerLength} таңба
                    </Text>
                  </View>
                </View>
                
                <View style={styles.additionalStat}>
                  <Ionicons name="calendar" size={24} color={colors.primary} />
                  <View style={styles.additionalStatInfo}>
                    <Text style={[styles.additionalStatLabel, { color: colors.text }]}>
                      Жазылған күндер
                    </Text>
                    <Text style={[styles.additionalStatValue, { color: colors.primary }]}>
                      {stats.uniqueDays} күн
                    </Text>
                  </View>
                </View>
                
                <View style={styles.additionalStat}>
                  <Ionicons name="trending-up" size={24} color={colors.primary} />
                  <View style={styles.additionalStatInfo}>
                    <Text style={[styles.additionalStatLabel, { color: colors.text }]}>
                      Күнделікті орташа
                    </Text>
                    <Text style={[styles.additionalStatValue, { color: colors.primary }]}>
                      {stats.uniqueDays > 0 ? (stats.totalEntries / stats.uniqueDays).toFixed(1) : 0} жазба
                    </Text>
                  </View>
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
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
  statsCard: {
    ...AppStyles.card,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '600',
    flex: 1,
    marginLeft: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  statItem: {
    alignItems: 'center',
    paddingVertical: 8,
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 40,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    padding: 0,
  },
  currentEntryCard: {
    ...AppStyles.card,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  questionSelector: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  questionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionInfo: {
    flex: 1,
  },
  questionCategory: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  questionText: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 20,
  },
  cancelEditButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginLeft: 12,
  },
  cancelEditText: {
    fontSize: 12,
    fontWeight: '500',
  },
  moodSection: {
    marginBottom: 20,
  },
  moodTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  moodButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  moodButton: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 2,
    width: (width - 80) / 3,
    position: 'relative',
  },
  moodPulse: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 18,
    borderWidth: 2,
  },
  moodGradient: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  moodLabel: {
    fontSize: 14,
    fontWeight: '500',
  },
  answerSection: {
    marginBottom: 20,
  },
  answerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  answerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  charCount: {
    fontSize: 14,
  },
  answerInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    minHeight: 150,
    textAlignVertical: 'top',
  },
  selectedTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  selectedTagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  tagsSection: {
    marginBottom: 20,
  },
  tagsTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  tagsContainer: {
    maxHeight: 40,
  },
  tagsContent: {
    paddingRight: 20,
  },
  tag: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  saveButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  saveButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  historyCard: {
    ...AppStyles.card,
    marginHorizontal: 20,
    marginBottom: 30,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
  },
  historyActions: {
    flexDirection: 'row',
    gap: 8,
  },
  historyActionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyItem: {
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  historyDateMood: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '500',
  },
  historyMood: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyItemAction: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  historyQuestion: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 8,
    lineHeight: 20,
  },
  historyAnswer: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  historyTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  historyTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  historyTagText: {
    fontSize: 10,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  copyButtonText: {
    fontSize: 12,
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyHistoryText: {
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 16,
    gap: 8,
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  motivationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginHorizontal: 20,
    marginBottom: 30,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  motivationContent: {
    flex: 1,
  },
  motivationTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  motivationText: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: Platform.OS === 'ios' ? 40 : 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalList: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  questionOption: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    marginTop: 8,
  },
  questionOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  questionOptionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionOptionText: {
    fontSize: 16,
    lineHeight: 22,
    flex: 1,
  },
  questionOptionFooter: {
    gap: 4,
  },
  questionOptionCategory: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  questionOptionCategoryText: {
    fontSize: 12,
    fontWeight: '500',
  },
  questionOptionHint: {
    fontSize: 12,
    lineHeight: 16,
  },
  randomButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  randomButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  statsModalContent: {
    paddingHorizontal: 20,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 20,
  },
  statItemLarge: {
    alignItems: 'center',
  },
  statNumberLarge: {
    fontSize: 36,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  statLabelLarge: {
    fontSize: 14,
  },
  divider: {
    height: 1,
    marginVertical: 20,
  },
  statsSectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  moodStats: {
    gap: 12,
  },
  moodStatItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  moodStatIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moodStatInfo: {
    flex: 1,
  },
  moodStatLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  moodStatCount: {
    fontSize: 12,
    fontWeight: '600',
  },
  moodStatBar: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  moodStatBarFill: {
    height: '100%',
    borderRadius: 2,
  },
  additionalStats: {
    gap: 16,
    marginBottom: 20,
  },
  additionalStat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  additionalStatInfo: {
    flex: 1,
  },
  additionalStatLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  additionalStatValue: {
    fontSize: 16,
    fontWeight: '600',
  },
});