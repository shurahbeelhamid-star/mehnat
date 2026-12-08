import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addDays, keyOf, parseKey, weekStartOf } from '../lib/dates';
import { fmtDay, monthTitle } from '../lib/format';
import { useApp } from '../lib/store';
import { Button, Dot, Field, Icon, IconButton, ListRow, Num, Sheet, Txt, useRow } from './ui';

/** Month calendar to pick one day. Big tap targets, follows the week start and the language direction. */
export function DatePicker({ visible, value, onClose, onPick }: { visible: boolean; value: string; onClose: () => void; onPick: (day: string) => void }) {
  const { t, colors, data, day: today } = useApp();
  const row = useRow();
  const [month, setMonth] = useState(() => (value || today).slice(0, 7));
  const [sel, setSel] = useState(value || today);

  useEffect(() => {
    if (!visible) return;
    setSel(value || today);
    setMonth((value || today).slice(0, 7));
  }, [visible, value, today]);

  const ws = data.settings.weekStart;
  const first = `${month}-01`;
  const start = weekStartOf(first, ws);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const rows = [0, 1, 2, 3, 4, 5].map((r) => cells.slice(r * 7, r * 7 + 7)).filter((w) => w.some((k) => k.startsWith(month)));
  const [y, m] = month.split('-').map(Number);
  const shift = (n: number) => {
    const d = parseKey(first);
    d.setMonth(d.getMonth() + n);
    setMonth(keyOf(d).slice(0, 7));
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t.pickDate}>
      <View style={{ flexDirection: row, alignItems: 'center' }}>
        <IconButton name="chevron-back" label="-1" onPress={() => shift(-1)} />
        <Txt size={17} weight="bold" center style={{ flex: 1 }}>
          {monthTitle(y, m - 1, t)}
        </Txt>
        <IconButton name="chevron-forward" label="+1" onPress={() => shift(1)} />
      </View>
      <View style={{ flexDirection: row }}>
        {cells.slice(0, 7).map((k) => (
          <View key={k} style={styles.cellBox}>
            <Txt size={11} weight="semi" color={colors.muted} center numberOfLines={1}>
              {t.wdShort[parseKey(k).getDay()]}
            </Txt>
          </View>
        ))}
      </View>
      {rows.map((w) => (
        <View key={w[0]} style={{ flexDirection: row }}>
          {w.map((k) => {
            const inMonth = k.startsWith(month);
            const isSel = k === sel;
            const isToday = k === today;
            return (
              <View key={k} style={styles.cellBox}>
                {inMonth ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSel }}
                    accessibilityLabel={fmtDay(k, t)}
                    onPress={() => setSel(k)}
                    style={[styles.cell, { backgroundColor: isSel ? colors.accent : 'transparent', borderColor: isToday && !isSel ? colors.accent : 'transparent' }]}
                  >
                    <Num size={15} color={isSel ? colors.accentText : k < today ? colors.muted : colors.text}>
                      {String(parseKey(k).getDate())}
                    </Num>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
      <Txt size={14} color={colors.textSoft} center>
        {fmtDay(sel, t)}
      </Txt>
      <Button
        label={t.save}
        onPress={() => {
          onPick(sel);
          onClose();
        }}
      />
    </Sheet>
  );
}

/** Choose one subject, or add a new one right here. */
export function SubjectPicker({
  visible,
  value,
  onClose,
  onPick,
  allowNone,
}: {
  visible: boolean;
  value?: string;
  onClose: () => void;
  onPick: (id: string | undefined) => void;
  allowNone?: boolean;
}) {
  const app = useApp();
  const { t, colors, data } = app;
  const row = useRow();
  const [name, setName] = useState('');

  useEffect(() => {
    if (visible) setName('');
  }, [visible]);

  const add = () => {
    const id = app.addSubject(name);
    if (!id) return;
    setName('');
    onPick(id);
    onClose();
  };

  const item = (id: string | undefined, label: string, color: string) => {
    const sel = value === id;
    return (
      <Pressable
        key={id || 'none'}
        accessibilityRole="radio"
        accessibilityState={{ selected: sel }}
        accessibilityLabel={label}
        onPress={() => {
          onPick(id);
          onClose();
        }}
        style={[styles.subjRow, { flexDirection: row, borderColor: sel ? colors.accent : colors.border, backgroundColor: sel ? colors.accentTint : colors.card }]}
      >
        <Dot color={color} size={14} />
        <Txt size={16} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </Txt>
        {sel ? <Icon name="checkmark-circle" size={22} color={colors.accent} /> : null}
      </Pressable>
    );
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={t.pickSubject}>
      {allowNone ? item(undefined, t.general, colors.muted) : null}
      {data.subjects.map((s) => item(s.id, s.name, s.color))}
      <View style={{ flexDirection: row, alignItems: 'center', gap: 8, marginTop: 4 }}>
        <View style={{ flex: 1 }}>
          <Field value={name} onChange={setName} placeholder={t.newSubject} maxLength={60} onSubmit={add} soft />
        </View>
        <IconButton name="add-circle" label={t.newSubject} color={colors.accent} size={30} onPress={add} disabled={!name.trim()} />
      </View>
      <ListRow
        icon="list-outline"
        title={t.manageSubjects}
        onPress={() => {
          onClose();
          router.push('/subjects');
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  cellBox: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  cell: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  subjRow: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center', gap: 12 },
});
