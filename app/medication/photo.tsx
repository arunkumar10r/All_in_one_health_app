import React, { useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  PanResponder,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '@/constants/theme';

const { width, height } = Dimensions.get('window');

export default function PhotoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { uri, name } = useLocalSearchParams<{ uri: string; name: string }>();

  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  const lastX = useRef(0);
  const lastY = useRef(0);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        lastX.current = (translateX as any)._value;
        lastY.current = (translateY as any)._value;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.numberActiveTouches === 1) {
          translateX.setValue(lastX.current + gestureState.dx);
          translateY.setValue(lastY.current + gestureState.dy);
        }
      },
      onPanResponderRelease: () => {
        // Snap back if zoomed out
        if ((scale as any)._value <= 1) {
          Animated.parallel([
            Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
            Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
          ]).start();
        }
      },
    })
  ).current;

  const handleDoubleTap = () => {
    const currentScale = (scale as any)._value;
    if (currentScale > 1) {
      // Reset
      Animated.parallel([
        Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
        Animated.spring(translateX, { toValue: 0, useNativeDriver: true }),
        Animated.spring(translateY, { toValue: 0, useNativeDriver: true }),
      ]).start();
    } else {
      Animated.spring(scale, { toValue: 2.5, useNativeDriver: true }).start();
    }
  };

  if (!uri) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>No image found</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backLink}>← Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar hidden />

      {/* Top Controls */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.photoName} numberOfLines={1}>{name || 'Medicine Photo'}</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* Image */}
      <TouchableOpacity
        activeOpacity={1}
        onPress={handleDoubleTap}
        style={styles.imageContainer}
        {...panResponder.panHandlers}
      >
        <Animated.View
          style={[
            styles.animatedContainer,
            {
              transform: [
                { scale },
                { translateX },
                { translateY },
              ],
            },
          ]}
        >
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="contain"
            transition={300}
          />
        </Animated.View>
      </TouchableOpacity>

      {/* Bottom hint */}
      <View style={[styles.bottomHint, { paddingBottom: insets.bottom + Spacing.base }]}>
        <Text style={styles.hintText}>Double-tap to zoom • Drag to pan</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
    zIndex: 10,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    fontSize: 16,
    color: Colors.textOnDark,
    fontWeight: Typography.weights.bold,
  },
  photoName: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
    marginHorizontal: Spacing.sm,
  },
  imageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  animatedContainer: {
    width,
    height,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  bottomHint: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: Spacing.base,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  hintText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
  },
  errorText: {
    color: Colors.textOnDark,
    fontSize: 18,
    textAlign: 'center',
    marginTop: 200,
  },
  backLink: {
    color: Colors.cadetBlueLight,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
  },
});
