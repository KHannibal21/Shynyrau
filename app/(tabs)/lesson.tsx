import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Easing,
  FlatList,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const { width, height } = Dimensions.get('window');

interface Quote {
  id: string;
  text: string;
  source: string;
  author?: string;
  category: 'labor' | 'nature' | 'destiny' | 'human' | 'spiritual' | 'wisdom';
  isFavorite: boolean;
  color: string;
  timesOpened: number;
  lastOpened?: Date;
  explanation?: string;
  keywords?: string[];
}

interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  count: number;
}

interface UserProgress {
  totalQuotesOpened: number;
  favoriteQuotes: number;
  quotesByCategory: Record<string, number>;
  streakDays: number;
  lastOpenedDate: Date | null;
}

export default function LessonScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Основные состояния
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showCategoriesModal, setShowCategoriesModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [userProgress, setUserProgress] = useState<UserProgress>({
    totalQuotesOpened: 0,
    favoriteQuotes: 0,
    quotesByCategory: {},
    streakDays: 0,
    lastOpenedDate: null,
  });
  
  // Анимации
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const cardAnimations = useRef<Animated.Value[]>([]);
  const quoteSlideAnim = useRef(new Animated.Value(height)).current;
  const searchSlideAnim = useRef(new Animated.Value(-50)).current;
  
  // Константы
  const STORAGE_KEYS = {
    QUOTES: '@quotes',
    PROGRESS: '@quote_progress',
  };
  
  // Начальные цитаты
  const initialQuotes: Quote[] = [
    {
      id: '1',
      text: 'Еңбек - адамның басты қасиеті. Ол тек тіршілік көзі ғана емес, рухани болмыстың өлшемі.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'labor',
      isFavorite: false,
      color: '#2D9596',
      timesOpened: 0,
      explanation: 'Жазушы еңбекті тек материалдық игіліктер көзі ретінде емес, адамның рухани дамуының құралы ретінде сипаттайды.',
      keywords: ['еңбек', 'руханилық', 'қасиет'],
    },
    {
      id: '2',
      text: 'Адам өзінің мүмкіндігін сынамай, оның шегін біле алмайды.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'human',
      isFavorite: false,
      color: '#2196F3',
      timesOpened: 0,
      explanation: 'Өз мүмкіндіктерін сынау арқылы ғана адам өзінің нақты шегін біле алады.',
      keywords: ['мүмкіндік', 'шек', 'өзін-өзі тану'],
    },
    {
      id: '3',
      text: 'Табиғаттың заңдылығын түсінбей, оған қарсы келген адам өз шегінен асып кетеді.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'nature',
      isFavorite: false,
      color: '#4CAF50',
      timesOpened: 0,
      explanation: 'Табиғат заңдарын түсінбеу адамды қателіктерге әкеледі және оның мүмкіндіктерінен тыс іс-әрекет етуіне себеп болады.',
      keywords: ['табиғат', 'заңдылық', 'шектен асу'],
    },
    {
      id: '4',
      text: 'Тәкаппарлық - адамды құлататын ең үлкен кедергі. Ол көзді соқыр етеді.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'wisdom',
      isFavorite: false,
      color: '#795548',
      timesOpened: 0,
      explanation: 'Тәкаппарлық адамның шындықты көру қабілетін бұрмалап, оны қате шешімдерге әкеледі.',
      keywords: ['тәкаппарлық', 'көре алмау', 'қателік'],
    },
    {
      id: '5',
      text: 'Шыңырау - бұл тек құдық емес, адам өмірінің тереңдігін өлшейтін өлшем.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'spiritual',
      isFavorite: false,
      color: '#FF9800',
      timesOpened: 0,
      explanation: 'Шыңырау метафорасы арқылы жазушы адам өмірінің терең мәнін, мақсат пен мағынаны іздеуді білдіреді.',
      keywords: ['шыңырау', 'метафора', 'өмір', 'тереңдік'],
    },
    {
      id: '6',
      text: 'Әрбір тапсырма - бұл сынақ. Әрбір сынақ - бұл өсу мүмкіндігі.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'wisdom',
      isFavorite: false,
      color: '#795548',
      timesOpened: 0,
      explanation: 'Өмірдегі кез келген қиындықтарды өсу үшін қолдануға болады.',
      keywords: ['тапсырма', 'сынақ', 'өсу'],
    },
    {
      id: '7',
      text: 'Су табылғанша қазу - бұл сенім мәселесі. Көруге сенбей, тек сенуге ғана сену.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'spiritual',
      isFavorite: false,
      color: '#FF9800',
      timesOpened: 0,
      explanation: 'Кейбір нәрселерге көзбен көрмей-ақ сену керек - бұл сенімнің ең жоғары деңгейі.',
      keywords: ['сенім', 'сыйыну', 'тәуекел'],
    },
    {
      id: '8',
      text: 'Адам жалғыздықта өзін табады, бірақ жалғыздықта жоғалтады да.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'human',
      isFavorite: false,
      color: '#2196F3',
      timesOpened: 0,
      explanation: 'Жалғыздық адамға өзін-өзі тануға мүмкіндік береді, бірақ артық жалғыздық оны өзінен алыстатады.',
      keywords: ['жалғыздық', 'өзін-өзі тану', 'теңгерім'],
    },
    {
      id: '9',
      text: 'Тағдыр - біз қазып жатқан шыңырау. Оның тереңдігін біз ғана анықтаймыз.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'destiny',
      isFavorite: false,
      color: '#9C27B0',
      timesOpened: 0,
      explanation: 'Тағдыр - бұл біздің іс-әрекеттеріміз арқылы қалыптасатын жол.',
      keywords: ['тағдыр', 'таңдау', 'тереңдік'],
    },
    {
      id: '10',
      text: 'Еңбек еткен жерде, су пайда болады. Жан еңбек еткен жерде, мағына пайда болады.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'labor',
      isFavorite: false,
      color: '#2D9596',
      timesOpened: 0,
      explanation: 'Физикалық еңбек материалдық нәтиже әкелсе, рухани еңбек өмірдің мағынасын ашады.',
      keywords: ['еңбек', 'мағына', 'руханилық'],
    },
    {
      id: '11',
      text: 'Өз шегіңді білмейтін адам, өз күшін де білмейді.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'wisdom',
      isFavorite: false,
      color: '#795548',
      timesOpened: 0,
      explanation: 'Өз шектерін білу - бұл өз мүмкіндіктерін дұрыс бағалаудың бірінші қадамы.',
      keywords: ['шек', 'күш', 'өзін-өзі тану'],
    },
    {
      id: '12',
      text: 'Табиғат адамға емес, адам табиғатқа бейімделуі керек.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'nature',
      isFavorite: false,
      color: '#4CAF50',
      timesOpened: 0,
      explanation: 'Адам табиғатты бағындыруға емес, онымен үйлесімді өмір сүруге ұмтылуы керек.',
      keywords: ['табиғат', 'бейімделу', 'үйлесім'],
    },
    {
      id: '13',
      text: 'Күн сайын қазып, күн сайын тереңдей түсу - бұл өмірдің өзі.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'destiny',
      isFavorite: false,
      color: '#9C27B0',
      timesOpened: 0,
      explanation: 'Өмір - бұл үздіксіз үйрену, даму және өзін-өзі тану процесі.',
      keywords: ['күнделік еңбек', 'өсу', 'процесс'],
    },
    {
      id: '14',
      text: 'Әрбір қадам - бұл жаңа қабат. Әрбір қабат - бұл жаңа сыр.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'spiritual',
      isFavorite: false,
      color: '#FF9800',
      timesOpened: 0,
      explanation: 'Өмір бойы әр қадамда жаңа нәрселер үйренеміз, әр тәжірибе жаңа қабаттарды ашады.',
      keywords: ['қадам', 'қабат', 'тәжірибе'],
    },
    {
      id: '15',
      text: 'Төзімділік - бұл күштің емес, ақылдың белгісі.',
      source: 'Шыңырау',
      author: 'Әбіш Кекілбаев',
      category: 'wisdom',
      isFavorite: false,
      color: '#795548',
      timesOpened: 0,
      explanation: 'Шын төзімділік физикалық күштен емес, ақыл-ойдың күшінен келеді.',
      keywords: ['төзімділік', 'ақыл', 'даналық'],
    },
  ];
  
  // Инициализация анимаций карточек
  useEffect(() => {
    cardAnimations.current = initialQuotes.map(() => new Animated.Value(0));
  }, []);

  // Загрузка данных
  useEffect(() => {
    loadData();
    
    // Анимации при загрузке
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(searchSlideAnim, {
        toValue: 0,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  // Загрузка данных из AsyncStorage
  const loadData = async () => {
    try {
      setIsLoading(true);
      
      // Загрузка цитат
      const savedQuotes = await AsyncStorage.getItem(STORAGE_KEYS.QUOTES);
      let loadedQuotes: Quote[];
      
      if (savedQuotes) {
        loadedQuotes = JSON.parse(savedQuotes);
      } else {
        loadedQuotes = initialQuotes;
        await AsyncStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(loadedQuotes));
      }
      
      setQuotes(loadedQuotes);
      
      // Загрузка прогресса
      const savedProgress = await AsyncStorage.getItem(STORAGE_KEYS.PROGRESS);
      if (savedProgress) {
        const progress = JSON.parse(savedProgress);
        // Преобразование даты из строки
        if (progress.lastOpenedDate) {
          progress.lastOpenedDate = new Date(progress.lastOpenedDate);
        }
        setUserProgress(progress);
      } else {
        // Инициализация прогресса
        const initialProgress: UserProgress = {
          totalQuotesOpened: 0,
          favoriteQuotes: loadedQuotes.filter(q => q.isFavorite).length,
          quotesByCategory: {},
          streakDays: 0,
          lastOpenedDate: null,
        };
        
        // Инициализация счетчиков по категориям
        loadedQuotes.forEach(quote => {
          if (quote.timesOpened > 0) {
            initialProgress.quotesByCategory[quote.category] = 
              (initialProgress.quotesByCategory[quote.category] || 0) + quote.timesOpened;
          }
        });
        
        setUserProgress(initialProgress);
        await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(initialProgress));
      }
      
      // Обновление серии дней
      await updateStreak();
      
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Қате', 'Деректер жүктелмеді');
    } finally {
      setIsLoading(false);
      
      // Запуск анимаций карточек
      setTimeout(() => {
        cardAnimations.current.forEach((anim, index) => {
          Animated.timing(anim, {
            toValue: 1,
            duration: 400,
            delay: index * 50,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }).start();
        });
      }, 300);
    }
  };
  
  // Обновление серии дней
  const updateStreak = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const lastOpened = userProgress.lastOpenedDate ? new Date(userProgress.lastOpenedDate) : null;
      if (lastOpened) {
        lastOpened.setHours(0, 0, 0, 0);
        
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        const isSameDay = (date1: Date, date2: Date) =>
          date1.getDate() === date2.getDate() &&
          date1.getMonth() === date2.getMonth() &&
          date1.getFullYear() === date2.getFullYear();
        
        if (isSameDay(lastOpened, today)) {
          // Уже открывали сегодня
          return;
        } else if (isSameDay(lastOpened, yesterday)) {
          // Продолжение серии
          const newStreak = userProgress.streakDays + 1;
          const updatedProgress = {
            ...userProgress,
            streakDays: newStreak,
            lastOpenedDate: today,
          };
          setUserProgress(updatedProgress);
          await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(updatedProgress));
        } else {
          // Серия прервана
          const updatedProgress = {
            ...userProgress,
            streakDays: 1,
            lastOpenedDate: today,
          };
          setUserProgress(updatedProgress);
          await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(updatedProgress));
        }
      } else {
        // Первое открытие
        const updatedProgress = {
          ...userProgress,
          streakDays: 1,
          lastOpenedDate: today,
        };
        setUserProgress(updatedProgress);
        await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(updatedProgress));
      }
    } catch (error) {
      console.error('Error updating streak:', error);
    }
  };
  
  // Мемоизированные вычисления
  const quoteOfTheDay = useMemo(() => {
    if (quotes.length === 0) return null;
    const dayOfMonth = new Date().getDate();
    const index = (dayOfMonth - 1) % quotes.length;
    return quotes[index];
  }, [quotes]);
  
  const categories = useMemo(() => {
    const cats: Category[] = [
      { 
        id: 'all', 
        name: 'Барлығы', 
        icon: 'apps', 
        color: colors.primary, 
        count: quotes.length 
      },
      { 
        id: 'favorites', 
        name: 'Таңдалған', 
        icon: 'heart', 
        color: colors.accent, 
        count: quotes.filter(q => q.isFavorite).length 
      },
      { 
        id: 'labor', 
        name: 'Еңбек', 
        icon: 'hammer', 
        color: '#2D9596', 
        count: quotes.filter(q => q.category === 'labor').length 
      },
      { 
        id: 'nature', 
        name: 'Табиғат', 
        icon: 'leaf', 
        color: '#4CAF50', 
        count: quotes.filter(q => q.category === 'nature').length 
      },
      { 
        id: 'destiny', 
        name: 'Тағдыр', 
        icon: 'time', 
        color: '#9C27B0', 
        count: quotes.filter(q => q.category === 'destiny').length 
      },
      { 
        id: 'human', 
        name: 'Адам', 
        icon: 'people', 
        color: '#2196F3', 
        count: quotes.filter(q => q.category === 'human').length 
      },
      { 
        id: 'spiritual', 
        name: 'Руханилық', 
        icon: 'heart', 
        color: '#FF9800', 
        count: quotes.filter(q => q.category === 'spiritual').length 
      },
      { 
        id: 'wisdom', 
        name: 'Даналық', 
        icon: 'bulb', 
        color: '#795548', 
        count: quotes.filter(q => q.category === 'wisdom').length 
      },
    ];
    return cats;
  }, [quotes, colors.primary, colors.accent]);
  
  const filteredQuotes = useMemo(() => {
    let filtered = [...quotes];
    
    // Фильтрация по категории
    if (activeCategory === 'favorites') {
      filtered = filtered.filter(quote => quote.isFavorite);
    } else if (activeCategory !== 'all') {
      filtered = filtered.filter(quote => quote.category === activeCategory);
    }
    
    // Фильтрация по поиску
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(quote =>
        quote.text.toLowerCase().includes(query) ||
        quote.source.toLowerCase().includes(query) ||
        (quote.author && quote.author.toLowerCase().includes(query)) ||
        (quote.keywords && quote.keywords.some(keyword => keyword.toLowerCase().includes(query)))
      );
    }
    
    return filtered;
  }, [quotes, activeCategory, searchQuery]);
  
  const popularQuotes = useMemo(() => {
    return [...quotes]
      .sort((a, b) => (b.timesOpened || 0) - (a.timesOpened || 0))
      .slice(0, 3);
  }, [quotes]);
  
  const selectedQuote = useMemo(() => {
    return quotes.find(q => q.id === selectedQuoteId) || null;
  }, [quotes, selectedQuoteId]);

  // Переключение избранного
  const toggleFavorite = async (quoteId: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      const updatedQuotes = quotes.map(quote => {
        if (quote.id === quoteId) {
          return { ...quote, isFavorite: !quote.isFavorite };
        }
        return quote;
      });
      
      setQuotes(updatedQuotes);
      await AsyncStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(updatedQuotes));
      
      // Обновление прогресса
      const favoriteQuotesCount = updatedQuotes.filter(q => q.isFavorite).length;
      const updatedProgress = {
        ...userProgress,
        favoriteQuotes: favoriteQuotesCount,
      };
      setUserProgress(updatedProgress);
      await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(updatedProgress));
      
    } catch (error) {
      console.error('Error toggling favorite:', error);
      Alert.alert('Қате', 'Өзгеріс сақталмады');
    }
  };
  
  // Открытие цитаты
  const openQuote = async (quote: Quote) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      
      // Обновление счетчика открытий
      const updatedQuotes = quotes.map(q => {
        if (q.id === quote.id) {
          return {
            ...q,
            timesOpened: (q.timesOpened || 0) + 1,
            lastOpened: new Date(),
          };
        }
        return q;
      });
      
      setQuotes(updatedQuotes);
      setSelectedQuoteId(quote.id);
      await AsyncStorage.setItem(STORAGE_KEYS.QUOTES, JSON.stringify(updatedQuotes));
      
      // Обновление прогресса
      const updatedProgress = {
        ...userProgress,
        totalQuotesOpened: userProgress.totalQuotesOpened + 1,
        quotesByCategory: {
          ...userProgress.quotesByCategory,
          [quote.category]: (userProgress.quotesByCategory[quote.category] || 0) + 1,
        },
      };
      setUserProgress(updatedProgress);
      await AsyncStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(updatedProgress));
      
      // Обновление серии дней
      await updateStreak();
      
      // Анимация открытия модалки
      setShowQuoteModal(true);
      Animated.timing(quoteSlideAnim, {
        toValue: 0,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      
    } catch (error) {
      console.error('Error opening quote:', error);
      Alert.alert('Қате', 'Цитата ашылуы сәтсіз аяқталды');
    }
  };
  
  // Закрытие цитаты
  const closeQuoteModal = () => {
    Animated.timing(quoteSlideAnim, {
      toValue: height,
      duration: 300,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setShowQuoteModal(false);
      setSelectedQuoteId(null);
      quoteSlideAnim.setValue(height);
    });
  };
  
  // Поделиться цитатой
  const shareQuote = async (quote: Quote) => {
    try {
      await Share.share({
        message: `"${quote.text}"\n— ${quote.source}${quote.author ? ` (${quote.author})` : ''}\n\nШыңырау қосымшасы арқылы`,
        title: 'Тағылым - Шыңырау',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Error sharing quote:', error);
      Alert.alert('Қате', 'Бөлісу сәтсіз аяқталды');
    }
  };
  
  // Копировать цитату
  const copyQuote = async (quote: Quote) => {
    try {
      await Clipboard.setStringAsync(`"${quote.text}" — ${quote.source}${quote.author ? ` (${quote.author})` : ''}`);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert('Көшірілді', 'Цитата буферге көшірілді');
    } catch (error) {
      console.error('Error copying quote:', error);
      Alert.alert('Қате', 'Көшіру сәтсіз аяқталды');
    }
  };
  
  // Получение случайной цитаты
  const getRandomQuote = (): Quote => {
    const randomIndex = Math.floor(Math.random() * quotes.length);
    return quotes[randomIndex];
  };
  
  // Получение иконки категории
  const getCategoryIcon = (categoryId: string) => {
    const category = categories.find(cat => cat.id === categoryId);
    return category?.icon || 'help';
  };
  
  // Получение цвета категории
  const getCategoryColor = (categoryId: string) => {
    const category = categories.find(cat => cat.id === categoryId);
    return category?.color || colors.primary;
  };
  
  // Анимация карточек
  const getCardAnimationStyle = (index: number) => {
    if (!cardAnimations.current[index]) {
      return { opacity: 1, transform: [] };
    }
    
    return {
      opacity: cardAnimations.current[index],
      transform: [
        {
          translateY: cardAnimations.current[index].interpolate({
            inputRange: [0, 1],
            outputRange: [50, 0],
          }),
        },
        {
          scale: cardAnimations.current[index],
        },
      ],
    };
  };
  
  // Сброс фильтров
  const resetFilters = () => {
    setActiveCategory('all');
    setSearchQuery('');
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };
  
  const animatedContainerStyle = { opacity: fadeAnim };
  const animatedSearchStyle = { transform: [{ translateY: searchSlideAnim }] };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Тағылымдар жүктелуде...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Animated.View style={[animatedContainerStyle, { flex: 1 }]}>
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Цитата дня */}
          {quoteOfTheDay && (
            <TouchableOpacity
              style={[styles.quoteOfTheDayCard, { backgroundColor: colors.card }]}
              onPress={() => openQuote(quoteOfTheDay)}
              activeOpacity={0.9}
            >
              <LinearGradient
                colors={['rgba(45, 149, 150, 0.1)', 'rgba(45, 149, 150, 0.05)']}
                style={styles.quoteOfTheDayGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <View style={styles.quoteOfTheDayHeader}>
                  <View style={styles.quoteOfTheDayTitleContainer}>
                    <Ionicons name="sunny" size={24} color={colors.accent} />
                    <Text style={[styles.quoteOfTheDayTitle, { color: colors.text }]}>
                      Күннің тағылымы
                    </Text>
                  </View>
                  
                  <View style={[styles.quoteOfTheDayBadge, { backgroundColor: colors.primary + '20' }]}>
                    <Text style={[styles.quoteOfTheDayBadgeText, { color: colors.primary }]}>
                      #{quoteOfTheDay.id}
                    </Text>
                  </View>
                </View>
                
                <Text style={[styles.quoteOfTheDayText, { color: colors.text }]} numberOfLines={3}>
                  "{quoteOfTheDay.text}"
                </Text>
                
                <View style={styles.quoteOfTheDayFooter}>
                  <Text style={[styles.quoteOfTheDaySource, { color: colors.secondary }]}>
                    — {quoteOfTheDay.source}
                    {quoteOfTheDay.author && ` (${quoteOfTheDay.author})`}
                  </Text>
                  
                  <TouchableOpacity
                    style={[styles.quoteOfTheDayFavorite, { backgroundColor: colors.primary + '20' }]}
                    onPress={() => toggleFavorite(quoteOfTheDay.id)}
                  >
                    <Ionicons
                      name={quoteOfTheDay.isFavorite ? 'heart' : 'heart-outline'}
                      size={18}
                      color={quoteOfTheDay.isFavorite ? colors.accent : colors.primary}
                    />
                  </TouchableOpacity>
                </View>
                
                <View style={styles.quoteOfTheDayActions}>
                  <TouchableOpacity
                    style={[styles.quoteActionButton, { borderColor: colors.border }]}
                    onPress={() => shareQuote(quoteOfTheDay)}
                  >
                    <Ionicons name="share-outline" size={18} color={colors.secondary} />
                    <Text style={[styles.quoteActionButtonText, { color: colors.secondary }]}>
                      Бөлісу
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[styles.quoteActionButton, { borderColor: colors.border }]}
                    onPress={() => copyQuote(quoteOfTheDay)}
                  >
                    <Ionicons name="copy-outline" size={18} color={colors.secondary} />
                    <Text style={[styles.quoteActionButtonText, { color: colors.secondary }]}>
                      Көшіру
                    </Text>
                  </TouchableOpacity>
                  
                  <TouchableOpacity
                    style={[styles.randomButton, { backgroundColor: colors.primary }]}
                    onPress={() => {
                      const randomQuote = getRandomQuote();
                      openQuote(randomQuote);
                    }}
                  >
                    <Ionicons name="shuffle" size={18} color="white" />
                    <Text style={styles.randomButtonText}>Кездейсоқ</Text>
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          )}
          
          {/* Поиск */}
          <Animated.View style={[animatedSearchStyle, { marginHorizontal: 20, marginVertical: 16 }]}>
            <View style={[styles.searchContainer, { backgroundColor: colors.card }]}>
              <Ionicons name="search" size={20} color={colors.secondary} />
              <TextInput
                style={[styles.searchInput, { color: colors.text }]}
                placeholder="Цитаталарды іздеу..."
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
                <TouchableOpacity onPress={() => setShowCategoriesModal(true)}>
                  <Ionicons name="filter" size={20} color={colors.secondary} />
                </TouchableOpacity>
              )}
            </View>
            
            {(activeCategory !== 'all' || searchQuery) && (
              <TouchableOpacity
                style={[styles.clearFiltersButton, { backgroundColor: colors.primary + '20' }]}
                onPress={resetFilters}
              >
                <Ionicons name="close" size={14} color={colors.primary} />
                <Text style={[styles.clearFiltersText, { color: colors.primary }]}>
                  Фильтрлерді тазалау
                </Text>
              </TouchableOpacity>
            )}
          </Animated.View>
          
          {/* Категории */}
          <View style={styles.categoriesSection}>
            <View style={styles.categoriesHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Тақырыптар
              </Text>
              <TouchableOpacity onPress={() => setShowCategoriesModal(true)}>
                <Text style={[styles.seeAllText, { color: colors.primary }]}>
                  Барлығы
                </Text>
              </TouchableOpacity>
            </View>
            
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.categoriesScroll}
            >
              {categories.slice(0, 4).map((category) => (
                <TouchableOpacity
                  key={category.id}
                  style={[
                    styles.categoryButton,
                    {
                      backgroundColor: activeCategory === category.id
                        ? category.color + '30'
                        : colors.background,
                      borderColor: activeCategory === category.id
                        ? category.color
                        : colors.border,
                    },
                  ]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setActiveCategory(category.id);
                  }}
                >
                  <Ionicons
                    name={category.icon as any}
                    size={20}
                    color={activeCategory === category.id ? category.color : colors.secondary}
                  />
                  <Text
                    style={[
                      styles.categoryButtonText,
                      {
                        color: activeCategory === category.id ? category.color : colors.text,
                      },
                    ]}
                  >
                    {category.name}
                  </Text>
                  <View style={[styles.categoryCount, { backgroundColor: category.color + '20' }]}>
                    <Text style={[styles.categoryCountText, { color: category.color }]}>
                      {category.count}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          
          {/* Статистика */}
          <TouchableOpacity
            style={[styles.statsCard, { backgroundColor: colors.card }]}
            activeOpacity={0.8}
          >
            <View style={styles.statsHeader}>
              <Ionicons name="stats-chart" size={20} color={colors.primary} />
              <Text style={[styles.statsTitle, { color: colors.text }]}>
                Сіздің прогрессіңіз
              </Text>
            </View>
            
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {userProgress.totalQuotesOpened}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Оқылған
                </Text>
              </View>
              
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {userProgress.favoriteQuotes}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Таңдалған
                </Text>
              </View>
              
              <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
              
              <View style={styles.statItem}>
                <Text style={[styles.statNumber, { color: colors.primary }]}>
                  {userProgress.streakDays}
                </Text>
                <Text style={[styles.statLabel, { color: colors.secondary }]}>
                  Күндер
                </Text>
              </View>
            </View>
          </TouchableOpacity>
          
          {/* Популярные цитаты */}
          {popularQuotes.length > 0 && (
            <View style={styles.popularSection}>
              <Text style={[styles.sectionTitle, { color: colors.text, marginHorizontal: 20 }]}>
                Көп оқылған тағылымдар
              </Text>
              
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.popularScroll}
              >
                {popularQuotes.map((quote, index) => (
                  <Animated.View 
                    key={quote.id} 
                    style={[getCardAnimationStyle(index), { marginRight: 16 }]}
                  >
                    <TouchableOpacity
                      style={[
                        styles.popularQuoteCard,
                        {
                          backgroundColor: quote.color + '10',
                          borderLeftColor: quote.color,
                        },
                      ]}
                      onPress={() => openQuote(quote)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.popularQuoteHeader}>
                        <View style={[styles.popularQuoteCategory, { backgroundColor: quote.color + '30' }]}>
                          <Ionicons
                            name={getCategoryIcon(quote.category) as any}
                            size={12}
                            color={quote.color}
                          />
                          <Text style={[styles.popularQuoteCategoryText, { color: quote.color }]}>
                            {categories.find(c => c.id === quote.category)?.name}
                          </Text>
                        </View>
                        
                        <View style={styles.popularQuoteStats}>
                          <Ionicons name="eye" size={12} color={colors.secondary} />
                          <Text style={[styles.popularQuoteStatsText, { color: colors.secondary }]}>
                            {quote.timesOpened}
                          </Text>
                        </View>
                      </View>
                      
                      <Text style={[styles.popularQuoteText, { color: colors.text }]} numberOfLines={3}>
                        "{quote.text}"
                      </Text>
                      
                      <Text style={[styles.popularQuoteSource, { color: colors.secondary }]}>
                        {quote.source}
                      </Text>
                    </TouchableOpacity>
                  </Animated.View>
                ))}
              </ScrollView>
            </View>
          )}
          
          {/* Все цитаты */}
          <View style={styles.quotesSection}>
            <View style={[styles.sectionHeader, { marginHorizontal: 20 }]}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {searchQuery ? 'Іздеу нәтижелері' : 'Барлық тағылымдар'}
                {searchQuery && ` (${filteredQuotes.length})`}
              </Text>
              
              <View style={styles.sectionActions}>
                <TouchableOpacity
                  style={[styles.sectionActionButton, { borderColor: colors.border }]}
                  onPress={() => setActiveCategory('all')}
                  disabled={activeCategory === 'all'}
                >
                  <Text style={[styles.sectionActionText, { 
                    color: activeCategory === 'all' ? colors.primary : colors.secondary 
                  }]}>
                    Барлығы
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            
            {filteredQuotes.length > 0 ? (
              <FlatList
                data={filteredQuotes}
                scrollEnabled={false}
                numColumns={2}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.quotesGrid}
                renderItem={({ item, index }) => (
                  <Animated.View style={[getCardAnimationStyle(index), { flex: 1, margin: 8 }]}>
                    <TouchableOpacity
                      style={[
                        styles.quoteCard,
                        {
                          backgroundColor: item.color + '10',
                          borderLeftColor: item.color,
                        },
                      ]}
                      onPress={() => openQuote(item)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.quoteCardHeader}>
                        <View style={[styles.quoteCategory, { backgroundColor: item.color + '30' }]}>
                          <Ionicons
                            name={getCategoryIcon(item.category) as any}
                            size={10}
                            color={item.color}
                          />
                        </View>
                        
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            toggleFavorite(item.id);
                          }}
                          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        >
                          <Ionicons
                            name={item.isFavorite ? 'heart' : 'heart-outline'}
                            size={16}
                            color={item.isFavorite ? colors.accent : colors.secondary}
                          />
                        </TouchableOpacity>
                      </View>
                      
                      <Text
                        style={[styles.quoteCardText, { color: colors.text }]}
                        numberOfLines={4}
                      >
                        "{item.text}"
                      </Text>
                      
                      <View style={styles.quoteCardFooter}>
                        <Text style={[styles.quoteCardSource, { color: colors.secondary }]} numberOfLines={1}>
                          {item.source}
                        </Text>
                        
                        {item.timesOpened > 0 && (
                          <View style={styles.quoteViews}>
                            <Ionicons name="eye" size={10} color={colors.secondary} />
                            <Text style={[styles.quoteViewsText, { color: colors.secondary }]}>
                              {item.timesOpened}
                            </Text>
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  </Animated.View>
                )}
              />
            ) : (
              <View style={[styles.emptyState, { marginHorizontal: 20 }]}>
                <Ionicons name="search" size={48} color={colors.border} />
                <Text style={[styles.emptyStateText, { color: colors.secondary }]}>
                  {searchQuery ? 'Цитаталар табылмады' : 'Әлі цитаталар жоқ'}
                </Text>
                <Text style={[styles.emptyStateSubtext, { color: colors.secondary }]}>
                  {searchQuery ? 'Басқа сөзбен іздеп көріңіз' : 'Тағылымдар жүктелуде...'}
                </Text>
              </View>
            )}
          </View>
        </ScrollView>
      </Animated.View>
      
      {/* Модальное окно цитаты */}
      <Modal
        visible={showQuoteModal}
        animationType="none"
        transparent={true}
        onRequestClose={closeQuoteModal}
      >
        {selectedQuote && (
          <View style={styles.modalOverlay}>
            <Animated.View 
              style={[
                styles.modalContent,
                { 
                  backgroundColor: colors.card,
                  transform: [{ translateY: quoteSlideAnim }],
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View style={[styles.modalCategory, { backgroundColor: selectedQuote.color + '30' }]}>
                    <Ionicons
                      name={getCategoryIcon(selectedQuote.category) as any}
                      size={16}
                      color={selectedQuote.color}
                    />
                    <Text style={[styles.modalCategoryText, { color: selectedQuote.color }]}>
                      {categories.find(c => c.id === selectedQuote.category)?.name}
                    </Text>
                  </View>
                </View>
                
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={closeQuoteModal}
                >
                  <Ionicons name="close" size={24} color={colors.text} />
                </TouchableOpacity>
              </View>
              
              <ScrollView 
                style={styles.modalBody}
                showsVerticalScrollIndicator={false}
              >
                <Text style={[styles.modalQuoteText, { color: colors.text }]}>
                  "{selectedQuote.text}"
                </Text>
                
                <View style={[styles.modalSource, { borderTopColor: colors.border }]}>
                  <Text style={[styles.modalSourceText, { color: colors.secondary }]}>
                    — {selectedQuote.source}
                    {selectedQuote.author && ` (${selectedQuote.author})`}
                  </Text>
                  
                  {selectedQuote.timesOpened > 0 && (
                    <View style={styles.modalStats}>
                      <Ionicons name="eye" size={14} color={colors.secondary} />
                      <Text style={[styles.modalStatsText, { color: colors.secondary }]}>
                        {selectedQuote.timesOpened} рет оқылды
                      </Text>
                    </View>
                  )}
                </View>
                
                {selectedQuote.explanation && (
                  <View style={styles.explanationSection}>
                    <Text style={[styles.explanationTitle, { color: colors.text }]}>
                      Түсіндіру:
                    </Text>
                    <Text style={[styles.explanationText, { color: colors.secondary }]}>
                      {selectedQuote.explanation}
                    </Text>
                  </View>
                )}
                
                {selectedQuote.keywords && selectedQuote.keywords.length > 0 && (
                  <View style={styles.keywordsSection}>
                    <Text style={[styles.keywordsTitle, { color: colors.text }]}>
                      Кілт сөздер:
                    </Text>
                    <View style={styles.keywordsContainer}>
                      {selectedQuote.keywords.map((keyword, index) => (
                        <View
                          key={index}
                          style={[styles.keyword, { backgroundColor: colors.primary + '10' }]}
                        >
                          <Text style={[styles.keywordText, { color: colors.primary }]}>
                            {keyword}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
                
                <View style={styles.reflectionSection}>
                  <Text style={[styles.reflectionTitle, { color: colors.text }]}>
                    Ойлануға:
                  </Text>
                  <Text style={[styles.reflectionText, { color: colors.secondary }]}>
                    • Бұл цитата сізге не айтады?{'\n'}
                    • Оны қазіргі өміріңізге қалай қолдана аласыз?{'\n'}
                    • Бұл ойдың шыңырау метафорасымен қандай байланысы бар?{'\n'}
                    • Сіздің өз тәжірибеңізде осыған ұқсас жағдай болды ма?
                  </Text>
                </View>
              </ScrollView>
              
              <View style={[styles.modalFooter, { borderTopColor: colors.border }]}>
                <TouchableOpacity
                  style={[styles.modalActionButton, { 
                    borderColor: colors.border,
                    backgroundColor: selectedQuote.isFavorite ? colors.accent + '20' : 'transparent'
                  }]}
                  onPress={() => toggleFavorite(selectedQuote.id)}
                >
                  <Ionicons
                    name={selectedQuote.isFavorite ? 'heart' : 'heart-outline'}
                    size={20}
                    color={selectedQuote.isFavorite ? colors.accent : colors.secondary}
                  />
                  <Text style={[styles.modalActionText, { 
                    color: selectedQuote.isFavorite ? colors.accent : colors.text 
                  }]}>
                    {selectedQuote.isFavorite ? 'Таңдалған' : 'Таңдау'}
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalActionButton, { borderColor: colors.border }]}
                  onPress={() => shareQuote(selectedQuote)}
                >
                  <Ionicons name="share-outline" size={20} color={colors.secondary} />
                  <Text style={[styles.modalActionText, { color: colors.text }]}>
                    Бөлісу
                  </Text>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.modalActionButton, { borderColor: colors.border }]}
                  onPress={() => copyQuote(selectedQuote)}
                >
                  <Ionicons name="copy-outline" size={20} color={colors.secondary} />
                  <Text style={[styles.modalActionText, { color: colors.text }]}>
                    Көшіру
                  </Text>
                </TouchableOpacity>
              </View>
            </Animated.View>
          </View>
        )}
      </Modal>
      
      {/* Модальное окно категорий */}
      <Modal
        visible={showCategoriesModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCategoriesModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.categoriesModalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Барлық тақырыптар
              </Text>
              <TouchableOpacity onPress={() => setShowCategoriesModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <FlatList
              data={categories}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.categoryModalItem,
                    {
                      backgroundColor: activeCategory === item.id
                        ? item.color + '20'
                        : colors.background,
                      borderLeftColor: activeCategory === item.id
                        ? item.color
                        : 'transparent',
                    },
                  ]}
                  onPress={() => {
                    setActiveCategory(item.id);
                    setShowCategoriesModal(false);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={styles.categoryModalItemLeft}>
                    <View style={[styles.categoryModalIcon, { backgroundColor: item.color + '30' }]}>
                      <Ionicons name={item.icon as any} size={20} color={item.color} />
                    </View>
                    <View>
                      <Text style={[styles.categoryModalName, { color: colors.text }]}>
                        {item.name}
                      </Text>
                      <Text style={[styles.categoryModalCount, { color: colors.secondary }]}>
                        {item.count} цитата
                      </Text>
                    </View>
                  </View>
                  
                  {activeCategory === item.id && (
                    <Ionicons name="checkmark" size={20} color={item.color} />
                  )}
                </TouchableOpacity>
              )}
              contentContainerStyle={styles.categoriesModalList}
            />
          </View>
        </View>
      </Modal>
    </View>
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
  quoteOfTheDayCard: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 10,
    borderRadius: 20,
    overflow: 'hidden',
  },
  quoteOfTheDayGradient: {
    padding: 20,
  },
  quoteOfTheDayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  quoteOfTheDayTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quoteOfTheDayTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  quoteOfTheDayBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  quoteOfTheDayBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  quoteOfTheDayText: {
    fontSize: 20,
    lineHeight: 28,
    fontStyle: 'italic',
    marginBottom: 16,
  },
  quoteOfTheDayFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  quoteOfTheDaySource: {
    fontSize: 16,
    flex: 1,
    marginRight: 12,
  },
  quoteOfTheDayFavorite: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteOfTheDayActions: {
    flexDirection: 'row',
    gap: 12,
  },
  quoteActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
    flex: 1,
  },
  quoteActionButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  randomButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  randomButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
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
  clearFiltersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
    marginTop: 8,
  },
  clearFiltersText: {
    fontSize: 12,
    fontWeight: '500',
  },
  categoriesSection: {
    marginBottom: 20,
  },
  categoriesHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoriesScroll: {
    paddingHorizontal: 20,
  },
  categoryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
    gap: 8,
    position: 'relative',
    margin: 8,
  },
  categoryButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoryCount: {
    position: 'absolute',
    top: -8,
    right: -8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  categoryCountText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  statsCard: {
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 16,
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '600',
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
  popularSection: {
    marginBottom: 20,
  },
  popularScroll: {
    paddingHorizontal: 20,
  },
  popularQuoteCard: {
    width: 200,
    padding: 16,
    borderRadius: 16,
    borderLeftWidth: 4,
  },
  popularQuoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  popularQuoteCategory: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  popularQuoteCategoryText: {
    fontSize: 10,
    fontWeight: '500',
  },
  popularQuoteStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  popularQuoteStatsText: {
    fontSize: 10,
  },
  popularQuoteText: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
    fontStyle: 'italic',
  },
  popularQuoteSource: {
    fontSize: 12,
  },
  quotesSection: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  sectionActionButton: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  sectionActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  quotesGrid: {
    paddingHorizontal: 12,
  },
  quoteCard: {
    padding: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
    minHeight: 160,
    justifyContent: 'space-between',
  },
  quoteCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  quoteCategory: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quoteCardText: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
    fontStyle: 'italic',
    flex: 1,
  },
  quoteCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  quoteCardSource: {
    fontSize: 11,
    flex: 1,
    marginRight: 8,
  },
  quoteViews: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  quoteViewsText: {
    fontSize: 10,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    marginTop: 12,
    textAlign: 'center',
  },
  emptyStateSubtext: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  categoriesModalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '70%',
    paddingBottom: '10%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
  },
  modalHeaderLeft: {
    flex: 1,
  },
  modalCategory: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  modalCategoryText: {
    fontSize: 12,
    fontWeight: '500',
  },
  closeButton: {
    padding: 4,
  },
  modalBody: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  modalQuoteText: {
    fontSize: 24,
    lineHeight: 32,
    fontStyle: 'italic',
    marginBottom: 24,
  },
  modalSource: {
    paddingTop: 20,
    borderTopWidth: 1,
    marginBottom: 30,
  },
  modalSourceText: {
    fontSize: 18,
    marginBottom: 8,
  },
  modalStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  modalStatsText: {
    fontSize: 12,
  },
  explanationSection: {
    marginBottom: 24,
  },
  explanationTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  explanationText: {
    fontSize: 16,
    lineHeight: 24,
  },
  keywordsSection: {
    marginBottom: 24,
  },
  keywordsTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  keywordsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  keyword: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  keywordText: {
    fontSize: 12,
    fontWeight: '500',
  },
  reflectionSection: {
    marginBottom: 20,
  },
  reflectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 12,
  },
  reflectionText: {
    fontSize: 16,
    lineHeight: 24,
  },
  modalFooter: {
    flexDirection: 'row',
    borderTopWidth: 1,
    padding: 20,
  },
  modalActionButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderRadius: 12,
    marginHorizontal: 4,
    gap: 8,
  },
  modalActionText: {
    fontSize: 14,
    fontWeight: '500',
  },
  categoriesModalList: {
    paddingHorizontal: 20,
  },
  categoryModalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    marginTop: 8,
    borderLeftWidth: 4,
  },
  categoryModalItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  categoryModalIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryModalName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  categoryModalCount: {
    fontSize: 12,
  },
});