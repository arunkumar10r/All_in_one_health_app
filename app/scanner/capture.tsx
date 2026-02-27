import React, { useRef, useState, useCallback, useEffect } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii } from '@/constants/theme';
import { useImageAnalysis } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');
const VIEWFINDER_W = width * 0.85;
const VIEWFINDER_H_STRIP = VIEWFINDER_W * 0.6;
const VIEWFINDER_H_DOC = VIEWFINDER_W * 1.3;
const VIEWFINDER_H_QR = VIEWFINDER_W * 0.75;

type ScanMode = 'medicine' | 'prescription' | 'qr';

interface ExtractedData {
  name: string;
  composition: string;
  expiryDate: string;
  manufacturingDate: string;
}

function parseMedData(raw: string): ExtractedData {
  const result: ExtractedData = { name: '', composition: '', expiryDate: '', manufacturingDate: '' };
  const lines = raw.split('\n');
  for (const line of lines) {
    const lower = line.toLowerCase();
    if (lower.includes('medicine name:') || lower.includes('name:')) {
      result.name = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('composition:') || lower.includes('ingredients:') || lower.includes('contains:')) {
      result.composition = line.split(':').slice(1).join(':').trim();
    } else if (lower.includes('expiry:') || lower.includes('exp:') || lower.includes('expiration:') || lower.includes('use before:')) {
      result.expiryDate = parseToISODate(line.split(':').slice(1).join(':').trim());
    } else if (lower.includes('mfg:') || lower.includes('mfd:') || lower.includes('manufactured:') || lower.includes('manufacturing date:')) {
      result.manufacturingDate = parseToISODate(line.split(':').slice(1).join(':').trim());
    }
  }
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
  const cleaned = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;
  const mmYYYY = cleaned.match(/^(\d{1,2})[\/\-](\d{4})$/);
  if (mmYYYY) return `${mmYYYY[2]}-${mmYYYY[1].padStart(2, '0')}-01`;
  const ddMMYYYY = cleaned.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (ddMMYYYY) return `${ddMMYYYY[3]}-${ddMMYYYY[2].padStart(2, '0')}-${ddMMYYYY[1].padStart(2, '0')}`;
  const d = new Date(cleaned);
  if (!isNaN(d.getTime())) return d.toISOString().split('T')[0];
  return cleaned;
}

const MODE_CONFIG = {
  medicine: {
    label: '💊',
    title: 'Medicine Strip',
    hint: 'Position the medicine strip within the frame',
    hintSub: '💡 Good lighting gives better results',
    analyzing: '🤖 AI Reading Strip...',
    analyzingSub: 'Extracting medicine details',
    viewfinderHeight: VIEWFINDER_H_STRIP,
  },
  prescription: {
    label: '📋',
    title: 'Prescription',
    hint: 'Hold the prescription flat within the frame',
    hintSub: '💡 Ensure all text is visible and clear',
    analyzing: '🤖 AI Reading Prescription...',
    analyzingSub: 'Extracting medications & instructions',
    viewfinderHeight: VIEWFINDER_H_DOC,
  },
  qr: {
    label: '📱',
    title: 'QR Code',
    hint: 'Point camera at manufacturer QR code',
    hintSub: '💡 Scan auto-detects when QR is in frame',
    analyzing: '📱 Reading QR Code...',
    analyzingSub: 'Retrieving product information',
    viewfinderHeight: VIEWFINDER_H_QR,
  },
};

