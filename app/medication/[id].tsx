import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useMedications } from '@/hooks/useMedications';
import { useTextGeneration } from '@fastshot/ai';
import { formatExpiryDate, getExpiryStatus, daysUntilExpiry } from '@/types/medication';
import { cancelExpiryNotifications } from '@/hooks/useNotifications';
import * as Haptics from 'expo-haptics';

function InfoRow({ label, value, emoji }: { label: string; value: string; emoji?: string }) {
  if (!value) return null;
  return (
    <View style={rowStyles.container}>
      <Text style={rowStyles.label}>{emoji ? `${emoji} ${label}` : label}</Text>
      <Text style={rowStyles.value}>{value}</Text>
    </View>
  );
}

const rowStyles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  label: {
    fontSize: 12,
    fontWeight: Typography.weights.semiBold,
    color: Colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  value: {
    fontSize: 16,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
    lineHeight: 22,
  },
});

export default function MedicationDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getMedicationById, decrementPillCount, incrementPillCount, deleteMedication, saveAiInsight, reload } = useMedications();
  const { generateText, isLoading: aiLoading } = useTextGeneration();

  const [med, setMed] = useState(getMedicationById(id ?? ''));
  const [insightExpanded, setInsightExpanded] = useState(false);
  const insightHeight = useRef(new Animated.Value(0)).current;

  useFocusEffect(
    useCallback(() => {
      reload().then(() => {
        setMed(getMedicationById(id ?? ''));
      });
    }, [id, reload, getMedicationById])
  );

  const refreshMed = useCallback(() => {
    setMed(getMedicationById(id ?? ''));
  }, [id, getMedicationById]);

  if (!med) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnIcon}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Not Found</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>💊</Text>
          <Text style={styles.emptyText}>Medication not found</Text>
          <TouchableOpacity onPress={() => router.back()} style={styles.emptyBtn}>
            <Text style={styles.emptyBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const expiryStatus = getExpiryStatus(med.expiryDate);
  const days = daysUntilExpiry(med.expiryDate);

  const statusConfig = {
    safe: { bg: Colors.mintGreenLight, color: Colors.mintGreen, label: '✅ Safe to Use', banner: Colors.mintGreenLight },
    expiring_soon: { bg: '#FFF3E0', color: Colors.expiringSoon, label: `⏰ Expires in ${days} days`, banner: '#FFF3E0' },
    expired: { bg: Colors.coralRedLight, color: Colors.coralRed, label: '⚠️ Expired — Do Not Use', banner: Colors.coralRedLight },
  }[expiryStatus];

  const handleDecrement = async () => {
    if (med.pillCount <= 0) {
      Alert.alert('No Pills', 'Pill count is already at 0.');
      return;
    }
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await decrementPillCount(med.id);
    refreshMed();
  };

  const handleIncrement = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await incrementPillCount(med.id);
    refreshMed();
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Medication',
      `Are you sure you want to remove ${med.name} from your vault? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await cancelExpiryNotifications(med.id);
            await deleteMedication(med.id);
            router.replace('/(tabs)/vault');
          },
        },
      ]
    );
  };

  const handleGetInsight = async () => {
    if (med.aiInsight) {
      // Toggle expand
      setInsightExpanded((prev) => {
        const toValue = prev ? 0 : 1;
        Animated.spring(insightHeight, { toValue, useNativeDriver: false, tension: 80, friction: 10 }).start();
        return !prev;
      });
      return;
    }

    if (!med.composition) {
      Alert.alert('No Composition', 'Please add the composition/ingredients to get AI insights.');
      return;
    }

    try {
      const insight = await generateText(`You are a pharmacist explaining medication to a patient. Given this drug composition: "${med.composition}"

Explain in simple, plain language (no medical jargon):
1. What this medication is typically used to treat (2-3 sentences)
2. Key ingredients and what they do (brief)
3. Important warning or precaution (1 sentence)

Keep it friendly, clear, and concise — suitable for someone with no medical background. Do NOT recommend dosage or replace medical advice.`);

      if (insight) {
        await saveAiInsight(med.id, insight);
        refreshMed();
        setInsightExpanded(true);
        Animated.spring(insightHeight, { toValue: 1, useNativeDriver: false, tension: 80, friction: 10 }).start();
      }
    } catch (err) {
      console.error('AI insight error:', err);
      Alert.alert('Error', 'Failed to generate AI insight. Please try again.');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{med.name}</Text>
        <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
          <Text style={styles.deleteBtnText}>🗑️</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
      >
        {/* Status Banner */}
        <View style={[styles.statusBanner, { backgroundColor: statusConfig.banner }]}>
          <Text style={[styles.statusText, { color: statusConfig.color }]}>{statusConfig.label}</Text>
        </View>

        {/* Photo */}
        {med.photoUri ? (
          <TouchableOpacity
            onPress={() => router.push({ pathname: '/medication/photo', params: { uri: med.photoUri, name: med.name } })}
            style={styles.photoContainer}
            activeOpacity={0.9}
          >
            <Image source={{ uri: med.photoUri }} style={styles.photo} resizeMode="cover" />
            <View style={styles.photoOverlay}>
              <Text style={styles.photoOverlayText}>🔍 Tap for full view</Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* Pill Counter */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>💊 Pill Tracker</Text>
          <View style={styles.pillCounter}>
            <TouchableOpacity
              style={[styles.counterBtn, styles.decrementBtn]}
              onPress={handleDecrement}
              disabled={med.pillCount <= 0}
            >
              <Text style={styles.counterBtnText}>−</Text>
            </TouchableOpacity>
            <View style={styles.counterDisplay}>
              <Text style={styles.counterNum}>{med.pillCount}</Text>
              <Text style={styles.counterLabel}>pills remaining</Text>
            </View>
            <TouchableOpacity
              style={[styles.counterBtn, styles.incrementBtn]}
              onPress={handleIncrement}
            >
              <Text style={styles.counterBtnText}>+</Text>
            </TouchableOpacity>
          </View>
          {med.pillCount === 0 && (
            <Text style={styles.pillWarning}>⚠️ Stock depleted — consider refilling</Text>
          )}
          {med.pillCount > 0 && med.pillCount <= 5 && (
            <Text style={styles.pillWarning}>⚠️ Low stock — only {med.pillCount} pills left</Text>
          )}
        </View>

        {/* Details */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>📋 Medication Details</Text>
          <InfoRow label="Medicine Name" emoji="💊" value={med.name} />
          <InfoRow label="Composition" emoji="🧪" value={med.composition} />
          <InfoRow label="Expiry Date" emoji="📅" value={formatExpiryDate(med.expiryDate)} />
          <InfoRow label="Manufacturing Date" emoji="🏭" value={formatExpiryDate(med.manufacturingDate)} />
          <InfoRow label="Category" emoji="📁" value={
            med.category === 'current' ? 'Current Medications' :
            med.category === 'firstaid' ? 'First Aid Kit' : 'Expired'
          } />
          {med.notes ? <InfoRow label="Notes" emoji="📝" value={med.notes} /> : null}
          <InfoRow label="Added to Vault" emoji="🕐" value={new Date(med.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })} />
        </View>

        {/* AI Insights */}
        <View style={styles.card}>
          <View style={styles.insightHeader}>
            <View>
              <Text style={styles.cardTitle}>🤖 AI Composition Insight</Text>
              <Text style={styles.insightSub}>{"Understand what's in this medicine"}</Text>
            </View>
            <TouchableOpacity
              style={[styles.insightBtn, aiLoading && styles.insightBtnDisabled]}
              onPress={handleGetInsight}
              disabled={aiLoading}
            >
              {aiLoading ? (
                <ActivityIndicator color={Colors.textOnDark} size="small" />
              ) : (
                <Text style={styles.insightBtnText}>{med.aiInsight ? (insightExpanded ? 'Hide' : 'Show') : 'Explain'}</Text>
              )}
            </TouchableOpacity>
          </View>

          {med.aiInsight && insightExpanded && (
            <View style={styles.insightContent}>
              <Text style={styles.insightText}>{med.aiInsight}</Text>
              <Text style={styles.insightDisclaimer}>
                ⚕️ This is for informational purposes only. Always consult a healthcare professional.
              </Text>
            </View>
          )}

          {!med.aiInsight && !aiLoading && (
            <Text style={styles.insightPrompt}>
              {`Tap "Explain" to get a plain-language explanation of the composition ingredients.`}
            </Text>
          )}
          {aiLoading && (
            <View style={styles.insightLoading}>
              <Text style={styles.insightLoadingText}>🤖 AI is analyzing the composition...</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.cadetBlue,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtnIcon: {
    fontSize: 22,
    color: Colors.textOnDark,
    fontWeight: Typography.weights.bold,
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnText: {
    fontSize: 20,
  },
  content: {
    padding: Spacing.base,
    gap: Spacing.md,
  },
  statusBanner: {
    borderRadius: Radii.lg,
    padding: Spacing.md,
    alignItems: 'center',
  },
  statusText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
  },
  photoContainer: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  photo: {
    width: '100%',
    height: 200,
    backgroundColor: Colors.background,
  },
  photoOverlay: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: Radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  photoOverlayText: {
    fontSize: 12,
    color: Colors.textOnDark,
    fontWeight: Typography.weights.medium,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  pillCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
  },
  counterBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  decrementBtn: {
    backgroundColor: Colors.coralRedLight,
    borderWidth: 2,
    borderColor: Colors.coralRed,
  },
  incrementBtn: {
    backgroundColor: Colors.mintGreenLight,
    borderWidth: 2,
    borderColor: Colors.mintGreen,
  },
  counterBtnText: {
    fontSize: 26,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    lineHeight: 30,
  },
  counterDisplay: {
    alignItems: 'center',
  },
  counterNum: {
    fontSize: 48,
    fontWeight: Typography.weights.extraBold,
    color: Colors.cadetBlue,
    lineHeight: 56,
  },
  counterLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  pillWarning: {
    fontSize: 13,
    color: Colors.expiringSoon,
    textAlign: 'center',
    marginTop: Spacing.md,
    fontWeight: Typography.weights.medium,
  },
  insightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  insightSub: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  insightBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  insightBtnDisabled: {
    opacity: 0.6,
  },
  insightBtnText: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  insightContent: {
    backgroundColor: `${Colors.cadetBlue}0D`,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  insightText: {
    fontSize: 15,
    color: Colors.textPrimary,
    lineHeight: 24,
  },
  insightDisclaimer: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginTop: Spacing.md,
    fontStyle: 'italic',
    lineHeight: 18,
  },
  insightPrompt: {
    fontSize: 14,
    color: Colors.textTertiary,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  insightLoading: {
    paddingVertical: Spacing.md,
  },
  insightLoadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: Spacing.base },
  emptyText: {
    fontSize: 18,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  emptyBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  emptyBtnText: {
    fontSize: 16,
    color: Colors.textOnDark,
    fontWeight: Typography.weights.bold,
  },
});
