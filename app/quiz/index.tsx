import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { BadgeRow, LevelCard } from '../../components/QuizBits';
import { Button, Card, Chip, Header, Hint, Icon, Num, ProgressBar, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { answeredOn, itemsFor, mistakesCount, type Mode } from '../../lib/quiz';
import { sortExams } from '../../lib/stats';
import { useApp } from '../../lib/store';

type Src = 'all' | 'math' | `subject:${string}`;

export default function QuizHome() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const [src, setSrc] = useState<Src>('all');

  const answered = answeredOn(data.quiz, day);
  const goal = data.settings.quizGoal;
  const cap = data.settings.quizCap;
  const capped = answered >= cap;

  // Subjects that have questions (from flashcards or own questions).
  const subjects = useMemo(
    () => data.subjects.filter((s) => itemsFor(data, { kind: 'subject', id: s.id }).length > 0),
    [data],
  );
  const allCount = useMemo(() => itemsFor(data, { kind: 'all' }).length, [data]);
  const mistakes = useMemo(() => mistakesCount(data), [data]);
  const exam = useMemo(() => {
    const { upcoming } = sortExams(data.exams, day);
    return upcoming.find((e) => e.subjectId && itemsFor(data, { kind: 'exam', id: e.id }).length > 0);
  }, [data, day]);

  const srcCount = src === 'math' ? Infinity : src === 'all' ? allCount : itemsFor(data, { kind: 'subject', id: src.slice(8) }).length;
  const go = (mode: Mode, source: string, n: number) => router.push({ pathname: '/quiz/play', params: { mode, src: source, n: String(n) } });

  const tile = (icon: string, title: string, sub: string, onPress: () => void, disabled: boolean, tint: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.card, borderColor: colors.border }, pressed && { opacity: 0.85 }, disabled && { opacity: 0.45 }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: tint + '22' }]}>
        <Icon name={icon} size={24} color={tint} />
      </View>
      <Txt size={15} weight="bold">
        {title}
      </Txt>
      <Txt size={12} color={colors.muted} numberOfLines={2}>
        {sub}
      </Txt>
    </Pressable>
  );

  return (
    <Screen header={<Header title={t.quizTitle} />}>
      <LevelCard />
      <BadgeRow />

      {/* Today */}
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
          <Txt size={14} weight="bold" style={{ flex: 1 }}>
            {t.quizToday}
          </Txt>
          <Num size={15} color={answered >= goal ? colors.good : colors.accent}>{`${answered} / ${goal}`}</Num>
        </View>
        <ProgressBar value={goal ? answered / goal : 0} color={answered >= goal ? colors.good : colors.accent} />
        {capped ? (
          <Txt size={13} weight="semi" color={colors.warn}>
            {t.quizCapReached}
          </Txt>
        ) : answered >= goal ? (
          <Txt size={13} weight="semi" color={colors.good}>
            {t.quizDoneToday}
          </Txt>
        ) : (
          <Txt size={12} color={colors.muted}>
            {t.quizLimitNote(cap)}
          </Txt>
        )}
      </Card>

      {/* Where questions come from */}
      <SectionTitle>{t.quizFrom}</SectionTitle>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        <Chip label={t.allQuestions(allCount)} selected={src === 'all'} onPress={() => setSrc('all')} />
        {subjects.map((s) => (
          <Chip key={s.id} label={s.name} color={s.color} selected={src === `subject:${s.id}`} onPress={() => setSrc(`subject:${s.id}`)} />
        ))}
        <Chip label={t.mathPractice} icon="calculator-outline" selected={src === 'math'} onPress={() => setSrc('math')} />
      </View>
      {src === 'math' ? (
        <Card style={{ gap: 8 }}>
          <Txt size={13} weight="bold" color={colors.muted}>
            {t.mathLevel}
          </Txt>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 6 }}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <Chip key={n} label={t.classLevel(n)} selected={data.quiz.mathLevel === n} onPress={() => app.setMathLevel(n)} />
            ))}
          </View>
        </Card>
      ) : srcCount === 0 ? (
        <Hint text={t.noQuestionsYet} icon="help-circle-outline" />
      ) : null}

      {/* Ways to play */}
      <View style={{ flexDirection: row, gap: 10 }}>
        {tile('flash-outline', t.quickQuiz, t.quickQuizText, () => go('quick', src, 10), capped || srcCount === 0, colors.accent)}
        {tile('stopwatch-outline', t.challenge60, t.challenge60Text, () => go('challenge', src, 60), capped || srcCount === 0, '#E0701A')}
      </View>
      <View style={{ flexDirection: row, gap: 10 }}>
        {tile('refresh-circle-outline', t.mistakesMode, t.mistakesText(mistakes), () => go('mistakes', 'all', 10), capped || mistakes === 0, colors.danger)}
        {tile(
          'school-outline',
          t.examPrep,
          exam ? exam.name : t.examPrepNone,
          () => exam && go('exam', `exam:${exam.id}`, 10),
          capped || !exam,
          '#7C4DDB',
        )}
      </View>

      <View style={{ flexDirection: row, gap: 10 }}>
        <Button label={t.myQuestions(data.quiz.own.length)} icon="create-outline" kind="secondary" small onPress={() => router.push('/quiz/questions')} style={{ flex: 1 }} />
        <Button label={t.quizReport} icon="stats-chart-outline" kind="secondary" small onPress={() => router.push('/quiz/report')} style={{ flex: 1 }} />
      </View>

      <Hint text={t.quizHowTo} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 4, minHeight: 128 },
  tileIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
