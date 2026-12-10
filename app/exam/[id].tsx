import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Confirm, Dot, Field, Header, Icon, IconButton, Num, ProgressBar, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { addDays } from '../../lib/dates';
import { fmtDay, fmtDuration, fmtTime } from '../../lib/format';
import { answeredOn, itemsFor, readiness } from '../../lib/quiz';
import { daysLeft, minutesBetween, topicShare, topicsPerDay } from '../../lib/stats';
import { useApp } from '../../lib/store';

export default function ExamScreen() {
  const app = useApp();
  const { t, colors, data, day, rtl } = app;
  const row = useRow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const exam = data.exams.find((e) => e.id === id);
  const [topic, setTopic] = useState('');
  const [delTopic, setDelTopic] = useState<string | null>(null);

  if (!exam) {
    return (
      <Screen header={<Header title={t.examsTitle} />}>
        <Txt color={colors.muted}>{t.notFound}</Txt>
      </Screen>
    );
  }

  const d = daysLeft(exam, day);
  const color = exam.subjectId ? app.subjectColor(exam.subjectId) : colors.accent;
  const doneN = exam.topics.filter((x) => x.done).length;
  const perDay = topicsPerDay(exam, day);
  const studied = exam.subjectId ? minutesBetween(data.sessions, addDays(day, -6), day, exam.subjectId) : 0;
  const ready = readiness(data, exam);
  const todayQuiz = exam.subjectId ? answeredOn(data.quiz, day, exam.subjectId) : 0;
  const hasQuestions = itemsFor(data, { kind: 'exam', id: exam.id }).length > 0;

  const message =
    d < 0 ? t.examPast : d === 0 ? t.examToday : exam.topics.length && doneN === exam.topics.length ? t.allTopicsDone : perDay ? t.perDay(perDay) : '';

  const addTopic = () => {
    const lines = topic.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (!lines.length) return;
    app.addTopics(exam.id, lines);
    setTopic('');
    app.tap();
  };

  const study = () => {
    if (!data.timer) app.startTimer('focus', data.settings.focusMin, exam.subjectId);
    router.push('/timer');
  };

  return (
    <Screen header={<Header title={exam.name} right={<IconButton name="create-outline" label={t.editExam} onPress={() => router.push({ pathname: '/exam/edit', params: { id: exam.id } })} />} />}>
      <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 20, backgroundColor: color + '14', borderColor: color + '33' }}>
        {d > 1 ? (
          <>
            <Num size={52} color={color}>
              {String(d)}
            </Num>
            <Txt size={15} weight="semi" color={colors.textSoft} center>
              {t.daysWord(d)}
            </Txt>
          </>
        ) : (
          <Txt size={26} weight="bold" color={d < 0 ? colors.muted : colors.warn} center>
            {d < 0 ? fmtDay(exam.date, t) : t.daysLeft(d)}
          </Txt>
        )}
        <Txt size={14} color={colors.muted} center>
          {[d >= 0 ? fmtDay(exam.date, t) : '', exam.time ? fmtTime(exam.time, t, rtl) : '', exam.place].filter(Boolean).join(' · ')}
        </Txt>
        {exam.subjectId ? (
          <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
            <Dot color={color} size={10} />
            <Txt size={14} weight="semi">
              {app.subjectName(exam.subjectId)}
            </Txt>
          </View>
        ) : null}
      </Card>

      {message ? (
        <View style={{ flexDirection: row, gap: 10, alignItems: 'flex-start', backgroundColor: colors.cardSoft, borderRadius: 12, padding: 12 }}>
          <Icon name={d <= 0 || doneN === exam.topics.length ? 'sparkles-outline' : 'bulb-outline'} size={20} color={colors.accent} />
          <Txt size={14} color={colors.textSoft} style={{ flex: 1 }}>
            {message}
          </Txt>
        </View>
      ) : null}

      <SectionTitle>{t.topics}</SectionTitle>
      <Card style={{ gap: 10 }}>
        {exam.topics.length ? (
          <View style={{ gap: 4 }}>
            <ProgressBar value={topicShare(exam)} color={color} />
            <Txt size={13} color={colors.muted}>
              {t.topicsDone(doneN, exam.topics.length)}
            </Txt>
          </View>
        ) : (
          <Txt size={14} color={colors.muted}>
            {t.noTopics}
          </Txt>
        )}
        {exam.topics.map((x) => (
          <View key={x.id} style={{ flexDirection: row, alignItems: 'center', gap: 4 }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: x.done }}
              accessibilityLabel={x.text}
              onPress={() => {
                app.toggleTopic(exam.id, x.id);
                app.tap(x.done ? 'light' : 'success');
              }}
              style={[styles.topic, { flexDirection: row }]}
            >
              <View style={[styles.box, { borderColor: x.done ? colors.good : colors.border, backgroundColor: x.done ? colors.good : 'transparent' }]}>
                {x.done ? <Icon name="checkmark" size={16} color="#fff" /> : null}
              </View>
              <Txt size={15} color={x.done ? colors.muted : colors.text} style={[{ flex: 1 }, x.done && { textDecorationLine: 'line-through' }]}>
                {x.text}
              </Txt>
            </Pressable>
            <IconButton name="close" label={t.delete} size={18} color={colors.muted} onPress={() => setDelTopic(x.id)} />
          </View>
        ))}
        <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 6 }}>
          <View style={{ flex: 1 }}>
            <Field value={topic} onChange={setTopic} placeholder={t.topicPlaceholder} soft maxLength={3000} multiline style={{ minHeight: 48 }} />
          </View>
          <IconButton name="add-circle" label={t.add} size={30} color={colors.accent} onPress={addTopic} disabled={!topic.trim()} />
        </View>
        <Txt size={12} color={colors.muted}>
          {t.topicsHint}
        </Txt>
      </Card>

      {d >= 0 ? (
        <>
          {exam.subjectId ? (
            <Card style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
              <Icon name="time-outline" size={20} color={colors.muted} />
              <Txt size={14} color={colors.textSoft} style={{ flex: 1 }}>
                {t.studied7}
              </Txt>
              <Txt size={15} weight="bold">
                {fmtDuration(studied, t)}
              </Txt>
            </Card>
          ) : null}
          <Button label={t.studyForExam} icon="play" onPress={study} />
        </>
      ) : null}

      {/* Quiz for this exam */}
      {d >= 0 ? (
        <>
          <SectionTitle>{t.quizTitle}</SectionTitle>
          <Card style={{ gap: 10 }}>
            {ready !== null ? (
              <View style={{ gap: 4 }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                  <Txt size={14} weight="semi" style={{ flex: 1 }}>
                    {t.readiness}
                  </Txt>
                  <Num size={16} color={color}>{`${Math.round(ready * 100)}%`}</Num>
                </View>
                <ProgressBar value={ready} color={color} />
                <Txt size={11} color={colors.muted}>
                  {t.readinessHint}
                </Txt>
              </View>
            ) : null}
            {exam.subjectId ? (
              <>
                <Txt size={13} weight="bold" color={colors.muted}>
                  {t.examQuizGoal}
                </Txt>
                <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
                  {[0, 5, 10, 20, 30].map((g) => (
                    <Chip key={g} label={g ? String(g) : t.remindOff} selected={(exam.quizGoal || 0) === g} onPress={() => app.saveExam({ ...exam, quizGoal: g || undefined })} />
                  ))}
                </View>
                {exam.quizGoal ? (
                  <Txt size={13} color={todayQuiz >= exam.quizGoal ? colors.good : colors.textSoft}>
                    {t.examQuizToday(todayQuiz, exam.quizGoal)}
                  </Txt>
                ) : null}
                <Button
                  label={t.examQuizBtn}
                  icon="help-circle-outline"
                  kind="secondary"
                  disabled={!hasQuestions}
                  onPress={() => router.push({ pathname: '/quiz/play', params: { mode: 'exam', src: `exam:${exam.id}`, n: '10' } })}
                />
                {!hasQuestions ? (
                  <Txt size={12} color={colors.muted}>
                    {t.examNoQuestions}
                  </Txt>
                ) : null}
              </>
            ) : (
              <Txt size={13} color={colors.muted}>
                {t.examNeedSubject}
              </Txt>
            )}
          </Card>
        </>
      ) : null}

      <Confirm
        visible={!!delTopic}
        text={t.deleteTopicConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setDelTopic(null)}
        onOk={() => {
          if (delTopic) app.deleteTopic(exam.id, delTopic);
          setDelTopic(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topic: { flex: 1, alignItems: 'center', gap: 10, paddingVertical: 6 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
