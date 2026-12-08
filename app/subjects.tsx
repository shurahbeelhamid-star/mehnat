import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Confirm, Divider, Dot, Field, Header, Icon, IconButton, Screen, Sheet, Txt, useRow } from '../components/ui';
import { useApp } from '../lib/store';
import { SUBJECT_COLORS } from '../lib/theme';
import type { Subject } from '../lib/types';

export default function Subjects() {
  const app = useApp();
  const { t, colors, data } = app;
  const row = useRow();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<Subject | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(SUBJECT_COLORS[0]);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);

  const add = () => {
    if (!name.trim()) return;
    app.addSubject(name);
    setName('');
    app.tap();
  };

  const open = (s: Subject) => {
    setEditing(s);
    setEditName(s.name);
    setEditColor(s.color);
  };

  return (
    <Screen header={<Header title={t.subjectsTitle} />}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field value={name} onChange={setName} placeholder={t.subjectPlaceholder} maxLength={60} onSubmit={add} />
        </View>
        <IconButton name="add-circle" label={t.newSubject} size={34} color={colors.accent} onPress={add} disabled={!name.trim()} />
      </View>

      {!data.subjects.length ? (
        <Txt size={14} color={colors.muted}>
          {t.noSubjects}
        </Txt>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 2 }}>
          {data.subjects.map((s, i) => (
            <View key={s.id}>
              {i ? <Divider /> : null}
              <Pressable accessibilityRole="button" accessibilityLabel={`${t.editSubject}: ${s.name}`} onPress={() => open(s)} style={({ pressed }) => [styles.row, { flexDirection: row }, pressed && { opacity: 0.7 }]}>
                <Dot color={s.color} size={16} />
                <Txt size={16} weight="semi" style={{ flex: 1 }} numberOfLines={1}>
                  {s.name}
                </Txt>
                <Icon name="create-outline" size={18} color={colors.muted} />
              </Pressable>
            </View>
          ))}
        </Card>
      )}

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={t.editSubject}>
        <Field value={editName} onChange={setEditName} placeholder={t.subjectName} maxLength={60} />
        <Txt size={13} weight="bold" color={colors.muted}>
          {t.color}
        </Txt>
        <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 10 }}>
          {SUBJECT_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: editColor === c }}
              accessibilityLabel={c}
              onPress={() => setEditColor(c)}
              style={[styles.swatch, { backgroundColor: c, borderColor: editColor === c ? colors.text : 'transparent' }]}
            >
              {editColor === c ? <Icon name="checkmark" size={20} color="#fff" /> : null}
            </Pressable>
          ))}
        </View>
        <Button
          label={t.save}
          icon="checkmark"
          disabled={!editName.trim()}
          onPress={() => {
            if (editing) app.updateSubject(editing.id, { name: editName, color: editColor });
            setEditing(null);
          }}
        />
        <Button
          label={t.deleteSubject}
          kind="danger"
          icon="trash-outline"
          onPress={() => {
            const id = editing?.id ?? null;
            setEditing(null);
            setConfirmDel(id);
          }}
        />
      </Sheet>

      <Confirm
        visible={!!confirmDel}
        text={t.deleteSubjectConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setConfirmDel(null)}
        onOk={() => {
          if (confirmDel) app.deleteSubject(confirmDel);
          setConfirmDel(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 4 },
  swatch: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
});
