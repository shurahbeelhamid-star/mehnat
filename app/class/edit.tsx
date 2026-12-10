import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SubjectPicker } from '../../components/pickers';
import { TimePicker } from '../../components/TimePicker';
import { Button, Chip, Confirm, Dot, Field, Header, Icon, Notice, Screen, SectionTitle, Txt, useRow } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { askPermission } from '../../lib/notify';
import { classesOn, toMinutes } from '../../lib/stats';
import { newId, useApp } from '../../lib/store';
import type { ClassSlot } from '../../lib/types';

const REMIND = [null, 5, 10, 15, 30] as const;

function plus(hhmm: string, min: number) {
  const m = Math.min(23 * 60 + 55, toMinutes(hhmm) + min);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export default function ClassEdit() {
  const app = useApp();
  const { t, colors, data, rtl } = app;
  const row = useRow();
  const params = useLocalSearchParams<{ id?: string; day?: string }>();
  const existing = params.id ? data.classes.find((c) => c.id === params.id) : undefined;

  const firstDay = Number(params.day);
  const startDefault = useMemo(() => {
    if (!Number.isInteger(firstDay)) return '09:00';
    const list = classesOn(data.classes, firstDay);
    const last = list[list.length - 1];
    return last && last.end < '23:00' ? last.end : '09:00';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [subjectId, setSubjectId] = useState<string | undefined>(existing?.subjectId ?? (data.subjects.length === 1 ? data.subjects[0].id : undefined));
  const [title, setTitle] = useState(existing?.title ?? '');
  const [kind, setKind] = useState<'class' | 'quiz'>(existing?.kind === 'quiz' ? 'quiz' : 'class');
  const [days, setDays] = useState<number[]>(existing?.days ?? (Number.isInteger(firstDay) && firstDay >= 0 && firstDay <= 6 ? [firstDay] : []));
  const [start, setStart] = useState(existing?.start ?? startDefault);
  const [end, setEnd] = useState(existing?.end ?? plus(startDefault, 45));
  const [place, setPlace] = useState(existing?.place ?? '');
  const [remind, setRemind] = useState<number | null>(existing ? existing.remind : null);
  const [picker, setPicker] = useState<'subject' | 'start' | 'end' | null>(null);
  const [error, setError] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const [notice, setNotice] = useState('');

  if (params.id && !existing) {
    return (
      <Screen header={<Header title={t.editClass} />}>
        <Txt color={colors.muted}>{t.notFound}</Txt>
      </Screen>
    );
  }

  const ws = data.settings.weekStart;
  const order = Array.from({ length: 7 }, (_, i) => (ws + i) % 7);
  const subject = app.subjectById(subjectId);

  const save = async () => {
    if (!subjectId || !subject) return setError(t.needSubject);
    if (!days.length) return setError(t.pickDays);
    if (end <= start) return setError(t.endAfterStart);
    const slot: ClassSlot = { id: existing?.id ?? newId(), subjectId, title, days, start, end, place, remind, kind: kind === 'quiz' ? 'quiz' : undefined };
    app.saveClass(slot);
    app.tap('success');
    if (remind !== null) {
      const ok = await askPermission(t);
      if (!ok) {
        setNotice(t.notifBlocked);
        return;
      }
    }
    router.back();
  };

  return (
    <Screen header={<Header title={existing ? t.editClass : t.newClass} />}>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        <Chip label={t.slotClass} icon="book-outline" selected={kind === 'class'} onPress={() => setKind('class')} />
        <Chip label={t.quizTime} icon="help-circle-outline" selected={kind === 'quiz'} onPress={() => setKind('quiz')} />
      </View>
      {kind === 'quiz' ? (
        <Txt size={12} color={colors.muted}>
          {t.quizTimeHint}
        </Txt>
      ) : null}
      <SectionTitle>{t.subject}</SectionTitle>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t.pickSubject}
        onPress={() => setPicker('subject')}
        style={[styles.select, { flexDirection: row, borderColor: error === t.needSubject ? colors.danger : colors.border, backgroundColor: colors.card }]}
      >
        <Dot color={subject?.color ?? colors.border} size={14} />
        <Txt size={16} weight="semi" color={subject ? colors.text : colors.muted} style={{ flex: 1 }} numberOfLines={1}>
          {subject?.name ?? t.pickSubject}
        </Txt>
        <Icon name="chevron-down" size={18} color={colors.muted} />
      </Pressable>

      <SectionTitle>{t.classTitle}</SectionTitle>
      <Field value={title} onChange={setTitle} placeholder={t.classTitlePlaceholder} maxLength={60} />

      <SectionTitle>{t.daysLabel}</SectionTitle>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        {order.map((d) => (
          <Chip
            key={d}
            label={t.wdShort[d]}
            selected={days.includes(d)}
            onPress={() => {
              setError('');
              setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d]);
            }}
          />
        ))}
      </View>

      <View style={{ flexDirection: row, gap: 10 }}>
        {(['start', 'end'] as const).map((k) => (
          <Pressable
            key={k}
            accessibilityRole="button"
            accessibilityLabel={k === 'start' ? t.startTime : t.endTime}
            onPress={() => setPicker(k)}
            style={[styles.timeBox, { borderColor: error === t.endAfterStart ? colors.danger : colors.border, backgroundColor: colors.card }]}
          >
            <Txt size={13} weight="bold" color={colors.muted}>
              {k === 'start' ? t.startTime : t.endTime}
            </Txt>
            <Txt size={20} weight="bold" color={colors.accent}>
              {fmtTime(k === 'start' ? start : end, t, rtl)}
            </Txt>
          </Pressable>
        ))}
      </View>

      <SectionTitle>{t.place}</SectionTitle>
      <Field value={place} onChange={setPlace} placeholder={t.placePlaceholder} maxLength={60} />

      <SectionTitle>{t.remindBefore}</SectionTitle>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        {REMIND.map((r) => (
          <Chip key={String(r)} label={r === null ? t.remindOff : t.remindMin(r)} selected={remind === r} onPress={() => setRemind(r)} icon={r === null ? 'notifications-off-outline' : 'notifications-outline'} />
        ))}
      </View>

      {error ? (
        <Txt size={14} color={colors.danger}>
          {error}
        </Txt>
      ) : null}

      <Button label={t.save} icon="checkmark" onPress={save} style={{ marginTop: 8 }} />
      {existing ? <Button label={t.deleteClass} kind="danger" icon="trash-outline" onPress={() => setConfirmDel(true)} /> : null}

      <SubjectPicker
        visible={picker === 'subject'}
        value={subjectId}
        onClose={() => setPicker(null)}
        onPick={(id) => {
          setSubjectId(id);
          setError('');
        }}
      />
      <TimePicker
        visible={picker === 'start'}
        value={start}
        onClose={() => setPicker(null)}
        onPick={(v) => {
          setError('');
          const dur = Math.max(5, toMinutes(end) - toMinutes(start));
          setStart(v);
          if (end <= v || !existing) setEnd(plus(v, dur));
        }}
      />
      <TimePicker
        visible={picker === 'end'}
        value={end}
        onClose={() => setPicker(null)}
        onPick={(v) => {
          setError('');
          setEnd(v);
        }}
      />
      <Confirm
        visible={confirmDel}
        text={t.deleteClassConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(false)}
        onOk={() => {
          setConfirmDel(false);
          if (existing) app.deleteClass(existing.id);
          router.back();
        }}
      />
      <Notice
        visible={!!notice}
        text={notice}
        onClose={() => {
          setNotice('');
          router.back();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  select: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 52, alignItems: 'center', gap: 12 },
  timeBox: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 2 },
});
