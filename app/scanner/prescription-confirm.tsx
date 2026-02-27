import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { usePrescriptions } from '@/hooks/usePrescriptions';
import { parsePrescriptionFromAI, PrescribedMedication } from '@/types/prescription';
import * as Haptics from 'expo-haptics';

export default function PrescriptionConfirmScreen() {
  const { photoUri, rawAI } = useLocalSearchParams<{ photoUri?: string; rawAI: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { addPrescription } = usePrescriptions();

  const [isSaving, setIsSaving] = useState(false);
  const [doctorName, setDoctorName] = useState('');
  const [doctorSpecialty, setDoctorSpecialty] = useState('');
  const [date, setDate] = useState('');
  const [simplifiedSummary, setSimplifiedSummary] = useState('');
  const [medications, setMedications] = useState<PrescribedMedication[]>([]);

  useEffect(() => {
    if (rawAI) {
      const parsed = parsePrescriptionFromAI(rawAI);
      setDoctorName(parsed.doctorName || '');
      setDoctorSpecialty(parsed.doctorSpecialty || '');
      setDate(parsed.date || new Date().toISOString().split('T')[0]);
      setSimplifiedSummary(parsed.simplifiedSummary || '');
      setMedications(parsed.medications || []);
    }
  }, [rawAI]);

  const updateMed = (idx: number, field: keyof PrescribedMedication, value: string) => {
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  };

  const removeMed = (idx: number) => {
    setMedications((prev) => prev.filter((_, i) => i !== idx));
  };

  const addMed = () => {
    setMedications((prev) => [
      ...prev,
      {
        name: '',
        dosage: '',
        frequency: '',
        duration: '',
        instructions: '',
        simplifiedInstruction: '',
      },
    ]);
  };

  const handleSave = async () => {
    if (!doctorName.trim() && !medications.length) {
      Alert.alert('Missing Info', 'Please enter at least the doctor name or a medication.');
      return;
    }

    setIsSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    try {
      await addPrescription({
        doctorName: doctorName.trim(),
        doctorSpecialty: doctorSpecialty.trim() || undefined,
        date: date || new Date().toISOString().split('T')[0],
        medications,
        rawText: rawAI ?? '',
        simplifiedSummary: simplifiedSummary.trim(),
        photoUri: photoUri || undefined,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Alert.alert(
        '✅ Prescription Saved!',
        'Your prescription has been added to the Rx Locker with AI-simplified instructions.',
        [{ text: 'View Locker', onPress: () => router.replace('/(tabs)/locker') }]
      );
    } catch (err) {
      console.error('Save error:', err);
      Alert.alert('Error', 'Failed to save prescription. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review Prescription</Text>
        <TouchableOpacity
          onPress={handleSave}
          style={[styles.saveBtn, isSaving && { opacity: 0.6 }]}
          disabled={isSaving}
        >
          {isSaving ? (
            <ActivityIndicator color={Colors.textOnDark} size="small" />
          ) : (
            <Text style={styles.saveBtnText}>Save</Text>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Photo preview */}
        {photoUri && (
          <Image source={{ uri: photoUri }} style={styles.photoPreview} resizeMode="cover" />
        )}

        {/* Doctor info */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👨‍⚕️ Doctor Details</Text>

          <Text style={styles.fieldLabel}>{"Doctor's Name"}</Text>
          <TextInput
            style={styles.input}
            value={doctorName}
            onChangeText={setDoctorName}
            placeholder="e.g., Smith"
            placeholderTextColor={Colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Specialty (optional)</Text>
          <TextInput
            style={styles.input}
            value={doctorSpecialty}
            onChangeText={setDoctorSpecialty}
            placeholder="e.g., Cardiologist"
            placeholderTextColor={Colors.textTertiary}
          />

          <Text style={styles.fieldLabel}>Prescription Date</Text>
          <TextInput
            style={styles.input}
            value={date}
            onChangeText={setDate}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={Colors.textTertiary}
          />
        </View>

        {/* Simplified Summary */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>✨ AI Plain English Summary</Text>
          <View style={styles.summaryCard}>
            <TextInput
              style={styles.summaryInput}
              value={simplifiedSummary}
              onChangeText={setSimplifiedSummary}
              placeholder="A simple summary of this prescription..."
              placeholderTextColor={Colors.textTertiary}
              multiline
              numberOfLines={3}
            />
          </View>
        </View>

        {/* Medications */}
        <View style={styles.section}>
          <View style={styles.sectionRow}>
            <Text style={styles.sectionTitle}>💊 Medications ({medications.length})</Text>
            <TouchableOpacity onPress={addMed} style={styles.addMedBtn}>
              <Text style={styles.addMedBtnText}>+ Add</Text>
            </TouchableOpacity>
          </View>

          {medications.length === 0 && (
            <View style={styles.noMeds}>
              <Text style={styles.noMedsText}>No medications extracted. Tap + Add to add manually.</Text>
            </View>
          )}

          {medications.map((med, idx) => (
            <View key={idx} style={styles.medCard}>
              <View style={styles.medCardHeader}>
                <Text style={styles.medCardTitle}>Medication {idx + 1}</Text>
                <TouchableOpacity onPress={() => removeMed(idx)}>
                  <Text style={styles.removeMedText}>Remove</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.fieldLabel}>Medicine Name *</Text>
              <TextInput
                style={styles.input}
                value={med.name}
                onChangeText={(v) => updateMed(idx, 'name', v)}
                placeholder="e.g., Amoxicillin"
                placeholderTextColor={Colors.textTertiary}
              />

              <Text style={styles.fieldLabel}>Dosage</Text>
              <TextInput
                style={styles.input}
                value={med.dosage}
                onChangeText={(v) => updateMed(idx, 'dosage', v)}
                placeholder="e.g., 500mg"
                placeholderTextColor={Colors.textTertiary}
              />

              <Text style={styles.fieldLabel}>Frequency</Text>
              <TextInput
                style={styles.input}
                value={med.frequency}
                onChangeText={(v) => updateMed(idx, 'frequency', v)}
                placeholder="e.g., Twice daily"
                placeholderTextColor={Colors.textTertiary}
              />

              <Text style={styles.fieldLabel}>Duration</Text>
              <TextInput
                style={styles.input}
                value={med.duration}
                onChangeText={(v) => updateMed(idx, 'duration', v)}
                placeholder="e.g., 7 days"
                placeholderTextColor={Colors.textTertiary}
              />

              <Text style={styles.fieldLabel}>✨ Plain English Instructions</Text>
              <TextInput
                style={[styles.input, styles.multilineInput]}
                value={med.simplifiedInstruction}
                onChangeText={(v) => updateMed(idx, 'simplifiedInstruction', v)}
                placeholder="e.g., Take 1 tablet after breakfast and dinner"
                placeholderTextColor={Colors.textTertiary}
                multiline
                numberOfLines={2}
              />
            </View>
          ))}
        </View>

        {/* Raw AI Text */}
        {rawAI ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📝 Original AI Extraction</Text>
            <View style={styles.rawCard}>
              <Text style={styles.rawText}>{rawAI}</Text>
            </View>
          </View>
        ) : null}

        <View style={{ height: 120 }} />
      </ScrollView>

      {/* Save button */}
      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + Spacing.md }]}>
        <TouchableOpacity
          style={[styles.primaryBtn, isSaving && styles.primaryBtnDisabled]}
          onPress={handleSave}
          disabled={isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? (
            <ActivityIndicator color={Colors.textOnDark} />
          ) : (
            <Text style={styles.primaryBtnText}>💾 Save to Rx Locker</Text>
          )}
        </TouchableOpacity>
      </View>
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
  backBtnText: { fontSize: 20, color: Colors.textOnDark, fontWeight: Typography.weights.bold },
  headerTitle: {
    fontSize: 18,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  saveBtn: {
    backgroundColor: Colors.textOnDark,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
  },
  saveBtnText: { fontSize: 14, fontWeight: Typography.weights.bold, color: Colors.cadetBlue },
  content: { padding: Spacing.base },
  photoPreview: {
    width: '100%',
    height: 180,
    borderRadius: Radii.lg,
    marginBottom: Spacing.md,
    backgroundColor: Colors.background,
  },
  section: { marginBottom: Spacing.lg },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: Typography.weights.medium,
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: Spacing.sm,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  multilineInput: {
    height: 70,
    textAlignVertical: 'top',
  },
  summaryCard: {
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderColor: `${Colors.sunshineYellow}40`,
    overflow: 'hidden',
  },
  summaryInput: {
    padding: Spacing.base,
    fontSize: 15,
    color: Colors.textPrimary,
    minHeight: 80,
    textAlignVertical: 'top',
    lineHeight: 22,
  },
  addMedBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
  },
  addMedBtnText: { fontSize: 13, fontWeight: Typography.weights.bold, color: Colors.textOnDark },
  noMeds: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderStyle: 'dashed',
  },
  noMedsText: { fontSize: 14, color: Colors.textSecondary, textAlign: 'center' },
  medCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  medCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  medCardTitle: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
    color: Colors.cadetBlue,
  },
  removeMedText: {
    fontSize: 13,
    color: Colors.coralRed,
    fontWeight: Typography.weights.medium,
  },
  rawCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  rawText: { fontSize: 13, color: Colors.textSecondary, lineHeight: 20 },
  bottomBar: {
    backgroundColor: Colors.surface,
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  primaryBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
  },
  primaryBtnDisabled: { opacity: 0.6 },
  primaryBtnText: { fontSize: 16, fontWeight: Typography.weights.bold, color: Colors.textOnDark },
});
