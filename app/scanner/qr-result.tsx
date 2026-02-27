import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Linking,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useTextGeneration } from '@fastshot/ai';
import * as Haptics from 'expo-haptics';

interface ParsedQRInfo {
  type: 'url' | 'medicine' | 'json' | 'text';
  url?: string;
  productName?: string;
  manufacturer?: string;
  batchNo?: string;
  expiryDate?: string;
  manufactureDate?: string;
  authenticity?: string;
  rawData: string;
}

function parseQRData(data: string): ParsedQRInfo {
  const raw = data.trim();

  // Check if it's a URL
  if (/^https?:\/\//i.test(raw)) {
    return { type: 'url', url: raw, rawData: raw };
  }

  // Try JSON parse
  try {
    const parsed = JSON.parse(raw);
    return {
      type: 'json',
      productName: parsed.name || parsed.productName || parsed.product,
      manufacturer: parsed.manufacturer || parsed.company || parsed.brand,
      batchNo: parsed.batch || parsed.batchNo || parsed.lot,
      expiryDate: parsed.expiry || parsed.expiryDate || parsed.exp,
      manufactureDate: parsed.mfg || parsed.manufactureDate || parsed.manufactured,
      authenticity: parsed.authentic || parsed.authenticity,
      rawData: raw,
    };
  } catch {
    // Check if it contains medicine-like key-value pairs
    if (raw.includes('GTIN') || raw.includes('LOT') || raw.includes('EXP') || raw.includes('MFG')) {
      return { type: 'medicine', rawData: raw };
    }
    return { type: 'text', rawData: raw };
  }
}

function InfoRow({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <View style={infoStyles.row}>
      <Text style={infoStyles.icon}>{icon}</Text>
      <View style={infoStyles.content}>
        <Text style={infoStyles.label}>{label}</Text>
        <Text style={infoStyles.value}>{value}</Text>
      </View>
    </View>
  );
}

const infoStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: Spacing.md,
  },
  icon: { fontSize: 22 },
  content: { flex: 1 },
  label: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  value: { fontSize: 15, color: Colors.textPrimary, fontWeight: Typography.weights.medium },
});

