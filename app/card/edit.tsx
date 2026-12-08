import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Button, Confirm, Field, Header, Screen, SectionTitle, Txt } from '../../components/ui';
import { useApp } from '../../lib/store';

export default function CardEdit() {
  const app = useApp();
  const { t, colors, data } = app;
  const params = useLocalSearchParams<{ id?: string; deck?: string }>();
  const existing = params.id ? data.cards.find((c) => c.id === params.id) : undefined;
  const deckId = existing?.deckId ?? params.deck ?? '';
  const deck = data.decks.find((d) => d.id === deckId);
  const [front, setFront] = useState(existing?.front ?? '');
  const [back, setBack] = useState(existing?.back ?? '');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [n, setN] = useState(0); // remounts the inputs after "save and add next"

  if (!deck || (params.id && !existing)) {
    return (
      <Screen header={<Header title={t.addCard} />}>
        <Txt color={colors.muted}>{t.notFound}</Txt>
      </Screen>
    );
  }

  const valid = () => {
    if (!front.trim() || !back.trim()) {
      setError(t.bothNeeded);
      return false;
    }
    return true;
  };

  const saveNext = () => {
    if (!valid()) return;
    app.saveCard({ deckId, front, back });
    app.tap('success');
    setFront('');
    setBack('');
    setError('');
    setMsg(t.cardSaved);
    setN(n + 1);
  };

  const saveClose = () => {
    if (!valid()) return;
    app.saveCard({ id: existing?.id, deckId, front, back });
    app.tap('success');
    router.back();
  };

  return (
    <Screen header={<Header title={existing ? t.editCard : `${t.addCard} · ${deck.name}`} />}>
      <SectionTitle>{t.front}</SectionTitle>
      <Field
        key={`f${n}`}
        value={front}
        onChange={(v) => {
          setFront(v);
          setError('');
          setMsg('');
        }}
        placeholder={t.frontPlaceholder}
        multiline
        maxLength={500}
        autoFocus={!existing}
      />
      <SectionTitle>{t.back_}</SectionTitle>
      <Field
        key={`b${n}`}
        value={back}
        onChange={(v) => {
          setBack(v);
          setError('');
          setMsg('');
        }}
        placeholder={t.backPlaceholder}
        multiline
        maxLength={1000}
      />
      {error ? (
        <Txt size={14} color={colors.danger}>
          {error}
        </Txt>
      ) : msg ? (
        <Txt size={14} color={colors.good}>
          {msg}
        </Txt>
      ) : null}
      {existing ? (
        <>
          <Button label={t.save} icon="checkmark" onPress={saveClose} />
          <Button
            label={t.resetCard}
            kind="secondary"
            icon="refresh"
            onPress={() => {
              app.resetCard(existing.id);
              app.tap();
              router.back();
            }}
          />
          <Button label={t.deleteCard} kind="danger" icon="trash-outline" onPress={() => setConfirmDel(true)} />
        </>
      ) : (
        <>
          <Button label={t.saveAndNext} icon="add" onPress={saveNext} />
          <Button label={t.done} kind="secondary" icon="checkmark" onPress={() => (front.trim() || back.trim() ? saveClose() : router.back())} />
        </>
      )}
      <Confirm
        visible={confirmDel}
        text={t.deleteCardConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          if (existing) app.deleteCard(existing.id);
          router.back();
        }}
      />
    </Screen>
  );
}
