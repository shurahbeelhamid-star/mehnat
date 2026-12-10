import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { BADGE_ICON, subjectLabel } from '../../components/QuizBits';
import { Button, Card, Header, Icon, Num, ProgressBar, Screen, Txt, textLook, useRow } from '../../components/ui';
import { answeredOn, buildQuiz, levelOf, shuffle, typedRight, type Mode, type Q, type Source } from '../../lib/quiz';
import { useApp } from '../../lib/store';
import { fonts } from '../../lib/theme';

const MODES: Mode[] = ['quick', 'challenge', 'mistakes', 'exam', 'deck'];
const PAIR_COLORS = ['#2F6FED', '#E0701A', '#7C4DDB', '#0F9BB5'];

function parseSrc(v: string | undefined): Source {
  if (!v || v === 'all') return { kind: 'all' };
  if (v === 'math') return { kind: 'math' };
  const [k, id] = [v.slice(0, v.indexOf(':')), v.slice(v.indexOf(':') + 1)];
  if (k === 'subject' && id) return { kind: 'subject', id };
  if (k === 'deck' && id) return { kind: 'deck', id };
  if (k === 'exam' && id) return { kind: 'exam', id };
  return { kind: 'all' };
}

type Phase = 'ask' | 'feedback' | 'end';

