import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { AddButton, Button, Card, Chip, Dot, EmptyState, Field, Hint, Icon, Screen, Sheet, TitleRow, Txt, useRow } from '../../components/ui';
import { newId, useApp } from '../../lib/store';

export default function Cards() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [subjectId, setSubjectId] = useState<string | undefined>(undefined);
  const [error, setError] = useState('');

  const stats = useMemo(() => {
    const m = new Map<string, { total: number; due: number }>();
    for (const c of data.cards) {
      const s = m.get(c.deckId) || { total: 0, due: 0 };
      s.total++;
      if (c.due <= day) s.due++;
      m.set(c.deckId, s);
    }
    return m;
  }, [data.cards, day]);
  const totalDue = useMemo(() => data.cards.filter((c) => c.due <= day).length, [data.cards, day]);

  const decks = useMemo(() => [...data.decks].sort((a, b) => (stats.get(b.id)?.due || 0) - (stats.get(a.id)?.due || 0) || a.name.localeCompare(b.name)), [data.decks, stats]);

  const openNew = () => {
    setName('');
    setSubjectId(data.subjects.length === 1 ? data.subjects[0].id : undefined);
    setError('');
    setOpen(true);
  };

  const create = () => {
    if (!name.trim()) return setError(t.nameNeeded);
    const id = newId();
    app.saveDeck({ id, name, subjectId, createdAt: day });
    setOpen(false);
    router.push({ pathname: '/deck/[id]', params: { id } });
  };

  return (
    <Screen>
      <TitleRow title={t.cardsTitle} right={<AddButton label={t.newDeck} onPress={openNew} />} />

      {totalDue ? (
        <Card style={{ flexDirection: row, alignItems: 'center', gap: 12, backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
          <Icon name="layers" size={26} color={colors.accent} />
          <Txt size={16} weight="bold" style={{ flex: 1 }}>
            {t.cardsDue(totalDue)}
          </Txt>
          <Button small label={t.reviewNow} onPress={() => router.push('/review')} />
        </Card>
      ) : null}

      {!decks.length ? (
        <>
          <EmptyState icon="layers-outline" title={t.noDecksTitle} text={t.noDecksText}>
            <Button label={t.newDeck} icon="add" onPress={openNew} style={{ marginTop: 8 }} />
          </EmptyState>
          <Hint text={`${t.howCardsTitle}\n${t.howCards}`} icon="help-circle-outline" />
        </>
      ) : (
        decks.map((d) => {
          const s = stats.get(d.id) || { total: 0, due: 0 };
          return (
            <Card key={d.id} onPress={() => router.push({ pathname: '/deck/[id]', params: { id: d.id } })} label={d.name} style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: app.subjectColor(d.subjectId) + '22' }}>
                <Icon name="layers-outline" size={22} color={d.subjectId ? app.subjectColor(d.subjectId) : colors.accent} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Txt size={16} weight="semi" numberOfLines={1}>
                  {d.name}
                </Txt>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                  {d.subjectId ? <Dot color={app.subjectColor(d.subjectId)} size={8} /> : null}
                  <Txt size={13} color={colors.muted} numberOfLines={1}>
                    {[d.subjectId ? app.subjectName(d.subjectId) : '', t.cardsCount(s.total)].filter(Boolean).join(' · ')}
                  </Txt>
                </View>
              </View>
              {s.due ? (
                <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Txt size={12} weight="bold" color={colors.accentText}>
                    {t.toReview(s.due)}
                  </Txt>
                </View>
              ) : (
                <Icon name="chevron-forward" size={18} color={colors.muted} />
              )}
            </Card>
          );
        })
      )}

      <Sheet visible={open} onClose={() => setOpen(false)} title={t.newDeck}>
        <Field
          value={name}
          onChange={(v) => {
            setName(v);
            setError('');
          }}
          placeholder={t.deckNamePlaceholder}
          label={t.deckName}
          maxLength={60}
        />
        {data.subjects.length ? (
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            {data.subjects.map((s) => (
              <Chip key={s.id} label={s.name} color={s.color} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? undefined : s.id)} />
            ))}
          </View>
        ) : null}
        {error ? (
          <Txt size={14} color={colors.danger}>
            {error}
          </Txt>
        ) : null}
        <Button label={t.save} icon="checkmark" onPress={create} />
      </Sheet>
    </Screen>
  );
}
