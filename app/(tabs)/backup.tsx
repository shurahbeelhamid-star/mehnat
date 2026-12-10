import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Confirm, Divider, Icon, Notice, Screen, SectionTitle, Toggle, Txt, useRow } from '../../components/ui';
import { autoSupported, exportBackup, pickBackup } from '../../lib/backup';
import { keyOf } from '../../lib/dates';
import { fmtDay } from '../../lib/format';
import { topicLabel } from '../../components/QuizBits';
import { reportHtml, shareReport } from '../../lib/report';
import { useApp } from '../../lib/store';
import type { Data } from '../../lib/types';

/** ISO time → "Wednesday, December 9" in the app language. */
function dayText(iso: string | undefined, t: ReturnType<typeof useApp>['t']): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : fmtDay(keyOf(d), t);
}

export default function Backup() {
  const app = useApp();
  const { t, colors, data, backup, isDark } = app;
  const row = useRow();
  const [busy, setBusy] = useState<'save' | 'restore' | 'folder' | 'report' | null>(null);
  const [notice, setNotice] = useState('');
  const [restore, setRestore] = useState<Data | null>(null);
  const [days, setDays] = useState<7 | 30>(7);

  const warnBg = isDark ? '#3A2A12' : '#FFF6E5';
  const warnBorder = isDark ? '#5C4318' : '#F5D9A6';

  const save = async () => {
    setBusy('save');
    const ok = await exportBackup(data);
    setBusy(null);
    if (ok) {
      app.markFileSaved();
      app.tap('success');
    } else setNotice(t.backupFailed);
  };

  const pick = async () => {
    setBusy('restore');
    const res = await pickBackup(data.settings).catch(() => 'bad' as const);
    setBusy(null);
    if (res === null) return;
    if (res === 'bad') setNotice(t.restoreBad);
    else setRestore(res);
  };

  const chooseFolder = async () => {
    setBusy('folder');
    const res = await app.chooseFolder();
    setBusy(null);
    if (res === 'ok') {
      app.tap('success');
      setNotice(t.folderOk);
    } else if (res === 'fail') setNotice(t.folderFail);
  };

  const saveNow = () => {
    if (app.runAutoBackup(true)) app.tap('success');
    else setNotice(t.folderFail);
  };

  const report = async () => {
    setBusy('report');
    const html = reportHtml({
      data,
      t,
      lang: app.lang,
      rtl: app.rtl,
      subjectName: app.subjectName,
      topicName: (k) => topicLabel(app, k),
      days,
      today: app.day,
    });
    const ok = await shareReport(html, app.day);
    setBusy(null);
    if (!ok) setNotice(t.reportFailed);
  };

  const Point = ({ icon, text }: { icon: string; text: string }) => (
    <View style={{ flexDirection: row, gap: 10, alignItems: 'flex-start' }}>
      <Icon name={icon} size={20} color={colors.accent} />
      <Txt size={14} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );

  const Layer = ({ icon, title, children, right }: { icon: string; title: string; children: React.ReactNode; right?: React.ReactNode }) => (
    <View style={{ flexDirection: row, gap: 12, paddingVertical: 12, alignItems: 'flex-start' }}>
      <View style={[styles.layerIcon, { backgroundColor: colors.accentTint }]}>
        <Icon name={icon} size={19} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Txt size={15} weight="bold">
          {title}
        </Txt>
        {children}
      </View>
      {right}
    </View>
  );

  const lastFile = dayText(backup.lastFileAt, t);
  const lastAuto = dayText(backup.lastAutoAt, t);

  return (
    <Screen>
      <Txt size={26} weight="bold">
        {t.backup}
      </Txt>

      {/* Where the data is and how it comes back */}
      <View style={[styles.box, { backgroundColor: colors.accentTint, borderColor: colors.accent + '55' }]}>
        <Point icon="phone-portrait-outline" text={t.backupWhere} />
        <Point icon="swap-horizontal-outline" text={t.backupNewPhone(t.restoreBackup)} />
      </View>

      {/* Gmail warning, above the backup button */}
      <View style={[styles.box, { backgroundColor: warnBg, borderColor: warnBorder, gap: 6 }]}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
          <Icon name="warning-outline" size={20} color={colors.warn} />
          <Txt size={15} weight="bold" color={colors.warn}>
            {t.backupWarnTitle}
          </Txt>
        </View>
        <Txt size={14} color={colors.text}>
          {t.backupWarn}
        </Txt>
      </View>

      <Card style={{ gap: 10 }}>
        {app.backupOverdue ? (
          <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 8 }}>
            <Icon name="alert-circle" size={18} color={colors.danger} />
            <Txt size={13} weight="semi" color={colors.danger} style={{ flex: 1 }}>
              {t.backupOverdue}
            </Txt>
          </View>
        ) : null}
        <Button label={t.saveBackup} icon="cloud-upload-outline" onPress={save} disabled={!!busy} />
        <Txt size={12} color={colors.muted} center>
          {t.saveBackupSub}
        </Txt>
        <Button label={t.restoreBackup} icon="download-outline" kind="secondary" onPress={pick} disabled={!!busy} />
        <Txt size={13} color={colors.muted} center>
          {lastFile ? t.lastFile(lastFile) : t.noFileYet}
        </Txt>
        {busy === 'save' || busy === 'restore' ? <ActivityIndicator color={colors.accent} /> : null}
      </Card>

      <SectionTitle>{t.autoTitle}</SectionTitle>
      <Card style={{ gap: 0, paddingVertical: 2 }}>
        <Layer icon="logo-google" title={t.layerGoogle}>
          <Txt size={13} color={colors.textSoft}>
            {t.layerGoogleText}
          </Txt>
        </Layer>
        <Divider />
        <Layer
          icon="folder-open-outline"
          title={t.layerWeekly}
          right={backup.folderUri && !backup.autoError ? <Icon name="checkmark-circle" size={20} color={colors.good} /> : undefined}
        >
          {backup.folderUri ? (
            <>
              <Txt size={13} color={colors.textSoft}>
                {t.layerWeeklyOn(backup.folderLabel || '')}
              </Txt>
              {lastAuto ? (
                <Txt size={13} color={colors.muted}>
                  {t.lastAuto(lastAuto)}
                </Txt>
              ) : null}
              {backup.autoError ? (
                <Txt size={13} weight="semi" color={colors.danger}>
                  {t.folderFail}
                </Txt>
              ) : (
                <Txt size={12} color={colors.muted}>
                  {t.autoOnlyPhone}
                </Txt>
              )}
              <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                {!backup.autoError ? <Button small label={t.saveNow} icon="save-outline" onPress={saveNow} disabled={!!busy} /> : null}
                <Button small kind="secondary" label={t.changeFolder} icon="folder-outline" onPress={chooseFolder} disabled={!!busy} />
                <Button small kind="ghost" label={t.stopAuto} onPress={app.forgetFolder} disabled={!!busy} />
              </View>
            </>
          ) : (
            <>
              <Txt size={13} color={colors.textSoft}>
                {t.layerWeeklyOff}
              </Txt>
              <View style={{ flexDirection: row, marginTop: 6 }}>
                <Button small label={t.pickFolder} icon="folder-outline" onPress={chooseFolder} disabled={!!busy || !autoSupported()} />
              </View>
            </>
          )}
        </Layer>
        <Divider />
        <Layer icon="notifications-outline" title={t.layerRemind} right={<Toggle value={backup.remind} onChange={app.setBackupRemind} label={t.layerRemind} />}>
          <Txt size={13} color={colors.textSoft}>
            {t.layerRemindText}
          </Txt>
        </Layer>
      </Card>

      <SectionTitle>{t.reportsTitle}</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Txt size={14} color={colors.textSoft}>
          {t.reportsText}
        </Txt>
        <View style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
          <Chip label={t.last7Days} selected={days === 7} onPress={() => setDays(7)} />
          <Chip label={t.last30Days} selected={days === 30} onPress={() => setDays(30)} />
        </View>
        <Button label={t.saveReport} icon="document-text-outline" kind="secondary" onPress={report} disabled={!!busy} />
        {busy === 'report' ? <ActivityIndicator color={colors.accent} /> : null}
      </Card>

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
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 12 },
  layerIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