export default function UniversalScannerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mode: initialMode } = useLocalSearchParams<{ mode?: ScanMode }>();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [isCapturing, setIsCapturing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scanMode, setScanMode] = useState<ScanMode>(initialMode ?? 'medicine');
  const [qrScanned, setQrScanned] = useState(false);
  const { analyzeImage } = useImageAnalysis();

  // ─── Scanning Pulse Line Animation ─────────────────────────────────────────
  const pulseLineY = useRef(new Animated.Value(0)).current;
  const pulseLineOpacity = useRef(new Animated.Value(0)).current;
  const pulseRingScale = useRef(new Animated.Value(1)).current;
  const pulseRingOpacity = useRef(new Animated.Value(0.5)).current;
  const scanLineAnim = useRef<Animated.CompositeAnimation | null>(null);

  const startScanLine = useCallback((height: number) => {
    pulseLineOpacity.setValue(1);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseLineY, {
          toValue: height,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseLineY, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return loop;
  }, [pulseLineY, pulseLineOpacity]);

  const stopScanLine = useCallback(() => {
    scanLineAnim.current?.stop();
    pulseLineOpacity.setValue(0);
    pulseLineY.setValue(0);
  }, [pulseLineY, pulseLineOpacity]);

  // Pulse ring animation (for general scanning)
  const startPulseRing = useCallback(() => {
    return Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(pulseRingScale, { toValue: 1.12, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseRingOpacity, { toValue: 0.1, duration: 700, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(pulseRingScale, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
          Animated.timing(pulseRingOpacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
        ]),
      ])
    );
  }, [pulseRingScale, pulseRingOpacity]);

  const handleCapture = async () => {
    if (!cameraRef.current || isCapturing || isAnalyzing) return;
    try {
      setIsCapturing(true);
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.9, base64: false });
      if (!photo?.uri) throw new Error('Failed to capture photo');

      setIsCapturing(false);
      setIsAnalyzing(true);

      const viewfinderHeight = MODE_CONFIG[scanMode].viewfinderHeight;
      const anim = startScanLine(viewfinderHeight);
      scanLineAnim.current = anim;
      const ringAnim = startPulseRing();
      ringAnim.start();

      let result: string | null = null;

      if (scanMode === 'medicine') {
        result = await analyzeImage({
          imageUrl: photo.uri,
          prompt: `You are a medical label OCR expert. Analyze this medicine strip/packaging image and extract:
Medicine Name: [exact medicine name]
Composition: [active ingredients and strengths, e.g., Paracetamol 500mg]
Expiry Date: [exact expiry date as printed, e.g., 03/2026]
Manufacturing Date: [exact manufacturing date, e.g., 03/2024]
If any field is not visible, write: [Not Found]`,
        });
      } else if (scanMode === 'prescription') {
        result = await analyzeImage({
          imageUrl: photo.uri,
          prompt: `You are a medical prescription reader. Analyze this prescription image and extract:
Doctor: [doctor's full name]
Specialty: [doctor's specialty if shown]
Date: [prescription date]
Then for each medication listed, provide:
Medication: [medicine name]
Dosage: [dosage strength, e.g., 500mg]
Frequency: [how often, e.g., Twice daily]
Duration: [how long, e.g., 7 days]
Instructions: [plain English instructions, e.g., Take 1 tablet after breakfast and dinner]

Plain English Summary: [A 1-2 sentence plain English explanation of the entire prescription, what it treats and key instructions]

Write [Not Found] for any field not visible.`,
        });
      }

      ringAnim.stop();
      stopScanLine();
      pulseRingScale.setValue(1);
      pulseRingOpacity.setValue(0.5);
      setIsAnalyzing(false);

      if (scanMode === 'medicine') {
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
      } else if (scanMode === 'prescription') {
        router.push({
          pathname: '/scanner/prescription-confirm',
          params: {
            photoUri: photo.uri,
            rawAI: result ?? '',
          },
        });
      }
    } catch (err) {
      console.error('Capture error:', err);
      setIsCapturing(false);
      setIsAnalyzing(false);
      stopScanLine();
      pulseRingScale.setValue(1);
      pulseRingOpacity.setValue(0.5);
      Alert.alert('Error', 'Failed to analyze the image. Please try again with better lighting.');
    }
  };

  const handleBarcodeScanned = useCallback(
    ({ data, type }: { data: string; type: string }) => {
      if (qrScanned) return;
      setQrScanned(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.push({
        pathname: '/scanner/qr-result',
        params: { qrData: data, qrType: type },
      });
    },
    [qrScanned, router]
  );

  // Reset QR scanned when mode changes
  useEffect(() => {
    setQrScanned(false);
  }, [scanMode]);

  const modeConfig = MODE_CONFIG[scanMode];
  const viewfinderHeight = modeConfig.viewfinderHeight;

  if (!permission) return <View style={styles.container} />;

  if (!permission.granted) {
    return (
      <View style={[styles.permissionContainer, { paddingTop: insets.top }]}>
        <Text style={styles.permissionEmoji}>📷</Text>
        <Text style={styles.permissionTitle}>Camera Access Required</Text>
        <Text style={styles.permissionSubtitle}>
          MediScan needs camera access to scan medicine strips, prescriptions, and QR codes.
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
        onBarcodeScanned={scanMode === 'qr' ? handleBarcodeScanned : undefined}
        barcodeScannerSettings={
          scanMode === 'qr'
            ? { barcodeTypes: ['qr', 'aztec', 'datamatrix', 'pdf417', 'code128', 'ean13'] }
            : undefined
        }
      />

      {/* Dark overlay */}
      <View style={styles.overlay} />

      {/* Top bar */}
      <View style={[styles.topBar, { paddingTop: insets.top + Spacing.sm }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconCircle}>
          <Text style={styles.closeBtnText}>✕</Text>
        </TouchableOpacity>

        <Text style={styles.scanTitle}>
          {isAnalyzing ? modeConfig.analyzing : `Universal Scanner`}
        </Text>

        <TouchableOpacity
          onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
          style={styles.iconCircle}
          disabled={isAnalyzing}
        >
          <Text style={{ fontSize: 18 }}>↔️</Text>
        </TouchableOpacity>
      </View>

      {/* Mode Selector */}
      <View style={styles.modeSelectorContainer}>
        {(Object.keys(MODE_CONFIG) as ScanMode[]).map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.modeBtn, scanMode === m && styles.modeBtnActive]}
            onPress={() => setScanMode(m)}
            disabled={isAnalyzing}
          >
            <Text style={styles.modeEmoji}>{MODE_CONFIG[m].label}</Text>
            <Text style={[styles.modeLabel, scanMode === m && styles.modeLabelActive]}>
              {MODE_CONFIG[m].title}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Viewfinder with pulse */}
      <View style={styles.viewfinderContainer}>
        {/* Outer pulse ring */}
        <Animated.View
          style={[
            styles.pulseRing,
            {
              width: VIEWFINDER_W + 40,
              height: viewfinderHeight + 40,
              transform: [{ scale: pulseRingScale }],
              opacity: pulseRingOpacity,
            },
          ]}
        />

        {/* Viewfinder box */}
        <View style={[styles.viewfinder, { height: viewfinderHeight }]}>
          {/* Corner markers */}
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />

          {/* Scanning pulse line */}
          {isAnalyzing && (
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: pulseLineY }], opacity: pulseLineOpacity },
              ]}
            />
          )}

          {/* QR active indicator */}
          {scanMode === 'qr' && !isAnalyzing && (
            <View style={styles.qrActiveOverlay}>
              <Text style={styles.qrActiveText}>📱 Auto-scanning for QR...</Text>
            </View>
          )}

          {/* Analyzing overlay */}
          {isAnalyzing && (
            <View style={styles.analyzingOverlay}>
              <ActivityIndicator color={Colors.textOnDark} size="large" />
              <Text style={styles.analyzingText}>{modeConfig.analyzing}</Text>
              <Text style={styles.analyzingSubText}>{modeConfig.analyzingSub}</Text>
            </View>
          )}
        </View>
      </View>

      {/* Instruction */}
      <View style={styles.instructionContainer}>
        <Text style={styles.instruction}>
          {isAnalyzing ? 'Please wait...' : modeConfig.hint}
        </Text>
        {!isAnalyzing && (
          <Text style={styles.instructionSub}>{modeConfig.hintSub}</Text>
        )}
      </View>

      {/* Capture button (hidden in QR mode) */}
      {scanMode !== 'qr' && (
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
      )}

      {/* QR scan status (shown in QR mode instead of capture button) */}
      {scanMode === 'qr' && (
        <View style={[styles.qrStatusContainer, { paddingBottom: insets.bottom + Spacing.xl }]}>
          {qrScanned ? (
            <View style={styles.qrScannedBadge}>
              <ActivityIndicator color={Colors.textOnDark} size="small" />
              <Text style={styles.qrScannedText}>Opening result...</Text>
            </View>
          ) : (
            <Text style={styles.qrHintText}>Hold steady — auto-detects QR codes</Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.4)' },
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
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: { color: Colors.textOnDark, fontSize: 16, fontWeight: Typography.weights.bold },
  scanTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
    flex: 1,
    textAlign: 'center',
  },
  modeSelectorContainer: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.base,
    zIndex: 10,
  },
  modeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  modeBtnActive: {
    backgroundColor: Colors.cadetBlue,
    borderColor: Colors.cadetBlueLight,
  },
  modeEmoji: { fontSize: 16 },
  modeLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    fontWeight: Typography.weights.medium,
  },
  modeLabelActive: { color: Colors.textOnDark, fontWeight: Typography.weights.bold },
  viewfinderContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 60,
  },
  pulseRing: {
    position: 'absolute',
    borderRadius: Radii.xl,
    borderWidth: 2,
    borderColor: Colors.cadetBlueLight,
    backgroundColor: 'transparent',
  },
  viewfinder: {
    width: VIEWFINDER_W,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: Colors.textOnDark },
  cornerTL: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: Radii.sm },
  cornerTR: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: Radii.sm },
  cornerBL: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: Radii.sm },
  cornerBR: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: Radii.sm },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.sunshineYellow,
    shadowColor: Colors.sunshineYellow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 4,
  },
  qrActiveOverlay: {
    position: 'absolute',
    bottom: Spacing.base,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  qrActiveText: {
    fontSize: 13,
    color: Colors.textOnDark,
    backgroundColor: 'rgba(74,123,157,0.8)',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    fontWeight: Typography.weights.medium,
  },
  analyzingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(74, 123, 157, 0.88)',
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
    textAlign: 'center',
  },
  analyzingSubText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
  },
  instructionContainer: {
    position: 'absolute',
    bottom: 190,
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
  captureBtnDisabled: { opacity: 0.5 },
  captureBtnInner: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.textOnDark,
    borderWidth: 2,
    borderColor: Colors.cadetBlue,
  },
  qrStatusContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  qrScannedBadge: {
    flexDirection: 'row',
    gap: Spacing.sm,
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  qrScannedText: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  qrHintText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.75)',
    textAlign: 'center',
    paddingVertical: Spacing.base,
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  permissionEmoji: { fontSize: 64, marginBottom: Spacing.base },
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
  cancelLink: { padding: Spacing.md },
  cancelLinkText: { fontSize: 15, color: Colors.cadetBlue },
});
