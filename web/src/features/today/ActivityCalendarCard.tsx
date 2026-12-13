import React, { useMemo, useState } from 'react';
import {
  CalendarBlank,
  CaretDown,
  CaretUp,
  CaretLeft,
  CaretRight,
  CheckCircle,
  Moon,
  MinusCircle,
  Barbell,
} from '@phosphor-icons/react';
import {
  WorkoutLog,
  CardioLog,
  FatBurnerLog,
  DailyHabitLog,
  FoodLog,
} from '../../types';
import { getLocalDateStr } from '../../hooks/useBugarData';

export type DayActivityStatus = 'workout' | 'rest' | 'break' | 'future';

interface ActivityCalendarCardProps {
  allFoodLogs: FoodLog[];
  workoutLogs: WorkoutLog[];
  cardioLogs: CardioLog[];
  fatBurnerLogs: FatBurnerLog[];
  allHabits: DailyHabitLog[];
  onToggleRestDay: (dateStr: string) => void;
  onStartWorkoutTab: () => void;
}

const WEEKDAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function parseLocalYmd(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getMondayOfWeek(refDate: Date): Date {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export const ActivityCalendarCard: React.FC<ActivityCalendarCardProps> = ({
  allFoodLogs,
  workoutLogs,
  cardioLogs,
  fatBurnerLogs,
  allHabits,
  onToggleRestDay,
  onStartWorkoutTab,
}) => {
  const todayStr = getLocalDateStr();
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [expandedMonth, setExpandedMonth] = useState(false);
  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Pre-compute activity map for fast lookup across calendar cells
  const workoutDates = useMemo(() => {
    const map = new Map<string, { count: number; minutes: number; labels: string[] }>();
    const addEntry = (date: string, mins: number, label: string) => {
      const prev = map.get(date) || { count: 0, minutes: 0, labels: [] };
      prev.count += 1;
      prev.minutes += Math.max(1, Math.round(mins));
      if (prev.labels.length < 3) prev.labels.push(label);
      map.set(date, prev);
    };

    for (const w of workoutLogs) {
      addEntry(w.date, w.duration_minutes, w.routine_name);
    }
    for (const c of cardioLogs) {
      addEntry(c.date, c.duration_minutes, `Kardio (${c.activity_type})`);
    }
    for (const fb of fatBurnerLogs) {
      if (fb.program_id.startsWith('rest-')) continue;
      addEntry(fb.date, fb.duration_seconds / 60, fb.program_name);
    }
    return map;
  }, [workoutLogs, cardioLogs, fatBurnerLogs]);

  const habitMap = useMemo(() => {
    const map = new Map<string, DailyHabitLog>();
    for (const h of allHabits) {
      map.set(h.date, h);
    }
    return map;
  }, [allHabits]);

  const foodCalMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of allFoodLogs) {
      map.set(f.date, (map.get(f.date) || 0) + f.calories);
    }
    return map;
  }, [allFoodLogs]);

  const getStatus = (dateStr: string): DayActivityStatus => {
    if (dateStr > todayStr) return 'future';
    if (workoutDates.has(dateStr)) return 'workout';
    const habit = habitMap.get(dateStr);
    if (habit?.is_rest_day) return 'rest';
    return 'break';
  };

  // Weekly strip days (Mon..Sun of current week)
  const weekDays = useMemo(() => {
    const monday = getMondayOfWeek(new Date());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      return {
        dateStr: getLocalDateStr(d),
        dayNum: d.getDate(),
        weekdayLabel: WEEKDAY_LABELS[i],
      };
    });
  }, []);

  // Full month grid cells (Monday-first alignment)
  const monthGrid = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = (firstDay.getDay() + 6) % 7; // Mon=0 .. Sun=6

    const cells: ({ dateStr: string; dayNum: number } | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ dateStr: getLocalDateStr(d), dayNum: day });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [monthCursor]);

  const monthStats = useMemo(() => {
    let workout = 0;
    let rest = 0;
    let brk = 0;
    for (const c of monthGrid) {
      if (!c) continue;
      const st = getStatus(c.dateStr);
      if (st === 'workout') workout++;
      else if (st === 'rest') rest++;
      else if (st === 'break') brk++;
    }
    return { workout, rest, brk };
  }, [monthGrid, workoutDates, habitMap, todayStr]);

  const selectedStatus = getStatus(selectedDate);
  const selectedWorkout = workoutDates.get(selectedDate);
  const selectedHabit = habitMap.get(selectedDate);
  const selectedCalories = Math.round(foodCalMap.get(selectedDate) || 0);
  const selectedDateFormatted = parseLocalYmd(selectedDate).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const renderStatusBadge = (st: DayActivityStatus) => {
    if (st === 'workout') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-success-soft text-success">
          <CheckCircle size={13} weight="fill" aria-hidden="true" />
          Sudah Olahraga
        </span>
      );
    }
    if (st === 'rest') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-secondary-soft text-secondary">
          <Moon size={13} weight="fill" aria-hidden="true" />
          Hari Rest
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-surface-2 text-ink-2 border border-line">
        <MinusCircle size={13} weight="bold" aria-hidden="true" />
        Break Olahraga
      </span>
    );
  };

  const renderCellButton = (dateStr: string, dayNum: number, labelTop?: string) => {
    const status = getStatus(dateStr);
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedDate;
    const isFuture = status === 'future';

    let pillStyle = 'bg-surface-2 text-ink-2 border-transparent';
    if (status === 'workout') {
      pillStyle = 'bg-success-soft text-success border-success/30';
    } else if (status === 'rest') {
      pillStyle = 'bg-secondary-soft text-secondary border-secondary/30';
    } else if (status === 'break') {
      pillStyle = 'bg-surface-2 text-ink border-line';
    } else {
      pillStyle = 'bg-transparent text-ink-3 opacity-50 border-transparent';
    }

    return (
      <button
        key={dateStr}
        type="button"
        disabled={isFuture}
        onClick={() => setSelectedDate(dateStr)}
        aria-label={`${dateStr}: ${
          status === 'workout'
            ? 'Sudah olahraga'
            : status === 'rest'
            ? 'Sedang rest'
            : status === 'break'
            ? 'Break olahraga'
            : 'Tanggal mendatang'
        }`}
        aria-pressed={isSelected}
        className={`min-h-[54px] py-1.5 px-1 rounded-xl border flex flex-col items-center justify-center gap-1 btn-press ${pillStyle} ${
          isSelected ? 'ring-2 ring-brand ring-offset-1 ring-offset-surface' : ''
        } ${isFuture ? 'cursor-default' : ''}`}
      >
        {labelTop && (
          <span className="text-[10px] font-semibold uppercase tracking-wide opacity-80">
            {labelTop}
          </span>
        )}
        <span
          className={`text-xs font-extrabold tabular-nums w-6 h-6 rounded-full flex items-center justify-center ${
            isToday ? 'bg-brand text-white' : ''
          }`}
        >
          {dayNum}
        </span>
        <span className="h-3.5 flex items-center justify-center" aria-hidden="true">
          {status === 'workout' && <CheckCircle size={13} weight="fill" />}
          {status === 'rest' && <Moon size={12} weight="fill" />}
          {status === 'break' && (
            <span className="w-2 h-2 rounded-full border border-ink-3" />
          )}
        </span>
      </button>
    );
  };

  return (
    <section
      className="card-surface rounded-2xl p-4 sm:p-5 space-y-3.5 stagger-item"
      style={{ '--stagger-i': 0 } as React.CSSProperties}
      aria-label="Kalender aktivitas dan jadwal rest"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-xl bg-primary-soft text-brand-on-soft flex items-center justify-center shrink-0">
            <CalendarBlank size={18} weight="bold" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-ink">Kalender Aktivitas</h2>
            <p className="text-xs text-ink-2">
              {monthCursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpandedMonth((v) => !v)}
          aria-expanded={expandedMonth}
          className="min-h-[44px] px-3 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink font-bold text-xs inline-flex items-center gap-1.5 btn-press"
        >
          <span>{expandedMonth ? 'Ringkas 7 Hari' : 'Lihat Bulanan'}</span>
          {expandedMonth ? <CaretUp size={14} weight="bold" /> : <CaretDown size={14} weight="bold" />}
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-ink-2">
        <span className="inline-flex items-center gap-1">
          <CheckCircle size={13} weight="fill" className="text-success" aria-hidden="true" />
          Olahraga
        </span>
        <span className="inline-flex items-center gap-1">
          <Moon size={13} weight="fill" className="text-secondary" aria-hidden="true" />
          Rest (Istirahat)
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full border border-ink-3 inline-block" aria-hidden="true" />
          Break (Kosong)
        </span>
      </div>

      {/* 7-Day Weekly Strip OR Full Monthly Calendar */}
      {!expandedMonth ? (
        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((w) => renderCellButton(w.dateStr, w.dayNum, w.weekdayLabel))}
        </div>
      ) : (
        <div className="space-y-3 animate-tab-enter">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setMonthCursor((c) => new Date(c.getFullYear(), c.getMonth() - 1, 1))
              }
              aria-label="Bulan sebelumnya"
              className="w-11 h-11 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink flex items-center justify-center btn-press"
            >
              <CaretLeft size={16} weight="bold" />
            </button>

            <div className="text-center">
              <p className="text-sm font-extrabold text-ink">
                {monthCursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </p>
              <p className="text-[11px] text-ink-2 tabular-nums">
                {monthStats.workout} olahraga · {monthStats.rest} rest · {monthStats.brk} break
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                setMonthCursor((c) => new Date(c.getFullYear(), c.getMonth() + 1, 1))
              }
              aria-label="Bulan berikutnya"
              className="w-11 h-11 rounded-xl bg-surface-2 hover:bg-surface-3 text-ink flex items-center justify-center btn-press"
            >
              <CaretRight size={16} weight="bold" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-ink-2">
            {WEEKDAY_LABELS.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map((cell, idx) =>
              cell ? renderCellButton(cell.dateStr, cell.dayNum) : <div key={`empty-${idx}`} />
            )}
          </div>
        </div>
      )}

      {/* Selected Day Detail & One-Tap Rest Toggle */}
      <div className="p-3.5 rounded-xl bg-surface-2 border border-line space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-ink">{selectedDateFormatted}</p>
            <p className="text-xs text-ink-2 mt-0.5">
              {selectedWorkout
                ? `${selectedWorkout.count} sesi (${selectedWorkout.minutes} mnt): ${selectedWorkout.labels.join(', ')}`
                : selectedStatus === 'rest'
                ? 'Terjadwal sebagai hari istirahat & pemulihan otot.'
                : 'Belum ada olahraga tercatat (status Break).'}
              {selectedCalories > 0 ? ` · ${selectedCalories.toLocaleString('id-ID')} kkal makan` : ''}
            </p>
          </div>
          {renderStatusBadge(selectedStatus)}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedStatus !== 'workout' && (
            <button
              type="button"
              onClick={() => onToggleRestDay(selectedDate)}
              className={`min-h-[44px] px-3.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 btn-press ${
                selectedHabit?.is_rest_day
                  ? 'bg-surface border border-line text-ink hover:bg-surface-3'
                  : 'bg-secondary text-white hover:opacity-95'
              }`}
            >
              <Moon size={15} weight={selectedHabit?.is_rest_day ? 'regular' : 'fill'} aria-hidden="true" />
              {selectedHabit?.is_rest_day ? 'Batalkan Status Rest' : 'Tandai Hari Rest'}
            </button>
          )}

          {selectedDate === todayStr && selectedStatus === 'break' && (
            <button
              type="button"
              onClick={onStartWorkoutTab}
              className="min-h-[44px] px-3.5 rounded-xl bg-primary-soft text-brand-on-soft font-bold text-xs inline-flex items-center gap-1.5 btn-press"
            >
              <Barbell size={15} weight="bold" aria-hidden="true" />
              Mulai Olahraga
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
