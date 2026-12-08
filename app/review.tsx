import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Header, Icon, Num, ProgressBar, Screen, Txt, useRow } from '../components/ui';
import { nextInterval, type Grade } from '../lib/srs';
import { useApp } from '../lib/store';

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export default function Review() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const params = useLocalSearchParams<{ deck?: string; mode?: string }>();
  const practice = params.mode === 'all';
  const deck = params.deck ? data.decks.find((d) => d.id === params.deck) : undefined;

  // The list is fixed when the screen opens, so answering does not reshuffle it.
  const [queue, setQueue] = useState<string[]>(() => {
    const pool = data.cards.filter((c) => (!params.deck || c.deckId === params.deck) && (practice || c.due <= day));
    return shuffle(pool).map((c) => c.id);
  });
  const total = useMemo(() => new Set(queue).size, [queue]);
  const [pos, setPos] = useState(0);
  const [shown, setShown] = useState(false);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const [againCount, setAgainCount] = useState(0);

  const title = deck ? deck.name : t.cardsTitle;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/cards'));

  if (!queue.length) {
    return (
      <Screen header={<Header title={title} />}>
        <View style={{ alignItems: 'center', gap: 12, marginTop: 40 }}>
          <Icon name="checkmark-done-circle-outline" size={64} color={colors.good} />
          <Txt size={16} color={colors.textSoft} center>
            {t.nothingToReview}
          </Txt>
          <Button label={t.close} onPress={close} style={{ alignSelf: 'stretch' }} />
        </View>
      </Screen>
    );
  }

  if (pos >= queue.length) {
    return (
      <Screen header={<Header title={title} />}>
        <View style={{ alignItems: 'center', gap: 12, marginTop: 40 }}>
          <View style={[styles.doneIcon, { backgroundColor: colors.goodTint }]}>
            <Icon name="trophy-outline" size={52} color={colors.good} />
          </View>
          <Txt size={24} weight="bold" center>
            {t.reviewDoneTitle}
          </Txt>
          <Txt size={16} color={colors.textSoft} center>
            {t.reviewDoneText(answered.size)}
          </Txt>
          {againCount ? (
            <Txt size={14} color={colors.muted} center>
              {t.reviewAgainNote}
            </Txt>
          ) : null}
          <Button label={t.close} onPress={close} style={{ alignSelf: 'stretch', marginTop: 8 }} />
        </View>
      </Screen>
    );
  }

  const card = data.cards.find((c) => c.id === queue[pos]);
  if (!card) {
    // The card was deleted meanwhile: skip it.
    setTimeout(() => setPos((p) => p + 1), 0);
    return null;
  }

  const grade = (g: Grade) => {
    app.answerCard(card.id, g, !practice);
    app.tap(g === 'again' ? 'warn' : 'light');
    setAnswered((s) => new Set(s).add(card.id));
    if (g === 'again') {
      setAgainCount((n) => n + 1);
      setQueue((q) => [...q, card.id]);
    }
    setShown(false);
    setPos((p) => p + 1);
  };

  const label = (g: Grade) => {
    if (practice) return '';
    const d = nextInterval(card, g);
    return d === 0 ? t.againHint : t.days(d);
  };

  const btn = (g: Grade, text: string, color: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={text} onPress={() => grade(g)} style={({ pressed }) => [styles.grade, { backgroundColor: color + '1A', borderColor: color }, pressed && { opacity: 0.8 }]}>
      <Txt size={16} weight="bold" color={color} center>
        {text}
      </Txt>
      {label(g) ? (
        <Txt size={12} color={colors.muted} center>
          {label(g)}
        </Txt>
      ) : null}
    </Pressable>
  );

  return (
    <Screen header={<Header title={title} right={<Num size={14} color={colors.muted}>{`${Math.min(answered.size + 1, total)} / ${total}`}</Num>} />}>
      <ProgressBar value={answered.size / total} color={colors.accent} />
      <Card style={{ minHeight: 220, justifyContent: 'center', alignItems: 'center', paddingVertical: 28 }}>
        <Txt size={22} weight="bold" center>
          {card.front}
        </Txt>
        {shown ? (
          <>
            <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border, alignSelf: 'stretch', marginVertical: 10 }} />
            <Txt size={19} color={colors.textSoft} center>
              {card.back}
            </Txt>
          </>
        ) : null}
      </Card>
      {!shown ? (
        <Button label={t.showAnswer} icon="eye-outline" onPress={() => setShown(true)} />
      ) : (
        <View style={{ flexDirection: row, gap: 8 }}>
          {btn('again', t.again, colors.danger)}
          {btn('good', t.good, colors.accent)}
          {btn('easy', t.easy, colors.good)}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grade: { flex: 1, borderWidth: 1.5, borderRadius: 14, paddingVertical: 12, alignItems: 'center', gap: 2 },
  doneIcon: { width: 110, height: 110, borderRadius: 55, alignItems: 'center', justifyContent: 'center' },
});
