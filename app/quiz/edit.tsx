import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SubjectPicker } from '../../components/pickers';
import { Button, Chip, Confirm, Dot, Field, Header, Icon, ListRow, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { newId, useApp } from '../../lib/store';
import type { OwnQuestion } from '../../lib/types';

export default function EditQuestion() {
  const app = useApp();
  const { t, colors, data, day } = app;
  const row = useRow();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = id ? data.quiz.own.find((o) => o.id === id) : undefined;

  const [subjectId, setSubjectId] = useState<string | undefined>(existing?.subjectId ?? (data.subjects.length === 1 ? data.subjects[0].id : undefined));
  const [topic, setTopic] = useState(existing?.topic ?? '');
  const [type, setType] = useState<OwnQuestion['type']>(existing?.type ?? 'mcq');
  const [text, setText] = useState(existing?.text ?? '');
  const [options, setOptions] = useState<string[]>(existing?.type === 'mcq' ? existing.options : ['', '', '', '']);
  const [correct, setCorrect] = useState(existing?.type === 'mcq' ? existing.correct : 0);
  const [tf, setTf] = useState(existing?.type === 'tf' ? existing.correct : 1);
  const [answer, setAnswer] = useState(existing?.type === 'typed' ? existing.answer : '');
  const [pickSubj, setPickSubj] = useState(false);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);

  const save = () => {
    if (!text.trim()) return setError(t.needQuestion);
    if (type === 'mcq' && options.some((o) => !o.trim())) return setError(t.needOptions);
    if (type === 'typed' && !answer.trim()) return setError(t.needAnswer);
    app.saveOwn({
      id: existing?.id ?? newId(),
      subjectId,
      topic,
      type,
      text,
      options: type === 'mcq' ? options : [],
      correct: type === 'mcq' ? correct : type === 'tf' ? tf : 0,
      answer: type === 'typed' ? answer : '',
      createdAt: existing?.createdAt ?? day,
    });
    app.tap('success');
    router.back();
  };

  const setOption = (i: number, v: string) => {
    const next = [...options];
    next[i] = v;
    setOptions(next);
    setError('');
  };

  return (
    <Screen header={<Header title={existing ? t.editQuestion : t.addQuestion} />}>
      <SectionTitle>{t.subject}</SectionTitle>
      <ListRow
        title={subjectId ? app.subjectName(subjectId) : t.general}
        onPress={() => setPickSubj(true)}
        right={<Dot color={app.subjectColor(subjectId)} />}
      />
      <Field value={topic} onChange={setTopic} placeholder={t.topicOptional} maxLength={60} />

      <SectionTitle>{t.questionType}</SectionTitle>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        <Chip label={t.qTypeMcq} selected={type === 'mcq'} onPress={() => setType('mcq')} icon="list-outline" />
        <Chip label={t.qTypeTf} selected={type === 'tf'} onPress={() => setType('tf')} icon="git-compare-outline" />
        <Chip label={t.qTypeTyped} selected={type === 'typed'} onPress={() => setType('typed')} icon="create-outline" />
      </View>

      <SectionTitle>{t.questionText}</SectionTitle>
      <Field
        value={text}
        onChange={(v) => {
          setText(v);
          setError('');
        }}
        placeholder={type === 'tf' ? t.tfPlaceholder : t.questionPlaceholder}
        multiline
        maxLength={500}
      />

      {type === 'mcq' ? (
        <>
          <SectionTitle>{t.optionsTitle}</SectionTitle>
          <Txt size={12} color={colors.muted}>
            {t.optionsHint}
          </Txt>
          {options.map((o, i) => (
            <View key={i} style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ selected: correct === i }}
                accessibilityLabel={t.markRight}
                onPress={() => setCorrect(i)}
                hitSlop={6}
              >
                <Icon name={correct === i ? 'checkmark-circle' : 'ellipse-outline'} size={28} color={correct === i ? colors.good : colors.muted} />
              </Pressable>
              <View style={{ flex: 1 }}>
                <Field value={o} onChange={(v) => setOption(i, v)} placeholder={t.optionN(i + 1)} maxLength={200} />
              </View>
            </View>
          ))}
        </>
      ) : null}

      {type === 'tf' ? (
        <>
          <SectionTitle>{t.statementIs}</SectionTitle>
          <View style={{ flexDirection: row, gap: 10 }}>
            {[1, 0].map((v) => (
              <Pressable
                key={v}
                accessibilityRole="radio"
                accessibilityState={{ selected: tf === v }}
                onPress={() => setTf(v)}
                style={[styles.tf, { borderColor: tf === v ? (v ? colors.good : colors.danger) : colors.border, backgroundColor: tf === v ? (v ? colors.goodTint : colors.dangerTint) : colors.card }]}
              >
                <Txt size={16} weight="bold" center>
                  {v ? t.trueWord : t.falseWord}
                </Txt>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {type === 'typed' ? (
        <>
          <SectionTitle>{t.rightAnswerLabel}</SectionTitle>
          <Field
            value={answer}
            onChange={(v) => {
              setAnswer(v);
              setError('');
            }}
            placeholder={t.answerPlaceholder}
            maxLength={200}
          />
          <Txt size={12} color={colors.muted}>
            {t.typedHint}
          </Txt>
        </>
      ) : null}

      {error ? (
        <Txt size={14} color={colors.danger}>
          {error}
        </Txt>
      ) : null}
      <Button label={t.save} icon="checkmark" onPress={save} />
      {existing ? <Button label={t.deleteQuestion} kind="danger" icon="trash-outline" onPress={() => setConfirmDel(true)} /> : null}

      <SubjectPicker visible={pickSubj} value={subjectId} allowNone onClose={() => setPickSubj(false)} onPick={setSubjectId} />
      <Confirm
        visible={confirmDel}
        text={t.deleteQuestionConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          if (existing) app.deleteOwn(existing.id);
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  tf: { flex: 1, borderWidth: 1.5, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
});
