import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { AddButton, Button, Card, Dot, EmptyState, Icon, Num, ProgressBar, Screen, SectionTitle, TitleRow, Txt, useRow } from '../../components/ui';
import { fmtDay, fmtTime } from '../../lib/format';
import { daysLeft, sortExams, topicShare } from '../../lib/stats';
import { useApp } from '../../lib/store';
import type { Exam } from '../../lib/types';

export default function Exams() {
  const app = useApp();
  const { t, colors, data, day, rtl } = app;
  const row = useRow();
  const { upcoming, past } = useMemo(() => sortExams(data.exams, day), [data.exams, day]);
  const [showPast, setShowPast] = useState(false);

  const item = (e: Exam, isPast: boolean) => {
    const d = daysLeft(e, day);
    const color = e.subjectId ? app.subjectColor(e.subjectId) : colors.accent;
    const doneN = e.topics.filter((x) => x.done).length;
    return (
      <Card key={e.id} onPress={() => router.push({ pathname: '/exam/[id]', params: { id: e.id } })} label={e.name} style={[{ gap: 10 }, isPast && { opacity: 0.65 }]}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <Dot color={color} />
              <Txt size={16} weight="semi" numberOfLines={1} style={{ flex: 1 }}>
                {e.name}
              </Txt>
            </View>
            <Txt size={13} color={colors.muted} numberOfLines={1}>
              {`${fmtDay(e.date, t)}${e.time ? ` · ${fmtTime(e.time, t, rtl)}` : ''}`}
            </Txt>
          </View>
          {!isPast ? (
            <View style={{ alignItems: 'center', minWidth: 64 }}>
              {d > 1 ? (
                <>
                  <Num size={24} color={d <= 3 ? colors.warn : colors.accent}>
                    {String(d)}
                  </Num>
                  <Txt size={11} weight="semi" color={colors.muted} center numberOfLines={1}>
                    {t.daysWord(d)}
                  </Txt>
                </>
              ) : (
                <Txt size={15} weight="bold" color={colors.warn} center>
                  {t.daysLeft(d)}
                </Txt>
              )}
            </View>
          ) : (
            <Icon name="checkmark-circle" size={22} color={colors.good} />
          )}
        </View>
        {e.topics.length ? (
          <View style={{ gap: 4 }}>
            <ProgressBar value={topicShare(e)} color={color} />
            <Txt size={12} color={colors.muted}>
              {t.topicsDone(doneN, e.topics.length)}
            </Txt>
          </View>
        ) : null}
      </Card>
    );
  };

  return (
    <Screen>
      <TitleRow title={t.examsTitle} right={<AddButton label={t.newExam} onPress={() => router.push('/exam/edit')} />} />

      {!data.exams.length ? (
        <EmptyState icon="school-outline" title={t.noExamsTitle} text={t.noExamsText}>
          <Button label={t.newExam} icon="add" onPress={() => router.push('/exam/edit')} style={{ marginTop: 8 }} />
        </EmptyState>
      ) : null}

      {upcoming.map((e) => item(e, false))}

      {past.length ? (
        <>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: showPast }} onPress={() => setShowPast(!showPast)} hitSlop={6}>
            <SectionTitle right={<Icon name={showPast ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />}>{`${t.pastExams} (${past.length})`}</SectionTitle>
          </Pressable>
          {showPast ? past.map((e) => item(e, true)) : null}
        </>
      ) : null}
    </Screen>
  );
}
