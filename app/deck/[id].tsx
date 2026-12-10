import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Button, Card, Chip, Confirm, Divider, Field, Header, Hint, IconButton, Screen, SectionTitle, Sheet, Txt, useRow } from '../../components/ui';
import { daysBetween } from '../../lib/dates';
import { isLearned } from '../../lib/srs';
import { useApp } from '../../lib/store';

export default function DeckScreen() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const deck = data.decks.find((d) => d.id === id);
  const cards = useMemo(() => data.cards.filter((c) => c.deckId === id).sort((a, b) => a.due.localeCompare(b.due) || a.createdAt.localeCompare(b.createdAt)), [data.cards, id]);
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState<string | undefined>(undefined);
  const [confirmDel, setConfirmDel] = useState(false);

  if (!deck) {
    return (
      <Screen header={<Header title={t.cardsTitle} />}>
        <Txt color={colors.muted}>{t.notFound}</Txt>
      </Screen>
    );
  }

  const due = cards.filter((c) => c.due <= day).length;
  const learned = cards.filter(isLearned).length;

  const openEdit = () => {
    setName(deck.name);
    setSubjectId(deck.subjectId);
    setEdit(true);
  };

  const stat = (label: string, value: number, color?: string) => (
    <Card style={{ flex: 1, gap: 2, alignItems: 'center' }}>
      <Txt size={22} weight="bold" color={color ?? colors.text} center>
        {String(value)}
      </Txt>
      <Txt size={12} weight="semi" color={colors.muted} center numberOfLines={1}>
        {label}
      </Txt>
    </Card>
  );

  return (
    <Screen header={<Header title={deck.name} right={<IconButton name="create-outline" label={t.editDeck} onPress={openEdit} />} />}>
      <View style={{ flexDirection: row, gap: 8 }}>
        {stat(t.tabCards, cards.length)}
        {stat(t.dueToday, due, due ? colors.accent : undefined)}
        {stat(t.learned, learned, learned ? colors.good : undefined)}
      </View>

      {cards.length ? (
        <View style={{ gap: 10 }}>
          <Button label={t.reviewBtn(due)} icon="play" disabled={!due} onPress={() => router.push({ pathname: '/review', params: { deck: deck.id } })} />
          <Button label={t.practiceAll} icon="shuffle" kind="secondary" onPress={() => router.push({ pathname: '/review', params: { deck: deck.id, mode: 'all' } })} />
          <Button label={t.deckQuiz} icon="help-circle-outline" kind="secondary" onPress={() => router.push({ pathname: '/quiz/play', params: { mode: 'deck', src: `deck:${deck.id}`, n: '10' } })} />
          <Txt size={12} color={colors.muted} center>
            {t.practiceText}
          </Txt>
        </View>
      ) : null}

      <SectionTitle
        right={
          <Button small kind="ghost" icon="add" label={t.addCard} onPress={() => router.push({ pathname: '/card/edit', params: { deck: deck.id } })} />
        }
      >
        {t.cardsTitle}
      </SectionTitle>

      {!cards.length ? (
        <>
          <Txt size={14} color={colors.muted}>
            {t.deckEmpty}
          </Txt>
          <Button label={t.addCard} icon="add" onPress={() => router.push({ pathname: '/card/edit', params: { deck: deck.id } })} />
          <Hint text={`${t.howCardsTitle}\n${t.howCards}`} icon="help-circle-outline" />
        </>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 2 }}>
          {cards.map((c, i) => {
            const d = daysBetween(day, c.due);
            return (
              <View key={c.id}>
                {i ? <Divider /> : null}
                <Card onPress={() => router.push({ pathname: '/card/edit', params: { id: c.id } })} label={c.front} style={{ borderWidth: 0, paddingHorizontal: 4, gap: 2 }}>
                  <Txt size={15} weight="semi" numberOfLines={2}>
                    {c.front}
                  </Txt>
                  <View style={{ flexDirection: row, gap: 8 }}>
                    <Txt size={13} color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>
                      {c.back}
                    </Txt>
                    <Txt size={12} weight="semi" color={d <= 0 ? colors.accent : colors.muted}>
                      {t.nextIn(d)}
                    </Txt>
                  </View>
                </Card>
              </View>
            );
          })}
        </Card>
      )}

      <Sheet visible={edit} onClose={() => setEdit(false)} title={t.editDeck}>
        <Field value={name} onChange={setName} placeholder={t.deckNamePlaceholder} label={t.deckName} maxLength={60} />
        {data.subjects.length ? (
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            {data.subjects.map((s) => (
              <Chip key={s.id} label={s.name} color={s.color} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? undefined : s.id)} />
            ))}
          </View>
        ) : null}
        <Button
          label={t.save}
          icon="checkmark"
          disabled={!name.trim()}
          onPress={() => {
            app.saveDeck({ ...deck, name, subjectId });
            setEdit(false);
          }}
        />
        <Button
          label={t.deleteDeck}
          kind="danger"
          icon="trash-outline"
          onPress={() => {
            setEdit(false);
            setConfirmDel(true);
          }}
        />
      </Sheet>
      <Confirm
        visible={confirmDel}
        text={t.deleteDeckConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          app.deleteDeck(deck.id);
          router.back();
        }}
      />
    </Screen>
  );
}
