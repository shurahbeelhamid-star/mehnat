import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { TimePicker } from '../components/TimePicker';
import { Card, Chip, Confirm, Divider, Header, Icon, ListRow, LogoMark, Notice, Screen, SectionTitle, Sheet, Toggle, Txt, useRow } from '../components/ui';
import { exportBackup, pickBackup } from '../lib/backup';
import { fmtDuration, fmtTime } from '../lib/format';
import { LANG_NAMES } from '../lib/i18n';
import { askExact, askPermission, exactAllowed, hasPermission, openAppSettings } from '../lib/notify';
import { useApp } from '../lib/store';
import { APP_NAME, APP_VERSION, CONTACT_EMAIL, PACKAGE, PLAY_URL } from '../lib/theme';
import type { Data, Settings as S } from '../lib/types';
import { LANGS } from '../lib/types';

const GOALS = [30, 60, 90, 120, 180, 240];
const FOCUS = [15, 25, 45, 60];
const BREAKS = [5, 10, 15];

export default function Settings() {
  const app = useApp();
  const { t, colors, data, lang, rtl } = app;
  const row = useRow();
  const s = data.settings;
  const [langOpen, setLangOpen] = useState(false);
  const [timeFor, setTimeFor] = useState<'reviewTime' | 'studyTime' | null>(null);
  const [notice, setNotice] = useState('');
  const [restore, setRestore] = useState<Data | null>(null);
  const [wipe, setWipe] = useState(false);
  const [notifOk, setNotifOk] = useState(true);
  const [exactOk, setExactOk] = useState(true);

  const needsReminders = s.reviewReminder || s.studyReminder || s.examReminders || data.classes.some((c) => c.remind !== null);

  const refresh = useCallback(() => {
    hasPermission().then(setNotifOk);
    exactAllowed().then(setExactOk);
  }, []);
  useFocusEffect(refresh);

  const turnOn = async (patch: Partial<S>, on: boolean) => {
    app.updateSettings(patch);
    if (on) {
      const ok = await askPermission(t);
      setNotifOk(ok);
      if (!ok) setNotice(t.notifBlocked);
    }
  };

  const doExport = async () => {
    const ok = await exportBackup(data);
    if (!ok) setNotice(t.backupFailed);
  };

  const doPick = async () => {
    const res = await pickBackup(s);
    if (res === null) return;
    if (res === 'bad') setNotice(t.restoreBad);
    else setRestore(res);
  };

  const block = (icon: string, title: string, children: React.ReactNode) => (
    <View style={{ paddingVertical: 10, gap: 8 }}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        <View style={[styles.rowIcon, { backgroundColor: colors.cardSoft }]}>
          <Icon name={icon} size={19} color={colors.textSoft} />
        </View>
        <Txt size={15} weight="semi">
          {title}
        </Txt>
      </View>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>{children}</View>
    </View>
  );

  return (
    <Screen header={<Header title={t.settingsTitle} />}>
      {needsReminders && !notifOk ? (
        <Card onPress={openAppSettings} label={t.openSettings} style={{ flexDirection: row, alignItems: 'center', gap: 10, backgroundColor: colors.dangerTint, borderColor: colors.dangerTint }}>
          <Icon name="notifications-off-outline" size={22} color={colors.danger} />
          <Txt size={14} color={colors.text} style={{ flex: 1 }}>
            {t.notifBlocked}
          </Txt>
        </Card>
      ) : null}

      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow icon="language-outline" title={t.language} onPress={() => setLangOpen(true)} right={<Txt size={14} color={colors.muted} lang={lang}>{LANG_NAMES[lang]}</Txt>} />
        <Divider />
        {block(
          'color-palette-outline',
          t.theme,
          (['system', 'light', 'dark'] as const).map((k) => (
            <Chip key={k} label={k === 'system' ? t.themeSystem : k === 'light' ? t.themeLight : t.themeDark} selected={s.theme === k} onPress={() => app.updateSettings({ theme: k })} />
          )),
        )}
        <Divider />
        {block(
          'calendar-outline',
          t.weekStartsOn,
          ([6, 0, 1] as const).map((d) => <Chip key={d} label={t.wdLong[d]} selected={s.weekStart === d} onPress={() => app.updateSettings({ weekStart: d })} />),
        )}
      </Card>

      <SectionTitle>{t.studySection}</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        {block('flag-outline', t.dailyGoal, GOALS.map((g) => <Chip key={g} label={fmtDuration(g, t)} selected={s.dailyGoal === g} onPress={() => app.updateSettings({ dailyGoal: g })} />))}
        <Divider />
        {block('timer-outline', t.focusLength, FOCUS.map((g) => <Chip key={g} label={t.mins(g)} selected={s.focusMin === g} onPress={() => app.updateSettings({ focusMin: g })} />))}
        <Divider />
        {block('cafe-outline', t.breakLength, BREAKS.map((g) => <Chip key={g} label={t.mins(g)} selected={s.breakMin === g} onPress={() => app.updateSettings({ breakMin: g })} />))}
        <Divider />
        <ListRow icon="bookmarks-outline" title={t.manageSubjects} onPress={() => router.push('/subjects')} />
      </Card>

      <SectionTitle>{t.reminders}</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow icon="layers-outline" title={t.reviewReminder} sub={t.reviewReminderText} right={<Toggle value={s.reviewReminder} onChange={(v) => turnOn({ reviewReminder: v }, v)} label={t.reviewReminder} />} />
        {s.reviewReminder ? (
          <ListRow icon="time-outline" title={t.time} onPress={() => setTimeFor('reviewTime')} right={<Txt size={15} weight="semi" color={colors.accent}>{fmtTime(s.reviewTime, t, rtl)}</Txt>} />
        ) : null}
        <Divider />
        <ListRow icon="book-outline" title={t.studyReminder} sub={t.studyReminderText} right={<Toggle value={s.studyReminder} onChange={(v) => turnOn({ studyReminder: v }, v)} label={t.studyReminder} />} />
        {s.studyReminder ? (
          <ListRow icon="time-outline" title={t.time} onPress={() => setTimeFor('studyTime')} right={<Txt size={15} weight="semi" color={colors.accent}>{fmtTime(s.studyTime, t, rtl)}</Txt>} />
        ) : null}
        <Divider />
        <ListRow icon="school-outline" title={t.examReminders} sub={t.remindExamText} right={<Toggle value={s.examReminders} onChange={(v) => turnOn({ examReminders: v }, v)} label={t.examReminders} />} />
        {needsReminders && notifOk && !exactOk ? (
          <>
            <Divider />
            <ListRow
              icon="alarm-outline"
              title={t.exactTitle}
              sub={t.exactText}
              onPress={async () => {
                const ok = await askExact();
                setExactOk(ok);
              }}
            />
          </>
        ) : null}
        <Divider />
        <ListRow icon="battery-half-outline" title={t.openSettings} sub={t.batteryTip} onPress={openAppSettings} />
        <Divider />
        <ListRow icon="phone-portrait-outline" title={t.haptics} right={<Toggle value={s.haptics} onChange={(v) => app.updateSettings({ haptics: v })} label={t.haptics} />} />
      </Card>

      <SectionTitle>{t.backup}</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <Txt size={13} color={colors.muted} style={{ paddingVertical: 8 }}>
          {t.backupText}
        </Txt>
        <Divider />
        <ListRow icon="share-outline" title={t.saveBackup} onPress={doExport} />
        <Divider />
        <ListRow icon="download-outline" title={t.restoreBackup} onPress={doPick} />
      </Card>

      <SectionTitle>{t.about}</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 10, paddingVertical: 10 }}>
          <Icon name="shield-checkmark-outline" size={20} color={colors.accent} />
          <Txt size={13} color={colors.textSoft} style={{ flex: 1 }}>
            {t.privacyShort}
          </Txt>
        </View>
        <Divider />
        <ListRow icon="lock-closed-outline" title={t.privacy} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} />
        <Divider />
        <ListRow icon="document-text-outline" title={t.terms} onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} />
        <Divider />
        <ListRow icon="star-outline" title={t.rateApp} onPress={() => Linking.openURL(`market://details?id=${PACKAGE}`).catch(() => Linking.openURL(PLAY_URL).catch(() => {}))} />
        <Divider />
        <ListRow icon="share-social-outline" title={t.shareApp} onPress={() => Share.share({ message: `${t.shareText} ${PLAY_URL}` }).catch(() => {})} />
        <Divider />
        <ListRow icon="mail-outline" title={t.contact} sub={CONTACT_EMAIL} onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${APP_NAME}`).catch(() => {})} />
      </Card>

      <Card style={{ gap: 0, paddingVertical: 4 }}>
        <ListRow icon="trash-outline" title={t.deleteAll} danger onPress={() => setWipe(true)} chevron={false} />
      </Card>

      <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
        <LogoMark size={40} />
        <Txt size={13} color={colors.muted} center>
          {`${APP_NAME} · ${t.version(APP_VERSION)}`}
        </Txt>
        <Txt size={12} color={colors.muted} center>
          {t.madeBy}
        </Txt>
      </View>

      <Sheet visible={langOpen} onClose={() => setLangOpen(false)} title={t.language}>
        {LANGS.map((l) => (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ selected: l === lang }}
            onPress={() => {
              app.updateSettings({ lang: l });
              setLangOpen(false);
            }}
            style={[styles.langRow, { flexDirection: row, borderColor: l === lang ? colors.accent : colors.border, backgroundColor: l === lang ? colors.accentTint : colors.card }]}
          >
            <Txt size={16} weight="semi" lang={l} style={{ flex: 1 }}>
              {LANG_NAMES[l]}
            </Txt>
            {l === lang ? <Icon name="checkmark-circle" size={22} color={colors.accent} /> : null}
          </Pressable>
        ))}
      </Sheet>

      <TimePicker
        visible={!!timeFor}
        value={timeFor ? s[timeFor] : '19:00'}
        onClose={() => setTimeFor(null)}
        onPick={(v) => {
          if (timeFor) app.updateSettings({ [timeFor]: v } as Partial<S>);
        }}
      />
      <Notice visible={!!notice} text={notice} onClose={() => setNotice('')} />
      <Confirm
        visible={!!restore}
        text={t.restoreConfirm}
        okLabel={t.restoreBackup}
        onCancel={() => setRestore(null)}
        onOk={() => {
          if (restore) app.replaceAll(restore);
          setRestore(null);
          setNotice(t.restoreDone);
        }}
      />
      <Confirm
        visible={wipe}
        text={t.deleteAllConfirm}
        okLabel={t.delete}
        danger
        onCancel={() => setWipe(false)}
        onOk={async () => {
          setWipe(false);
          await app.resetAll();
          router.dismissAll();
          router.replace('/welcome');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  langRow: { borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center', gap: 10 },
});
