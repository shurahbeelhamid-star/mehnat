import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useApp } from '../lib/store';
import { Icon, Txt, useRow } from './ui';

/** The "be serious" reminder on the home page: the app helps, the work is yours. */
export function SeriousStrip() {
  const { t, colors, isDark } = useApp();
  const row = useRow();
  const tint = isDark ? '#3A2A12' : '#FFF6E5';
  const border = isDark ? '#5C4318' : '#F5D9A6';
  return (
    <View accessibilityRole="text" style={[styles.strip, { flexDirection: row, backgroundColor: tint, borderColor: border }]}>
      <Icon name="flag-outline" size={20} color={colors.warn} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt size={14} weight="bold" color={colors.warn}>
          {t.seriousTitle}
        </Txt>
        <Txt size={13} color={colors.textSoft}>
          {t.seriousText}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, gap: 10, alignItems: 'flex-start' },
});
