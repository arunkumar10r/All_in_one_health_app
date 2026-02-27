import React, { useRef, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Animated,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { usePrescriptions } from '@/hooks/usePrescriptions';
import { useMedications } from '@/hooks/useMedications';
import { PrescribedMedication } from '@/types/prescription';
import * as Haptics from 'expo-haptics';

// ─── Animated Med Card ────────────────────────────────────────────────────────
function MedCard({
  med,
  index,
  onAddToVault,
}: {
  med: PrescribedMedication;
  index: number;
  onAddToVault: (med: PrescribedMedication) => void;
}) {
  const slideAnim = useRef(new Animated.Value(40)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const [expanded, setExpanded] = useState(false);
  const expandAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 450,
        delay: index * 120,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 450,
        delay: index * 120,
        useNativeDriver: true,
      }),
    ]).start();
  }, [slideAnim, opacityAnim, index]);

  const toggleExpand = () => {
    const toValue = expanded ? 0 : 1;
    setExpanded(!expanded);
    Animated.spring(expandAnim, {
      toValue,
      useNativeDriver: false,
      friction: 8,
    }).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const detailsHeight = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 160],
  });

  return (
    <Animated.View
      style={[
        medStyles.card,
        {
          transform: [{ translateY: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      {/* Simplified instruction - always visible */}
      <View style={medStyles.simplifiedRow}>
        <View style={medStyles.simplifiedIcon}>
          <Text style={{ fontSize: 18 }}>✨</Text>
        </View>
        <View style={medStyles.simplifiedContent}>
          <Text style={medStyles.simplifiedLabel}>SIMPLIFIED</Text>
          <Text style={medStyles.simplifiedText}>
            {med.simplifiedInstruction || med.instructions || 'Follow doctor\'s instructions'}
          </Text>
        </View>
      </View>

      {/* Med name row */}
      <TouchableOpacity style={medStyles.nameRow} onPress={toggleExpand} activeOpacity={0.8}>
        <View style={medStyles.nameLeft}>
          <Text style={medStyles.medName}>{med.name || 'Unknown Medication'}</Text>
          {med.dosage ? <Text style={medStyles.dosage}>{med.dosage}</Text> : null}
        </View>
        <Text style={[medStyles.expandIcon, expanded && medStyles.expandIconRotated]}>▼</Text>
      </TouchableOpacity>

      {/* Expandable details */}
      <Animated.View style={[medStyles.details, { maxHeight: detailsHeight, overflow: 'hidden' }]}>
        <View style={medStyles.detailRow}>
          <Text style={medStyles.detailLabel}>Frequency</Text>
          <Text style={medStyles.detailValue}>{med.frequency || '—'}</Text>
        </View>
        <View style={medStyles.detailRow}>
          <Text style={medStyles.detailLabel}>Duration</Text>
          <Text style={medStyles.detailValue}>{med.duration || '—'}</Text>
        </View>
        {med.instructions && med.instructions !== med.simplifiedInstruction && (
          <View style={medStyles.detailRow}>
            <Text style={medStyles.detailLabel}>Full Instructions</Text>
            <Text style={medStyles.detailValue}>{med.instructions}</Text>
          </View>
        )}
        <TouchableOpacity style={medStyles.addBtn} onPress={() => onAddToVault(med)} activeOpacity={0.8}>
          <Text style={medStyles.addBtnText}>+ Add to Medicine Cabinet</Text>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
export default function PrescriptionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { prescriptions, deletePrescription } = usePrescriptions();
  const { addMedication } = useMedications();

  // Unfolding header animation
  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(0)).current;

  const rx = prescriptions.find((p) => p.id === id);

  useEffect(() => {
    if (!rx) return;
    Animated.sequence([
      Animated.timing(headerAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, [rx, headerAnim, contentFade]);

  const headerTranslate = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-60, 0],
  });
  const headerOpacity = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const handleDelete = () => {
    Alert.alert(
      'Delete Prescription',
      'Are you sure you want to permanently delete this prescription?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (id) {
              await deletePrescription(id);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              router.back();
            }
          },
        },
      ]
    );
  };

  const handleAddToVault = async (med: PrescribedMedication) => {
    Alert.alert(
      'Add to Medicine Cabinet',
      `Add "${med.name}" (${med.dosage || 'dosage TBD'}) to your Medicine Cabinet?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Add',
          onPress: async () => {
            try {
              await addMedication({
                name: med.name,
                composition: `${med.dosage}${med.frequency ? ` — ${med.frequency}` : ''}`,
                expiryDate: '',
                manufacturingDate: '',
                photoUri: '',
                pillCount: 0,
                category: 'current',
                notes: med.simplifiedInstruction || med.instructions,
              });
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              Alert.alert('✅ Added!', `${med.name} has been added to your Medicine Cabinet.`);
            } catch {
              Alert.alert('Error', 'Failed to add medication to vault.');
            }
          },
        },
      ]
    );
  };

  if (!rx) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + Spacing.base }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>← Back</Text>
        </TouchableOpacity>
        <View style={styles.center}>
          <Text style={{ fontSize: 48 }}>🤷</Text>
          <Text style={styles.notFoundText}>Prescription not found</Text>
        </View>
      </View>
    );
  }

  const dateStr = rx.date
    ? new Date(rx.date).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date(rx.createdAt).toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Animated Header - Unfolding Effect */}
      <Animated.View
        style={[
          styles.header,
          {
            transform: [{ translateY: headerTranslate }],
            opacity: headerOpacity,
          },
        ]}
      >
        {rx.photoUri ? (
          <Image source={{ uri: rx.photoUri }} style={styles.headerPhoto} resizeMode="cover" />
        ) : (
          <View style={styles.headerPhotoPlaceholder}>
            <Text style={{ fontSize: 60 }}>📋</Text>
          </View>
        )}

        <View style={styles.headerOverlay}>
          <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>←</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={handleDelete} style={styles.deleteBtn}>
            <Text style={styles.deleteBtnText}>🗑️</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.headerInfo}>
          <Text style={styles.doctorName}>
            {rx.doctorName ? `Dr. ${rx.doctorName}` : 'Unknown Doctor'}
          </Text>
          {rx.doctorSpecialty ? (
            <Text style={styles.specialty}>{rx.doctorSpecialty}</Text>
          ) : null}
          <Text style={styles.dateText}>{dateStr}</Text>
        </View>
      </Animated.View>

      {/* Content */}
      <Animated.View style={[styles.content, { opacity: contentFade }]}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Summary Card */}
          {rx.simplifiedSummary ? (
            <View style={styles.summaryCard}>
              <View style={styles.summaryHeader}>
                <Text style={styles.summaryIcon}>💡</Text>
                <Text style={styles.summaryTitle}>Plain English Summary</Text>
              </View>
              <Text style={styles.summaryText}>{rx.simplifiedSummary}</Text>
            </View>
          ) : null}

          {/* Medications */}
          {rx.medications.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                💊 Medications ({rx.medications.length})
              </Text>
              {rx.medications.map((med, idx) => (
                <MedCard
                  key={`${med.name}-${idx}`}
                  med={med}
                  index={idx}
                  onAddToVault={handleAddToVault}
                />
              ))}
            </View>
          ) : null}

          {/* Raw text */}
          {rx.rawText ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>📝 Original Prescription Text</Text>
              <View style={styles.rawTextCard}>
                <Text style={styles.rawText}>{rx.rawText}</Text>
              </View>
            </View>
          ) : null}

          {/* Add all to vault */}
          {rx.medications.length > 0 && (
            <TouchableOpacity
              style={styles.addAllBtn}
              onPress={() => {
                Alert.alert(
                  'Add All Medications',
                  `Add all ${rx.medications.length} medications from this prescription to your Medicine Cabinet?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Add All',
                      onPress: async () => {
                        for (const med of rx.medications) {
                          await handleAddToVault(med);
                        }
                      },
                    },
                  ]
                );
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.addAllBtnText}>💊 Add All to Medicine Cabinet</Text>
            </TouchableOpacity>
          )}

          <View style={{ height: 120 }} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F7F8FA' },
  backBtn: { paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm },
  backBtnText: { fontSize: 16, color: Colors.cadetBlue, fontWeight: Typography.weights.semiBold },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  notFoundText: { fontSize: 18, color: Colors.textSecondary, marginTop: Spacing.base },
  header: {
    backgroundColor: Colors.cadetBlue,
    overflow: 'hidden',
    borderBottomLeftRadius: Radii.xl,
    borderBottomRightRadius: Radii.xl,
  },
  headerPhoto: {
    width: '100%',
    height: 200,
  },
  headerPhotoPlaceholder: {
    width: '100%',
    height: 160,
    backgroundColor: `${Colors.cadetBlue}30`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerOverlay: {
    position: 'absolute',
    top: Spacing.base,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.base,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: { fontSize: 20, color: Colors.textOnDark, fontWeight: Typography.weights.bold },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteBtnText: { fontSize: 18 },
  headerInfo: {
    padding: Spacing.base,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  doctorName: {
    fontSize: 24,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textOnDark,
  },
  specialty: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
    fontWeight: Typography.weights.medium,
  },
  dateText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 4,
  },
  content: { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.base, paddingTop: Spacing.base },
  summaryCard: {
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.sunshineYellow}40`,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  summaryIcon: { fontSize: 20 },
  summaryTitle: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
    color: Colors.sunshineYellowDark,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  summaryText: {
    fontSize: 16,
    color: Colors.textPrimary,
    lineHeight: 24,
    fontWeight: Typography.weights.medium,
  },
  section: { marginBottom: Spacing.lg },
  sectionTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  rawTextCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  rawText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
    fontFamily: 'System',
  },
  addAllBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    marginVertical: Spacing.md,
  },
  addAllBtnText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
});

const medStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  simplifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.sunshineYellowLight,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  simplifiedIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.sunshineYellow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  simplifiedContent: { flex: 1 },
  simplifiedLabel: {
    fontSize: 10,
    fontWeight: Typography.weights.bold,
    color: Colors.sunshineYellowDark,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  simplifiedText: {
    fontSize: 14,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semiBold,
    lineHeight: 20,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
  },
  nameLeft: { flex: 1 },
  medName: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  dosage: {
    fontSize: 13,
    color: Colors.cadetBlue,
    marginTop: 2,
    fontWeight: Typography.weights.medium,
  },
  expandIcon: {
    fontSize: 12,
    color: Colors.textTertiary,
    marginLeft: Spacing.sm,
    transform: [{ rotate: '0deg' }],
  },
  expandIconRotated: { transform: [{ rotate: '180deg' }] },
  details: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    backgroundColor: '#F7F8FA',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: Colors.cardBorder,
  },
  detailLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
  },
  detailValue: {
    fontSize: 13,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.semiBold,
    flex: 1,
    textAlign: 'right',
    marginLeft: Spacing.md,
  },
  addBtn: {
    backgroundColor: `${Colors.cadetBlue}15`,
    borderRadius: Radii.md,
    paddingVertical: Spacing.sm,
    alignItems: 'center',
    marginTop: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.cadetBlue}30`,
  },
  addBtnText: {
    fontSize: 13,
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.semiBold,
  },
});
