import { Platform } from 'react-native';

// Цвета для темы "Шыңырау" (вода/земля/небо/природа)
const tintColorLight = '#2D9596'; // Бирюзовый - вода
const tintColorDark = '#4FC0D0'; // Светло-голубой

export const Colors = {
  light: {
    text: '#1A2C3B', // Тёмно-синий текст
    background: '#F5F1E8', // Светло-бежевый фон (песок)
    tint: tintColorLight,
    icon: '#5D7A8C',
    tabIconDefault: '#8AA2A9',
    tabIconSelected: tintColorLight,
    card: '#FFFFFF',
    border: '#D4C9B8',
    primary: '#2D9596', // Основной бирюзовый (вода)
    secondary: '#9B8C6A', // Землистый (песок/глина)
    accent: '#E76F51', // Акцентный (терракотовый)
    success: '#2E7D32', // Зеленый - успех
    warning: '#ED6C02', // Оранжевый - предупреждение
    danger: '#D32F2F', // Красный - опасность/сброс
    info: '#1976D2', // Синий - информация
    // Новые цвета для геологических слоев
    soil: '#8B4513', // Верхний слой почвы
    clay: '#A0522D', // Глина
    sand: '#DEB887', // Песок
    rock: '#696969', // Камень
    water: '#1E90FF', // Вода
    bedrock: '#2F4F4F', // Коренная порода
  },
  dark: {
    text: '#E8F1F2', // Светлый текст
    background: '#0F1A24', // Тёмно-синий фон (ночное небо)
    tint: tintColorDark,
    icon: '#A8C6D0',
    tabIconDefault: '#6B8A99',
    tabIconSelected: tintColorDark,
    card: '#1A2C3B',
    border: '#2D3E4D',
    primary: '#4FC0D0', // Светло-голубой (вода)
    secondary: '#8AA2A9', // Серо-голубой
    accent: '#FF9A76', // Светло-оранжевый
    success: '#4CAF50', // Светло-зеленый
    warning: '#FF9800', // Оранжевый
    danger: '#F44336', // Красный
    info: '#2196F3', // Синий
    // Новые цвета для геологических слоев (темная тема)
    soil: '#654321',
    clay: '#7A4C32',
    sand: '#B89A77',
    rock: '#555555',
    water: '#00BFFF',
    bedrock: '#3D5A5A',
  },
};

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Noto Sans', sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', system-ui",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, monospace",
  },
});

// Дополнительные стили для приложения
export const AppStyles = {
  container: {
    flex: 1,
  },
  card: {
    borderRadius: 16,
    padding: 16,
    margin: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  button: {
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    fontSize: 16,
  },
  // Новые стили для модальных окон
  modal: {
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.7)',
    },
    content: {
      backgroundColor: '#FFFFFF',
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      maxHeight: '90%',
      paddingBottom: Platform.OS === 'ios' ? 34 : 20, // Safe area для iOS
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 16,
      borderBottomWidth: 1,
      borderBottomColor: '#F0F0F0',
    },
    title: {
      fontSize: 20,
      fontWeight: '700',
    },
  },
  // Стили для шыңырау (колодца)
  well: {
    container: {
      borderRadius: 90,
      borderWidth: 2,
      overflow: 'hidden',
      position: 'relative',
    },
    wall: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
    },
    water: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
    },
    bubble: {
      position: 'absolute',
      borderRadius: 999,
      backgroundColor: 'rgba(255, 255, 255, 0.6)',
    },
  },
};

// Утилитарные функции для работы с темами
export const ThemeUtils = {
  // Градиенты для кнопок и элементов
  gradients: {
    primary: ['#2D9596', '#1E7A7A'],
    water: ['#1E90FF', '#00BFFF', '#87CEEB'],
    success: ['#4CAF50', '#2E7D32'],
    warning: ['#FF9800', '#ED6C02'],
    danger: ['#F44336', '#D32F2F'],
    soil: ['#8B4513', '#A0522D'],
  },
  
  // Тени
  shadows: {
    small: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 2,
    },
    medium: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 4,
    },
    large: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.2,
      shadowRadius: 16,
      elevation: 8,
    },
  },
  
  // Анимации
  animations: {
    scale: (value: number) => ({
      transform: [{ scale: value }],
    }),
    rotate: (degrees: string) => ({
      transform: [{ rotate: degrees }],
    }),
    translateY: (value: number) => ({
      transform: [{ translateY: value }],
    }),
  },
  
  // Функция для создания стилей с темой
  createStyleSheet: (styles: any, theme: 'light' | 'dark') => {
    const colors = Colors[theme];
    return StyleSheet.create(
      Object.keys(styles).reduce((acc, key) => {
        acc[key] = typeof styles[key] === 'function' 
          ? styles[key](colors)
          : styles[key];
        return acc;
      }, {} as any)
    );
  },
};