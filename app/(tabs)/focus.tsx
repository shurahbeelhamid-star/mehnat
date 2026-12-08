import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Confirm, Dot, Hint, Icon, IconButton, Num, Screen, SectionTitle, Sheet, TitleRow, Txt, useRow } from '../../components/ui';
import { addDays, parseKey, weekStartOf } from '../../lib/dates';
import { fmtDuration, fmtRelative } from '../../lib/format';
import { bySubject, lastDays, minutesBetween, minutesOn } from '../../lib/stats';
import { useApp } from '../../lib/store';

const PRESETS = [15, 25, 45, 60];
const ADD_PRESETS = [15, 30, 45, 60, 90, 120];

export default function Focus() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const lastSubject = useMemo(() => {
    const s = [...data.sessions].reverse().find((x) => x.subjectId && app.subjectById(x.subjectId));
    return s?.subjectId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [subjectId, setSubjectId] = useState<string | undefined>(lastSubject);
  const [minutes, setMinutes] = useState(data.settings.focusMin);
  const [addOpen, setAddOpen] = useState(false);
  const [addSubject, setAddSubject] = useState<string | undefined>(lastSubject);
  const [addMin, setAddMin] = useState(30);
  const [delId, setDelId] = useState<string | null>(null);

  const ws = data.settings.weekStart;
  const weekFrom = weekStartOf(day, ws);
  const todayMin = minutesOn(data.sessions, day);
  const weekMin = minutesBetween(data.sessions, weekFrom, addDays(weekFrom, 6));
  const days = useMemo(() => lastDays(data.sessions, day, 7), [data.sessions, day]);
  const maxDay = Math.max(30, ...days.map((d) => d.minutes));
  const subjects = useMemo(() => bySubject(data.sessions, weekFrom, addDays(weekFrom, 6)), [data.sessions, weekFrom]);
  const maxSubj = Math.max(1, ...subjects.map((s) => s.minutes));
  const recent = useMemo(() => [...data.sessions].reverse().slice(0, 8), [data.sessions]);

  const start = () => {
    app.startTimer('focus', minutes, subjectId);
    router.push('/timer');
  };

  const subjectChips = (value: string | undefined, set: (id: string | undefined) => void) => (
    <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
      {data.subjects.map((s) => (
        <Chip key={s.id} label={s.name} color={s.color} selected={value === s.id} onPress={() => set(s.id)} />
      ))}
      <Chip label={t.general} selected={!value} onPress={() => set(undefined)} />
    </View>
  );

  return (
    <Screen>
      <TitleRow title={t.focusTitle} />

      {data.timer ? (
        <Card onPress={() => router.push('/timer')} label={t.open} style={{ flexDirection: row, alignItems: 'center', gap: 12, backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
          <Icon name="timer-outline" size={24} color={colors.accent} />
          <Txt size={15} weight="bold" style={{ flex: 1 }}>
            {data.timer.pausedLeft !== undefined ? t.timerPaused : data.timer.kind === 'break' ? t.breakRunning : t.timerRunning}
          </Txt>
          <Icon name="chevron-forward" size={18} color={colors.accent} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <Txt size={16} weight="bold">
            {t.whatStudy}
          </Txt>
          {subjectChips(subjectId, setSubjectId)}
          <Txt size={13} weight="bold" color={colors.muted}>
            {t.length}
          </Txt>
          <View style={{ flexDirection: row, gap: 8 }}>
            {PRESETS.map((m) => (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: minutes === m }}
                accessibilityLabel={t.minutes(m)}
                onPress={() => setMinutes(m)}
                style={[styles.preset, { borderColor: minutes === m ? colors.accent : colors.border, backgroundColor: minutes === m ? colors.accentTint : colors.card }]}
              >
                <Num size={18} color={minutes === m ? colors.accent : colors.text}>
                  {String(m)}
                </Num>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
            <IconButton name="remove-circle-outline" label="-5" size={30} onPress={() => setMinutes(Math.max(5, minutes - 5))} />
            <Txt size={17} weight="semi">
              {t.minutes(minutes)}
            </Txt>
            <IconButton name="add-circle-outline" label="+5" size={30} onPress={() => setMinutes(Math.min(180, minutes + 5))} />
          </View>
          <Button label={t.startFocusing} icon="play" onPress={start} />
        </Card>
      )}

      <View style={{ flexDirection: row, gap: 10 }}>
        <Card style={{ flex: 1, gap: 2 }}>
          <Txt size={13} weight="bold" color={colors.muted}>
            {t.todayLabel}
          </Txt>
          <Txt size={20} weight="bold">
            {fmtDuration(todayMin, t)}
          </Txt>
        </Card>
        <Card style={{ flex: 1, gap: 2 }}>
          <Txt size={13} weight="bold" color={colors.muted}>
            {t.thisWeek}
          </Txt>
          <Txt size={20} weight="bold">
            {fmtDuration(weekMin, t)}
          </Txt>
        </Card>
      </View>

      <SectionTitle>{t.last7}</SectionTitle>
      <Card>
        <View style={{ flexDirection: row, alignItems: 'flex-end', gap: 6, height: 120 }}>
          {days.map((d) => (
            <View key={d.day} style={{ flex: 1, alignItems: 'center', gap: 4, height: '100%', justifyContent: 'flex-end' }}>
              {d.minutes ? (
                <Num size={10} color={colors.muted}>
                  {String(d.minutes)}
                </Num>
              ) : null}
              <View style={{ width: '70%', height: Math.max(4, (d.minutes / maxDay) * 84), borderRadius: 6, backgroundColor: d.minutes ? (d.day === day ? colors.accent : colors.accent + '88') : colors.cardSoft }} />
              <Txt size={11} weight="semi" color={d.day === day ? colors.accent : colors.muted} center numberOfLines={1}>
                {t.wdShort[parseKey(d.day).getDay()]}
              </Txt>
            </View>
          ))}
        </View>
      </Card>

      {subjects.length ? (
        <>
          <SectionTitle>{t.bySubjectWeek}</SectionTitle>
          <Card style={{ gap: 12 }}>
            {subjects.map((s) => (
              <View key={s.subjectId || 'none'} style={{ gap: 6 }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                  <Dot color={app.subjectColor(s.subjectId || undefined)} />
                  <Txt size={14} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
                    {app.subjectName(s.subjectId || undefined)}
                  </Txt>
                  <Txt size={14} weight="bold">
                    {fmtDuration(s.minutes, t)}
                  </Txt>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.cardSoft, overflow: 'hidden', flexDirection: row }}>
                  <View style={{ width: `${(s.minutes / maxSubj) * 100}%`, backgroundColor: app.subjectColor(s.subjectId || undefined), borderRadius: 4 }} />
                </View>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <Button label={t.addTime} icon="add" kind="secondary" onPress={() => setAddOpen(true)} />

      <SectionTitle>{t.recent}</SectionTitle>
      {!recent.length ? (
        <Txt size={14} color={colors.muted}>
          {t.noSessions}
        </Txt>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 4 }}>
          {recent.map((s, i) => (
            <View key={s.id} style={[styles.sessRow, { flexDirection: row, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.border }]}>
              <Dot color={app.subjectColor(s.subjectId)} />
              <View style={{ flex: 1 }}>
                <Txt size={15} weight="semi" numberOfLines={1}>
                  {app.subjectName(s.subjectId)}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {fmtRelative(s.day, t)}
                </Txt>
              </View>
              <Txt size={14} weight="bold">
                {fmtDuration(s.minutes, t)}
              </Txt>
              <IconButton name="trash-outline" label={t.delete} size={18} color={colors.muted} onPress={() => setDelId(s.id)} />
            </View>
          ))}
        </Card>
      )}

      <Hint text={`${t.howFocusTitle}: ${t.howFocus}`} />

      <Sheet visible={addOpen} onClose={() => setAddOpen(false)} title={t.addTime}>
        <Txt size={14} color={colors.muted}>
          {t.addTimeText}
        </Txt>
        {subjectChips(addSubject, setAddSubject)}
        <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
          {ADD_PRESETS.map((m) => (
            <Chip key={m} label={fmtDuration(m, t)} selected={addMin === m} onPress={() => setAddMin(m)} />
          ))}
        </View>
        <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
          <IconButton name="remove-circle-outline" label="-5" size={30} onPress={() => setAddMin(Math.max(5, addMin - 5))} />
          <Txt size={17} weight="semi">
            {fmtDuration(addMin, t)}
          </Txt>
          <IconButton name="add-circle-outline" label="+5" size={30} onPress={() => setAddMin(Math.min(720, addMin + 5))} />
        </View>
        <Button
          label={t.save}
          icon="checkmark"
          onPress={() => {
            app.addSession(addMin, addSubject);
            app.tap('success');
            setAddOpen(false);
          }}
        />
      </Sheet>

      <Confirm
        visible={!!delId}
        text={t.deleteSessionConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setDelId(null)}
        onOk={() => {
          if (delId) app.deleteSession(delId);
          setDelId(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  preset: { flex: 1, height: 48, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  sessRow: { alignItems: 'center', gap: 10, paddingVertical: 8 },
});
