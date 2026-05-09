import { AppStyles, Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { ProgressEntry } from '@/types';
import { storage } from '@/utils/storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const { width } = Dimensions.get('window');

interface WellLayer {
  id: number;
  name: string;
  depth: number;
  color: string;
  description: string;
}

export default function MyWellScreen() {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Состояния
  const [currentGoal, setCurrentGoal] = useState<string>('');
  const [totalDepth, setTotalDepth] = useState<number>(0);
  const [streakDays, setStreakDays] = useState<number>(0);
  const [progressHistory, setProgressHistory] = useState<ProgressEntry[]>([]);
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState('');
  const [showWellLayers, setShowWellLayers] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // Анимации
  const waterLevelAnim = useRef(new Animated.Value(0)).current;
  const wellRotation = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const rippleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(30)).current;
  
  // Слои колодца (геологические слои)
  const wellLayers: WellLayer[] = [
    { id: 1, name: 'Үстіңгі топырақ', depth: 10, color: '#8B4513', description: 'Жұмсақ топырақ, өсімдіктер тамыры' },
    { id: 2, name: 'Сазды қабат', depth: 25, color: '#A0522D', description: 'Тұтқыр саз, қазылу қиын' },
    { id: 3, name: 'Құмды қабат', depth: 40, color: '#DEB887', description: 'Құмды топырақ, су өткізгіш' },
    { id: 4, name: 'Тау жынысы', depth: 60, color: '#696969', description: 'Қатты тау жынысы, қазуды қиындатады' },
    { id: 5, name: 'Сулы кеуекті қабат', depth: 80, color: '#4682B4', description: 'Су мол қабат, таза су көзі' },
    { id: 6, name: 'Негізгі тау жынысы', depth: 100, color: '#2F4F4F', description: 'Негізгі қатты қабат' },
  ];

  // Загрузка данных
  useEffect(() => {
    loadData();
    
    // Анимация появления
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

    // Анимация пульсации кнопки
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.05,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    pulseAnimation.start();

    // Анимация ряби
    const rippleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(rippleAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(rippleAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    rippleAnimation.start();

    return () => {
      pulseAnimation.stop();
      rippleAnimation.stop();
    };
  }, []);

  // Анимация уровня воды при изменении глубины
  useEffect(() => {
    Animated.timing(waterLevelAnim, {
      toValue: totalDepth,
      duration: 1500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [totalDepth]);

  // Загрузка данных из хранилища
  const loadData = async () => {
    try {
      setIsLoading(true);
      const [goal, progress, streak] = await Promise.all([
        storage.getGoal(),
        storage.getProgress(),
        storage.getStreakDays(),
      ]);
      
      setCurrentGoal(goal || 'Шыңырауымды тереңдету');
      setProgressHistory(progress || []);
      setStreakDays(streak || 0);
      
      // Вычисление общей глубины из истории
      const total = (progress || []).reduce((sum, entry) => sum + (entry.depth || 0), 0);
      setTotalDepth(Math.min(100, total));
      
      // Проверка и обновление серии дней
      await checkAndUpdateStreak();
    } catch (error) {
      console.error('Error loading data:', error);
      Alert.alert('Қате', 'Деректер жүктелмеді');
    } finally {
      setIsLoading(false);
    }
  };

  // Исправленная функция проверки и обновления серии дней
  const checkAndUpdateStreak = async () => {
    try {
      const lastActiveDate = await storage.getLastActiveDate();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      // Если нет сохраненной даты, сохраняем сегодняшнюю дату и устанавливаем серию в 1
      if (!lastActiveDate) {
        await storage.saveLastActiveDate(today);
        await storage.saveStreakDays(1);
        setStreakDays(1);
        return;
      }

      const lastDate = new Date(lastActiveDate);
      lastDate.setHours(0, 0, 0, 0);
      
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      
      const isSameDay = (date1: Date, date2: Date) =>
        date1.getDate() === date2.getDate() &&
        date1.getMonth() === date2.getMonth() &&
        date1.getFullYear() === date2.getFullYear();

      if (isSameDay(lastDate, today)) {
        // Уже отмечали сегодня - ничего не делаем
        return;
      } else if (isSameDay(lastDate, yesterday)) {
        // Продолжение серии
        const newStreak = (streakDays || 0) + 1;
        setStreakDays(newStreak);
        await storage.saveStreakDays(newStreak);
      } else {
        // Серия прервана
        setStreakDays(1);
        await storage.saveStreakDays(1);
      }
      
      // Сохраняем сегодняшнюю дату как последнюю активную
      await storage.saveLastActiveDate(today);
    } catch (error) {
      console.error('Error updating streak:', error);
    }
  };

  // Обработчик отметки работы
  const handleWorkDone = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      
      const randomDepth = Math.floor(Math.random() * 5) + 3; // 3-7 метров
      const newDepth = Math.min(100, totalDepth + randomDepth);
      const depthGained = newDepth - totalDepth;
      
      const notes = [
        'Таза су көрінді!',
        'Жер асты суларына жеттіңіз',
        'Тау жынысын сәтті өттіңіз',
        'Қатты топырақты жеңдіңіз',
        'Су деңгейі көтерілді',
        'Жаңа геологиялық қабатқа өттіңіз',
        'Шыңырау тереңдей түсуде',
        'Су ағыны күшейді',
      ];
      
      const randomNote = notes[Math.floor(Math.random() * notes.length)];
      
      const newEntry: ProgressEntry = {
        id: Date.now().toString(),
        date: new Date(),
        depth: depthGained,
        note: randomNote,
        mood: 'good',
      };
      
      const updatedHistory = [newEntry, ...progressHistory.slice(0, 19)];
      
      setTotalDepth(newDepth);
      setProgressHistory(updatedHistory);
      
      // Сохранение в хранилище
      await storage.saveProgress(updatedHistory);
      await checkAndUpdateStreak();
      
      // Визуальная обратная связь
      Animated.sequence([
        Animated.timing(wellRotation, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(wellRotation, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
      
      Alert.alert('Табыс!', `Шыңырау ${depthGained} метр тереңдетілді!`);
      
    } catch (error) {
      console.error('Error saving progress:', error);
      Alert.alert('Қате', 'Жұмыс сақталмады');
    }
  };

  // Сохранение цели
  const saveGoal = async () => {
    if (goalInput.trim()) {
      try {
        setCurrentGoal(goalInput);
        await storage.saveGoal(goalInput);
        setIsEditingGoal(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        console.error('Error saving goal:', error);
        Alert.alert('Қате', 'Мақсат сақталмады');
      }
    }
  };

  // Удаление записи из истории
  const deleteHistoryEntry = async (id: string) => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      
      Alert.alert(
        'Жұмысты өшіру',
        'Бұл жұмысты шынымен өшіргіңіз келе ме?',
        [
          {
            text: 'Болдырмау',
            style: 'cancel',
          },
          {
            text: 'Өшіру',
            style: 'destructive',
            onPress: async () => {
              const updatedHistory = progressHistory.filter(entry => entry.id !== id);
              setProgressHistory(updatedHistory);
              
              // Пересчет общей глубины
              const total = updatedHistory.reduce((sum, entry) => sum + entry.depth, 0);
              setTotalDepth(Math.min(100, total));
              
              // Сохранение в хранилище
              await storage.saveProgress(updatedHistory);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              
              if (showHistoryModal && updatedHistory.length === 0) {
                setShowHistoryModal(false);
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error('Error deleting entry:', error);
      Alert.alert('Қате', 'Жұмыс өшірілмеді');
    }
  };

  // ИСПРАВЛЕННАЯ функция сброса прогресса
  const resetProgress = async () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      
      Alert.alert(
        'Барлығын қалпына келтіру',
        'Барлық прогресті қалпына келтіргіңіз келе ме? Бұл әрекетті кері қайтару мүмкін емес.',
        [
          {
            text: 'Болдырмау',
            style: 'cancel',
          },
          {
            text: 'Қалпына келтіру',
            style: 'destructive',
            onPress: async () => {
              try {
                setTotalDepth(0);
                setProgressHistory([]);
                setStreakDays(0);
                setShowResetConfirm(false);
                
                // Сброс в хранилище - используем пустой массив, ноль и новую дату
                await Promise.all([
                  storage.saveProgress([]),
                  storage.saveStreakDays(0),
                  storage.saveLastActiveDate(new Date()), // Сохраняем текущую дату вместо null
                ]);
                
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert('Сәтті!', 'Барлық прогресс қалпына келтірілді');
              } catch (error) {
                console.error('Error resetting progress:', error);
                Alert.alert('Қате', 'Прогресс қалпына келтірілмеді');
              }
            },
          },
        ],
      );
    } catch (error) {
      console.error('Error resetting progress:', error);
      Alert.alert('Қате', 'Операция сәтсіз аяқталды');
    }
  };

  // Получение текущего слоя колодца
  const getCurrentLayer = () => {
    for (let i = wellLayers.length - 1; i >= 0; i--) {
      if (totalDepth >= wellLayers[i].depth) {
        return wellLayers[i];
      }
    }
    return wellLayers[0];
  };

  // Получение статистики
  const getStatistics = () => {
    const totalDays = progressHistory.length;
    const averageDepth = totalDays > 0 
      ? (progressHistory.reduce((sum, entry) => sum + entry.depth, 0) / totalDays).toFixed(1)
      : '0';
    
    const maxDepthEntry = progressHistory.length > 0
      ? progressHistory.reduce((max, entry) => entry.depth > max.depth ? entry : max)
      : { depth: 0, date: new Date() };
    
    const waterQuality = totalDepth < 30 ? 'Әлі жетілмеген' 
      : totalDepth < 60 ? 'Орташа сапа' 
      : totalDepth < 80 ? 'Жақсы сапа' 
      : 'Тамаша сапа';
    
    // Процент прогресса до следующего слоя
    const currentLayer = getCurrentLayer();
    const nextLayerIndex = wellLayers.findIndex(layer => layer.depth > totalDepth);
    let nextLayerProgress = 0;
    
    if (nextLayerIndex !== -1) {
      const currentLayerDepth = currentLayer.depth;
      const nextLayerDepth = wellLayers[nextLayerIndex].depth;
      const range = nextLayerDepth - currentLayerDepth;
      const progress = totalDepth - currentLayerDepth;
      nextLayerProgress = Math.min(100, (progress / range) * 100);
    }
    
    return { 
      totalDays, 
      averageDepth, 
      maxDepthEntry, 
      waterQuality,
      nextLayerProgress 
    };
  };

  // Форматирование даты
  const formatDate = (date: Date): string => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    const entryDate = new Date(date);
    entryDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    yesterday.setHours(0, 0, 0, 0);
    
    if (entryDate.getTime() === today.getTime()) {
      return 'Бүгін';
    } else if (entryDate.getTime() === yesterday.getTime()) {
      return 'Кеше';
    } else {
      return entryDate.toLocaleDateString('kk-KZ', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
    }
  };

  const stats = getStatistics();
  const currentLayer = getCurrentLayer();
  
  // Стили для анимаций
  const wellRotationStyle = {
    transform: [
      {
        rotate: wellRotation.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', '15deg'],
        }),
      },
    ],
  };

  const waterStyle = {
    height: waterLevelAnim.interpolate({
      inputRange: [0, 100],
      outputRange: ['0%', '100%'],
    }),
  };

  const rippleStyle = {
    opacity: rippleAnim.interpolate({
      inputRange: [0, 0.5, 1],
      outputRange: [0, 0.3, 0],
    }),
    transform: [
      {
        scale: rippleAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.8, 1.2],
        }),
      },
    ],
  };

  const animatedButtonStyle = {
    transform: [{ scale: pulseAnim }],
  };

  const containerStyle = {
    opacity: fadeAnim,
    transform: [{ translateY: slideUpAnim }],
  };

  // Определяем следующий слой
  const nextLayerIndex = wellLayers.findIndex(layer => layer.depth > totalDepth);
  const nextLayer = nextLayerIndex !== -1 ? wellLayers[nextLayerIndex] : null;

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContent}>
          <View style={[styles.wellContainerLoading, { borderColor: colors.border }]}>
            <View style={styles.wellWallLoading}>
              <Animated.View 
                style={[
                  styles.waterLoading,
                  {
                    backgroundColor: colors.primary,
                    transform: [{
                      scaleY: new Animated.Value(0.3)
                    }]
                  }
                ]} 
              />
            </View>
          </View>
          <Text style={[styles.loadingText, { color: colors.text }]}>
            Шыңырау жүктелуде...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <Animated.ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
    >
      <Animated.View style={containerStyle}>
        {/* Шапка с приветствием */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greeting, { color: colors.text }]}>
              Сәлеметсіз бе!
            </Text>
            <Text style={[styles.subtitle, { color: colors.secondary }]}>
              Шыңырауыңызды тереңдетіңіз
            </Text>
          </View>
          
          {/* Счетчик дней и уровень */}
          <View style={styles.headerStats}>
            <View style={[styles.streakBadge, { backgroundColor: colors.primary + '20' }]}>
              <Ionicons name="flame" size={20} color={colors.accent} />
              <Text style={[styles.streakText, { color: colors.accent }]}>
                {streakDays} күн
              </Text>
            </View>
            
            <View style={[styles.levelBadge, { backgroundColor: colors.primary + '10' }]}>
              <Ionicons name="water" size={16} color={colors.primary} />
              <Text style={[styles.levelText, { color: colors.primary }]}>
                {Math.floor(totalDepth)}м
              </Text>
            </View>
          </View>
        </View>

        {/* Карточка цели */}
        <View style={[styles.goalCard, { backgroundColor: colors.card }]}>
          <View style={styles.goalHeader}>
            <Ionicons name="flag" size={24} color={colors.primary} />
            <Text style={[styles.goalTitle, { color: colors.text }]}>
              Менің мақсатым
            </Text>
          </View>
          
          {isEditingGoal ? (
            <View>
              <TextInput
                style={[styles.goalInput, { 
                  backgroundColor: colors.background,
                  color: colors.text,
                  borderColor: colors.primary 
                }]}
                value={goalInput}
                onChangeText={setGoalInput}
                placeholder="Жаңа мақсатты жазыңыз..."
                placeholderTextColor={colors.secondary}
                multiline
                autoFocus
                maxLength={200}
              />
              <View style={styles.editButtons}>
                <TouchableOpacity
                  style={[styles.editButton, { backgroundColor: colors.primary }]}
                  onPress={saveGoal}
                  disabled={!goalInput.trim()}
                >
                  <Text style={styles.editButtonText}>Сақтау</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.editButton, { backgroundColor: colors.border }]}
                  onPress={() => {
                    setIsEditingGoal(false);
                    setGoalInput(currentGoal);
                  }}
                >
                  <Text style={[styles.editButtonText, { color: colors.text }]}>Болдырмау</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <>
              <Text style={[styles.goalText, { color: colors.text }]}>
                {currentGoal}
              </Text>
              <TouchableOpacity 
                style={[styles.editGoalButton, { borderColor: colors.border }]}
                onPress={() => {
                  setGoalInput(currentGoal);
                  setIsEditingGoal(true);
                }}
              >
                <Ionicons name="create-outline" size={16} color={colors.secondary} />
                <Text style={[styles.editGoalButtonText, { color: colors.secondary }]}>
                  Өзгерту
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Визуализация колодца */}
        <View style={styles.wellSection}>
          <View style={styles.wellHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Менің шыңырауым
            </Text>
            <View style={styles.wellHeaderButtons}>
              <TouchableOpacity
                style={[styles.resetButton, { borderColor: colors.danger + '30' }]}
                onPress={() => setShowResetConfirm(true)}
              >
                <Ionicons name="refresh" size={14} color={colors.danger} />
                <Text style={[styles.resetButtonText, { color: colors.danger }]}>
                  Қалпына келтіру
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.layersButton, { borderColor: colors.border }]}
                onPress={() => setShowWellLayers(true)}
              >
                <Ionicons name="layers" size={16} color={colors.secondary} />
                <Text style={[styles.layersButtonText, { color: colors.secondary }]}>
                  Қабаттар
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          
          <Animated.View style={[styles.wellVisualization, wellRotationStyle]}>
            {/* Контейнер колодца */}
            <View style={[styles.wellContainer, { borderColor: colors.border }]}>
              {/* Стенки колодца */}
              <LinearGradient
                colors={['#8B4513', '#A0522D', '#8B4513']}
                style={styles.wellWall}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {/* Геологические слои */}
                {wellLayers.map((layer) => (
                  <View
                    key={layer.id}
                    style={[
                      styles.geologicalLayer,
                      {
                        height: `${layer.depth}%`,
                        backgroundColor: layer.color,
                        opacity: totalDepth >= layer.depth ? 0.3 : 0.1,
                      },
                    ]}
                  />
                ))}
                
                {/* Вода */}
                <Animated.View style={[styles.waterContainer, waterStyle]}>
                  <LinearGradient
                    colors={['#1E90FF', '#00BFFF', '#87CEEB']}
                    style={styles.water}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                  >
                    {/* Анимация ряби */}
                    <Animated.View style={[styles.ripple, rippleStyle]} />
                    
                    {/* Пузырьки */}
                    <View style={styles.bubbleContainer}>
                      {[...Array(5)].map((_, i) => (
                        <View
                          key={i}
                          style={[
                            styles.bubble,
                            {
                              left: `${20 + i * 15}%`,
                              animationDelay: `${i * 0.3}s`,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </LinearGradient>
                </Animated.View>
                
                {/* Поверхность воды */}
                <View style={[styles.waterSurface, { backgroundColor: colors.primary + '40' }]} />
              </LinearGradient>
              
              {/* Уровень глубины */}
              <View style={styles.depthIndicator}>
                <Text style={[styles.depthValue, { color: colors.primary }]}>
                  {Math.floor(totalDepth)}м
                </Text>
                <View style={[styles.depthLine, { backgroundColor: colors.primary }]} />
              </View>
            </View>
            
            {/* Информация о текущем слое */}
            <View style={[styles.layerInfo, { backgroundColor: colors.card }]}>
              <View style={styles.layerColorIndicator}>
                <View style={[styles.layerColor, { backgroundColor: currentLayer.color }]} />
              </View>
              <View style={styles.layerDetails}>
                <Text style={[styles.layerName, { color: colors.text }]}>
                  {currentLayer.name}
                </Text>
                <Text style={[styles.layerDesc, { color: colors.secondary }]}>
                  {currentLayer.description}
                </Text>
                {nextLayer && (
                  <Text style={[styles.nextLayerText, { color: colors.primary }]}>
                    Келесі қабатқа: {Math.ceil(nextLayer.depth - totalDepth)}м қалды
                  </Text>
                )}
              </View>
            </View>
          </Animated.View>
          
          {/* Прогресс бар */}
          <View style={styles.progressContainer}>
            <View style={styles.progressLabels}>
              <Text style={[styles.progressLabel, { color: colors.text }]}>
                Тереңдік: {Math.floor(totalDepth)}м
              </Text>
              <Text style={[styles.progressPercent, { color: colors.primary }]}>
                {Math.floor(totalDepth)}%
              </Text>
            </View>
            <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
              <Animated.View 
                style={[
                  styles.progressFill, 
                  { 
                    width: waterLevelAnim.interpolate({
                      inputRange: [0, 100],
                      outputRange: ['0%', '100%'],
                    }),
                    backgroundColor: colors.primary,
                  }
                ]} 
              />
            </View>
          </View>
        </View>

        {/* Основная кнопка */}
        <Animated.View style={[animatedButtonStyle, { marginHorizontal: 20, marginBottom: 20 }]}>
          <TouchableOpacity 
            style={[styles.mainButton, { 
              backgroundColor: colors.primary,
              shadowColor: colors.primary,
            }]}
            onPress={handleWorkDone}
            activeOpacity={0.9}
          >
            <LinearGradient
              colors={[colors.primary, colors.primary + 'DD']}
              style={styles.buttonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="hammer" size={28} color="white" />
              <View style={styles.buttonTextContainer}>
                <Text style={styles.mainButtonText}>
                  Бүгін жұмыс істедім
                </Text>
                <Text style={styles.mainButtonSubtext}>
                  +{Math.floor(Math.random() * 5) + 3} метр тереңдету
                </Text>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>

        {/* Статистика */}
        <View style={[styles.statsCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Статистика
          </Text>
          
          <View style={styles.statsGrid}>
            <View style={[styles.statItem, { borderRightColor: colors.border }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {streakDays}
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Үздіксіз күн
              </Text>
            </View>
            
            <View style={[styles.statItem, { borderRightColor: colors.border }]}>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {stats.averageDepth}м
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Күнделік орташа
              </Text>
            </View>
            
            <View style={styles.statItem}>
              <Text style={[styles.statValue, { color: colors.primary }]}>
                {stats.waterQuality}
              </Text>
              <Text style={[styles.statLabel, { color: colors.secondary }]}>
                Су сапасы
              </Text>
            </View>
          </View>
        </View>

        {/* История прогресса */}
        <View style={[styles.historyCard, { backgroundColor: colors.card }]}>
          <View style={styles.historyHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Соңғы жұмыстар
            </Text>
            <TouchableOpacity 
              onPress={() => setShowHistoryModal(true)} 
              disabled={progressHistory.length === 0}
            >
              <Text style={[styles.seeAllText, { 
                color: progressHistory.length === 0 ? colors.secondary : colors.primary,
                opacity: progressHistory.length === 0 ? 0.5 : 1 
              }]}>
                Барлығын көру
              </Text>
            </TouchableOpacity>
          </View>
          
          {progressHistory.length > 0 ? (
            <View style={styles.historyList}>
              {progressHistory.slice(0, 3).map((entry) => (
                <View 
                  key={entry.id} 
                  style={[styles.historyItem, { borderBottomColor: colors.border }]}
                >
                  <View style={styles.historyItemLeft}>
                    <View style={[styles.historyDot, { backgroundColor: colors.primary }]} />
                    <View>
                      <Text style={[styles.historyDate, { color: colors.text }]}>
                        {formatDate(entry.date)}
                      </Text>
                      {entry.note && (
                        <Text style={[styles.historyNote, { color: colors.secondary }]} numberOfLines={1}>
                          {entry.note}
                        </Text>
                      )}
                    </View>
                  </View>
                  
                  <View style={[styles.depthBadge, { backgroundColor: colors.primary + '20' }]}>
                    <Text style={[styles.depthBadgeText, { color: colors.primary }]}>
                      +{entry.depth}м
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyHistory}>
              <Ionicons name="time" size={32} color={colors.border} />
              <Text style={[styles.emptyHistoryText, { color: colors.secondary }]}>
                Әлі жұмыс жоқ. Бірінші жұмысты бастаңыз!
              </Text>
            </View>
          )}
        </View>

        {/* Мотивационное сообщение */}
        {totalDepth < 20 && (
          <View style={[styles.motivationCard, { backgroundColor: colors.primary + '10' }]}>
            <Ionicons name="bulb" size={24} color={colors.primary} />
            <View style={styles.motivationContent}>
              <Text style={[styles.motivationTitle, { color: colors.text }]}>
                Жұмыс кеңестері
              </Text>
              <Text style={[styles.motivationText, { color: colors.secondary }]}>
                • Күнделікті жұмыс істеу серияны сақтауға көмектеседі{'\n'}
                • Су сапасы тереңдік артқан сайын жақсарады{'\n'}
                • Әр қабат жаңа мүмкіндіктер ашады{'\n'}
                • Мақсат қою сізді мотивациялайды
              </Text>
            </View>
          </View>
        )}
      </Animated.View>

      {/* Модальное окно геологических слоев */}
      <Modal
        visible={showWellLayers}
        animationType="slide"
        transparent
        onRequestClose={() => setShowWellLayers(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Шыңырау қабаттары
              </Text>
              <TouchableOpacity onPress={() => setShowWellLayers(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            <ScrollView style={styles.layersList} showsVerticalScrollIndicator={false}>
              {wellLayers.map((layer) => (
                <View 
                  key={layer.id} 
                  style={[styles.layerItem, { 
                    borderLeftColor: layer.color,
                    backgroundColor: totalDepth >= layer.depth 
                      ? layer.color + '20' 
                      : colors.background 
                  }]}
                >
                  <View style={styles.layerItemHeader}>
                    <View style={styles.layerColorName}>
                      <View style={[styles.layerItemColor, { backgroundColor: layer.color }]} />
                      <Text style={[styles.layerItemName, { color: colors.text }]}>
                        {layer.name}
                      </Text>
                    </View>
                    <Text style={[styles.layerItemDepth, { color: colors.primary }]}>
                      {layer.depth}м
                    </Text>
                  </View>
                  
                  <Text style={[styles.layerItemDesc, { color: colors.secondary }]}>
                    {layer.description}
                  </Text>
                  
                  <View style={styles.layerStatus}>
                    {totalDepth >= layer.depth ? (
                      <View style={styles.completedBadge}>
                        <Ionicons name="checkmark" size={12} color="white" />
                        <Text style={styles.completedText}>Өтілді</Text>
                      </View>
                    ) : (
                      <Text style={[styles.pendingText, { color: colors.secondary }]}>
                        {layer.depth - Math.floor(totalDepth)}м қалды
                      </Text>
                    )}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Модальное окно всей истории */}
      <Modal
        visible={showHistoryModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowHistoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Барлық жұмыстар ({progressHistory.length})
              </Text>
              <TouchableOpacity onPress={() => setShowHistoryModal(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            
            {progressHistory.length > 0 ? (
              <ScrollView style={styles.fullHistoryList} showsVerticalScrollIndicator={false}>
                {progressHistory.map((entry) => (
                  <View 
                    key={entry.id} 
                    style={[styles.fullHistoryItem, { 
                      borderLeftColor: colors.primary,
                      backgroundColor: colors.background,
                      marginBottom: 10 
                    }]}
                  >
                    <View style={styles.fullHistoryItemHeader}>
                      <View style={styles.fullHistoryDateSection}>
                        <Ionicons name="calendar" size={16} color={colors.secondary} />
                        <Text style={[styles.fullHistoryDate, { color: colors.text }]}>
                          {formatDate(entry.date)}
                        </Text>
                      </View>
                      
                      <TouchableOpacity
                        style={styles.deleteHistoryButton}
                        onPress={() => deleteHistoryEntry(entry.id)}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                    
                    {entry.note && (
                      <Text style={[styles.fullHistoryNote, { color: colors.text }]}>
                        {entry.note}
                      </Text>
                    )}
                    
                    <View style={styles.fullHistoryFooter}>
                      <View style={[styles.fullHistoryDepthBadge, { backgroundColor: colors.primary + '30' }]}>
                        <Ionicons name="trending-up" size={14} color={colors.primary} />
                        <Text style={[styles.fullHistoryDepthText, { color: colors.primary }]}>
                          +{entry.depth} метр
                        </Text>
                      </View>
                      
                      <View style={styles.fullHistoryMood}>
                        <Ionicons 
                          name={entry.mood === 'good' ? 'happy' : entry.mood === 'neutral' ? 'neutral' : 'sad'} 
                          size={16} 
                          color={entry.mood === 'good' ? '#4CAF50' : entry.mood === 'neutral' ? '#FF9800' : '#F44336'} 
                        />
                        <Text style={[styles.fullHistoryMoodText, { 
                          color: entry.mood === 'good' ? '#4CAF50' : entry.mood === 'neutral' ? '#FF9800' : '#F44336' 
                        }]}>
                          {entry.mood === 'good' ? 'Жақсы' : entry.mood === 'neutral' ? 'Қалыпты' : 'Нашар'}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.emptyModalHistory}>
                <Ionicons name="time-outline" size={48} color={colors.border} />
                <Text style={[styles.emptyModalHistoryText, { color: colors.secondary }]}>
                  Жұмыс тарихы бос
                </Text>
                <Text style={[styles.emptyModalHistorySubtext, { color: colors.secondary }]}>
                  Бірінші жұмысты бастау үшін төмендегі түймені басыңыз
                </Text>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Модальное окно подтверждения сброса */}
      <Modal
        visible={showResetConfirm}
        animationType="fade"
        transparent
        onRequestClose={() => setShowResetConfirm(false)}
      >
        <View style={[styles.modalOverlay, { justifyContent: 'center', alignItems: 'center' }]}>
          <View style={[styles.confirmModalContent, { backgroundColor: colors.card }]}>
            <View style={styles.confirmIcon}>
              <Ionicons name="warning" size={48} color={colors.danger} />
            </View>
            
            <Text style={[styles.confirmTitle, { color: colors.text }]}>
              Шыңырауды қалпына келтіру
            </Text>
            
            <Text style={[styles.confirmText, { color: colors.secondary }]}>
              Сіз шыңырауыңызды толығымен қалпына келтіргіңіз келе ме? Бұл операция:
              {"\n\n"}• Барлық тереңдік жоғалады
              {"\n"}• Барлық жұмыс тарихы өшіріледі
              {"\n"}• Күндер сериясы нөлге қайтарылады
              {"\n\n"}Бұл әрекетті кері қайтару мүмкін емес.
            </Text>
            
            <View style={styles.confirmButtons}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmCancel, { borderColor: colors.border }]}
                onPress={() => setShowResetConfirm(false)}
              >
                <Text style={[styles.confirmButtonText, { color: colors.text }]}>
                  Болдырмау
                </Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={[styles.confirmButton, styles.confirmReset, { backgroundColor: colors.danger }]}
                onPress={resetProgress}
              >
                <Text style={[styles.confirmButtonText, { color: 'white' }]}>
                  Қалпына келтіру
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Animated.ScrollView>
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
  loadingContent: {
    alignItems: 'center',
  },
  wellContainerLoading: {
    width: 100,
    height: 150,
    borderWidth: 2,
    borderRadius: 50,
    overflow: 'hidden',
    marginBottom: 20,
  },
  wellWallLoading: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  waterLoading: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '30%',
    borderRadius: 50,
  },
  loadingText: {
    fontSize: 16,
    marginTop: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 10,
  },
  headerLeft: {
    flex: 1,
  },
  greeting: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  headerStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  streakText: {
    fontSize: 14,
    fontWeight: '600',
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  levelText: {
    fontSize: 12,
    fontWeight: '600',
  },
  goalCard: {
    ...AppStyles.card,
    marginHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  goalTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  goalText: {
    fontSize: 16,
    lineHeight: 22,
    marginBottom: 16,
  },
  goalInput: {
    borderWidth: 2,
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  editButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  editButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  editButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  editGoalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  editGoalButtonText: {
    fontSize: 14,
  },
  wellSection: {
    marginHorizontal: 20,
    marginBottom: 24,
  },
  wellHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  wellHeaderButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  layersButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 4,
  },
  layersButtonText: {
    fontSize: 12,
  },
  wellVisualization: {
    alignItems: 'center',
    marginBottom: 20,
  },
  wellContainer: {
    width: 180,
    height: 300,
    borderWidth: 2,
    borderRadius: 90,
    overflow: 'hidden',
    position: 'relative',
    marginBottom: 16,
  },
  wellWall: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  geologicalLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  waterContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  water: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  ripple: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 20,
    backgroundColor: 'white',
    borderRadius: 10,
    opacity: 0.3,
  },
  bubbleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  bubble: {
    position: 'absolute',
    width: 8,
    height: 8,
    backgroundColor: 'white',
    borderRadius: 4,
    bottom: 0,
    opacity: 0.6,
  },
  waterSurface: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 30,
    borderTopWidth: 2,
    borderTopColor: '#1E90FF',
  },
  depthIndicator: {
    position: 'absolute',
    right: -40,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  depthValue: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  depthLine: {
    width: 20,
    height: 2,
  },
  layerInfo: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 12,
    gap: 12,
    width: '100%',
  },
  layerColorIndicator: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  layerColor: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  layerDetails: {
    flex: 1,
  },
  layerName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  layerDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 4,
  },
  nextLayerText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressContainer: {
    marginTop: 12,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressLabel: {
    fontSize: 14,
  },
  progressPercent: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  progressBar: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
  },
  mainButton: {
    borderRadius: 20,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 24,
    gap: 12,
  },
  buttonTextContainer: {
    flex: 1,
  },
  mainButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  mainButtonSubtext: {
    color: 'white',
    fontSize: 12,
    opacity: 0.8,
  },
  statsCard: {
    ...AppStyles.card,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRightWidth: 1,
  },
  statValue: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 4,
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
  seeAllText: {
    fontSize: 14,
    fontWeight: '500',
  },
  historyList: {},
  historyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  historyItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  historyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  historyDate: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  historyNote: {
    fontSize: 14,
  },
  depthBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  depthBadgeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyHistory: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyHistoryText: {
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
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
    paddingBottom: '15%',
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
  layersList: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  layerItem: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 16,
    borderLeftWidth: 4,
  },
  layerItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  layerColorName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  layerItemColor: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  layerItemName: {
    fontSize: 16,
    fontWeight: '600',
  },
  layerItemDepth: {
    fontSize: 14,
    fontWeight: '600',
  },
  layerItemDesc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
  layerStatus: {
    alignItems: 'flex-start',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4CAF50',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  completedText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  pendingText: {
    fontSize: 12,
  },
  // Стили для полной истории
  fullHistoryList: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  fullHistoryItem: {
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    marginBottom: 16,
  },
  fullHistoryItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fullHistoryDateSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  fullHistoryDate: {
    fontSize: 14,
    fontWeight: '500',
  },
  deleteHistoryButton: {
    padding: 6,
  },
  fullHistoryNote: {
    fontSize: 15,
    lineHeight: 20,
    marginBottom: 12,
  },
  fullHistoryFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fullHistoryDepthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    gap: 6,
  },
  fullHistoryDepthText: {
    fontSize: 14,
    fontWeight: '600',
  },
  fullHistoryMood: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullHistoryMoodText: {
    fontSize: 13,
    fontWeight: '500',
  },
  emptyModalHistory: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyModalHistoryText: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyModalHistorySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  // Стили для модального окна подтверждения
  confirmModalContent: {
    width: width * 0.85,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  confirmIcon: {
    marginBottom: 20,
  },
  confirmTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  confirmText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'left',
    marginBottom: 24,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmCancel: {
    borderWidth: 1,
  },
  confirmReset: {
    backgroundColor: '#FF3B30',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});