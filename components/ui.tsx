import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  TextInput,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Switch,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useApp } from '../lib/store';
import { fonts } from '../lib/theme';
import type { Lang } from '../lib/types';

const LATIN: Lang[] = ['en', 'es', 'id', 'pt', 'fr', 'tr'];

/** Font, size and spacing for a language. Pass input = true for text boxes (they keep their own side padding). */
export function textLook(lang: Lang, size: number, weight: 'regular' | 'semi' | 'bold', input = false): TextStyle {
  if (lang === 'ur') {
    const fs = size + 1;
    if (input) return { fontFamily: fonts.urdu, fontSize: fs, lineHeight: Math.round(fs * 2), paddingTop: Math.round(fs * 0.45) };
    // Nastaliq letters (Gulzar) reach far outside their box: up to 0.7 of the font
    // size above the line and half of it to the right (the top stroke of ک and گ).
    // The padding keeps them inside the text box so they are never cut; the negative
    // side margins keep the text lined up with everything else.
    const right = Math.round(fs * 0.55);
    const left = Math.round(fs * 0.2);
    return {
      fontFamily: fonts.urdu,
      fontSize: fs,
      lineHeight: Math.round(fs * 2.0),
      paddingTop: Math.round(fs * 0.62),
      paddingRight: right,
      marginRight: -right,
      paddingLeft: left,
      marginLeft: -left,
    };
  }
  if (LATIN.includes(lang)) {
    return {
      fontFamily: weight === 'bold' ? fonts.enBold : weight === 'semi' ? fonts.enSemi : fonts.en,
      fontSize: size,
      lineHeight: Math.round(size * 1.4),
    };
  }
  return {
    fontSize: size,
    lineHeight: Math.round(size * (lang === 'ar' ? 1.6 : 1.55)),
    fontWeight: weight === 'bold' ? '700' : weight === 'semi' ? '600' : '400',
  };
}

type TxtProps = TextProps & {
  size?: number;
  weight?: 'regular' | 'semi' | 'bold';
  color?: string;
  center?: boolean;
  /** 'end' aligns to the far side (right in English, left in Urdu/Arabic). */
  align?: 'start' | 'end';
  lang?: Lang;
  style?: StyleProp<TextStyle>;
};

/** Text with the right font, line height and direction for the current language. */
export function Txt({ size = 15, weight = 'regular', color, center, align = 'start', lang, style, ...rest }: TxtProps) {
  const app = useApp();
  const l = lang ?? app.lang;
  const rtl = l === 'ur' || l === 'ar';
  const textAlign = center ? 'center' : (align === 'start') !== rtl ? 'left' : 'right';
  return (
    <Text
      {...rest}
      style={[textLook(l, size, weight), { color: color ?? app.colors.text, textAlign, writingDirection: rtl ? 'rtl' : 'ltr' }, style]}
    />
  );
}

/** Numbers always use the same clean Latin font, in every language. */
export function Num({ size = 15, color, style, children, ...rest }: TextProps & { size?: number; color?: string; children: React.ReactNode }) {
  const { colors } = useApp();
  return (
    <Text {...rest} style={[{ fontFamily: fonts.enBold, fontSize: size, lineHeight: Math.round(size * 1.25), color: color ?? colors.text }, style]}>
      {children}
    </Text>
  );
}

export function useRow(): 'row' | 'row-reverse' {
  return useApp().rtl ? 'row-reverse' : 'row';
}

const FLIP = new Set(['chevron-forward', 'chevron-back', 'arrow-forward', 'arrow-back', 'arrow-forward-outline', 'arrow-back-outline']);

export function Icon({ name, size = 20, color, noFlip }: { name: string; size?: number; color?: string; noFlip?: boolean }) {
  const app = useApp();
  let n = name;
  if (!noFlip && app.rtl && FLIP.has(name)) {
    n = name.includes('forward') ? name.replace('forward', 'back') : name.replace('back', 'forward');
  }
  return <Ionicons name={n as keyof typeof Ionicons.glyphMap} size={size} color={color ?? app.colors.text} />;
}

export function IconButton({ name, label, onPress, color, size = 22, disabled }: { name: string; label: string; onPress: () => void; color?: string; size?: number; disabled?: boolean }) {
  const { colors } = useApp();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.cardSoft }, disabled && { opacity: 0.3 }]}
    >
      <Icon name={name} size={size} color={color} />
    </Pressable>
  );
}

/** Page wrapper with a safe area and optional scroll. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  edges,
  header,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  edges?: ('top' | 'bottom')[];
  header?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const { colors } = useApp();
  const body = padded ? { padding: 16, gap: 14 } : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={edges ?? ['top']}>
      {header}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {scroll ? (
          <ScrollView contentContainerStyle={[body, { paddingBottom: 40 }]} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, body]}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Title bar with a back button. */
