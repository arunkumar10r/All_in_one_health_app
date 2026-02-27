import { Tabs } from 'expo-router';
import { View, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '@/constants/theme';

function TabIcon({ emoji, label, focused }: { emoji: string; label: string; focused: boolean }) {
  return (
    <View style={[tabStyles.tabItem, focused && tabStyles.tabItemActive]}>
      <Text style={tabStyles.tabEmoji}>{emoji}</Text>
      <Text style={[tabStyles.tabLabel, focused && tabStyles.tabLabelActive]}>{label}</Text>
    </View>
  );
}

const tabStyles = StyleSheet.create({
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs,
    borderRadius: 12,
    minWidth: 56,
  },
  tabItemActive: {
    backgroundColor: `${Colors.cadetBlue}18`,
  },
  tabEmoji: {
    fontSize: 20,
    marginBottom: 2,
  },
  tabLabel: {
    fontSize: 10,
    color: Colors.textTertiary,
    fontWeight: Typography.weights.medium,
  },
  tabLabelActive: {
    color: Colors.cadetBlue,
    fontWeight: Typography.weights.bold,
  },
});

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.surface,
          borderTopColor: Colors.divider,
          borderTopWidth: 1,
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          paddingTop: Spacing.sm,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: Colors.cadetBlue,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="vault"
        options={{
          title: 'Vault',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🔐" label="Vault" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="locker"
        options={{
          title: 'Rx Locker',
          tabBarIcon: ({ focused }) => <TabIcon emoji="📋" label="Rx Locker" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🧪" label="Insights" focused={focused} />,
        }}
      />
      {/* Hidden tabs - still navigable but not shown in tab bar */}
      <Tabs.Screen name="dashboard" options={{ href: null }} />
      <Tabs.Screen name="reminders" options={{ href: null }} />
    </Tabs>
  );
}