export default function QRResultScreen() {
  const { qrData, qrType } = useLocalSearchParams<{ qrData: string; qrType: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { generateText, data: aiAnalysis, isLoading: aiLoading } = useTextGeneration();

  const [info] = useState<ParsedQRInfo>(() => parseQRData(qrData ?? ''));
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 450, useNativeDriver: true }),
    ]).start();

    // Trigger AI analysis
    if (qrData) {
      const prompt = `You are a pharmaceutical expert. Analyze this QR code data from a medicine product:\n\n"${qrData}"\n\nProvide a brief analysis including:\n1. What product this appears to be (if identifiable)\n2. Any expiry or manufacturing information\n3. Authenticity assessment (is this a genuine pharmaceutical QR format?)\n4. Key information extracted\n5. Any safety notes or recommendations\n\nKeep response concise (4-6 sentences) and in plain English.`;
      generateText(prompt);
    }
  }, [qrData, generateText, fadeAnim, slideAnim]);

  const handleOpenURL = async () => {
    if (info.url) {
      try {
        await Linking.openURL(info.url);
      } catch {
        Alert.alert('Error', 'Cannot open this URL.');
      }
    }
  };

  const handleRescan = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.replace({ pathname: '/scanner/capture', params: { mode: 'qr' } });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>QR Code Result</Text>
        <TouchableOpacity onPress={handleRescan} style={styles.rescanBtn}>
          <Text style={styles.rescanText}>Rescan</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.heroCard,
            { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
          ]}
        >
          <View style={styles.qrIcon}>
            <Text style={{ fontSize: 44 }}>
              {info.type === 'url' ? '🌐' : info.type === 'medicine' ? '💊' : info.type === 'json' ? '📦' : '📱'}
            </Text>
          </View>
          <Text style={styles.heroTitle}>
            {info.type === 'url'
              ? 'Website Link'
              : info.type === 'medicine'
              ? 'Medicine Product'
              : info.type === 'json'
              ? 'Product Data'
              : 'QR Code Data'}
          </Text>
          <View style={styles.heroBadge}>
            <View style={styles.heroBadgeDot} />
            <Text style={styles.heroBadgeText}>Scanned Successfully</Text>
          </View>
        </Animated.View>

        {/* Parsed info */}
        {info.type === 'url' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>🌐 Digital Leaflet</Text>
            <InfoRow label="URL" value={info.url ?? ''} icon="🔗" />
            <TouchableOpacity style={styles.openBtn} onPress={handleOpenURL} activeOpacity={0.8}>
              <Text style={styles.openBtnText}>Open Digital Leaflet ↗</Text>
            </TouchableOpacity>
          </View>
        )}

        {info.type === 'json' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📦 Product Information</Text>
            {info.productName && <InfoRow label="Product Name" value={info.productName} icon="💊" />}
            {info.manufacturer && <InfoRow label="Manufacturer" value={info.manufacturer} icon="🏭" />}
            {info.batchNo && <InfoRow label="Batch / Lot No." value={info.batchNo} icon="🔢" />}
            {info.expiryDate && <InfoRow label="Expiry Date" value={info.expiryDate} icon="📅" />}
            {info.manufactureDate && <InfoRow label="Manufacture Date" value={info.manufactureDate} icon="🏗️" />}
            {info.authenticity && (
              <View style={[
                styles.authenticityCard,
                { backgroundColor: info.authenticity.toLowerCase().includes('genuine') ? Colors.mintGreenLight : Colors.sunshineYellowLight }
              ]}>
                <Text style={styles.authenticityIcon}>
                  {info.authenticity.toLowerCase().includes('genuine') ? '✅' : '⚠️'}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.authenticityLabel}>Authenticity</Text>
                  <Text style={styles.authenticityValue}>{info.authenticity}</Text>
                </View>
              </View>
            )}
          </View>
        )}

        {info.type === 'medicine' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>💊 Medicine Data</Text>
            <View style={styles.rawDataCard}>
              <Text style={styles.rawDataText}>{info.rawData}</Text>
            </View>
          </View>
        )}

        {/* AI Analysis */}
        <View style={styles.section}>
          <View style={styles.aiHeader}>
            <Text style={styles.sectionTitle}>🤖 AI Analysis</Text>
            {aiLoading && <ActivityIndicator color={Colors.cadetBlue} size="small" />}
          </View>

          {aiLoading ? (
            <View style={styles.aiLoading}>
              <View style={styles.aiLoadingDot} />
              <View style={[styles.aiLoadingDot, { width: '75%', marginTop: 8 }]} />
              <View style={[styles.aiLoadingDot, { width: '60%', marginTop: 8 }]} />
              <Text style={styles.aiLoadingText}>Newell AI analyzing product data...</Text>
            </View>
          ) : aiAnalysis ? (
            <View style={styles.aiCard}>
              <Text style={styles.aiText}>{aiAnalysis}</Text>
            </View>
          ) : (
            <View style={styles.aiCard}>
              <Text style={styles.aiText}>No analysis available for this QR data.</Text>
            </View>
          )}
        </View>

        {/* Raw Data */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>📄 Raw QR Data</Text>
          <View style={styles.rawDataCard}>
            <Text style={styles.rawDataText} selectable>{info.rawData}</Text>
          </View>
          <Text style={styles.qrTypeText}>Type: {qrType ?? 'QR Code'}</Text>
        </View>

        <View style={{ height: 80 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cadetBlue,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnText: { fontSize: 16, color: Colors.textOnDark, fontWeight: Typography.weights.bold },
  headerTitle: {
    fontSize: 18,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  rescanBtn: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  rescanText: { fontSize: 14, color: Colors.textOnDark, fontWeight: Typography.weights.semiBold },
  content: { padding: Spacing.base, paddingTop: Spacing.md },
  heroCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.md,
  },
  qrIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${Colors.cadetBlue}15`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.mintGreenLight,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  heroBadgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.mintGreen,
  },
  heroBadgeText: {
    fontSize: 13,
    color: Colors.mintGreen,
    fontWeight: Typography.weights.semiBold,
  },
  section: { marginBottom: Spacing.lg },
  sectionTitle: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  openBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  openBtnText: { fontSize: 15, fontWeight: Typography.weights.bold, color: Colors.textOnDark },
  authenticityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    marginBottom: Spacing.sm,
  },
  authenticityIcon: { fontSize: 28 },
  authenticityLabel: {
    fontSize: 11,
    fontWeight: Typography.weights.bold,
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 2,
  },
  authenticityValue: {
    fontSize: 14,
    fontWeight: Typography.weights.semiBold,
    color: Colors.textPrimary,
  },
  aiLoading: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'flex-start',
  },
  aiLoadingDot: {
    height: 12,
    width: '90%',
    backgroundColor: Colors.background,
    borderRadius: 6,
  },
  aiLoadingText: {
    fontSize: 13,
    color: Colors.textTertiary,
    marginTop: Spacing.sm,
    fontStyle: 'italic',
  },
  aiCard: {
    backgroundColor: `${Colors.cadetBlue}08`,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: `${Colors.cadetBlue}20`,
  },
  aiText: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 24,
    fontWeight: Typography.weights.regular,
  },
  rawDataCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  rawDataText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    fontFamily: 'monospace',
  },
  qrTypeText: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: Spacing.xs,
    fontWeight: Typography.weights.medium,
  },
});
