// Простой выбор дня и времени — «таблетками» и роликами, без всплывающих календарей.

import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { colors, fonts, radius, space } from '../theme';
import { addDays, dayOfMonth, formatHHMM, toISODate, weekdayShort } from '../lib/dates';
import { Chip, Txt } from './ui';

export function DayPicker({ label, value, onChange, days }: {
  label?: string; value: string; onChange: (iso: string) => void; days?: string[];
}) {
  const list = days ?? Array.from({ length: 45 }, (_, i) => toISODate(addDays(new Date(), i)));
  return (
    <View style={{ marginBottom: space.lg }}>
      {label ? <Txt v="label" style={{ marginBottom: 6 }}>{label}</Txt> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.xl }} contentContainerStyle={{ paddingHorizontal: space.xl, gap: 8 }}>
        {list.map((iso) => {
          const active = iso === value;
          return (
            <Pressable
              key={iso}
              onPress={() => onChange(iso)}
              style={{
                width: 56, height: 68, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center',
                backgroundColor: active ? colors.ink : colors.surface, borderWidth: 1.5, borderColor: active ? colors.ink : colors.line,
              }}
            >
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 11, color: active ? colors.sun : colors.muted }}>{weekdayShort(iso).toUpperCase()}</Text>
              <Text style={{ fontFamily: fonts.display, fontSize: 17, color: active ? colors.white : colors.ink, marginTop: 2 }}>{dayOfMonth(iso)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function TimePicker({ label, value, onChange, times }: {
  label?: string; value: string; onChange: (hhmm: string) => void; times: string[];
}) {
  return (
    <View style={{ marginBottom: space.lg }}>
      {label ? <Txt v="label" style={{ marginBottom: 6 }}>{label}</Txt> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.xl }} contentContainerStyle={{ paddingHorizontal: space.xl, gap: 8 }}>
        {times.map((t) => (
          <Chip key={t} label={formatHHMM(t)} active={t === value} onPress={() => onChange(t)} />
        ))}
      </ScrollView>
    </View>
  );
}

// ---------- Время роликами: часы, минуты (шаг 5) и AM/PM ----------
// Обычный вертикальный список, который «прилипает» к строкам. Свой, а не системный:
// так он выглядит одинаково на iPhone и Android и не требует новой сборки приложения.

const ROW = 44; // высота одной строки ролика
const ROWS = 3; // видно три строки: выбранная посередине
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));
const HALVES = ['AM', 'PM'];

function Wheel({ items, index, onIndex, width, label }: {
  items: string[]; index: number; onIndex: (i: number) => void; width: number; label: string;
}) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [live, setLive] = useState(index); // строка под «окошком» прямо сейчас, пока палец ещё крутит
  const sent = useRef(index); // что уже сообщили наружу
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const report = useRef(onIndex);
  useEffect(() => { report.current = onIndex; });

  const clampIndex = (y: number) => Math.max(0, Math.min(items.length - 1, Math.round(y / ROW)));

  // Значение поменяли снаружи — докручиваем ролик до него
  useEffect(() => {
    if (index === sent.current) return;
    sent.current = index;
    setLive(index);
    ref.current?.scrollTo({ y: index * ROW, animated: false });
  }, [index]);

  useEffect(() => () => { if (settle.current) clearTimeout(settle.current); }, []);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    const i = clampIndex(y);
    setLive(i);
    // Ролик остановился — запоминаем выбор. Таймер, а не «конец прокрутки»: в браузере такого события нет.
    if (settle.current) clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      if (Platform.OS === 'web' && Math.abs(y - i * ROW) > 1) ref.current?.scrollTo({ y: i * ROW, animated: true });
      if (i !== sent.current) { sent.current = i; report.current(i); }
    }, 140);
  };

  return (
    <ScrollView
      ref={ref}
      accessibilityLabel={label}
      style={{ width, height: ROW * ROWS, flexGrow: 0 }}
      contentContainerStyle={{ paddingVertical: (ROW * (ROWS - 1)) / 2 }}
      contentOffset={{ x: 0, y: index * ROW }}
      onLayout={() => ref.current?.scrollTo({ y: sent.current * ROW, animated: false })}
      snapToInterval={ROW}
      decelerationRate="fast"
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
      scrollEventThrottle={16}
      onScroll={onScroll}
    >
      {items.map((item, i) => {
        const active = i === live;
        return (
          <Pressable key={item} onPress={() => ref.current?.scrollTo({ y: i * ROW, animated: true })} style={{ height: ROW, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={active
              ? { fontFamily: fonts.display, fontSize: 22, color: colors.ink }
              : { fontFamily: fonts.bodyBold, fontSize: 16, color: colors.muted, opacity: 0.55 }}
            >
              {item}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function TimeWheelPicker({ label, value, onChange }: {
  label?: string; value: string; onChange: (hhmm: string) => void;
}) {
  const [h, m] = value.split(':').map(Number);
  const now = { hour: h % 12, minute: Math.min(11, Math.round(m / 5)), pm: h >= 12 ? 1 : 0 }; // hour: 0 = «12»
  // Два ролика могут докрутиться почти одновременно — складываем время из самого свежего состояния.
  const parts = useRef(now);
  useEffect(() => { parts.current = { hour: h % 12, minute: Math.min(11, Math.round(m / 5)), pm: h >= 12 ? 1 : 0 }; }, [h, m]);

  const set = (patch: Partial<typeof now>) => {
    parts.current = { ...parts.current, ...patch };
    const { hour, minute, pm } = parts.current;
    onChange(`${String(hour + pm * 12).padStart(2, '0')}:${String(minute * 5).padStart(2, '0')}`);
  };

  return (
    <View style={{ marginBottom: space.lg }}>
      {label ? <Txt v="label" style={{ marginBottom: 6 }}>{label}</Txt> : null}
      <View style={{
        height: ROW * ROWS, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
        borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.line, overflow: 'hidden',
      }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 10, right: 10, top: ROW, height: ROW, borderRadius: radius.sm, backgroundColor: colors.bg }} />
        <Wheel label="Hour" items={HOURS} index={(now.hour + 11) % 12} onIndex={(i) => set({ hour: (i + 1) % 12 })} width={64} />
        <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.ink, marginBottom: 2 }}>:</Text>
        <Wheel label="Minutes" items={MINUTES} index={now.minute} onIndex={(i) => set({ minute: i })} width={64} />
        <Wheel label="AM or PM" items={HALVES} index={now.pm} onIndex={(i) => set({ pm: i })} width={64} />
      </View>
    </View>
  );
}
