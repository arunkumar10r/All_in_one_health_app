import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  FlatList,
  Animated,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii } from '@/constants/theme';

const { width, height } = Dimensions.get('window');
const ONBOARDING_KEY = '@mediscan_onboarded';

interface OnboardingSlide {
  id: string;
  emoji: string;
  title: string;
  subtitle: string;
  tip?: string;
  bg: string;
}

const slides: OnboardingSlide[] = [
  {
    id: '1',
    emoji: '💊',
    title: 'Welcome to\nMediScan',
    subtitle: 'Your personal Digital Vault for all medications. Never lose track of expiry dates, compositions, or dosage again.',
    bg: Colors.cadetBlue,
  },
  {
    id: '2',
    emoji: '📸',
    title: 'Capture the\nStrip Clearly',
    subtitle: 'Place the medicine strip on a flat, well-lit surface. Hold the camera steady to capture all text in focus.',
    tip: '💡 Good lighting = better AI accuracy',
    bg: '#3A6180',
  },
  {
    id: '3',
    emoji: '🤖',
    title: 'AI Extracts\nAll Details',
    subtitle: 'Our AI instantly reads the Medicine Name, Composition, Expiry & Manufacturing dates from your photo.',
    tip: '✅ Always verify the extracted data',
    bg: '#2D5A7A',
  },
  {
    id: '4',
    emoji: '🔐',
    title: 'Your Digital\nVault',
    subtitle: 'All medications are securely stored on your device. Grouped by Current, First Aid, and Expired for easy access.',
    tip: '🔔 Get expiry alerts automatically',
    bg: Colors.mintGreen,
  },
];

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
      setCurrentIndex(currentIndex + 1);
    } else {
      handleGetStarted();
    }
  };

  const handleGetStarted = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    router.replace('/(tabs)/vault');
  };

  const renderSlide = ({ item }: { item: OnboardingSlide }) => (
    <View style={[styles.slide, { width, backgroundColor: item.bg }]}>
      <View style={styles.slideContent}>
        <View style={styles.emojiContainer}>
          <Text style={styles.emoji}>{item.emoji}</Text>
        </View>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.subtitle}>{item.subtitle}</Text>
        {item.tip && (
          <View style={styles.tipContainer}>
            <Text style={styles.tipText}>{item.tip}</Text>
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <Animated.FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: false,
        })}
        onMomentumScrollEnd={(e) => {
          const index = Math.round(e.nativeEvent.contentOffset.x / width);
          setCurrentIndex(index);
        }}
        scrollEventThrottle={16}
      />

      {/* Bottom Controls */}
      <View style={[styles.controls, { paddingBottom: Math.max(insets.bottom, Spacing.lg) }]}>
        {/* Dots */}
        <View style={styles.dots}>
          {slides.map((_, i) => {
            const inputRange = [(i - 1) * width, i * width, (i + 1) * width];
            const dotWidth = scrollX.interpolate({
              inputRange,
              outputRange: [8, 24, 8],
              extrapolate: 'clamp',
            });
            const opacity = scrollX.interpolate({
              inputRange,
              outputRange: [0.4, 1, 0.4],
              extrapolate: 'clamp',
            });
            return (
              <Animated.View
                key={i}
                style={[styles.dot, { width: dotWidth, opacity }]}
              />
            );
          })}
        </View>

        {/* Buttons */}
        <View style={styles.buttonRow}>
          {currentIndex < slides.length - 1 && (
            <TouchableOpacity onPress={handleGetStarted} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={handleNext}
            style={[styles.nextBtn, currentIndex === slides.length - 1 && styles.getStartedBtn]}
          >
            <Text style={[styles.nextText, currentIndex === slides.length - 1 && { color: Colors.cadetBlue }]}>
              {currentIndex === slides.length - 1 ? "Let's Go →" : 'Next →'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.cadetBlue,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    height,
  },
  slideContent: {
    paddingHorizontal: Spacing.xxl,
    alignItems: 'center',
    marginTop: -80,
  },
  emojiContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.xl,
  },
  emoji: {
    fontSize: 56,
  },
  title: {
    fontSize: 34,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textOnDark,
    textAlign: 'center',
    lineHeight: 42,
    marginBottom: Spacing.base,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: Typography.weights.regular,
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: Spacing.lg,
  },
  tipContainer: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    marginTop: Spacing.sm,
  },
  tipText: {
    fontSize: 14,
    color: Colors.textOnDark,
    fontWeight: Typography.weights.medium,
  },
  controls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.base,
    backgroundColor: 'transparent',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.lg,
    gap: 6,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.textOnDark,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.md,
  },
  skipBtn: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  skipText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: Typography.weights.medium,
  },
  nextBtn: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: Radii.full,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  getStartedBtn: {
    backgroundColor: Colors.textOnDark,
  },
  nextText: {
    fontSize: 17,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  getStartedText: {
    color: Colors.cadetBlue,
  },
});
