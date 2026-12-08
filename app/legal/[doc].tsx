import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Card, Header, Screen, Txt } from '../../components/ui';
import { LEGAL, LEGAL_DATE } from '../../data/legal';
import { useApp } from '../../lib/store';

export default function LegalDoc() {
  const { t, colors, lang } = useApp();
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const key = doc === 'terms' ? 'terms' : 'privacy';
  const d = LEGAL[key];
  const title = key === 'privacy' ? t.privacy : t.terms;
  const summary = key === 'privacy' ? t.privacyShort : '';

  return (
    <Screen header={<Header title={title} />}>
      {summary ? (
        <Card style={{ backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
          <Txt size={15} color={colors.text}>
            {summary}
          </Txt>
        </Card>
      ) : null}
      {lang !== 'en' ? (
        <Txt size={12} color={colors.muted}>
          {t.legalEnglishNote}
        </Txt>
      ) : null}
      <Txt size={20} weight="bold" lang="en">
        {d.title}
      </Txt>
      <Txt size={12} color={colors.muted} lang="en">
        {`Last updated: ${LEGAL_DATE}`}
      </Txt>
      {d.sections.map((s) => (
        <View key={s.h} style={{ gap: 4 }}>
          <Txt size={16} weight="bold" lang="en">
            {s.h}
          </Txt>
          <Txt size={14} color={colors.textSoft} lang="en">
            {s.p}
          </Txt>
        </View>
      ))}
    </Screen>
  );
}
