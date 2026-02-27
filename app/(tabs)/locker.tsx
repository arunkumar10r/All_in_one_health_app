import React, { useState, useCallback, useRef } from 'react';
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
  Animated,
  Modal,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import { Colors, Typography, Spacing, Radii, Shadows } from '@/constants/theme';
import { usePrescriptions, isLockerGuardEnabled, getLockerPin, setLockerPin, setLockerGuardEnabled, clearLockerPin } from '@/hooks/usePrescriptions';
import { Prescription } from '@/types/prescription';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── PIN Guard Component ──────────────────────────────────────────────────────
function PinGuard({ onUnlock }: { onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4) return;
    const newPin = pin + digit;
    setPin(newPin);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (newPin.length === 4) {
      const stored = await getLockerPin();
      if (newPin === stored) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onUnlock();
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        shake();
        const newAttempts = attempts + 1;
        setAttempts(newAttempts);
        setError(newAttempts >= 3 ? 'Too many attempts. Please wait.' : 'Incorrect PIN. Try again.');
        setTimeout(() => {
          setPin('');
          setError('');
        }, 800);
      }
    }
  };

  const handleDelete = () => {
    setPin((p) => p.slice(0, -1));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  return (
    <View style={pinStyles.container}>
      <View style={pinStyles.header}>
        <Text style={pinStyles.lockIcon}>🔒</Text>
        <Text style={pinStyles.title}>Prescription Locker</Text>
        <Text style={pinStyles.subtitle}>Enter your PIN to access your prescriptions</Text>
      </View>

      <Animated.View style={[pinStyles.dotsRow, { transform: [{ translateX: shakeAnim }] }]}>
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            style={[
              pinStyles.dot,
              i < pin.length && pinStyles.dotFilled,
            ]}
          />
        ))}
      </Animated.View>

      {error ? <Text style={pinStyles.error}>{error}</Text> : <View style={{ height: 20 }} />}

      <View style={pinStyles.numpad}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key) => (
          <TouchableOpacity
            key={key}
            style={[pinStyles.key, !key && pinStyles.keyEmpty]}
            onPress={() => {
              if (!key) return;
              if (key === '⌫') handleDelete();
              else handleDigit(key);
            }}
            activeOpacity={0.7}
            disabled={!key}
          >
            {key ? (
              <Text style={key === '⌫' ? pinStyles.keyTextDelete : pinStyles.keyText}>{key}</Text>
            ) : null}
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

// ─── PIN Setup Modal ──────────────────────────────────────────────────────────
function PinSetupModal({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (pin: string) => void }) {
  const [step, setStep] = useState<'create' | 'confirm'>('create');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (digit: string) => {
    if (step === 'create') {
      if (pin.length >= 4) return;
      const newPin = pin + digit;
      setPin(newPin);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (newPin.length === 4) setTimeout(() => setStep('confirm'), 200);
    } else {
      if (confirmPin.length >= 4) return;
      const newConfirm = confirmPin + digit;
      setConfirmPin(newConfirm);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      if (newConfirm.length === 4) {
        if (newConfirm === pin) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onSave(newConfirm);
        } else {
          setError('PINs do not match. Try again.');
          setTimeout(() => {
            setConfirmPin('');
            setError('');
          }, 800);
        }
      }
    }
  };

  const handleDelete = () => {
    if (step === 'create') setPin((p) => p.slice(0, -1));
    else setConfirmPin((p) => p.slice(0, -1));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const currentPin = step === 'create' ? pin : confirmPin;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={pinStyles.modalContainer}>
        <TouchableOpacity onPress={onClose} style={pinStyles.modalClose}>
          <Text style={pinStyles.modalCloseText}>Cancel</Text>
        </TouchableOpacity>

        <View style={pinStyles.header}>
          <Text style={pinStyles.lockIcon}>🔐</Text>
          <Text style={pinStyles.title}>
            {step === 'create' ? 'Create PIN' : 'Confirm PIN'}
          </Text>
          <Text style={pinStyles.subtitle}>
            {step === 'create' ? 'Choose a 4-digit PIN for your Locker' : 'Re-enter your PIN to confirm'}
          </Text>
        </View>

        <View style={pinStyles.dotsRow}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={[pinStyles.dot, i < currentPin.length && pinStyles.dotFilled]} />
          ))}
        </View>

        {error ? <Text style={pinStyles.error}>{error}</Text> : <View style={{ height: 20 }} />}

        <View style={pinStyles.numpad}>
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((key) => (
            <TouchableOpacity
              key={key}
              style={[pinStyles.key, !key && pinStyles.keyEmpty]}
              onPress={() => {
                if (!key) return;
                if (key === '⌫') handleDelete();
                else handleDigit(key);
              }}
              activeOpacity={0.7}
              disabled={!key}
            >
              {key ? (
                <Text style={key === '⌫' ? pinStyles.keyTextDelete : pinStyles.keyText}>{key}</Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );
}

// ─── Prescription Card ────────────────────────────────────────────────────────
function PrescriptionCard({ rx, onPress }: { rx: Prescription; onPress: () => void }) {
  const dateStr = rx.date
    ? new Date(rx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <TouchableOpacity style={cardStyles.card} onPress={onPress} activeOpacity={0.8}>
      <View style={cardStyles.thumbContainer}>
        {rx.photoUri ? (
          <Image source={{ uri: rx.photoUri }} style={cardStyles.thumb} resizeMode="cover" />
        ) : (
          <View style={cardStyles.thumbPlaceholder}>
            <Text style={{ fontSize: 28 }}>📋</Text>
          </View>
        )}
        {rx.simplifiedSummary ? (
          <View style={cardStyles.simplifiedBadge}>
            <Text style={cardStyles.simplifiedText}>✨ Simplified</Text>
          </View>
        ) : null}
      </View>

      <View style={cardStyles.content}>
        <View style={cardStyles.topRow}>
          <Text style={cardStyles.doctorName} numberOfLines={1}>
            {rx.doctorName ? `Dr. ${rx.doctorName}` : 'Unknown Doctor'}
          </Text>
          {rx.doctorSpecialty ? (
            <Text style={cardStyles.specialty} numberOfLines={1}>{rx.doctorSpecialty}</Text>
          ) : null}
        </View>

        <Text style={cardStyles.date}>{dateStr}</Text>

        {rx.medications.length > 0 && (
          <Text style={cardStyles.medCount}>
            💊 {rx.medications.length} medication{rx.medications.length !== 1 ? 's' : ''}
          </Text>
        )}

        {rx.simplifiedSummary ? (
          <Text style={cardStyles.summary} numberOfLines={2}>{rx.simplifiedSummary}</Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

// ─── Main Locker Screen ───────────────────────────────────────────────────────
export default function LockerScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { prescriptions, isLoading, reload } = usePrescriptions();

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [guardEnabled, setGuardEnabled] = useState(false);
  const [guardLoading, setGuardLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [showPinSetup, setShowPinSetup] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Check if guard is enabled on mount + focus
  const checkGuard = useCallback(async () => {
    const enabled = await isLockerGuardEnabled();
    setGuardEnabled(enabled);
    if (!enabled) setIsUnlocked(true);
    setGuardLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
      checkGuard().then(() => {
        // Re-lock when leaving and returning if guard is on
      });
    }, [reload, checkGuard])
  );

  // Reset lock state when screen loses focus
  useFocusEffect(
    useCallback(() => {
      return () => {
        if (guardEnabled) setIsUnlocked(false);
      };
    }, [guardEnabled])
  );

  const filtered = prescriptions.filter((rx) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      rx.doctorName?.toLowerCase().includes(q) ||
      rx.doctorSpecialty?.toLowerCase().includes(q) ||
      rx.medications.some((m) => m.name.toLowerCase().includes(q)) ||
      rx.date?.includes(q)
    );
  });

  const handleToggleGuard = async () => {
    if (guardEnabled) {
      Alert.alert(
        'Disable Privacy Guard',
        'Are you sure you want to remove PIN protection from the Prescription Locker?',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Disable',
            style: 'destructive',
            onPress: async () => {
              await clearLockerPin();
              setGuardEnabled(false);
              setIsUnlocked(true);
              setShowSettings(false);
            },
          },
        ]
      );
    } else {
      setShowPinSetup(true);
      setShowSettings(false);
    }
  };

  const handlePinSaved = async (pin: string) => {
    await setLockerPin(pin);
    await setLockerGuardEnabled(true);
    setGuardEnabled(true);
    setIsUnlocked(true);
    setShowPinSetup(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert('🔐 Privacy Guard Enabled', 'Your Prescription Locker is now PIN protected.');
  };

  if (guardLoading) {
    return (
      <View style={[styles.container, { paddingTop: insets.top, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={Colors.cadetBlue} size="large" />
      </View>
    );
  }

  if (!isUnlocked && guardEnabled) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <PinGuard onUnlock={() => setIsUnlocked(true)} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Rx Locker</Text>
          <Text style={styles.headerSub}>{prescriptions.length} prescription{prescriptions.length !== 1 ? 's' : ''} stored</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setShowSettings(true)}
            activeOpacity={0.7}
          >
            <Text style={{ fontSize: 18 }}>{guardEnabled ? '🔒' : '⚙️'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.scanBtn}
            onPress={() => router.push({ pathname: '/scanner/capture', params: { mode: 'prescription' } })}
            activeOpacity={0.8}
          >
            <Text style={styles.scanBtnText}>+ Scan Rx</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchRow}>
        <View style={styles.searchContainer}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            style={styles.searchInput}
            placeholder="Search by doctor, date or medicine..."
            placeholderTextColor={Colors.textTertiary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Text style={styles.clearSearch}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.viewToggle}
          onPress={() => setViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
        >
          <Text style={{ fontSize: 18 }}>{viewMode === 'list' ? '⊞' : '☰'}</Text>
        </TouchableOpacity>
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.cadetBlue} size="large" />
        </View>
      ) : prescriptions.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyEmoji}>📋</Text>
          <Text style={styles.emptyTitle}>No Prescriptions Yet</Text>
          <Text style={styles.emptySubtitle}>
            Scan a prescription to store it securely with AI-simplified instructions.
          </Text>
          <TouchableOpacity
            style={styles.emptyBtn}
            onPress={() => router.push({ pathname: '/scanner/capture', params: { mode: 'prescription' } })}
          >
            <Text style={styles.emptyBtnText}>📸 Scan Prescription</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.list,
            viewMode === 'grid' && styles.gridList,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {filtered.length === 0 && search.length > 0 ? (
            <View style={styles.noResults}>
              <Text style={styles.noResultsText}>No results for &quot;{search}&quot;</Text>
            </View>
          ) : viewMode === 'list' ? (
            filtered.map((rx) => (
              <PrescriptionCard
                key={rx.id}
                rx={rx}
                onPress={() => router.push(`/locker/${rx.id}`)}
              />
            ))
          ) : (
            <View style={styles.gridContainer}>
              {filtered.map((rx) => (
                <TouchableOpacity
                  key={rx.id}
                  style={styles.gridCard}
                  onPress={() => router.push(`/locker/${rx.id}`)}
                  activeOpacity={0.8}
                >
                  {rx.photoUri ? (
                    <Image source={{ uri: rx.photoUri }} style={styles.gridThumb} resizeMode="cover" />
                  ) : (
                    <View style={styles.gridThumbPlaceholder}>
                      <Text style={{ fontSize: 36 }}>📋</Text>
                    </View>
                  )}
                  {rx.simplifiedSummary ? (
                    <View style={styles.gridBadge}>
                      <Text style={{ fontSize: 10, color: Colors.sunshineYellowDark, fontWeight: '700' }}>✨ AI</Text>
                    </View>
                  ) : null}
                  <View style={styles.gridInfo}>
                    <Text style={styles.gridDoctor} numberOfLines={1}>
                      {rx.doctorName ? `Dr. ${rx.doctorName}` : 'Unknown'}
                    </Text>
                    <Text style={styles.gridDate}>
                      {rx.date
                        ? new Date(rx.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
                        : new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      )}

      {/* Settings Modal */}
      <Modal visible={showSettings} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setShowSettings(false)}>
        <View style={settingsStyles.container}>
          <View style={settingsStyles.handle} />
          <Text style={settingsStyles.title}>Locker Settings</Text>

          <TouchableOpacity style={settingsStyles.row} onPress={handleToggleGuard} activeOpacity={0.8}>
            <View style={settingsStyles.rowLeft}>
              <Text style={settingsStyles.rowIcon}>{guardEnabled ? '🔒' : '🔓'}</Text>
              <View>
                <Text style={settingsStyles.rowTitle}>Privacy Guard</Text>
                <Text style={settingsStyles.rowSub}>
                  {guardEnabled ? 'PIN required to open Locker' : 'No PIN protection'}
                </Text>
              </View>
            </View>
            <View style={[settingsStyles.toggle, guardEnabled && settingsStyles.toggleOn]}>
              <View style={[settingsStyles.toggleKnob, guardEnabled && settingsStyles.toggleKnobOn]} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={settingsStyles.closeBtn} onPress={() => setShowSettings(false)}>
            <Text style={settingsStyles.closeBtnText}>Done</Text>
          </TouchableOpacity>
        </View>
      </Modal>

      {/* PIN Setup Modal */}
      <PinSetupModal
        visible={showPinSetup}
        onClose={() => setShowPinSetup(false)}
        onSave={handlePinSaved}
      />
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanBtn: {
    backgroundColor: Colors.textOnDark,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.sm,
  },
  scanBtnText: {
    fontSize: 14,
    fontWeight: Typography.weights.bold,
    color: Colors.cadetBlue,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  searchIcon: { fontSize: 16, marginRight: Spacing.sm },
  searchInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: Colors.textPrimary },
  clearSearch: { fontSize: 14, color: Colors.textSecondary, padding: 4 },
  viewToggle: {
    width: 42,
    height: 42,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: Spacing.xxl },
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
  emptyBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.full,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
  },
  emptyBtnText: { fontSize: 16, fontWeight: Typography.weights.bold, color: Colors.textOnDark },
  list: { paddingHorizontal: Spacing.base, paddingTop: Spacing.md },
  gridList: { paddingHorizontal: Spacing.base, paddingTop: Spacing.md },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gridCard: {
    width: (SCREEN_WIDTH - Spacing.base * 2 - Spacing.sm) / 2,
    backgroundColor: Colors.surface,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  gridThumb: { width: '100%', height: 120 },
  gridThumbPlaceholder: {
    width: '100%',
    height: 120,
    backgroundColor: `${Colors.cadetBlue}12`,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridBadge: {
    position: 'absolute',
    top: Spacing.sm,
    right: Spacing.sm,
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  gridInfo: { padding: Spacing.md },
  gridDoctor: {
    fontSize: 13,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  gridDate: { fontSize: 12, color: Colors.textTertiary },
  noResults: { alignItems: 'center', paddingVertical: Spacing.xxl },
  noResultsText: { fontSize: 15, color: Colors.textSecondary },
});

const cardStyles = StyleSheet.create({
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
  thumbContainer: {
    width: 90,
    backgroundColor: `${Colors.cadetBlue}12`,
    position: 'relative',
  },
  thumb: { width: 90, height: '100%' },
  thumbPlaceholder: {
    width: 90,
    minHeight: 110,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: `${Colors.cadetBlue}12`,
  },
  simplifiedBadge: {
    position: 'absolute',
    bottom: Spacing.sm,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  simplifiedText: {
    fontSize: 9,
    fontWeight: Typography.weights.bold,
    color: Colors.sunshineYellowDark,
    backgroundColor: Colors.sunshineYellowLight,
    borderRadius: Radii.full,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  content: { flex: 1, padding: Spacing.md },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  doctorName: {
    fontSize: 15,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    flex: 1,
  },
  specialty: {
    fontSize: 11,
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.medium,
    marginLeft: Spacing.sm,
  },
  date: { fontSize: 12, color: Colors.textTertiary, marginBottom: 4 },
  medCount: { fontSize: 12, color: Colors.cadetBlue, fontWeight: Typography.weights.medium, marginBottom: 4 },
  summary: { fontSize: 12, color: Colors.textSecondary, lineHeight: 17 },
});

const pinStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F7F8FA',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  modalClose: { alignSelf: 'flex-end', padding: Spacing.sm },
  modalCloseText: { fontSize: 16, color: Colors.cadetBlue, fontWeight: Typography.weights.semiBold },
  header: { alignItems: 'center', marginBottom: Spacing.xxl },
  lockIcon: { fontSize: 52, marginBottom: Spacing.md },
  title: {
    fontSize: 26,
    fontWeight: Typography.weights.extraBold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.cardBorder,
    borderWidth: 2,
    borderColor: Colors.textTertiary,
  },
  dotFilled: {
    backgroundColor: Colors.cadetBlue,
    borderColor: Colors.cadetBlue,
  },
  error: {
    fontSize: 13,
    color: Colors.coralRed,
    fontWeight: Typography.weights.medium,
    height: 20,
    textAlign: 'center',
  },
  numpad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 280,
    gap: Spacing.md,
    justifyContent: 'center',
    marginTop: Spacing.xl,
  },
  key: {
    width: 75,
    height: 75,
    borderRadius: Radii.full,
    backgroundColor: Colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    ...Shadows.sm,
  },
  keyEmpty: { backgroundColor: 'transparent', borderColor: 'transparent', elevation: 0, shadowOpacity: 0 },
  keyText: {
    fontSize: 24,
    fontWeight: Typography.weights.semiBold,
    color: Colors.textPrimary,
  },
  keyTextDelete: {
    fontSize: 22,
    color: Colors.textSecondary,
  },
});

const settingsStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.surface,
    padding: Spacing.xl,
    alignItems: 'stretch',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: Colors.cardBorder,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.xl,
  },
  title: {
    fontSize: 22,
    fontWeight: Typography.weights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xl,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F7F8FA',
    borderRadius: Radii.lg,
    padding: Spacing.base,
    marginBottom: Spacing.sm,
  },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  rowIcon: { fontSize: 28 },
  rowTitle: { fontSize: 15, fontWeight: Typography.weights.semiBold, color: Colors.textPrimary },
  rowSub: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  toggle: {
    width: 50,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.cardBorder,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  toggleOn: { backgroundColor: Colors.cadetBlue },
  toggleKnob: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.surface,
    ...Shadows.sm,
  },
  toggleKnobOn: { alignSelf: 'flex-end' },
  closeBtn: {
    backgroundColor: Colors.cadetBlue,
    borderRadius: Radii.md,
    paddingVertical: Spacing.base,
    alignItems: 'center',
    marginTop: Spacing.lg,
  },
  closeBtnText: { fontSize: 16, fontWeight: Typography.weights.bold, color: Colors.textOnDark },
});
