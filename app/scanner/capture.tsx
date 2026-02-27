import React, { useRef, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { CameraView, useCameraPermissions, CameraType } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii } from '@/constants/theme';
import { useImageAnalysis } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');
const VIEWFINDER_SIZE = width * 0.85;

interface ExtractedData {
  name: string;
  composition: string;
  expiryDate: string;
  manufacturingDate: string;
}

function parseMedData(raw: string): ExtractedData {
  const result: ExtractedData = {
    name: '',
    composition: '',
    expiryDate: '',
    manufacturingDate: '',
  };

  const lines = raw.split('\n');
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('name:') || lower.includes('medicine name:')) {
      result.name = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('composition:') || lower.includes('ingredients:') || lower.includes('contains:')) {
      result.composition = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('expiry:') || lower.includes('exp:') || lower.includes('expiration:') || lower.includes('use before:') || lower.includes('exp date:')) {
      const rawDate = line.split(':').slice(1).join(':').trim();
      result.expiryDate = parseToISODate(rawDate);
    } else if (lower.includes('mfg:') || lower.includes('mfd:') || lower.includes('manufactured:') || lower.includes('manufacturing date:') || lower.includes('mfg date:')) {
      const rawDate = line.split(':').slice(1).join(':').trim();
      result.manufacturingDate = parseToISODate(rawDate);
    }
  }

  // Fallback: try to find name from first non-empty line that's not a date
  if (!result.name) {
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && !trimmed.toLowerCase().startsWith('composition') && trimmed.length > 2) {
        result.name = trimmed;
        break;
      }
    }
  }

  return result;
}

function parseToISODate(rawDate: string): string {
  if (!rawDate) return '';
  // Try common formats: MM/YYYY, MM-YYYY, MMM YYYY, DD/MM/YYYY, YYYY-MM-DD
  const cleaned = rawDate.trim();

  // Already ISO format
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  // MM/YYYY or MM-YYYY
  const mmYYYY = cleaned.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mmYYYY) return `${mmYYYY[2]}-${mmYYYY[1].padStart(2, '0')}-01`;

  // DD/MM/YYYY
  const ddMMYYYY = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ddMMYYYY) return `${ddMMYYYY[3]}-${ddMMYYYY[2].padStart(2, '0')}-${ddMMYYYY[1].padStart(2, '0')}`;

  // Try native Date parse
  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];

  return cleaned;
}

