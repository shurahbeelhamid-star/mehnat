import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Confirm, Header, Icon, Notice, Num, Ring, Screen, Txt, useRow } from '../components/ui';
import { fmtDuration } from '../lib/format';
import { timerLeft, useApp } from '../lib/store';

function KeepAwake() {
  useKeepAwake();
  return null;
}

function clock(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function Timer() {
  const app = useApp();
  const { t, colors, data, finished } = app;
  const row = useRow();
  const tm = data.timer;
  const [now, setNow] = useState(Date.now());
  const [askStop, setAskStop] = useState(false);
  const [saved, setSaved] = useState(0);

  useEffect(() => {
    if (!tm || tm.pausedLeft !== undefined) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [tm]);

  const goBack = () => {
    app.clearFinished();
    if (router.canGoBack()) router.back();
    else router.replace('/focus');
  };

  if (!tm && !finished && !saved) return <Redirect href="/focus" />;

  // ----- finished -----
  if (!tm && finished) {
    const isFocus = finished.kind === 'focus';
    const subjId = finished.subjectId;
    return (
      <Screen header={<Header title={isFocus ? t.focusSession : t.onBreak} onBack={goBack} />}>
        <View style={{ alignItems: 'center', gap: 12, marginTop: 30 }}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: isFocus ? colors.goodTint : colors.accentTint, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={isFocus ? 'checkmark-circle' : 'cafe'} size={64} color={isFocus ? colors.good : colors.accent} />
          </View>
          <Txt size={24} weight="bold" center>
            {isFocus ? t.timeUp : t.breakOver}
          </Txt>
          <Txt size={16} color={colors.textSoft} center>
            {isFocus ? t.focusDoneText : t.breakOverText}
          </Txt>
          {isFocus ? (
            <Txt size={15} weight="semi" color={colors.accent} center>
              {`${app.subjectName(subjId)} · ${fmtDuration(finished.minutes, t)}`}
            </Txt>
          ) : null}
        </View>
        <View style={{ gap: 10, marginTop: 24 }}>
          {isFocus ? (
            <Button
              label={t.takeBreak(data.settings.breakMin)}
              icon="cafe-outline"
              onPress={() => app.startTimer('break', data.settings.breakMin, subjId)}
            />
          ) : null}
          {isFocus ? (
            <Button
              label={t.quickQuiz5}
              icon="help-circle-outline"
              kind="secondary"
              onPress={() => {
                app.clearFinished();
                router.replace({ pathname: '/quiz/play', params: { mode: 'quick', src: subjId ? `subject:${subjId}` : 'all', n: '5' } });
              }}
            />
          ) : null}
          <Button
            label={t.anotherRound}
            icon="refresh"
            kind={isFocus ? 'secondary' : 'primary'}
            onPress={() => app.startTimer('focus', isFocus ? finished.minutes : data.settings.focusMin, subjId)}
          />
          <Button label={t.close} kind="ghost" onPress={goBack} />
        </View>
      </Screen>
    );
  }

  // ----- stopped early: minutes saved -----
  if (!tm) {
    return (
      <Screen header={<Header title={t.focusSession} onBack={goBack} />}>
        <Notice visible text={t.savedMinutes(saved)} onClose={goBack} />
      </Screen>
    );
  }

  // ----- running or paused -----
  const left = timerLeft(tm, now);
  const total = tm.minutes * 60;
  const paused = tm.pausedLeft !== undefined;
  const isFocus = tm.kind === 'focus';
  const color = isFocus ? (tm.subjectId ? app.subjectColor(tm.subjectId) : colors.accent) : colors.good;
  const doneMin = Math.floor((total - left) / 60);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {!paused ? <KeepAwake /> : null}
      <Screen header={<Header title={isFocus ? app.subjectName(tm.subjectId) : t.onBreak} />}>
        <View style={{ alignItems: 'center', marginTop: 24, gap: 12 }}>
          <Ring size={260} stroke={12} progress={1 - left / total} color={color} track={colors.cardSoft}>
            <View style={{ alignItems: 'center', gap: 4 }}>
              <Num size={56}>{clock(left)}</Num>
              <Txt size={14} color={colors.muted} center>
                {paused ? t.timerPaused : isFocus ? t.focusSession : t.onBreak}
              </Txt>
            </View>
          </Ring>
          <Txt size={13} color={colors.muted} center style={{ maxWidth: 320 }}>
            {t.timerNote}
          </Txt>
        </View>
        <View style={{ flexDirection: row, gap: 10, marginTop: 20 }}>
          <Button label={t.stopBtn} kind="secondary" icon="stop" onPress={() => setAskStop(true)} style={{ flex: 1 }} />
          {paused ? (
            <Button label={t.resumeBtn} icon="play" onPress={app.resumeTimer} style={{ flex: 2 }} />
          ) : (
            <Button label={t.pauseBtn} icon="pause" onPress={app.pauseTimer} style={{ flex: 2 }} />
          )}
        </View>
      </Screen>
      <Confirm
        visible={askStop}
        text={isFocus ? t.stopConfirm(doneMin) : t.stopBreakConfirm}
        okLabel={t.stopBtn}
        onCancel={() => setAskStop(false)}
        onOk={() => {
          setAskStop(false);
          const m = app.stopTimer(true);
          if (m > 0) setSaved(m);
          else goBack();
        }}
      />
    </View>
  );
}
