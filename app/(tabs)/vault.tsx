import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useMedications } from '@/hooks/useMedications';
import { Medication, getExpiryStatus, formatExpiryDate, daysUntilExpiry } from '@/types/medication';
import { useAuth } from '@fastshot/auth';

type GroupedMeds = {
  current: Medication[];
  firstaid: Medication[];
  expired: Medication[];
};

function StatusBadge({ expiryDate }: { expiryDate: string }) {
  const status = getExpiryStatus(expiryDate);
  const days = daysUntilExpiry(expiryDate);

  const config = {
    safe: { bg: Colors.mintGreenLight, color: Colors.mintGreen, label: 'Safe' },
    expiring_soon: { bg: '#FFF3E0', color: Colors.expiringSoon, label: `${days}d left` },
    expired: { bg: Colors.coralRedLight, color: Colors.coralRed, label: 'Expired' },
  }[status];

  return (
    <View style={[badgeStyles.badge, { backgroundColor: config.bg }]}>
      <Text style={[badgeStyles.text, { color: config.color }]}>{config.label}</Text>
    </View>
  );
}

const badgeStyles = StyleSheet.create({
  badge: {
    borderRadius: Radii.full,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  text: {
    fontSize: 12,
    fontWeight: Typography.weights.bold,
  },
});

function MedicationCard({ med, onPress }: { med: Medication; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.card} activeOpacity={0.75}>
      <View style={styles.cardThumb}>
        {med.photoUri ? (
          <Image source={{ uri: med.photoUri }} style={styles.thumbImage} resizeMode="cover" />
        ) : (
          <View style={styles.thumbPlaceholder}>
            <Text style={styles.thumbEmoji}>💊</Text>
          </View>
        )}
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName} numberOfLines={1}>{med.name || 'Unknown Medicine'}</Text>
        <Text style={styles.cardComposition} numberOfLines={2}>{med.composition || 'No composition info'}</Text>
        <View style={styles.cardFooter}>
          <Text style={styles.cardExpiry}>Exp: {formatExpiryDate(med.expiryDate)}</Text>
          <StatusBadge expiryDate={med.expiryDate} />
        </View>
        {med.pillCount > 0 && (
          <Text style={styles.pillCount}>💊 {med.pillCount} pills remaining</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

function SectionHeader({ title, count, emoji }: { title: string; count: number; emoji: string }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionEmoji}>{emoji}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBadge}>
        <Text style={styles.sectionCount}>{count}</Text>
      </View>
    </View>
  );
}

