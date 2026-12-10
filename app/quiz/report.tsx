import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { subjectLabel, topicLabel } from '../../components/QuizBits';
import { Card, Dot, EmptyState, Header, Num, ProgressBar, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { addDays, parseKey } from '../../lib/dates';
import { bySubject, weakTopics } from '../../lib/quiz';
import { useApp } from '../../lib/store';

export default function QuizReport() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const q = data.quiz;

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(day, i - 6)).map((d) => ({ d, a: q.days[d]?.answered || 0, c: q.days[d]?.correct || 0 })), [q.days, day]);
  const maxA = Math.max(1, ...week.map((x) => x.a));
  const weekA = week.reduce((n, x) => n + x.a, 0);
  const weekC = week.reduce((n, x) => n + x.c, 0);
  const subjects = useMemo(() => [...bySubject(q, addDays(day, -29), day).entries()].sort((a, b) => b[1][0] - a[1][0]), [q, day]);
  const weak = useMemo(() => weakTopics(q), [q]);

  const anything = Object.keys(q.days).length > 0;

  return (
    <Screen header={<Header title={t.quizReport} />}>
      {!anything ? (
        <EmptyState icon="stats-chart-outline" title={t.quizReport} text={t.reportEmptyQuiz} />
      ) : (
        <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: row, alignItems: 'flex-end', gap: 10 }}>
              <Num size={34} color={colors.accent}>{`${weekA ? Math.round((weekC / weekA) * 100) : 0}%`}</Num>
              <View style={{ flex: 1, paddingBottom: 4 }}>
                <Txt size={14} weight="semi">
                  {t.rightThisWeek}
                </Txt>
                <Txt size={12} color={colors.muted}>
                  {t.answeredCount(weekA)}
                </Txt>
              </View>
            </View>
            <View style={[styles.chart, { flexDirection: row }]}>
              {week.map((x) => (
                <View key={x.d} style={styles.barBox}>
                  <View style={[styles.track, { backgroundColor: colors.cardSoft }]}>
                    <View style={{ height: `${(x.a / maxA) * 100}%`, borderRadius: 4, backgroundColor: colors.accent + '40', justifyContent: 'flex-end', overflow: 'hidden' }}>
                      <View style={{ height: x.a ? `${(x.c / x.a) * 100}%` : 0, backgroundColor: colors.good, borderRadius: 4 }} />
                    </View>
                  </View>
                  <Txt size={10} color={x.d === day ? colors.accent : colors.muted} center numberOfLines={1}>
                    {t.wdShort[parseKey(x.d).getDay()]}
                  </Txt>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: row, gap: 14 }}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                <Dot color={colors.good} size={10} />
                <Txt size={12} color={colors.muted}>
                  {t.rightWord}
                </Txt>
              </View>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                <Dot color={colors.accent + '40'} size={10} />
                <Txt size={12} color={colors.muted}>
                  {t.answeredWord}
                </Txt>
              </View>
            </View>
          </Card>

          {subjects.length ? (
            <>
              <SectionTitle>{t.bySubject30}</SectionTitle>
              <Card style={{ gap: 12 }}>
                {subjects.map(([k, [a, c]]) => {
                  const share = a ? c / a : 0;
                  const color = k && k !== 'math' ? app.subjectColor(k) : colors.accent;
                  return (
                    <View key={k || 'none'} style={{ gap: 4 }}>
                      <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                        <Dot color={color} size={10} />
                        <Txt size={14} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
                          {subjectLabel(app, k)}
                        </Txt>
                        <Num size={14}>{`${Math.round(share * 100)}%`}</Num>
                      </View>
                      <ProgressBar value={share} color={color} />
                      <Txt size={11} color={colors.muted}>
                        {t.answeredCount(a)}
                      </Txt>
                    </View>
                  );
                })}
              </Card>
            </>
          ) : null}

          <SectionTitle>{t.weakTopics}</SectionTitle>
          <Card style={{ gap: 10 }}>
            {!weak.length ? (
              <Txt size={14} color={colors.muted}>
                {t.noWeakTopics}
              </Txt>
            ) : (
              weak.map((w) => (
                <View key={w.key} style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Txt size={14} weight="semi" numberOfLines={1}>
                      {topicLabel(app, w.key)}
                    </Txt>
                    <Txt size={12} color={colors.muted} numberOfLines={1}>
                      {subjectLabel(app, w.key.slice(0, w.key.indexOf('|')))}
                    </Txt>
                  </View>
                  <Num size={14} color={colors.danger}>{`${Math.round(w.share * 100)}%`}</Num>
                </View>
              ))
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chart: { height: 120, alignItems: 'flex-end', gap: 4 },
  barBox: { flex: 1, height: '100%', gap: 4, justifyContent: 'flex-end' },
  track: { flex: 1, borderRadius: 4, justifyContent: 'flex-end', overflow: 'hidden' },
});