export default function QuizPlay() {
  const app = useApp();
  const { t, colors, data, day, lang, rtl } = app;
  const row = useRow();
  const params = useLocalSearchParams<{ mode?: string; src?: string; n?: string }>();
  const mode: Mode = MODES.includes(params.mode as Mode) ? (params.mode as Mode) : 'quick';
  const source = parseSrc(params.src);
  const n = Math.min(60, Math.max(1, Number(params.n) || 10));
  const timed = mode === 'challenge';
  const cap = data.settings.quizCap;
  const goal = data.settings.quizGoal;

  const make = () => {
    const before = answeredOn(data.quiz, day);
    const room = Math.max(0, cap - before);
    return { before, points: data.quiz.points, list: room ? buildQuiz(data, mode, source, timed ? 60 : Math.min(n, room), day) : [] };
  };
  const [run, setRun] = useState(make);
  const [queue, setQueue] = useState<Q[]>(run.list);
  const [pos, setPos] = useState(0);
  const [phase, setPhase] = useState<Phase>('ask');
  const [picked, setPicked] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const [lastRight, setLastRight] = useState(false);
  const [lastPts, setLastPts] = useState(0);
  const [score, setScore] = useState({ answered: 0, correct: 0, points: 0 });
  const [badges, setBadges] = useState<string[]>([]);
  const [endReason, setEndReason] = useState<'done' | 'time' | 'cap'>('done');
  const [left, setLeft] = useState(60);
  // matching
  const [selLeft, setSelLeft] = useState<number | null>(null);
  const [pairs, setPairs] = useState<Record<number, number>>({});
  const [rightOrder, setRightOrder] = useState<number[]>([0, 1, 2, 3]);
  const [matchMarks, setMatchMarks] = useState<boolean[] | null>(null);

  const askedAt = useRef(Date.now());
  const startAt = useRef(Date.now());
  const requeued = useRef(new Set<string>());
  const scoreRef = useRef(score);
  scoreRef.current = score;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const q = queue[pos];

  useEffect(() => {
    askedAt.current = Date.now();
    if (q?.kind === 'match') setRightOrder(shuffle([0, 1, 2, 3]));
  }, [q?.id, q?.kind]);

  const finish = (reason: 'done' | 'time' | 'cap') => {
    if (phaseRef.current === 'end') return;
    phaseRef.current = 'end';
    setEndReason(reason);
    const s = scoreRef.current;
    if (s.answered > 0) setBadges(app.finishQuiz(s.answered, s.correct));
    setPhase('end');
  };

  // 60-second challenge clock
  useEffect(() => {
    if (!timed || !queue.length) return;
    startAt.current = Date.now();
    const id = setInterval(() => {
      const l = Math.max(0, 60 - (Date.now() - startAt.current) / 1000);
      setLeft(l);
      if (l <= 0) {
        clearInterval(id);
        finish('time');
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, run]);

  const advance = () => {
    if (phaseRef.current === 'end') return;
    if (run.before + scoreRef.current.answered >= cap) return finish('cap');
    if (pos + 1 >= queue.length) return finish('done');
    setPos(pos + 1);
    setPhase('ask');
    setPicked(null);
    setTyped('');
    setSelLeft(null);
    setPairs({});
    setMatchMarks(null);
  };

  // In the challenge, the next question comes by itself.
  useEffect(() => {
    if (!timed || phase !== 'feedback') return;
    const id = setTimeout(advance, lastRight ? 450 : 1200);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, pos]);

  const settle = (correct: boolean, perKey?: boolean[]) => {
    if (!q || phase !== 'ask') return;
    const elapsed = Date.now() - askedAt.current;
    const limit = q.kind === 'typed' ? 12000 : q.kind === 'match' ? 25000 : 6000;
    const pts = app.recordAnswer(q, correct, elapsed <= limit, perKey);
    const next = { answered: score.answered + 1, correct: score.correct + (correct ? 1 : 0), points: score.points + pts };
    setScore(next);
    scoreRef.current = next;
    setLastRight(correct);
    setLastPts(pts);
    app.tap(correct ? 'success' : 'warn');
    // A wrong answer comes back once, a little later in the same quiz.
    if (!correct && !timed && q.kind !== 'match' && !requeued.current.has(q.id) && run.before + next.answered < cap) {
      const copy = { ...q, id: `${q.id}r` };
      requeued.current.add(q.id);
      requeued.current.add(copy.id);
      setQueue((l) => {
        const list = [...l];
        list.splice(Math.min(list.length, pos + 4), 0, copy);
        return list;
      });
    }
    setPhase('feedback');
  };

  const again = () => {
    const r = make();
    setRun(r);
    setQueue(r.list);
    setPos(0);
    setPhase('ask');
    phaseRef.current = 'ask';
    setPicked(null);
    setTyped('');
    setSelLeft(null);
    setPairs({});
    setMatchMarks(null);
    const zero = { answered: 0, correct: 0, points: 0 };
    setScore(zero);
    scoreRef.current = zero;
    setBadges([]);
    setLeft(60);
    requeued.current = new Set();
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/quiz'));
  const title = mode === 'challenge' ? t.challenge60 : mode === 'mistakes' ? t.mistakesMode : mode === 'exam' ? t.examPrep : t.quickQuiz;

  // ---------- nothing to ask ----------
  if (!run.list.length) {
    const capped = run.before >= cap;
    return (
      <Screen header={<Header title={title} />}>
        <View style={{ alignItems: 'center', gap: 12, marginTop: 40 }}>
          <Icon name={capped ? 'moon-outline' : 'help-circle-outline'} size={64} color={capped ? colors.good : colors.muted} />
          <Txt size={16} color={colors.textSoft} center>
            {capped ? t.quizCapReached : t.noQuestionsYet}
          </Txt>
          <Button label={t.close} onPress={close} style={{ alignSelf: 'stretch' }} />
        </View>
      </Screen>
    );
  }

  // ---------- result ----------
  if (phase === 'end') {
    const lvBefore = levelOf(run.points).index;
    const lvNow = levelOf(run.points + score.points).index;
    const reachedGoal = run.before < goal && run.before + score.answered >= goal;
    const capped = run.before + score.answered >= cap;
    const share = score.answered ? score.correct / score.answered : 0;
    return (
      <Screen header={<Header title={title} onBack={close} />}>
        <View style={{ alignItems: 'center', gap: 10, marginTop: 16 }}>
          <View style={[styles.bigIcon, { backgroundColor: share >= 0.8 ? colors.goodTint : colors.accentTint }]}>
            <Icon name={share >= 0.8 ? 'trophy' : 'ribbon-outline'} size={54} color={share >= 0.8 ? colors.good : colors.accent} />
          </View>
          {endReason === 'time' ? (
            <Txt size={14} weight="semi" color={colors.muted} center>
              {t.timeUpChallenge}
            </Txt>
          ) : null}
          <Txt size={24} weight="bold" center>
            {t.quizResult(score.correct, score.answered)}
          </Txt>
          <Num size={22} color={colors.accent}>{`+${score.points}`}</Num>
          <Txt size={13} color={colors.muted} center>
            {t.pointsWord}
          </Txt>
          {lvNow > lvBefore ? (
            <Card style={{ alignSelf: 'stretch', alignItems: 'center', backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
              <Txt size={16} weight="bold" color={colors.accent} center>
                {t.levelUp(t.levelNames[lvNow])}
              </Txt>
            </Card>
          ) : null}
          {badges.map((b) => (
            <Card key={b} style={{ alignSelf: 'stretch', flexDirection: row, alignItems: 'center', gap: 10, backgroundColor: '#FFF4D6', borderColor: '#E0A100' }}>
              <Icon name={BADGE_ICON[b]} size={24} color="#C08A00" />
              <Txt size={15} weight="bold" color="#7A5800" style={{ flex: 1 }}>
                {t.newBadge((t.badgeNames as Record<string, string>)[b])}
              </Txt>
            </Card>
          ))}
          {reachedGoal || capped ? (
            <Card style={{ alignSelf: 'stretch', flexDirection: row, alignItems: 'center', gap: 10, backgroundColor: colors.goodTint, borderColor: colors.goodTint }}>
              <Icon name="checkmark-done-circle" size={26} color={colors.good} />
              <Txt size={15} weight="bold" style={{ flex: 1 }}>
                {capped ? t.quizCapReached : t.quizDoneToday}
              </Txt>
            </Card>
          ) : null}
        </View>
        <View style={{ gap: 10, marginTop: 12 }}>
          {!capped && !reachedGoal ? <Button label={t.playAgain} icon="refresh" onPress={again} /> : null}
          <Button label={t.done} kind={!capped && !reachedGoal ? 'secondary' : 'primary'} onPress={close} />
        </View>
      </Screen>
    );
  }

  // ---------- question ----------
  const total = queue.length;
  const optionStyle = (i: number) => {
    if (phase === 'ask') return { borderColor: colors.border, backgroundColor: colors.card };
    if (i === q.correctIndex) return { borderColor: colors.good, backgroundColor: colors.goodTint };
    if (i === picked) return { borderColor: colors.danger, backgroundColor: colors.dangerTint };
    return { borderColor: colors.border, backgroundColor: colors.card, opacity: 0.6 };
  };

  const rightAnswerText = (): string => {
    if (q.kind === 'mcq') return q.options?.[q.correctIndex ?? 0] || '';
    if (q.kind === 'tf') return q.tfTrue ? t.trueWord : t.falseWord;
    if (q.kind === 'typed') return q.answer || '';
    return '';
  };

  const checkMatch = () => {
    const marks = (q.pairs || []).map((_, i) => pairs[i] === i);
    setMatchMarks(marks);
    settle(marks.every(Boolean), marks);
  };

  const pairOfRight = (r: number) => Object.entries(pairs).find(([, v]) => v === r)?.[0];

  return (
    <Screen
      header={
        <Header
          title={title}
          onBack={close}
          right={
            <View style={[styles.pts, { backgroundColor: colors.accentTint }]}>
              <Num size={13} color={colors.accent}>{`${score.points}`}</Num>
            </View>
          }
        />
      }
    >
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
        {timed ? (
          <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
            <Icon name="stopwatch-outline" size={18} color={left < 10 ? colors.danger : colors.warn} />
            <Num size={18} color={left < 10 ? colors.danger : colors.text}>{`0:${String(Math.ceil(left)).padStart(2, '0')}`}</Num>
          </View>
        ) : (
          <Num size={15} color={colors.muted}>{`${pos + 1} / ${total}`}</Num>
        )}
        <View style={{ flex: 1 }}>
          <ProgressBar value={timed ? left / 60 : (pos + (phase === 'feedback' ? 1 : 0)) / total} color={timed ? '#E0701A' : colors.accent} />
        </View>
        {timed ? <Num size={15} color={colors.good}>{`✓ ${score.correct}`}</Num> : null}
      </View>

      <Txt size={12} weight="bold" color={colors.muted}>
        {subjectLabel(app, q.subjectKey)}
      </Txt>

      {/* The question */}
      {q.kind === 'match' ? (
        <Txt size={18} weight="bold">
          {t.matchTitle}
        </Txt>
      ) : (
        <Card style={{ gap: 10, paddingVertical: 18 }}>
          {q.kind === 'tf' && !q.shown ? (
            <Txt size={12} weight="bold" color={colors.muted}>
              {t.tfStatement}
            </Txt>
          ) : null}
          {q.math ? (
            <Txt lang="en" size={30} weight="bold" center style={{ writingDirection: 'ltr', fontFamily: fonts.enBold }}>
              {q.prompt}
            </Txt>
          ) : (
            <Txt size={20} weight="bold">
              {q.prompt}
            </Txt>
          )}
          {q.kind === 'tf' && q.shown ? (
            <View style={[styles.shown, { backgroundColor: colors.cardSoft }]}>
              <Txt size={12} weight="bold" color={colors.muted}>
                {t.tfAnswerLabel}
              </Txt>
              <Txt size={17} weight="semi">
                {q.shown}
              </Txt>
            </View>
          ) : null}
        </Card>
      )}

      {/* Answers */}
      {q.kind === 'mcq'
        ? (q.options || []).map((o, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={o}
              disabled={phase !== 'ask'}
              onPress={() => {
                setPicked(i);
                settle(i === q.correctIndex);
              }}
              style={({ pressed }) => [styles.option, { flexDirection: row }, optionStyle(i), pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.letter, { borderColor: colors.border }]}>
                <Txt size={13} weight="bold" lang="en" color={colors.muted}>
                  {'ABCD'[i]}
                </Txt>
              </View>
              {q.math ? (
                <Txt lang="en" size={18} weight="bold" style={{ flex: 1, writingDirection: 'ltr' }}>
                  {o}
                </Txt>
              ) : (
                <Txt size={16} weight="semi" style={{ flex: 1 }}>
                  {o}
                </Txt>
              )}
              {phase !== 'ask' && i === q.correctIndex ? <Icon name="checkmark-circle" size={22} color={colors.good} /> : null}
              {phase !== 'ask' && i === picked && i !== q.correctIndex ? <Icon name="close-circle" size={22} color={colors.danger} /> : null}
            </Pressable>
          ))
        : null}

      {q.kind === 'tf' ? (
        <View style={{ flexDirection: row, gap: 10 }}>
          {[true, false].map((v) => {
            const isRight = v === q.tfTrue;
            const chosen = picked === (v ? 1 : 0);
            const look =
              phase === 'ask'
                ? { borderColor: colors.border, backgroundColor: colors.card }
                : isRight
                  ? { borderColor: colors.good, backgroundColor: colors.goodTint }
                  : chosen
                    ? { borderColor: colors.danger, backgroundColor: colors.dangerTint }
                    : { borderColor: colors.border, backgroundColor: colors.card, opacity: 0.6 };
            return (
              <Pressable
                key={String(v)}
                accessibilityRole="button"
                accessibilityLabel={v ? t.trueWord : t.falseWord}
                disabled={phase !== 'ask'}
                onPress={() => {
                  setPicked(v ? 1 : 0);
                  settle(isRight);
                }}
                style={({ pressed }) => [styles.tf, look, pressed && { opacity: 0.85 }]}
              >
                <Icon name={v ? 'checkmark-circle-outline' : 'close-circle-outline'} size={26} color={v ? colors.good : colors.danger} />
                <Txt size={17} weight="bold" center>
                  {v ? t.trueWord : t.falseWord}
                </Txt>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {q.kind === 'typed' ? (
        <View style={{ gap: 10 }}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            editable={phase === 'ask'}
            placeholder={t.typeAnswer}
            placeholderTextColor={colors.muted}
            keyboardType={q.numeric ? 'numbers-and-punctuation' : 'default'}
            autoCorrect={false}
            autoCapitalize="none"
            onSubmitEditing={() => typed.trim() && settle(typedRight(q, typed))}
            accessibilityLabel={t.typeAnswer}
            style={[
              styles.input,
              q.numeric ? { fontFamily: fonts.enBold, fontSize: 22, textAlign: 'center' } : [textLook(lang, 17, 'regular', true), { textAlign: rtl ? 'right' : 'left' }],
              { color: colors.text, borderColor: phase === 'ask' ? colors.border : lastRight ? colors.good : colors.danger, backgroundColor: colors.card },
            ]}
          />
          {phase === 'ask' ? <Button label={t.checkAnswer} icon="checkmark" disabled={!typed.trim()} onPress={() => settle(typedRight(q, typed))} /> : null}
        </View>
      ) : null}

      {q.kind === 'match' && q.pairs ? (
        <View style={{ flexDirection: row, gap: 10 }}>
          <View style={{ flex: 1, gap: 8 }}>
            {q.pairs.map((p, i) => {
              const paired = pairs[i] !== undefined;
              const c = paired ? PAIR_COLORS[i] : selLeft === i ? colors.accent : colors.border;
              const mark = matchMarks ? (matchMarks[i] ? colors.good : colors.danger) : null;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={p.left}
                  disabled={phase !== 'ask'}
                  onPress={() => {
                    if (paired) {
                      const next = { ...pairs };
                      delete next[i];
                      setPairs(next);
                    }
                    setSelLeft(selLeft === i ? null : i);
                  }}
                  style={[styles.matchItem, { borderColor: mark || c, backgroundColor: paired ? PAIR_COLORS[i] + '18' : colors.card }]}
                >
                  <Txt size={14} weight="semi" center>
                    {p.left}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            {rightOrder.map((ri) => {
              const owner = pairOfRight(ri);
              const c = owner !== undefined ? PAIR_COLORS[Number(owner)] : colors.border;
              return (
                <Pressable
                  key={ri}
                  accessibilityRole="button"
                  accessibilityLabel={q.pairs![ri].right}
                  disabled={phase !== 'ask'}
                  onPress={() => {
                    const next = { ...pairs };
                    if (owner !== undefined) delete next[Number(owner)];
                    if (selLeft !== null) {
                      next[selLeft] = ri;
                      setSelLeft(null);
                    }
                    setPairs(next);
                  }}
                  style={[styles.matchItem, { borderColor: c, backgroundColor: owner !== undefined ? c + '18' : colors.card }]}
                >
                  <Txt size={14} center>
                    {q.pairs![ri].right}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      {q.kind === 'match' && phase === 'ask' ? (
        <>
          <Txt size={12} color={colors.muted} center>
            {t.matchHint}
          </Txt>
          <Button label={t.checkAnswer} icon="checkmark" disabled={Object.keys(pairs).length < (q.pairs?.length || 4)} onPress={checkMatch} />
        </>
      ) : null}

      {/* Feedback */}
      {phase === 'feedback' ? (
        <Card style={{ gap: 6, backgroundColor: lastRight ? colors.goodTint : colors.dangerTint, borderColor: lastRight ? colors.goodTint : colors.dangerTint }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
            <Icon name={lastRight ? 'checkmark-circle' : 'close-circle'} size={24} color={lastRight ? colors.good : colors.danger} />
            <Txt size={16} weight="bold" style={{ flex: 1 }}>
              {lastRight ? t.rightAnswer : t.notQuite}
            </Txt>
            {lastPts ? <Num size={15} color={colors.good}>{`+${lastPts}`}</Num> : null}
          </View>
          {!lastRight && q.kind !== 'match' ? (
            <Txt size={14} color={colors.text}>
              {t.correctWas(rightAnswerText())}
            </Txt>
          ) : null}
          {!lastRight && q.kind === 'match' && q.pairs ? (
            <View style={{ gap: 2 }}>
              {q.pairs.map((p, i) => (
                <Txt key={i} size={13} color={colors.text}>
                  {`${p.left}  →  ${p.right}`}
                </Txt>
              ))}
            </View>
          ) : null}
          {!lastRight && !timed ? (
            <Txt size={12} color={colors.textSoft}>
              {t.comesBack}
            </Txt>
          ) : null}
        </Card>
      ) : null}
      {phase === 'feedback' && !timed ? <Button label={pos + 1 >= total ? t.seeResult : t.nextQuestion} icon="arrow-forward" onPress={advance} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pts: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  bigIcon: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
  shown: { borderRadius: 12, padding: 12, gap: 2 },
  option: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 12, alignItems: 'center', gap: 12, minHeight: 56 },
  letter: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tf: { flex: 1, borderWidth: 1.5, borderRadius: 16, paddingVertical: 18, alignItems: 'center', gap: 6 },
  input: { borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  matchItem: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 12, minHeight: 56, justifyContent: 'center' },
});
