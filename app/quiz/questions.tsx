import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { AddButton, Button, Card, Divider, Dot, EmptyState, Header, Hint, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { useApp } from '../../lib/store';
import type { OwnQuestion } from '../../lib/types';

export default function MyQuestions() {
  const app = useApp();
  const { t, colors, data } = app;
  const row = useRow();

  const groups = useMemo(() => {
    const m = new Map<string, OwnQuestion[]>();
    for (const o of data.quiz.own) {
      const k = o.subjectId || '';
      m.set(k, [...(m.get(k) || []), o]);
    }
    return [...m.entries()].sort((a, b) => app.subjectName(a[0] || undefined).localeCompare(app.subjectName(b[0] || undefined)));
  }, [data.quiz.own, app]);

  const typeName = (o: OwnQuestion) => (o.type === 'mcq' ? t.qTypeMcq : o.type === 'tf' ? t.qTypeTf : t.qTypeTyped);

  return (
    <Screen
      header={<Header title={t.myQuestionsTitle} right={<AddButton label={t.addQuestion} onPress={() => router.push('/quiz/edit')} />} />}
    >
      {!data.quiz.own.length ? (
        <EmptyState icon="create-outline" title={t.noOwnTitle} text={t.noOwnText}>
          <Button label={t.addQuestion} icon="add" onPress={() => router.push('/quiz/edit')} style={{ marginTop: 8 }} />
        </EmptyState>
      ) : (
        groups.map(([sid, list]) => (
          <View key={sid || 'none'} style={{ gap: 8 }}>
            <SectionTitle>{app.subjectName(sid || undefined)}</SectionTitle>
            <Card style={{ gap: 0, paddingVertical: 2 }}>
              {list.map((o, i) => (
                <View key={o.id}>
                  {i ? <Divider /> : null}
                  <Card onPress={() => router.push({ pathname: '/quiz/edit', params: { id: o.id } })} label={o.text} style={{ borderWidth: 0, paddingHorizontal: 4, gap: 2 }}>
                    <Txt size={15} weight="semi" numberOfLines={2}>
                      {o.text}
                    </Txt>
                    <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                      {sid ? <Dot color={app.subjectColor(sid)} size={8} /> : null}
                      <Txt size={12} color={colors.muted} numberOfLines={1}>
                        {[typeName(o), o.topic].filter(Boolean).join(' · ')}
                      </Txt>
                    </View>
                  </Card>
                </View>
              ))}
            </Card>
          </View>
        ))
      )}
      <Hint text={t.cardsAreQuestions} />
    </Screen>
  );
}