export default function VaultScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { medications, isLoading, reload } = useMedications();
  const { isAuthenticated } = useAuth();
  const [search, setSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const filtered = medications.filter((m) =>
    !search || m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.composition.toLowerCase().includes(search.toLowerCase())
  );

  const grouped: GroupedMeds = {
    current: filtered.filter((m) => m.category === 'current'),
    firstaid: filtered.filter((m) => m.category === 'firstaid'),
    expired: filtered.filter((m) => m.category === 'expired'),
  };

  const totalCount = medications.length;
  const expiringCount = medications.filter((m) => {
    const d = daysUntilExpiry(m.expiryDate);
    return d >= 0 && d <= 30;
  }).length;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Digital Vault</Text>
          <Text style={styles.headerSub}>{totalCount} medication{totalCount !== 1 ? 's' : ''} stored</Text>
        </View>
        <TouchableOpacity
          style={styles.scanBtn}
          onPress={() => router.push('/scanner/capture')}
          activeOpacity={0.8}
        >
          <Text style={styles.scanBtnText}>+ Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Stats Row */}
      {totalCount > 0 && (
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: Colors.mintGreenLight }]}>
            <Text style={[styles.statNum, { color: Colors.mintGreen }]}>{grouped.current.length + grouped.firstaid.length}</Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#FFF3E0' }]}>
            <Text style={[styles.statNum, { color: Colors.expiringSoon }]}>{expiringCount}</Text>
            <Text style={styles.statLabel}>Expiring Soon</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: Colors.coralRedLight }]}>
            <Text style={[styles.statNum, { color: Colors.coralRed }]}>{grouped.expired.length}</Text>
            <Text style={styles.statLabel}>Expired</Text>
          </View>
        </View>
      )}

      {/* Guest mode backup banner */}
      {!isAuthenticated && (
        <TouchableOpacity
          style={styles.backupBanner}
          onPress={() => router.push('/(auth)/login')}
          activeOpacity={0.85}
        >
          <Text style={styles.backupIcon}>☁️</Text>
          <View style={styles.backupContent}>
            <Text style={styles.backupTitle}>Back up your data</Text>
            <Text style={styles.backupSub}>Create an account to sync to the cloud</Text>
          </View>
          <Text style={styles.backupArrow}>→</Text>
        </TouchableOpacity>
      )}

      {/* Search */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name or composition..."
          placeholderTextColor={Colors.textTertiary}
          value={search}
          onChangeText={setSearch}
          returnKeyType="search"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator color={Colors.cadetBlue} size="large" />
        </View>
      ) : totalCount === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>💊</Text>
          <Text style={styles.emptyTitle}>Your Vault is Empty</Text>
          <Text style={styles.emptySubtitle}>
            Scan your first medicine strip to start building your digital vault.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => router.push('/scanner/capture')}
          >
            <Text style={styles.emptyBtnText}>📸 Scan First Strip</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={reload} tintColor={Colors.cadetBlue} />}
        >
          {grouped.current.length > 0 && (
            <View style={styles.section}>
              <SectionHeader title="Current Meds" count={grouped.current.length} emoji="💊" />
              {grouped.current.map((m) => (
                <MedicationCard
                  key={m.id}
                  med={m}
                  onPress={() => router.push(`/medication/${m.id}`)}
                />
              ))}
            </View>
          )}

          {grouped.firstaid.length > 0 && (
            <View style={styles.section}>
              <SectionHeader title="First Aid" count={grouped.firstaid.length} emoji="🩹" />
              {grouped.firstaid.map((m) => (
                <MedicationCard
                  key={m.id}
                  med={m}
                  onPress={() => router.push(`/medication/${m.id}`)}
                />
              ))}
            </View>
          )}

          {grouped.expired.length > 0 && (
            <View style={styles.section}>
              <SectionHeader title="Expired" count={grouped.expired.length} emoji="⚠️" />
              {grouped.expired.map((m) => (
                <MedicationCard
                  key={m.id}
                  med={m}
                  onPress={() => router.push(`/medication/${m.id}`)}
                />
              ))}
            </View>
          )}

          {filtered.length === 0 && search.length > 0 && (
            <View style={styles.noResults}>
              <Text style={styles.noResultsText}>{`No medications found for "${search}"`}</Text>
            </View>
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      )}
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
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Colors.cadetBlue,
    paddingHorizontal: Spacing.base,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textOnDark,
  },
  headerSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
  scanBtn: {
    backgroundColor: Colors.textOnDark,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  scanBtnText: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.cadetBlue,
  },
  backupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.lg,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    padding: Spacing.md,
    gap: Spacing.md,
    borderWidth: 1,
    borderColor: `${Colors.sunshineYellow}50`,
  },
  backupIcon: { fontSize: 22 },
  backupContent: { flex: 1 },
  backupTitle: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
    color: Colors.sunshineYellowDark,
  },
  backupSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  backupArrow: {
    fontSize: 18,
    color: Colors.sunshineYellowDark,
    fontWeight: Typography.weights.bold,
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.base,
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  statCard: {
    flex: 1,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    alignItems: 'center',
  },
  statNum: {
    fontSize: 22,
    fontWeight: Typography.weights.extraBold,
  },
  statLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
    fontWeight: Typography.weights.medium,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.full,
    marginHorizontal: Spacing.base,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  searchIcon: {
    fontSize: 16,
    marginRight: Spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  clearSearch: {
    fontSize: 14,
    color: Colors.textSecondary,
    padding: 4,
  },
  list: {
    paddingHorizontal: Spacing.base,
    paddingTop: Spacing.base,
  },
  section: {
    marginBottom: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
    gap: Spacing.sm,
  },
  sectionEmoji: {
    fontSize: 18,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    flex: 1,
  },
  sectionBadge: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  cardThumb: {
    width: 85,
    backgroundColor: Colors.background,
  },
  thumbImage: {
    width: 85,
    height: '100%',
  },
  thumbPlaceholder: {
    width: 85,
    height: 100,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: `${Colors.cadetBlue}15`,
  },
  thumbEmoji: {
    fontSize: 32,
  },
  cardContent: {
    flex: 1,
    padding: Spacing.md,
  },
  cardName: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 3,
  },
  cardComposition: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 18,
    marginBottom: Spacing.sm,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardExpiry: {
    fontSize: 12,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
  },
  pillCount: {
    fontSize: 12,
    color: Colors.cadetBlue,
    marginTop: 4,
    fontWeight: Typography.weights.medium,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyEmoji: {
    fontSize: 64,
    marginBottom: Spacing.base,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptySubtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.xl,
  },
  emptyBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  emptyBtnText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  noResults: {
    alignItems: 'center',
    paddingVertical: Spacing.xxl,
  },
  noResultsText: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
});