export function Header({ title, right, onBack }: { title: string; right?: React.ReactNode; onBack?: () => void }) {
  const { t, colors } = useApp();
  const row = useRow();
  return (
    <View style={[styles.header, { flexDirection: row, borderBottomColor: colors.border, backgroundColor: colors.bg }]}>
      <IconButton name="chevron-back" label={t.back} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')))} />
      <View style={{ flex: 1, paddingHorizontal: 4 }}>
        <Txt size={18} weight="bold" numberOfLines={1}>
          {title}
        </Txt>
      </View>
      <View style={{ minWidth: 40, alignItems: 'center' }}>{right}</View>
    </View>
  );
}

export function Card({ children, style, onPress, label }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const { colors } = useApp();
  const base = [styles.card, { backgroundColor: colors.card, borderColor: colors.border }, style];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, pressed && { opacity: 0.85 }]}>
      {children}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  icon,
  disabled,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  icon?: string;
  disabled?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useApp();
  const row = useRow();
  const bg = kind === 'primary' ? colors.accent : kind === 'danger' ? colors.dangerTint : kind === 'secondary' ? colors.cardSoft : 'transparent';
  const fg = kind === 'primary' ? colors.accentText : kind === 'danger' ? colors.danger : kind === 'secondary' ? colors.text : colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        { flexDirection: row, backgroundColor: bg, minHeight: small ? 40 : 50, paddingHorizontal: small ? 14 : 18 },
        kind === 'secondary' && { borderWidth: 1, borderColor: colors.border },
        pressed && { opacity: 0.8 },
        disabled && { opacity: 0.4 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={small ? 17 : 19} color={fg} /> : null}
      <Txt size={small ? 14 : 16} weight="semi" color={fg} center>
        {label}
      </Txt>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, color, icon }: { label: string; selected?: boolean; onPress: () => void; color?: string; icon?: string }) {
  const { colors } = useApp();
  const row = useRow();
  const c = color ?? colors.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        { flexDirection: row, borderColor: selected ? c : colors.border, backgroundColor: selected ? c + '1F' : colors.card },
        pressed && { opacity: 0.8 },
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? c : colors.muted} /> : null}
      <Txt size={14} weight="semi" color={selected ? c : colors.textSoft}>
        {label}
      </Txt>
    </Pressable>
  );
}

/** Simple circular progress. */
export function Ring({ size = 56, stroke = 6, progress, color, track, children }: { size?: number; stroke?: number; progress: number; color: string; track: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        {p > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - p)}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {children}
    </View>
  );
}

export function SectionTitle({ children, right }: { children: string; right?: React.ReactNode }) {
  const { colors } = useApp();
  const row = useRow();
  return (
    <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
      <Txt size={13} weight="bold" color={colors.muted} style={{ letterSpacing: 0.3 }}>
        {children}
      </Txt>
      {right}
    </View>
  );
}

/** A settings-style row: icon, text, and something on the far side. */
export function ListRow({
  icon,
  title,
  sub,
  onPress,
  right,
  danger,
  chevron = true,
}: {
  icon?: string;
  title: string;
  sub?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
  chevron?: boolean;
}) {
  const { colors } = useApp();
  const row = useRow();
  const content = (
    <>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: danger ? colors.dangerTint : colors.cardSoft }]}>
          <Icon name={icon} size={19} color={danger ? colors.danger : colors.textSoft} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 1 }}>
        <Txt size={15} weight="semi" color={danger ? colors.danger : colors.text}>
          {title}
        </Txt>
        {sub ? (
          <Txt size={13} color={colors.muted}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {right}
      {onPress && chevron && !right ? <Icon name="chevron-forward" size={18} color={colors.muted} /> : null}
    </>
  );
  if (!onPress) return <View style={[styles.listRow, { flexDirection: row }]}>{content}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.listRow, { flexDirection: row }, pressed && { backgroundColor: colors.cardSoft }]}>
      {content}
    </Pressable>
  );
}

export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { colors } = useApp();
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor={Platform.OS === 'android' ? '#FFFFFF' : undefined}
    />
  );
}

export function Divider() {
  const { colors } = useApp();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />;
}

