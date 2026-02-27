import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useMedications } from '@/hooks/useMedications';
import { MedicationCategory } from '@/types/medication';
import { scheduleExpiryNotifications, requestNotificationPermissions } from '@/hooks/useNotifications';

function InputField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  emoji,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  emoji?: string;
}) {
  return (
    <View style={fieldStyles.container}>
      <Text style={fieldStyles.label}>{emoji ? `${emoji} ${label}` : label}</Text>
      <TextInput
        style={[fieldStyles.input, multiline && fieldStyles.multiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder || `Enter ${label.toLowerCase()}`}
        placeholderTextColor={Colors.textTertiary}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
      />
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  container: {
    marginBottom: Spacing.base,
  },
  label: {
    fontSize: 13,
    fontWeight: Typography.weights.semiBold,
    color: Colors.textSecondary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: 12,
    fontSize: 16,
    color: Colors.textPrimary,
    borderWidth: 1.5,
    borderColor: Colors.cardBorder,
    fontWeight: Typography.weights.medium,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
});

const CATEGORIES: { key: MedicationCategory; label: string; emoji: string }[] = [
  { key: 'current', label: 'Current Meds', emoji: '💊' },
  { key: 'firstaid', label: 'First Aid', emoji: '🩹' },
];

export default function ConfirmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    photoUri: string;
    name: string;
    composition: string;
    expiryDate: string;
    manufacturingDate: string;
    rawAI: string;
  }>();

  const { addMedication } = useMedications();

  const [name, setName] = useState(params.name || '');
  const [composition, setComposition] = useState(params.composition || '');
  const [expiryDate, setExpiryDate] = useState(params.expiryDate || '');
  const [manufacturingDate, setManufacturingDate] = useState(params.manufacturingDate || '');
  const [pillCount, setPillCount] = useState('0');
  const [notes, setNotes] = useState('');
  const [category, setCategory] = useState<MedicationCategory>('current');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Required', 'Please enter the medicine name.');
      return;
    }
    if (!params.photoUri) {
      Alert.alert('Error', 'No photo found. Please retake the photo.');
      return;
    }
    if (expiryDate && !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      Alert.alert('Invalid Date', 'Expiry date should be in YYYY-MM-DD format (e.g., 2026-06-01)');
      return;
    }

    try {
      setSaving(true);

      const med = await addMedication({
        name: name.trim(),
        composition: composition.trim(),
        expiryDate: expiryDate.trim(),
        manufacturingDate: manufacturingDate.trim(),
        photoUri: params.photoUri,
        pillCount: parseInt(pillCount, 10) || 0,
        category,
        notes: notes.trim(),
      });

      // Schedule notifications
      const hasPermission = await requestNotificationPermissions();
      if (hasPermission && expiryDate) {
        await scheduleExpiryNotifications(med);
      }

      setSaving(false);
      router.replace(`/medication/${med.id}`);
    } catch (err) {
      console.error('Save error:', err);
      setSaving(false);
      Alert.alert('Error', 'Failed to save medication. Please try again.');
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Text style={styles.backBtnText}>← Retake</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Verify Details</Text>
          <TouchableOpacity
            onPress={handleSave}
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={Colors.textOnDark} size="small" />
            ) : (
              <Text style={styles.saveBtnText}>Save ✓</Text>
            )}
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 40 }]}
        >
          {/* Photo Preview */}
          {params.photoUri ? (
            <View style={styles.photoCard}>
              <Image source={{ uri: params.photoUri }} style={styles.photo} resizeMode="cover" />
              <View style={styles.aiTag}>
                <Text style={styles.aiTagText}>🤖 AI Extracted</Text>
              </View>
            </View>
          ) : null}

          {/* AI Note */}
          <View style={styles.aiNote}>
            <Text style={styles.aiNoteText}>
              ✅ AI has extracted the details below. Please review and correct any errors before saving.
            </Text>
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            <InputField
              label="Medicine Name"
              emoji="💊"
              value={name}
              onChangeText={setName}
              placeholder="e.g., Paracetamol 500mg"
            />
            <InputField
              label="Composition / Ingredients"
              emoji="🧪"
              value={composition}
              onChangeText={setComposition}
              placeholder="e.g., Paracetamol 500mg, Caffeine 30mg"
              multiline
            />
            <InputField
              label="Expiry Date (YYYY-MM-DD)"
              emoji="📅"
              value={expiryDate}
              onChangeText={setExpiryDate}
              placeholder="e.g., 2026-06-01"
            />
            <InputField
              label="Manufacturing Date (YYYY-MM-DD)"
              emoji="🏭"
              value={manufacturingDate}
              onChangeText={setManufacturingDate}
              placeholder="e.g., 2024-01-01"
            />
          </View>

          {/* Category */}
          <View style={styles.formCard}>
            <Text style={styles.sectionLabel}>📁 Category</Text>
            <View style={styles.categoryRow}>
              {CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat.key}
                  style={[styles.categoryBtn, category === cat.key && styles.categoryBtnActive]}
                  onPress={() => setCategory(cat.key)}
                >
                  <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                  <Text style={[styles.categoryLabel, category === cat.key && styles.categoryLabelActive]}>
                    {cat.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Pill Count & Notes */}
          <View style={styles.formCard}>
            <InputField
              label="Initial Pill Count"
              emoji="🔢"
              value={pillCount}
              onChangeText={setPillCount}
              placeholder="0"
            />
            <InputField
              label="Notes (optional)"
              emoji="📝"
              value={notes}
              onChangeText={setNotes}
              placeholder="Dosage instructions, warnings, etc."
              multiline
            />
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cadetBlue,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.base,
    paddingTop: Spacing.sm,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  backBtnText: {
    fontSize: 15,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: Typography.weights.medium,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  saveBtn: {
    backgroundColor: Colors.mintGreen,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: 8,
    minWidth: 70,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  content: {
    padding: Spacing.base,
  },
  photoCard: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    ...Shadows.sm,
    position: 'relative',
  },
  photo: {
    width: '100%',
    height: 200,
    backgroundColor: Colors.background,
  },
  aiTag: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  aiTagText: {
    fontSize: 12,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  aiNote: {
    backgroundColor: `${Colors.mintGreen}18`,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: Colors.mintGreen,
  },
  aiNoteText: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  formCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    marginBottom: Spacing.md,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: Typography.weights.semiBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  categoryRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  categoryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 2,
    borderColor: Colors.cardBorder,
    backgroundColor: Colors.background,
    gap: 6,
  },
  categoryBtnActive: {
    borderColor: Colors.cadetBlue,
    backgroundColor: `${Colors.cadetBlue}15`,
  },
  categoryEmoji: {
    fontSize: 18,
  },
  categoryLabel: {
    fontSize: 14,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
  },
  categoryLabelActive: {
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.bold,
  },
});
