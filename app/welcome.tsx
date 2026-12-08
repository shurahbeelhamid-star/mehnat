import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Chip, Field, Icon, IconButton, LogoMark, Toggle, Txt, useRow } from '../components/ui';
import { fmtDuration } from '../lib/format';
import { LANG_NAMES } from '../lib/i18n';
import { askPermission } from '../lib/notify';
import { useApp } from '../lib/store';
import { APP_NAME } from '../lib/theme';
import { LANGS } from '../lib/types';

const GOALS = [30, 60, 90, 120, 180];

export default function Welcome() {
  const app = useApp();
  const { t, colors, lang } = app;
  const row = useRow();
  const [step, setStep] = useState(0);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [own, setOwn] = useState('');
  const [goal, setGoal] = useState(60);
  const [review, setReview] = useState(true);
  const [busy, setBusy] = useState(false);

  const has = (name: string) => subjects.some((s) => s.toLowerCase() === name.toLowerCase());
  const toggle = (name: string) => setSubjects(has(name) ? subjects.filter((s) => s.toLowerCase() !== name.toLowerCase()) : [...subjects, name]);
  const addOwn = () => {
    const n = own.replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!n) return;
    if (!has(n)) setSubjects([...subjects, n]);
    setOwn('');
  };
  // Subjects the user typed themselves stay visible as chips, next to the suggestions.
  const custom = subjects.filter((s) => !t.suggestedSubjects.some((x) => x.toLowerCase() === s.toLowerCase()));

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    if (review) await askPermission(t);
    app.finishOnboarding({ subjects, dailyGoal: goal, reviewReminder: review });
    router.replace('/today');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[styles.dots, { flexDirection: row }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={[styles.dot, { backgroundColor: i <= step ? colors.accent : colors.border, width: i === step ? 22 : 8 }]} />
        ))}
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        {step === 0 ? (
          <>
            <View style={{ alignItems: 'center', gap: 12, marginTop: 12 }}>
              <LogoMark size={76} />
              <Txt size={30} weight="bold" center lang="en">
                {APP_NAME}
              </Txt>
              <Txt size={22} weight="bold" center>
                {t.obTitle}
              </Txt>
              <Txt size={15} color={colors.textSoft} center>
                {t.obText}
              </Txt>
            </View>
            <View style={{ gap: 8, marginTop: 8 }}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                <Icon name="language-outline" size={18} color={colors.muted} />
                <Txt size={14} weight="bold" color={colors.muted}>
                  {t.language}
                </Txt>
              </View>
              <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
                {LANGS.map((l) => (
                  <Pressable
                    key={l}
                    accessibilityRole="button"
                    accessibilityState={{ selected: l === lang }}
                    onPress={() => {
                      app.updateSettings({ lang: l });
                      setSubjects([]);
                    }}
                    style={[styles.lang, { borderColor: l === lang ? colors.accent : colors.border, backgroundColor: l === lang ? colors.accentTint : colors.card }]}
                  >
                    <Txt size={15} weight="semi" lang={l} color={l === lang ? colors.accent : colors.text}>
                      {LANG_NAMES[l]}
                    </Txt>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Txt size={24} weight="bold">
              {t.obSubjectsTitle}
            </Txt>
            <Txt size={15} color={colors.muted}>
              {t.obSubjectsText}
            </Txt>
            <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
              {t.suggestedSubjects.map((name) => (
                <Chip key={name} label={name} selected={has(name)} onPress={() => toggle(name)} />
              ))}
              {custom.map((name) => (
                <Chip key={`c-${name}`} label={name} selected onPress={() => toggle(name)} icon="close" />
              ))}
            </View>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field value={own} onChange={setOwn} placeholder={t.subjectPlaceholder} maxLength={60} onSubmit={addOwn} />
              </View>
              <IconButton name="add-circle" label={t.add} size={34} color={colors.accent} onPress={addOwn} disabled={!own.trim()} />
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Txt size={24} weight="bold">
              {t.obGoalTitle}
            </Txt>
            <Txt size={15} color={colors.muted}>
              {t.obGoalText}
            </Txt>
            <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
              {GOALS.map((g) => (
                <Chip key={g} label={fmtDuration(g, t)} selected={goal === g} onPress={() => setGoal(g)} />
              ))}
            </View>
            <View style={[styles.setting, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
                <Icon name="layers-outline" size={22} color={colors.accent} />
                <Txt size={16} weight="semi" style={{ flex: 1 }}>
                  {t.obReviewTitle}
                </Txt>
                <Toggle value={review} onChange={setReview} label={t.obReviewTitle} />
              </View>
              <Txt size={14} color={colors.muted}>
                {t.obReviewText}
              </Txt>
            </View>
          </>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { flexDirection: row, borderTopColor: colors.border }]}>
        {step > 0 ? <Button label={t.back} kind="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        {step === 0 ? <Button label={t.obStart} onPress={() => setStep(1)} style={{ flex: 2 }} /> : null}
        {step === 1 ? (
          <Button
            label={t.next}
            disabled={!subjects.length && !own.trim()}
            onPress={() => {
              addOwn();
              setStep(2);
            }}
            style={{ flex: 2 }}
          />
        ) : null}
        {step === 2 ? <Button label={t.obFinish} onPress={finish} disabled={busy} style={{ flex: 2 }} /> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  dots: { justifyContent: 'center', gap: 6, paddingTop: 14 },
  dot: { height: 8, borderRadius: 4 },
  lang: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center', alignItems: 'center' },
  setting: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  footer: { padding: 16, gap: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
