import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AddButton, Button, Card, EmptyState, Icon, IconButton, Screen, TitleRow, Txt, useRow } from '../../components/ui';
import { dayOfWeek } from '../../lib/dates';
import { fmtTime } from '../../lib/format';
import { classesOn, toMinutes } from '../../lib/stats';
import { useApp } from '../../lib/store';

export default function Timetable() {
  const app = useApp();
  const { t, colors, data, day, rtl } = app;
  const row = useRow();
  const todayWd = dayOfWeek(day);
  const [wd, setWd] = useState(todayWd);
  const ws = data.settings.weekStart;
  const order = Array.from({ length: 7 }, (_, i) => (ws + i) % 7);
  const list = useMemo(() => classesOn(data.classes, wd), [data.classes, wd]);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  return (
    <Screen>
      <TitleRow title={t.timetableTitle} right={<AddButton label={t.addClass} onPress={() => router.push({ pathname: '/class/edit', params: { day: String(wd) } })} />} />

      <View style={{ flexDirection: row, gap: 4 }}>
        {order.map((d) => {
          const sel = d === wd;
          const n = data.classes.filter((c) => c.days.includes(d)).length;
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              accessibilityState={{ selected: sel }}
              accessibilityLabel={t.wdLong[d]}
              onPress={() => setWd(d)}
              style={[styles.day, { backgroundColor: sel ? colors.accent : colors.card, borderColor: sel ? colors.accent : d === todayWd ? colors.accent : colors.border }]}
            >
              <Txt size={12} weight="bold" center color={sel ? colors.accentText : d === todayWd ? colors.accent : colors.textSoft} numberOfLines={1}>
                {t.wdShort[d]}
              </Txt>
              <View style={[styles.count, { backgroundColor: n ? (sel ? colors.accentText : colors.accent) : 'transparent' }]} />
            </Pressable>
          );
        })}
      </View>

      <Txt size={18} weight="bold">
        {t.wdLong[wd]}
      </Txt>

      {!list.length ? (
        <EmptyState icon="calendar-outline" title={t.noClassesDay} text={data.classes.length ? undefined : t.noClassesText}>
          <Button label={t.addClass} icon="add" onPress={() => router.push({ pathname: '/class/edit', params: { day: String(wd) } })} style={{ marginTop: 8 }} />
        </EmptyState>
      ) : (
        list.map((c) => {
          const isNow = wd === todayWd && toMinutes(c.start) <= nowMin && nowMin < toMinutes(c.end);
          const color = app.subjectColor(c.subjectId);
          const quiz = c.kind === 'quiz';
          const name = c.title || (quiz ? t.quizTime : app.subjectName(c.subjectId));
          return (
            <Card
              key={c.id}
              onPress={() => router.push({ pathname: '/class/edit', params: { id: c.id } })}
              label={name}
              style={[{ flexDirection: row, alignItems: 'center', gap: 12 }, isNow && { borderColor: colors.accent, borderWidth: 2 }]}
            >
              <View style={[styles.bar, { backgroundColor: color }]} />
              <View style={{ width: 76, gap: 2 }}>
                <Txt size={14} weight="bold">
                  {fmtTime(c.start, t, rtl)}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {fmtTime(c.end, t, rtl)}
                </Txt>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={16} weight="semi" numberOfLines={1}>
                  {name}
                </Txt>
                {c.title || c.place || quiz ? (
                  <Txt size={13} color={colors.muted} numberOfLines={1}>
                    {[c.title || quiz ? app.subjectName(c.subjectId) : '', c.place].filter(Boolean).join(' · ')}
                  </Txt>
                ) : null}
              </View>
              {quiz ? (
                <IconButton
                  name="play-circle"
                  size={30}
                  color={colors.accent}
                  label={t.startQuiz}
                  onPress={() => router.push({ pathname: '/quiz/play', params: { mode: 'quick', src: `subject:${c.subjectId}`, n: '10' } })}
                />
              ) : isNow ? (
                <View style={[styles.nowPill, { backgroundColor: colors.accent }]}>
                  <Txt size={12} weight="bold" color={colors.accentText}>
                    {t.classNow}
                  </Txt>
                </View>
              ) : c.remind !== null ? (
                <Icon name="notifications-outline" size={18} color={colors.muted} />
              ) : null}
            </Card>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  day: { flex: 1, borderWidth: 1.5, borderRadius: 12, paddingVertical: 8, alignItems: 'center', gap: 4 },
  count: { width: 6, height: 6, borderRadius: 3 },
  bar: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  nowPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
});
