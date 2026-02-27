import React, { useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { useMedications } from '@/hooks/useMedications';
import { daysUntilExpiry, formatExpiryDate, getExpiryStatus } from '@/types/medication';

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { medications, isLoading, reload } = useMedications();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const expired = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'expired');
  const expiringSoon = medications.filter((m) => {
    const d = daysUntilExpiry(m.expiryDate);
    return d >= 0 && d <= 30;
  });
  const safe = medications.filter((m) => getExpiryStatus(m.expiryDate) === 'safe');
  const totalPills = medications.reduce((sum, m) => sum + (m.pillCount || 0), 0);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Insights</Text>
        <Text style={styles.headerSub}>Your medication overview</Text>
      </View>

      {isLoading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={Colors.cadetBlue} size="large" />
        </View>
      ) : medications.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🧪</Text>
          <Text style={styles.emptyTitle}>No Data Yet</Text>
          <Text style={styles.emptySubtitle}>
            Add medications to your vault to see personalized insights.
          </Text>
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={() => router.push('/scanner/capture')}
          >
            <Text style={styles.ctaBtnText}>📸 Start Scanning</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Overview Cards */}
          <Text style={styles.sectionTitle}>📊 Overview</Text>
          <View style={styles.overviewGrid}>
            <View style={[styles.overviewCard, { backgroundColor: Colors.mintGreenLight }]}>
              <Text style={[styles.overviewNum, { color: Colors.mintGreen }]}>{safe.length}</Text>
              <Text style={styles.overviewLabel}>Safe Meds</Text>
              <Text style={styles.overviewEmoji}>✅</Text>
            </View>
            <View style={[styles.overviewCard, { backgroundColor: '#FFF3E0' }]}>
              <Text style={[styles.overviewNum, { color: Colors.expiringSoon }]}>{expiringSoon.length}</Text>
              <Text style={styles.overviewLabel}>Expiring Soon</Text>
              <Text style={styles.overviewEmoji}>⏰</Text>
            </View>
            <View style={[styles.overviewCard, { backgroundColor: Colors.coralRedLight }]}>
              <Text style={[styles.overviewNum, { color: Colors.coralRed }]}>{expired.length}</Text>
              <Text style={styles.overviewLabel}>Expired</Text>
              <Text style={styles.overviewEmoji}>⚠️</Text>
            </View>
            <View style={[styles.overviewCard, { backgroundColor: `${Colors.cadetBlue}15` }]}>
              <Text style={[styles.overviewNum, { color: Colors.cadetBlue }]}>{totalPills}</Text>
              <Text style={styles.overviewLabel}>Total Pills</Text>
              <Text style={styles.overviewEmoji}>💊</Text>
            </View>
          </View>

          {/* Expiring Soon List */}
          {expiringSoon.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>⏰ Expiring Soon</Text>
              {expiringSoon.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.alertCard}
                  onPress={() => router.push(`/medication/${m.id}`)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.alertDot, { backgroundColor: Colors.expiringSoon }]} />
                  <View style={styles.alertInfo}>
                    <Text style={styles.alertName}>{m.name}</Text>
                    <Text style={styles.alertExpiry}>Expires: {formatExpiryDate(m.expiryDate)}</Text>
                  </View>
                  <Text style={[styles.alertDays, { color: Colors.expiringSoon }]}>
                    {daysUntilExpiry(m.expiryDate)}d
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* Expired Meds */}
          {expired.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>⚠️ Expired — Dispose Safely</Text>
              {expired.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.alertCard, styles.expiredCard]}
                  onPress={() => router.push(`/medication/${m.id}`)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.alertDot, { backgroundColor: Colors.coralRed }]} />
                  <View style={styles.alertInfo}>
                    <Text style={styles.alertName}>{m.name}</Text>
                    <Text style={[styles.alertExpiry, { color: Colors.coralRed }]}>
                      Expired: {formatExpiryDate(m.expiryDate)}
                    </Text>
                  </View>
                  <Text style={styles.expiredBadge}>❌</Text>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* Safe Medications */}
          {safe.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>✅ All Clear</Text>
              {safe.slice(0, 5).map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={[styles.alertCard, styles.safeCard]}
                  onPress={() => router.push(`/medication/${m.id}`)}
                  activeOpacity={0.8}
                >
                  <View style={[styles.alertDot, { backgroundColor: Colors.mintGreen }]} />
                  <View style={styles.alertInfo}>
                    <Text style={styles.alertName}>{m.name}</Text>
                    <Text style={styles.alertExpiry}>Expires: {formatExpiryDate(m.expiryDate)}</Text>
                  </View>
                  <Text style={[styles.alertDays, { color: Colors.mintGreen }]}>
                    {daysUntilExpiry(m.expiryDate)}d
                  </Text>
                </TouchableOpacity>
              ))}
              {safe.length > 5 && (
                <TouchableOpacity onPress={() => router.push('/(tabs)/vault')}>
                  <Text style={styles.viewAll}>View all {safe.length} safe medications →</Text>
                </TouchableOpacity>
              )}
            </>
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
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xxl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: Spacing.base },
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
  ctaBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  ctaBtnText: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textOnDark,
  },
  content: {
    padding: Spacing.base,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
    marginTop: Spacing.lg,
  },
  overviewGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  overviewCard: {
    width: '47%',
    borderRadius: Radii.lg,
    padding: Spacing.base,
    ...Shadows.sm,
  },
  overviewNum: {
    fontSize: 32,
    fontWeight: Typography.weights.extraBold,
  },
  overviewLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: Typography.weights.medium,
    marginTop: 2,
  },
  overviewEmoji: {
    fontSize: 20,
    marginTop: Spacing.sm,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
    ...Shadows.sm,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: Spacing.md,
  },
  expiredCard: {
    borderColor: `${Colors.coralRed}30`,
    backgroundColor: '#FFFAFA',
  },
  safeCard: {
    borderColor: `${Colors.mintGreen}30`,
  },
  alertDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  alertInfo: {
    flex: 1,
  },
  alertName: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
  },
  alertExpiry: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  alertDays: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
  },
  expiredBadge: {
    fontSize: 18,
  },
  viewAll: {
    fontSize: 14,
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.semiBold,
    textAlign: 'center',
    marginTop: Spacing.sm,
    marginBottom: Spacing.base,
  },
});