/** Bottom sheet. */
export function Sheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode }) {
  const { colors, t } = useApp();
  const insets = useSafeAreaInsets();
  const row = useRow();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel={t.close} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, { backgroundColor: colors.card, paddingBottom: 16 + insets.bottom }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          {title ? (
            <View style={{ flexDirection: row, alignItems: 'center', marginBottom: 8 }}>
              <View style={{ flex: 1 }}>
                <Txt size={18} weight="bold">
                  {title}
                </Txt>
              </View>
              <IconButton name="close" label={t.close} onPress={onClose} />
            </View>
          ) : null}
          <ScrollView style={{ maxHeight: 560 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 10 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Small yes/no dialog that matches the app (and the language direction). */
export function Confirm({
  visible,
  text,
  okLabel,
  danger,
  onOk,
  onCancel,
}: {
  visible: boolean;
  text: string;
  okLabel: string;
  danger?: boolean;
  onOk: () => void;
  onCancel: () => void;
}) {
  const { colors, t } = useApp();
  const row = useRow();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel} statusBarTranslucent>
      <View style={[styles.center, { backgroundColor: colors.overlay }]}>
        <View style={[styles.dialog, { backgroundColor: colors.card }]}>
          <Txt size={16}>{text}</Txt>
          <View style={{ flexDirection: row, gap: 10, marginTop: 8 }}>
            <Button label={t.cancel} kind="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <Button label={okLabel} kind={danger ? 'danger' : 'primary'} onPress={onOk} style={{ flex: 1 }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** One-line message box with an OK button. */
export function Notice({ visible, text, onClose }: { visible: boolean; text: string; onClose: () => void }) {
  const { colors, t } = useApp();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.center, { backgroundColor: colors.overlay }]}>
        <View style={[styles.dialog, { backgroundColor: colors.card }]}>
          <Txt size={16}>{text}</Txt>
          <Button label={t.ok} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

export function EmptyState({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: React.ReactNode }) {
  const { colors } = useApp();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28, gap: 8 }}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.accentTint }]}>
        <Icon name={icon} size={30} color={colors.accent} />
      </View>
      <Txt size={18} weight="bold" center>
        {title}
      </Txt>
      {text ? (
        <Txt size={14} color={colors.muted} center style={{ maxWidth: 300 }}>
          {text}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}

export function LogoMark({ size = 64 }: { size?: number }) {
  const { colors } = useApp();
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="school" size={size * 0.56} color="#FFFFFF" noFlip />
    </View>
  );
}

/** Text box that follows the language's font and direction. */
export function Field({
  value,
  onChange,
  placeholder,
  label,
  multiline,
  maxLength = 120,
  onSubmit,
  autoFocus,
  soft,
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  label?: string;
  multiline?: boolean;
  maxLength?: number;
  onSubmit?: () => void;
  autoFocus?: boolean;
  soft?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const { colors, lang, rtl } = useApp();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      maxLength={maxLength}
      multiline={multiline}
      autoFocus={autoFocus}
      accessibilityLabel={label ?? placeholder}
      onSubmitEditing={onSubmit}
      returnKeyType={multiline ? 'default' : 'done'}
      blurOnSubmit={!multiline && !onSubmit}
      style={[
        styles.field,
        textLook(lang, 16, 'regular', true),
        {
          color: colors.text,
          backgroundColor: soft ? colors.cardSoft : colors.card,
          borderColor: soft ? colors.cardSoft : colors.border,
          textAlign: rtl ? 'right' : 'left',
          writingDirection: rtl ? 'rtl' : 'ltr',
        },
        lang === 'ur' ? { paddingTop: 6, paddingBottom: 2 } : null,
        multiline ? { minHeight: 96, textAlignVertical: 'top' } : null,
        style,
      ]}
    />
  );
}

/** A thin bar that fills from the start side (right side in Urdu and Arabic). */
export function ProgressBar({ value, color, height = 8 }: { value: number; color: string; height?: number }) {
  const { colors } = useApp();
  const row = useRow();
  const p = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: colors.cardSoft, overflow: 'hidden', flexDirection: row }}>
      <View style={{ width: `${p * 100}%`, backgroundColor: color, borderRadius: height / 2 }} />
    </View>
  );
}

export function Dot({ color, size = 12 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

/** Small round add button used in screen titles. */
export function AddButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useApp();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4} style={({ pressed }) => [styles.addBtn, { backgroundColor: colors.accent }, pressed && { opacity: 0.85 }]}>
      <Icon name="add" size={26} color={colors.accentText} />
    </Pressable>
  );
}

/** Screen title row: big title, optional line under it, and buttons on the far side. */
export function TitleRow({ title, sub, right }: { title: string; sub?: string; right?: React.ReactNode }) {
  const { colors } = useApp();
  const row = useRow();
  return (
    <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Txt size={26} weight="bold">
          {title}
        </Txt>
        {sub ? (
          <Txt size={14} color={colors.muted}>
            {sub}
          </Txt>
        ) : null}
      </View>
      {right ? <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>{right}</View> : null}
    </View>
  );
}

/** A short line of help with an info icon. */
export function Hint({ text, icon = 'information-circle-outline' }: { text: string; icon?: string }) {
  const { colors } = useApp();
  const row = useRow();
  return (
    <View style={{ flexDirection: row, gap: 8, alignItems: 'flex-start', backgroundColor: colors.cardSoft, borderRadius: 12, padding: 12 }}>
      <Icon name={icon} size={18} color={colors.muted} />
      <Txt size={13} color={colors.textSoft} style={{ flex: 1 }}>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, minHeight: 48 },
  addBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  header: { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, gap: 4 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  btn: { borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 8 },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'center', gap: 6 },
  rowIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  listRow: { alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 4, minHeight: 54, borderRadius: 10 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 8 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  dialog: { width: '100%', maxWidth: 380, borderRadius: 18, padding: 20, gap: 14 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
