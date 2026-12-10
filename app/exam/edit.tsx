import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DatePicker, SubjectPicker } from '../../components/pickers';
import { TimePicker } from '../../components/TimePicker';
import { Button, Chip, Confirm, Dot, Field, Header, Icon, ListRow, Notice, Screen, SectionTitle, Toggle, Txt, useRow } from '../../components/ui';
import { addDays } from '../../lib/dates';
import { fmtDay, fmtTime } from '../../lib/format';
import { askPermission } from '../../lib/notify';
import { newId, useApp } from '../../lib/store';

export default function ExamEdit() {
  const app = useApp();
  const { t, colors, data, day, rtl } = app;
  const row = useRow();
  const params = useLocalSearchParams<{ id?: string }>();
  const existing = params.id ? data.exams.find((e) => e.id === params.id) : undefined;

  const [name, setName] = useState(existing?.name ?? '');
  const [subjectId, setSubjectId] = useState<string | undefined>(existing?.subjectId);
  const [date, setDate] = useState(existing?.date ?? addDays(day, 14));
  const [time, setTime] = useState<string | undefined>(existing?.time);
  const [place, setPlace] = useState(existing?.place ?? '');
  const [remind, setRemind] = useState(existing ? existing.remind : true);
  const [picker, setPicker] = useState<'subject' | 'date' | 'time' | null>(null);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [notice, setNotice] = useState('');
  const [afterNotice, setAfterNotice] = useState<string | null>(null);

  if (params.id && !existing) {
    return (
      <Screen header={<Header title={t.editExam} />}>
        <Txt color={colors.muted}>{t.notFound}</Txt>
      </Screen>
    );
  }

  const subject = app.subjectById(subjectId);

  const done = (newId_?: string) => {
    if (newId_) router.replace({ pathname: '/exam/[id]', params: { id: newId_ } });
    else router.back();
  };

  const save = async () => {
    if (!name.trim()) return setError(t.nameNeeded);
    if (!date) return setError(t.dateNeeded);
    const id = existing?.id ?? newId();
    app.saveExam({ id, name, subjectId, date, time, place, topics: existing?.topics ?? [], remind, quizGoal: existing?.quizGoal });
    app.tap('success');
    if (remind && data.settings.examReminders) {
      const ok = await askPermission(t);
      if (!ok) {
        setAfterNotice(existing ? '' : id);
        setNotice(t.notifBlocked);
        return;
      }
    }
    done(existing ? undefined : id);
  };

  return (
    <Screen header={<Header title={existing ? t.editExam : t.newExam} />}>
      <SectionTitle>{t.examName}</SectionTitle>
      <Field
        value={name}
        onChange={(v) => {
          setName(v);
          setError('');
        }}
        placeholder={t.examNamePlaceholder}
        maxLength={80}
        autoFocus={!existing}
      />

      <SectionTitle>{t.subject}</SectionTitle>
      <Pressable accessibilityRole="button" accessibilityLabel={t.pickSubject} onPress={() => setPicker('subject')} style={[styles.select, { flexDirection: row, borderColor: colors.border, backgroundColor: colors.card }]}>
        <Dot color={subject?.color ?? colors.muted} size={14} />
        <Txt size={16} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
          {subject?.name ?? t.general}
        </Txt>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>

      <View style={{ flexDirection: row, gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.date} onPress={() => setPicker('date')} style={[styles.box, { flex: 3, borderColor: colors.border, backgroundColor: colors.card }]}>
          <Txt size={13} weight="bold" color={colors.muted}>
            {t.date}
          </Txt>
          <Txt size={16} weight="bold" color={colors.accent} numberOfLines={2}>
            {fmtDay(date, t)}
          </Txt>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t.examTime} onPress={() => setPicker('time')} style={[styles.box, { flex: 2, borderColor: colors.border, backgroundColor: colors.card }]}>
          <Txt size={13} weight="bold" color={colors.muted} numberOfLines={1}>
            {t.examTime}
          </Txt>
          <Txt size={16} weight="bold" color={time ? colors.accent : colors.muted}>
            {time ? fmtTime(time, t, rtl) : t.noTime}
          </Txt>
        </Pressable>
      </View>
      {time ? (
        <View style={{ flexDirection: row }}>
          <Chip label={t.noTime} icon="close" onPress={() => setTime(undefined)} />
        </View>
      ) : null}

      <SectionTitle>{t.place}</SectionTitle>
      <Field value={place} onChange={setPlace} placeholder={t.placePlaceholder} maxLength={60} />

      <View style={{ borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 10 }}>
        <ListRow icon="notifications-outline" title={t.remindExam} sub={t.remindExamText} right={<Toggle value={remind} onChange={setRemind} label={t.remindExam} />} />
      </View>

      {error ? (
        <Txt size={14} color={colors.danger}>
          {error}
        </Txt>
      ) : null}

      <Button label={t.save} icon="checkmark" onPress={save} style={{ marginTop: 6 }} />
      {existing ? <Button label={t.deleteExam} kind="danger" icon="trash-outline" onPress={() => setConfirmDel(true)} /> : null}

      <SubjectPicker visible={picker === 'subject'} value={subjectId} allowNone onClose={() => setPicker(null)} onPick={setSubjectId} />
      <DatePicker visible={picker === 'date'} value={date} onClose={() => setPicker(null)} onPick={setDate} />
      <TimePicker visible={picker === 'time'} value={time ?? '09:00'} onClose={() => setPicker(null)} onPick={setTime} />
      <Confirm
        visible={confirmDel}
        text={t.deleteExamConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          if (existing) app.deleteExam(existing.id);
          router.dismissTo('/exams');
        }}
      />
      <Notice
        visible={!!notice}
        text={notice}
        onClose={() => {
          setNotice('');
          done(afterNotice || undefined);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  select: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, alignItems: 'center', gap: 12 },
  box: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 2 },
});
