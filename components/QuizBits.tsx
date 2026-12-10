import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BADGES, levelOf } from '../lib/quiz';
import { useApp } from '../lib/store';
import { Card, Icon, Num, ProgressBar, Txt, useRow } from './ui';

type App = ReturnType<typeof useApp>;

export const BADGE_ICON: Record<string, string> = { streak7: 'flame', correct100: 'ribbon', perfect: 'star' };

/** "Physics", "Maths practice" or "General" for a subject key used by the quiz. */
export function subjectLabel(app: App, key: string): string {
  if (key === 'math') return app.t.mathPractice;
  return key ? app.subjectName(key) : app.t.general;
}

/** A readable name for a topic key ("subjectKey|topic"). */
export function topicLabel(app: App, key: string): string {
  const i = key.indexOf('|');
  const sk = key.slice(0, i);
  const tp = key.slice(i + 1);
  if (tp.startsWith('d:')) return app.data.decks.find((d) => d.id === tp.slice(2))?.name || app.t.cardsTitle;
  if (tp.startsWith('t:')) return tp.slice(2);
  if (sk === 'math') return (app.t.mathTopics as Record<string, string>)[tp] || tp;
  return tp;
}

/** Level name, points and how far it is to the next level. */
export function LevelCard({ compact }: { compact?: boolean }) {
  const app = useApp();
  const { t, colors, data } = app;
  const row = useRow();
  const pts = data.quiz.points;
  const lv = levelOf(pts);
  const share = lv.next === null ? 1 : (pts - lv.from) / (lv.next - lv.from);
  return (
    <Card style={{ gap: 8, backgroundColor: colors.accentTint, borderColor: colors.accentTint }}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        <View style={[styles.medal, { backgroundColor: colors.accent }]}>
          <Icon name="trophy" size={22} color={colors.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt size={12} weight="bold" color={colors.muted}>
            {t.levelWord(lv.index + 1)}
          </Txt>
          <Txt size={17} weight="bold">
            {t.levelNames[lv.index]}
          </Txt>
        </View>
        <View style={{ alignItems: 'center' }}>
          <Num size={20} color={colors.accent}>
            {String(pts)}
          </Num>
          <Txt size={11} color={colors.muted}>
            {t.pointsWord}
          </Txt>
        </View>
      </View>
      {!compact ? (
        <>
          <ProgressBar value={share} color={colors.accent} />
          <Txt size={12} color={colors.textSoft}>
            {lv.next === null ? t.topLevel : t.toNextLevel(lv.next - pts, t.levelNames[lv.index + 1])}
          </Txt>
        </>
      ) : null}
    </Card>
  );
}

export function BadgeRow() {
  const app = useApp();
  const { t, colors, data } = app;
  const row = useRow();
  return (
    <View style={{ flexDirection: row, gap: 8 }}>
      {BADGES.map((b) => {
        const has = !!data.quiz.badges[b];
        return (
          <View key={b} style={[styles.badge, { borderColor: has ? '#E0A100' : colors.border, backgroundColor: has ? '#FFF4D6' : colors.card }]}>
            <Icon name={has ? BADGE_ICON[b] : `${BADGE_ICON[b]}-outline`} size={22} color={has ? '#C08A00' : colors.muted} />
            <Txt size={11} weight="semi" color={has ? '#7A5800' : colors.muted} center numberOfLines={2}>
              {(t.badgeNames as Record<string, string>)[b]}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  medal: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: { flex: 1, borderWidth: 1.5, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 4, alignItems: 'center', gap: 2 },
});
