import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SeriousStrip } from '../../components/SeriousStrip';
import { Button, Card, Dot, Icon, IconButton, Num, ProgressBar, Ring, Screen, SectionTitle, TitleRow, Txt, useRow } from '../../components/ui';
import { answeredOn, levelOf } from '../../lib/quiz';
import { dayOfWeek } from '../../lib/dates';
import { fmtDay, fmtDuration, fmtTime } from '../../lib/format';
import { classesOn, daysLeft, minutesOn, sortExams, studyDaysThisWeek, toMinutes, topicShare } from '../../lib/stats';
import { timerLeft, useApp } from '../../lib/store';

function clock(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function Today() {
  const app = useApp();
  const { t, colors, data, day, rtl } = app;
  const row = useRow();
  const [now, setNow] = useState(() => new Date());

  // Refresh the clock every 20 seconds (and every second while a timer runs) for "Now" and the timer banner.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), data.timer && data.timer.pausedLeft === undefined ? 1000 : 20000);
    return () => clearInterval(id);
  }, [data.timer]);

  const minutes = minutesOn(data.sessions, day);
  const goal = data.settings.dailyGoal;
  const share = goal ? minutes / goal : 0;
  const studyDays = studyDaysThisWeek(data.sessions, day, data.settings.weekStart);
  const cheer = t.cheers[(new Date().getDate() + new Date().getMonth()) % t.cheers.length];
  const message = minutes >= goal ? t.goalReached : minutes > 0 ? t.goalSoFar : cheer;

  const hour = now.getHours();
  const greet = hour < 12 ? t.greetMorning : hour < 17 ? t.greetAfternoon : t.greetEvening;

  const todayClasses = useMemo(() => classesOn(data.classes, dayOfWeek(day)), [data.classes, day]);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const leftClasses = todayClasses.filter((c) => toMinutes(c.end) > nowMin);

  const due = useMemo(() => data.cards.filter((c) => c.due <= day).length, [data.cards, day]);
  const { upcoming } = useMemo(() => sortExams(data.exams, day), [data.exams, day]);

  const isEmpty = !data.classes.length && !data.sessions.length && !data.cards.length && !data.exams.length;
  const tm = data.timer;
  const quizDone = answeredOn(data.quiz, day);
  const quizGoal = data.settings.quizGoal;
  const level = levelOf(data.quiz.points);

  return (
    <Screen>
      <TitleRow title={greet} sub={fmtDay(day, t)} right={<IconButton name="settings-outline" label={t.settingsTitle} onPress={() => router.push('/settings')} />} />

      {/* Quiz: its own big button at the top of the home page */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.quizTitle}
        onPress={() => router.push('/quiz')}
        style={({ pressed }) => [styles.quiz, { backgroundColor: colors.accent }, pressed && { opacity: 0.9 }]}
      >
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
          <View style={styles.quizIcon}>
            <Icon name="help-circle" size={30} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={20} weight="bold" color="#FFFFFF">
              {t.quizTitle}
            </Txt>
            <Txt size={13} color="#FFFFFFDD" numberOfLines={1}>
              {`${t.levelNames[level.index]} · ${data.quiz.points} ${t.pointsWord}`}
            </Txt>
          </View>
          <View style={[styles.quizGo, { backgroundColor: '#FFFFFF' }]}>
            <Icon name="play" size={22} color={colors.accent} />
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <View style={[styles.quizTrack, { flexDirection: row }]}>
            <View style={{ width: `${Math.min(1, quizGoal ? quizDone / quizGoal : 0) * 100}%`, backgroundColor: '#FFFFFF', borderRadius: 4 }} />
          </View>
          <Txt size={12} weight="semi" color="#FFFFFFEE">
            {quizDone >= quizGoal ? t.quizDoneToday : t.quizTodayOf(quizDone, quizGoal)}
          </Txt>
        </View>
      </Pressable>

      {tm ? (
        <Card onPress={() => router.push('/timer')} label={t.open} style={{ flexDirection: row, alignItems: 'center', gap: 12, backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
          <Icon name={tm.kind === 'break' ? 'cafe-outline' : 'timer-outline'} size={26} color={colors.accent} />
          <View style={{ flex: 1 }}>
            <Txt size={15} weight="bold">
              {tm.pausedLeft !== undefined ? t.timerPaused : tm.kind === 'break' ? t.breakRunning : t.timerRunning}
            </Txt>
            {tm.kind === 'focus' ? (
              <Txt size={13} color={colors.textSoft} numberOfLines={1}>
                {app.subjectName(tm.subjectId)}
              </Txt>
            ) : null}
          </View>
          <Num size={20} color={colors.accent}>
            {clock(timerLeft(tm, now.getTime()))}
          </Num>
        </Card>
      ) : null}

      {/* Study today */}
      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 14 }}>
          <Ring size={72} stroke={8} progress={share} color={minutes >= goal ? colors.good : colors.accent} track={colors.cardSoft}>
            {minutes >= goal ? <Icon name="checkmark" size={28} color={colors.good} /> : <Num size={15}>{`${Math.round(Math.min(1, share) * 100)}%`}</Num>}
          </Ring>
          <View style={{ flex: 1, gap: 2 }}>
            <Txt size={13} weight="bold" color={colors.muted}>
              {t.studiedToday}
            </Txt>
            <Txt size={18} weight="bold">
              {t.goalOf(fmtDuration(minutes, t), fmtDuration(goal, t))}
            </Txt>
            <Txt size={14} color={colors.textSoft}>
              {message}
            </Txt>
          </View>
        </View>
        {studyDays > 0 ? (
          <Txt size={13} color={colors.muted}>
            {t.studyDaysWeek(studyDays)}
          </Txt>
        ) : null}
        {!tm ? <Button label={t.startFocus} icon="play" onPress={() => router.navigate('/focus')} /> : null}
      </Card>

      {!isEmpty ? <SeriousStrip /> : null}

      {isEmpty ? (
        <Card style={{ gap: 10 }}>
          <Txt size={18} weight="bold">
            {t.welcomeTitle}
          </Txt>
          <Txt size={14} color={colors.textSoft}>
            {t.welcomeText}
          </Txt>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            <Button small kind="secondary" icon="calendar-outline" label={t.addClass} onPress={() => router.push('/class/edit')} />
            <Button small kind="secondary" icon="layers-outline" label={t.newDeck} onPress={() => router.navigate('/cards')} />
            <Button small kind="secondary" icon="school-outline" label={t.newExam} onPress={() => router.push('/exam/edit')} />
          </View>
        </Card>
      ) : null}

      {/* Classes today */}
      {data.classes.length ? (
        <>
          <SectionTitle
            right={
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/timetable')} hitSlop={8}>
                <Txt size={13} weight="semi" color={colors.accent}>
                  {t.seeAll}
                </Txt>
              </Pressable>
            }
          >
            {t.classesToday}
          </SectionTitle>
          <Card style={{ gap: 0, paddingVertical: 6 }}>
            {!todayClasses.length ? (
              <Txt size={14} color={colors.muted} style={{ paddingVertical: 8 }}>
                {t.noClassesToday}
              </Txt>
            ) : !leftClasses.length ? (
              <Txt size={14} color={colors.muted} style={{ paddingVertical: 8 }}>
                {t.classesDoneToday}
              </Txt>
            ) : (
              leftClasses.slice(0, 4).map((c, i) => {
                const isNow = toMinutes(c.start) <= nowMin && nowMin < toMinutes(c.end);
                return (
                  <View key={c.id} style={[styles.classRow, { flexDirection: row, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: colors.border }]}>
                    <View style={[styles.bar, { backgroundColor: app.subjectColor(c.subjectId) }]} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <Txt size={15} weight="semi" numberOfLines={1}>
                        {c.title || (c.kind === 'quiz' ? `${t.quizTime} · ${app.subjectName(c.subjectId)}` : app.subjectName(c.subjectId))}
                      </Txt>
                      <Txt size={13} color={colors.muted} numberOfLines={1}>
                        {`${fmtTime(c.start, t, rtl)} – ${fmtTime(c.end, t, rtl)}${c.place ? ` · ${c.place}` : ''}`}
                      </Txt>
                    </View>
                    {isNow ? (
                      <View style={[styles.nowPill, { backgroundColor: colors.accent }]}>
                        <Txt size={12} weight="bold" color={colors.accentText}>
                          {t.classNow}
                        </Txt>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </Card>
        </>
      ) : null}

      {/* Flashcards */}
      {data.cards.length ? (
        <Card style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
          <View style={[styles.iconBox, { backgroundColor: due ? colors.accentTint : colors.goodTint }]}>
            <Icon name={due ? 'layers-outline' : 'checkmark-done'} size={24} color={due ? colors.accent : colors.good} />
          </View>
          <View style={{ flex: 1 }}>
            <Txt size={15} weight="semi">
              {due ? t.cardsDue(due) : t.cardsAllDone}
            </Txt>
          </View>
          {due ? <Button small label={t.reviewNow} onPress={() => router.push('/review')} /> : null}
        </Card>
      ) : null}

      {/* Exams */}
      {upcoming.length ? (
        <>
          <SectionTitle
            right={
              <Pressable accessibilityRole="button" onPress={() => router.navigate('/exams')} hitSlop={8}>
                <Txt size={13} weight="semi" color={colors.accent}>
                  {t.seeAll}
                </Txt>
              </Pressable>
            }
          >
            {t.upcomingExams}
          </SectionTitle>
          {upcoming.slice(0, 3).map((e) => {
            const d = daysLeft(e, day);
            return (
              <Card key={e.id} onPress={() => router.push({ pathname: '/exam/[id]', params: { id: e.id } })} label={e.name} style={{ gap: 8 }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
                  <Dot color={app.subjectColor(e.subjectId)} />
                  <Txt size={16} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
                    {e.name}
                  </Txt>
                  <Txt size={14} weight="bold" color={d <= 3 ? colors.warn : colors.accent}>
                    {t.daysLeft(d)}
                  </Txt>
                </View>
                {e.topics.length ? (
                  <View style={{ gap: 4 }}>
                    <ProgressBar value={topicShare(e)} color={app.subjectColor(e.subjectId) === colors.muted ? colors.accent : app.subjectColor(e.subjectId)} />
                    <Txt size={12} color={colors.muted}>
                      {t.topicsDone(e.topics.filter((x) => x.done).length, e.topics.length)}
                    </Txt>
                  </View>
                ) : null}
              </Card>
            );
          })}
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  classRow: { alignItems: 'center', gap: 12, paddingVertical: 10 },
  bar: { width: 5, alignSelf: 'stretch', borderRadius: 3 },
  nowPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quiz: { borderRadius: 20, padding: 16, gap: 12 },
  quizIcon: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF33' },
  quizGo: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  quizTrack: { height: 8, borderRadius: 4, backgroundColor: '#FFFFFF44', overflow: 'hidden' },
});
