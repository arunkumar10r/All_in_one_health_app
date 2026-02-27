import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@fastshot/auth';
import { useMedications } from '@/hooks/useMedications';
import { getExpiryStatus, daysUntilExpiry, formatExpiryDate } from '@/types/medication';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useState } from 'react';

// ─── Emergency Card ──────────────────────────────────────────────────────────

function EmergencyCard() {
  const { medications } = useMedications();
  const [expanded, setExpanded] = useState(false);

  const criticalMeds = medications.filter((m) => {
    const days = daysUntilExpiry(m.expiryDate);
    return days <= 7 && days >= 0;
  });

  const expiredMeds = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'expired');
  const lowStock = medications.filter((m) => m.pillCount <= 3 && m.pillCount > 0);

  const hasAlerts = criticalMeds.length > 0 || expiredMeds.length > 0 || lowStock.length > 0;

  if (!hasAlerts) {
    return (
      <View style={[ecStyles.card, ecStyles.cardSafe]}>
        <View style={ecStyles.cardHeader}>
          <Text style={ecStyles.shieldEmoji}>🛡️</Text>
          <View style={ecStyles.cardHeaderText}>
            <Text style={ecStyles.cardTitleSafe}>All Clear</Text>
            <Text style={ecStyles.cardSubSafe}>No urgent medication alerts</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={[ecStyles.card, ecStyles.cardAlert]}
      onPress={() => setExpanded((v) => !v)}
      activeOpacity={0.92}
    >
      <View style={ecStyles.cardHeader}>
        <View style={ecStyles.alertBadge}>
          <Text style={ecStyles.alertBadgeText}>
            {criticalMeds.length + expiredMeds.length + lowStock.length}
          </Text>
        </View>
        <View style={ecStyles.cardHeaderText}>
          <Text style={ecStyles.cardTitleAlert}>Emergency Card</Text>
          <Text style={ecStyles.cardSubAlert}>
            {criticalMeds.length > 0 && `${criticalMeds.length} expiring soon  `}
            {expiredMeds.length > 0 && `${expiredMeds.length} expired  `}
            {lowStock.length > 0 && `${lowStock.length} low stock`}
          </Text>
        </View>
        <Text style={ecStyles.chevron}>{expanded ? '▲' : '▼'}</Text>
      </View>

      {expanded && (
        <View style={ecStyles.expandedContent}>
          {criticalMeds.length > 0 && (
            <View style={ecStyles.alertSection}>
              <Text style={ecStyles.alertSectionTitle}>⚠️ Expiring Within 7 Days</Text>
              {criticalMeds.map((m) => (
                <View key={m.id} style={ecStyles.alertRow}>
                  <Text style={ecStyles.alertMedName}>{m.name}</Text>
                  <Text style={ecStyles.alertMedDetail}>
                    {daysUntilExpiry(m.expiryDate)}d left
                  </Text>
                </View>
              ))}
            </View>
          )}
          {expiredMeds.length > 0 && (
            <View style={ecStyles.alertSection}>
              <Text style={ecStyles.alertSectionTitle}>🚫 Expired — Do Not Use</Text>
              {expiredMeds.map((m) => (
                <View key={m.id} style={ecStyles.alertRow}>
                  <Text style={ecStyles.alertMedName}>{m.name}</Text>
                  <Text style={[ecStyles.alertMedDetail, ecStyles.alertMedDetailRed]}>
                    Expired
                  </Text>
                </View>
              ))}
            </View>
          )}
          {lowStock.length > 0 && (
            <View style={ecStyles.alertSection}>
              <Text style={ecStyles.alertSectionTitle}>💊 Low Stock</Text>
              {lowStock.map((m) => (
                <View key={m.id} style={ecStyles.alertRow}>
                  <Text style={ecStyles.alertMedName}>{m.name}</Text>
                  <Text style={[ecStyles.alertMedDetail, ecStyles.alertMedDetailYellow]}>
                    {m.pillCount} left
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const ecStyles = StyleSheet.create({
  card: {
    borderRadius: Radii.xl,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    ...Shadows.md,
  },
  cardSafe: {
    backgroundColor: Colors.mintGreenLight,
    borderWidth: 1,
    borderColor: Colors.mintGreen + '40',
  },
  cardAlert: {
    backgroundColor: Colors.emergencyRedLight,
    borderWidth: 1.5,
    borderColor: Colors.emergencyRed + '50',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  shieldEmoji: { fontSize: 36 },
  alertBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.emergencyRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBadgeText: {
    fontSize: Typography.sizes.md,
    fontWeight: Typography.weights.bold,
    color: '#fff',
  },
  cardHeaderText: { flex: 1 },
  cardTitleSafe: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.mintGreen,
  },
  cardSubSafe: {
    fontSize: Typography.sizes.sm,
    color: Colors.mintGreen,
    opacity: 0.8,
  },
  cardTitleAlert: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.emergencyRed,
  },
  cardSubAlert: {
    fontSize: Typography.sizes.sm,
    color: Colors.emergencyRed,
    opacity: 0.85,
    marginTop: 2,
  },
  chevron: {
    fontSize: 14,
    color: Colors.emergencyRed,
  },
  expandedContent: {
    marginTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.emergencyRed + '25',
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  alertSection: { gap: 4 },
  alertSectionTitle: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.semiBold,
    color: Colors.emergencyRed,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  alertRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  alertMedName: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
    flex: 1,
  },
  alertMedDetail: {
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.semiBold,
  },
  alertMedDetailRed: { color: Colors.emergencyRed },
  alertMedDetailYellow: { color: Colors.sunshineYellowDark },
});

// ─── Upcoming Expiries Section ────────────────────────────────────────────────

function UpcomingExpiries() {
  const router = useRouter();
  const { medications } = useMedications();

  const upcoming = medications
    .filter((m) => {
      const days = daysUntilExpiry(m.expiryDate);
      return days >= 0 && days <= 30;
    })
    .sort((a, b) => daysUntilExpiry(a.expiryDate) - daysUntilExpiry(b.expiryDate))
    .slice(0, 5);

  if (upcoming.length === 0) return null;

  return (
    <View style={ueStyles.section}>
      <Text style={ueStyles.sectionTitle}>⏰ Upcoming Expiries</Text>
      {upcoming.map((med) => {
        const days = daysUntilExpiry(med.expiryDate);
        const isUrgent = days <= 7;
        return (
          <TouchableOpacity
            key={med.id}
            style={ueStyles.row}
            onPress={() => router.push(`/medication/${med.id}` as never)}
            activeOpacity={0.75}
          >
            <View style={[ueStyles.dotContainer]}>
              <View
                style={[
                  ueStyles.dot,
                  { backgroundColor: isUrgent ? Colors.emergencyRed : Colors.sunshineYellow },
                ]}
              />
            </View>
            <View style={ueStyles.rowContent}>
              <Text style={ueStyles.medName} numberOfLines={1}>
                {med.name}
              </Text>
              <Text style={ueStyles.expiryDate}>{formatExpiryDate(med.expiryDate)}</Text>
            </View>
            <View
              style={[
                ueStyles.daysChip,
                isUrgent ? ueStyles.daysChipUrgent : ueStyles.daysChipWarn,
              ]}
            >
              <Text
                style={[
                  ueStyles.daysText,
                  isUrgent ? ueStyles.daysTextUrgent : ueStyles.daysTextWarn,
                ]}
              >
                {days}d
              </Text>
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const ueStyles = StyleSheet.create({
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    ...Shadows.sm,
  },
  sectionTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: Spacing.sm,
  },
  dotContainer: { width: 16, alignItems: 'center' },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  rowContent: { flex: 1 },
  medName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  expiryDate: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  daysChip: {
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  daysChipUrgent: { backgroundColor: Colors.emergencyRedLight },
  daysChipWarn: { backgroundColor: Colors.sunshineYellowLight },
  daysText: {
    fontSize: Typography.sizes.xs,
    fontWeight: Typography.weights.bold,
  },
  daysTextUrgent: { color: Colors.emergencyRed },
  daysTextWarn: { color: Colors.sunshineYellowDark },
});

// ─── Stats Row ────────────────────────────────────────────────────────────────

function StatsRow() {
  const { medications } = useMedications();

  const safe = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'safe').length;
  const expiring = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'expiring_soon').length;
  const expired = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'expired').length;
  const total = medications.length;

  const stats = [
    { label: 'Total', value: total, color: Colors.cadetBlue, bg: `${Colors.cadetBlue}15` },
    { label: 'Safe', value: safe, color: Colors.mintGreen, bg: Colors.mintGreenLight },
    { label: 'Expiring', value: expiring, color: Colors.sunshineYellowDark, bg: Colors.sunshineYellowLight },
    { label: 'Expired', value: expired, color: Colors.emergencyRed, bg: Colors.emergencyRedLight },
  ];

  return (
    <View style={srStyles.row}>
      {stats.map((s) => (
        <View key={s.label} style={[srStyles.card, { backgroundColor: s.bg }]}>
          <Text style={[srStyles.value, { color: s.color }]}>{s.value}</Text>
          <Text style={srStyles.label}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const srStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.base,
  },
  card: {
    flex: 1,
    borderRadius: Radii.lg,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    fontSize: Typography.sizes.xl,
    fontWeight: Typography.weights.extraBold,
    lineHeight: 28,
  },
  label: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    marginTop: 2,
  },
});

// ─── Recent Medications ───────────────────────────────────────────────────────

function RecentMedications() {
  const router = useRouter();
  const { medications } = useMedications();

  const recent = medications
    .filter((m) => getExpiryStatus(m.expiryDate) !== 'expired')
    .slice(0, 4);

  if (recent.length === 0) return null;

  return (
    <View style={rmStyles.section}>
      <View style={rmStyles.sectionHeader}>
        <Text style={rmStyles.sectionTitle}>💊 My Medications</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/vault' as never)}>
          <Text style={rmStyles.seeAll}>See All →</Text>
        </TouchableOpacity>
      </View>
      {recent.map((med) => {
        const status = getExpiryStatus(med.expiryDate);
        const statusColor =
          status === 'expired'
            ? Colors.emergencyRed
            : status === 'expiring_soon'
              ? Colors.sunshineYellowDark
              : Colors.mintGreen;
        return (
          <TouchableOpacity
            key={med.id}
            style={rmStyles.medRow}
            onPress={() => router.push(`/medication/${med.id}` as never)}
            activeOpacity={0.75}
          >
            <View style={rmStyles.medIcon}>
              <Text style={rmStyles.medIconEmoji}>💊</Text>
            </View>
            <View style={rmStyles.medInfo}>
              <Text style={rmStyles.medName} numberOfLines={1}>
                {med.name}
              </Text>
              <Text style={rmStyles.medComp} numberOfLines={1}>
                {med.composition}
              </Text>
            </View>
            <View style={[rmStyles.statusDot, { backgroundColor: statusColor }]} />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const rmStyles = StyleSheet.create({
  section: {
    backgroundColor: Colors.surface,
    borderRadius: Radii.xl,
    padding: Spacing.base,
    marginBottom: Spacing.base,
    ...Shadows.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  sectionTitle: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  seeAll: {
    fontSize: Typography.sizes.sm,
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.medium,
  },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
    gap: Spacing.md,
  },
  medIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medIconEmoji: { fontSize: 20 },
  medInfo: { flex: 1 },
  medName: {
    fontSize: Typography.sizes.base,
    fontWeight: Typography.weights.medium,
    color: Colors.textPrimary,
  },
  medComp: {
    fontSize: Typography.sizes.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});

// ─── Main Dashboard ───────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { user } = useAuth();
  const { reload, isLoading } = useMedications();

  const firstName = user?.user_metadata?.full_name?.split(' ')[0]
    ?? user?.email?.split('@')[0]
    ?? 'there';

  const getGreeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[
        styles.container,
        { paddingTop: insets.top + Spacing.base, paddingBottom: insets.bottom + 90 },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={isLoading} onRefresh={reload} tintColor={Colors.cadetBlue} />
      }
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>{getGreeting()},</Text>
          <Text style={styles.userName}>{firstName} 👋</Text>
        </View>
        <TouchableOpacity
          style={styles.scanBtn}
          onPress={() => router.push('/scanner/capture' as never)}
          activeOpacity={0.85}
        >
          <Text style={styles.scanBtnText}>＋ Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Emergency Card */}
      <EmergencyCard />

      {/* Stats */}
      <StatsRow />

      {/* Upcoming Expiries */}
      <UpcomingExpiries />

      {/* Recent Meds */}
      <RecentMedications />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: {
    paddingHorizontal: Spacing.base,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: Spacing.lg,
  },
  greeting: {
    fontSize: Typography.sizes.base,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.regular,
  },
  userName: {
    fontSize: Typography.sizes.xxl,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  scanBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
    ...Shadows.sm,
  },
  scanBtnText: {
    fontSize: Typography.sizes.sm,
    fontWeight: Typography.weights.semiBold,
    color: '#fff',
  },
});
