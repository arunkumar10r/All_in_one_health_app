import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';

export default function RemindersScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + Spacing.base, paddingBottom: insets.bottom + 90 },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Reminders</Text>
      </View>

      {/* Coming Soon Card */}
      <View style={styles.comingSoonCard}>
        <Text style={styles.bellEmoji}>🔔</Text>
        <Text style={styles.comingSoonTitle}>Medication Reminders</Text>
        <Text style={styles.comingSoonText}>
          Set daily reminders to take your medications on time. Powered by smart scheduling
          based on your medication vault.
        </Text>
        <View style={styles.featureList}>
          {[
            { emoji: '⏰', text: 'Daily dose reminders' },
            { emoji: '📅', text: 'Refill alerts when running low' },
            { emoji: '⚠️', text: 'Expiry notifications' },
            { emoji: '👨‍👩‍👧', text: 'Family profile reminders' },
          ].map((f) => (
            <View key={f.text} style={styles.featureRow}>
              <Text style={styles.featureEmoji}>{f.emoji}</Text>
              <Text style={styles.featureText}>{f.text}</Text>
            </View>
          ))}
        </View>
        <View style={styles.comingSoonBadge}>
          <Text style={styles.comingSoonBadgeText}>Coming Soon</Text>
        </View>
      </View>

      {/* Sunshine Yellow accent card */}
      <View style={styles.reminderPreview}>
        <View style={styles.reminderPreviewIcon}>
          <Text style={styles.reminderPreviewEmoji}>💊</Text>
        </View>
        <View style={styles.reminderPreviewContent}>
          <Text style={styles.reminderPreviewTitle}>Morning Dose</Text>
          <Text style={styles.reminderPreviewTime}>8:00 AM · Daily</Text>
        </View>
        <View style={styles.reminderPreviewTime2}>
          <Text style={styles.reminderPreviewTimeText}>8:00</Text>
          <Text style={styles.reminderPreviewTimeAmPm}>AM</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.base,
  },
  header: {
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: Typography.sizes.xxxl,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  comingSoonCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.xl,
    alignItems: 'center',
    ...Shadows.md,
    marginBottom: Spacing.base,
  },
  bellEmoji: {
    fontSize: 56,
    marginBottom: Spacing.md,
  },
  comingSoonTitle: {
    fontSize: Typography.sizes.lg,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  comingSoonText: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: Spacing.lg,
  },
  featureList: {
    width: '100%',
    marginBottom: Spacing.xl,
    gap: Spacing.sm,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
  },
  featureEmoji: { fontSize: 20 },
  featureText: {
    fontSize: Typography.sizes.base,
    color: Colors.textPrimary,
    fontWeight: Typography.weights.medium,
  },
  comingSoonBadge: {
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.sunshineYellow,
  },
  comingSoonBadgeText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semiBold,
    color: Colors.sunshineYellowDark,
  },
  reminderPreview: {
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.sunshineYellow + '60',
    opacity: 0.7,
  },
  reminderPreviewIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.sunshineYellow + '40',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reminderPreviewEmoji: { fontSize: 24 },
  reminderPreviewContent: { flex: 1 },
  reminderPreviewTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.semiBold,
    color: Colors.sunshineYellowDark,
  },
  reminderPreviewTime: {
    fontSize: Typography.sizes.xs,
    color: Colors.sunshineYellowDark,
    opacity: 0.8,
    marginTop: 2,
  },
  reminderPreviewTime2: { alignItems: 'center' },
  reminderPreviewTimeText: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.extraBold,
    color: Colors.sunshineYellowDark,
  },
  reminderPreviewTimeAmPm: {
    fontSize: Typography.sizes.xs,
    color: Colors.sunshineYellowDark,
    fontWeight: Typography.weights.medium,
  },
});
