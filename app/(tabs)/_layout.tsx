import { Tabs } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Txt, useRow } from '../../components/ui';
import { useApp } from '../../lib/store';

type BarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, string> = {
  today: 'today',
  timetable: 'calendar',
  focus: 'timer',
  cards: 'layers',
  exams: 'school',
  backup: 'cloud-upload',
};

/** Our own tab bar, so it mirrors for Urdu and Arabic and shows every script cleanly. */
function TabBar({ state, emitter, navigateToTab }: BarProps) {
  const { t, colors, backupOverdue } = useApp();
  const insets = useSafeAreaInsets();
  const row = useRow();
  const labels: Record<string, string> = {
    today: t.tabToday,
    timetable: t.tabTimetable,
    focus: t.tabFocus,
    cards: t.tabCards,
    exams: t.tabExams,
    backup: t.tabBackup,
  };
  return (
    <View style={[styles.bar, { flexDirection: row, paddingBottom: insets.bottom + 4, backgroundColor: colors.card, borderTopColor: colors.border }]}>
      {state.routes.map((route, i) => {
        const focused = state.index === i;
        const color = focused ? colors.accent : colors.muted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={labels[route.name]}
            onPress={() => {
              const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigateToTab(route.key);
            }}
            style={styles.item}
          >
            <View style={[styles.pill, focused && { backgroundColor: colors.accentTint }]}>
              <Icon name={focused ? ICONS[route.name] : `${ICONS[route.name]}-outline`} size={22} color={color} />
              {route.name === 'backup' && backupOverdue ? <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.card }]} /> : null}
            </View>
            <Txt size={labels[route.name].length > 8 ? 10 : 11} weight="semi" color={color} center numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {labels[route.name]}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useApp();
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="timetable" />
      <Tabs.Screen name="focus" />
      <Tabs.Screen name="cards" />
      <Tabs.Screen name="exams" />
      <Tabs.Screen name="backup" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  item: { flex: 1, alignItems: 'center', gap: 0, paddingHorizontal: 1 },
  pill: { paddingHorizontal: 12, paddingVertical: 3, borderRadius: 999 },
  badge: { position: 'absolute', top: 1, right: 8, width: 10, height: 10, borderRadius: 5, borderWidth: 1.5 },
});