export default function CaptureScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { analyzeImage } = useImageAnalysis();

  // Pulse animation
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.6)).current;

  const startPulse = useCallback(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseOpacity, { toValue: 0.15, duration: 700, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(pulseAnim, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseOpacity, { toValue: 0.6, duration: 700, useNativeDriver: true }),
        ]),
      ])
    );
    pulse.start();
    return pulse;
  }, [pulseAnim, pulseOpacity]);

  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing || isAnalyzing) return;
    try {
      setIsCapturing(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, base64: false });
      if (!photo?.uri) throw new Error('Failed to capture photo');

      setIsCapturing(false);
      setIsAnalyzing(true);
      const pulseAnimation = startPulse();

      const result = await analyzeImage({
        imageUrl: photo.uri,
        prompt: `You are a medical label OCR expert. Analyze this medicine strip/packaging image and extract the following information. Return ONLY these lines in this exact format:
Medicine Name: [exact medicine name from the packaging]
Composition: [active ingredients and their strengths, e.g., Paracetamol 500mg + Caffeine 30mg]
Expiry Date: [exact expiry date as printed, e.g., 03/2026 or 2026-03-01]
Manufacturing Date: [exact manufacturing date as printed, e.g., 03/2024]
If any field is not visible or cannot be determined, write: [Not Found]`,
      });

      pulseAnimation.stop();
      pulseAnim.setValue(1);
      pulseOpacity.setValue(0.6);
      setIsAnalyzing(false);

      const extracted = parseMedData(result ?? '');

      router.push({
        pathname: '/scanner/confirm',
        params: {
          photoUri: photo.uri,
          name: extracted.name,
          composition: extracted.composition,
          expiryDate: extracted.expiryDate,
          manufacturingDate: extracted.manufacturingDate,
          rawAI: result ?? '',
        },
      });
    } catch (err) {
      console.error('Capture error:', err);
      setIsCapturing(false);
      setIsAnalyzing(false);
      pulseAnim.setValue(1);
      pulseOpacity.setValue(0.6);
      Alert.alert('Error', 'Failed to analyze the image. Please try again with better lighting.');
    }
  };

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <View style={[styles.permissionContainer, { paddingTop: insets.top }]}>
        <Text style={styles.permissionEmoji}>📷</Text>
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionSubtitle}>
          MediScan needs camera access to scan your medicine strips and extract information.
        </Text>
        <TouchableOpacity style={styles.permissionBtn} onPress={requestPermission}>
          <Text style={styles.permissionBtnText}>Grant Camera Access</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelLink}>
          <Text style={styles.cancelLinkText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
      />

      {/* Dark overlay */}
      <View style={styles.overlay} />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.scanTitle}>Scan Medicine Strip</Text>
        <TouchableOpacity
          onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
          style={styles.flipBtn}
          disabled={isAnalyzing}
        >
          <Text style={styles.flipBtnText}>↔️</Text>
        </TouchableOpacity>
      </View>

      {/* Viewfinder */}
      <View style={styles.viewfinderContainer}>
        <Animated.View
          style={[
            styles.pulseRing,
            {
              transform: [{ scale: pulseAnim }],
              opacity: pulseOpacity,
            },
          ]}
        />
        <View style={styles.viewfinder}>
          {/* Corner markers */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {isAnalyzing && (
            <View style={styles.analyzingOverlay}>
              <ActivityIndicator color={Colors.textOnDark} size="large" />
              <Text style={styles.analyzingText}>🤖 AI Analyzing Strip...</Text>
              <Text style={styles.analyzingSubText}>Extracting medicine details</Text>
            </View>
          )}
        </View>
      </View>

      {/* Instruction */}
      <View style={styles.instructionContainer}>
        <Text style={styles.instruction}>
          {isAnalyzing
            ? 'Please wait while AI reads the details...'
            : 'Position the medicine strip within the frame'}
        </Text>
        <Text style={styles.instructionSub}>
          {isAnalyzing ? '' : '💡 Good lighting gives better results'}
        </Text>
      </View>

      {/* Capture button */}
      <View style={[styles.captureContainer, { paddingBottom: insets.bottom + Spacing.xl }]}>
        <TouchableOpacity
          style={[styles.captureBtn, (isCapturing || isAnalyzing) && styles.captureBtnDisabled]}
          onPress={handleCapture}
          disabled={isCapturing || isAnalyzing}
          activeOpacity={0.8}
        >
          {isCapturing ? (
            <ActivityIndicator color={Colors.cadetBlue} />
          ) : (
            <View style={styles.captureBtnInner} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
    zIndex: 10,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: Colors.textOnDark,
    fontSize: 16,
    fontWeight: Typography.weights.bold,
  },
  scanTitle: {
    fontSize: 17,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  flipBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  flipBtnText: {
    fontSize: 18,
  },
  viewfinderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 60,
  },
  pulseRing: {
    position: 'absolute',
    width: VIEWFINDER_SIZE + 40,
    height: VIEWFINDER_SIZE * 0.65 + 40,
    borderRadius: Radii.xl,
    borderWidth: 2,
    borderColor: Colors.cadetBlueLight,
    backgroundColor: 'transparent',
  },
  viewfinder: {
    width: VIEWFINDER_SIZE,
    height: VIEWFINDER_SIZE * 0.6,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: Colors.textOnDark,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: Radii.sm,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: Radii.sm,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: Radii.sm,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: Radii.sm,
  },
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(74, 123, 157, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: Radii.lg,
    gap: Spacing.sm,
  },
  analyzingText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
    marginTop: Spacing.sm,
  },
  analyzingSubText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
  instructionContainer: {
    position: 'absolute',
    bottom: 180,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    gap: 6,
  },
  instruction: {
    fontSize: 15,
    fontWeight: Typography.weights.medium,
    color: Colors.textOnDark,
    textAlign: 'center',
  },
  instructionSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
  },
  captureContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  captureBtn: {
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: Colors.textOnDark,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnDisabled: {
    opacity: 0.5,
  },
  captureBtnInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.textOnDark,
    borderWidth: 2,
    borderColor: Colors.cadetBlue,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  permissionEmoji: {
    fontSize: 64,
    marginBottom: Spacing.base,
  },
  permissionTitle: {
    fontSize: 24,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  permissionSubtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  permissionBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    marginBottom: Spacing.md,
  },
  permissionBtnText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  cancelLink: {
    padding: Spacing.md,
  },
  cancelLinkText: {
    fontSize: 15,
    color: Colors.cadetBlue,
  },
});
