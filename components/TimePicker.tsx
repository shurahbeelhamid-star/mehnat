import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { fmtTime, uses24h } from '../lib/format';
import { useApp } from '../lib/store';
import { Button, Num, Sheet, Txt, useRow } from './ui';

const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

/** Pick a time with big tap targets: hour, then minute. Works the same in every language. */
export function TimePicker({ visible, value, onClose, onPick }: { visible: boolean; value: string; onClose: () => void; onPick: (hhmm: string) => void }) {
  const { t, colors, rtl } = useApp();
  const row = useRow();
  const [h, setH] = useState(9);
  const [m, setM] = useState(0);
  const h24 = uses24h();

  useEffect(() => {
    if (!visible) return;
    const [hh, mm] = value.split(':').map(Number);
    setH(isFinite(hh) ? hh : 9);
    setM(isFinite(mm) ? mm - (mm % 5) : 0);
  }, [visible, value]);

  const isPm = h >= 12;
  const hours = h24 ? Array.from({ length: 24 }, (_, i) => i) : [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  const shown = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

  const pickHour = (x: number) => {
    if (h24) setH(x);
    else setH((x % 12) + (isPm ? 12 : 0));
  };

  const cell = (selected: boolean) => [styles.cell, { borderColor: selected ? colors.accent : colors.border, backgroundColor: selected ? colors.accentTint : colors.card }];

  return (
    <Sheet visible={visible} onClose={onClose} title={t.pickTime}>
      <Txt size={30} weight="bold" center color={colors.accent} style={{ marginBottom: 4 }}>
        {fmtTime(shown, t, rtl)}
      </Txt>
      {!h24 ? (
        <View style={{ flexDirection: row, gap: 8 }}>
          {[false, true].map((pm) => (
            <Pressable key={String(pm)} accessibilityRole="button" accessibilityState={{ selected: isPm === pm }} onPress={() => setH((h % 12) + (pm ? 12 : 0))} style={[cell(isPm === pm), { flex: 1 }]}>
              <Txt size={15} weight="semi" center>
                {pm ? t.pm : t.am}
              </Txt>
            </Pressable>
          ))}
        </View>
      ) : null}
      <Txt size={13} weight="bold" color={colors.muted}>
        {t.hour}
      </Txt>
      <View style={[styles.grid, { flexDirection: row }]}>
        {hours.map((x) => {
          const sel = h24 ? h === x : h % 12 === x % 12;
          return (
            <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={() => pickHour(x)} style={[cell(sel), { width: h24 ? '15%' : '22%' }]}>
              <Num size={16} color={sel ? colors.accent : colors.text}>
                {h24 ? String(x).padStart(2, '0') : String(x)}
              </Num>
            </Pressable>
          );
        })}
      </View>
      <Txt size={13} weight="bold" color={colors.muted}>
        {t.minute}
      </Txt>
      <View style={[styles.grid, { flexDirection: row }]}>
        {MINUTES.map((x) => (
          <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: m === x }} onPress={() => setM(x)} style={[cell(m === x), { width: '15%' }]}>
            <Num size={16} color={m === x ? colors.accent : colors.text}>
              {String(x).padStart(2, '0')}
            </Num>
          </Pressable>
        ))}
      </View>
      <Button
        label={t.save}
        onPress={() => {
          onPick(shown);
          onClose();
        }}
        style={{ marginTop: 6 }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexWrap: 'wrap', gap: 8, justifyContent: 'flex-start' },
  cell: { borderWidth: 1.5, borderRadius: 12, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
});
