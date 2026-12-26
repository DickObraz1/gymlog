import { describe, expect, it } from 'vitest';
import { EXERCISES, WORKOUTS } from '../data/seed';
import { buildBackupJson, buildSessionsCsv } from './export';
import { createSession, isValidTrainingDate, localDate, parseSets, parseWeight, progressionHint, sessionWorkout, suggestExercises } from './training';
import type { WorkoutSession } from '../types';

const oldSession: WorkoutSession = {
  id: 'existing', userId: 'owner', workoutId: 'workout-a', date: '2026-12-20',
  startTime: '2026-12-20T10:00:00.000Z', endTime: '2026-12-20T11:00:00.000Z',
  completed: true, sets: [{ exerciseId: 'squat', sets: [{ reps: 8, weight: 92.5 }] }],
};

describe('decimal weights and set validation', () => {
  it.each([['12,5', 12.5], ['14,5', 14.5], ['15,9', 15.9], ['12.5', 12.5], [' 0 ', 0], ['100', 100]])('accepts %s without losing decimals', (input, expected) => {
    expect(parseWeight(input)).toBe(expected);
  });
  it.each(['', 'abc', '12kg', '12,5,4', '-1', 'Infinity', '1e3', '12.'])('rejects invalid weight %s', (input) => {
    expect(parseWeight(input)).toBeNull();
  });
  it('saves entered sets and skips untouched rows with suggested weights', () => {
    expect(parseSets([{ reps: '10', weight: '15,9' }, { reps: '', weight: '14,5' }])).toEqual({ sets: [{ reps: 10, weight: 15.9 }] });
  });
  it.each(['0', '-1', '1.5', '12foo'])('rejects invalid repetitions %s instead of truncating them', (reps) => {
    expect(parseSets([{ reps, weight: '10' }]).error).toBeTruthy();
  });
  it('does not silently turn a missing weight into zero', () => {
    expect(parseSets([{ reps: '8', weight: '' }]).error).toContain('Série 1');
    expect(parseSets([{ reps: '8', weight: '0' }])).toEqual({ sets: [{ reps: 8, weight: 0 }] });
  });
  it('requires at least one performed set', () => {
    expect(parseSets([{ reps: '', weight: '20' }]).error).toBeTruthy();
  });
});

describe('backward-compatible custom sessions', () => {
  it('uses the local calendar day at midnight', () => {
    const now = new Date(2026, 11, 26, 0, 5);
    expect(localDate(now)).toBe('2026-12-26');
    expect(createSession('owner', 'workout-a', {}, now).date).toBe('2026-12-26');
  });
  it('retains the old session and plan lookup without a migration', () => {
    const original = JSON.stringify(oldSession);
    expect(sessionWorkout(JSON.parse(original), WORKOUTS)?.name).toBe('Trénink A');
    expect(buildSessionsCsv([oldSession], WORKOUTS, EXERCISES)).toContain('2026-12-20,Trénink A,Dřep s osou,1,8,"92,5"');
    expect(JSON.stringify(oldSession)).toBe(original);
  });
  it('keeps a custom workout in its session, backup and CSV without changing preset plans', () => {
    const plansBefore = JSON.stringify(WORKOUTS);
    const customWorkout = { id: 'custom-1', name: 'Moje záda', exercises: [{ exerciseId: 'row', targetSets: 3, targetReps: '8–12', referenceWeight: '' }] };
    const session = createSession('owner', customWorkout.id, { customWorkout });
    session.sets = [{ exerciseId: 'row', sets: [{ reps: 10, weight: 15.9 }] }];
    expect(session.completed).toBe(false);
    expect(sessionWorkout(session, [])).toEqual(customWorkout);
    const backup = JSON.parse(buildBackupJson({ users: [], workouts: WORKOUTS, exercises: EXERCISES, sessions: [oldSession, session] }));
    expect(backup.sessions[0]).toEqual(oldSession);
    expect(backup.sessions[1].customWorkout).toEqual(customWorkout);
    expect(buildSessionsCsv([session], [], EXERCISES)).toContain('Moje záda,Přítahy velké činky v předklonu,1,10,"15,9"');
    expect(JSON.stringify(WORKOUTS)).toBe(plansBefore);
  });
  it('exports attendance without inventing sets, weights or a duration', () => {
    const customWorkout = { id: 'check-in', name: 'Dnes jsem cvičil', exercises: [] };
    const session = createSession('owner', customWorkout.id, { customWorkout, attendanceOnly: true });
    expect(session.completed).toBe(true);
    expect(session.sets).toEqual([]);
    expect(session.endTime).toBeUndefined();
    expect(buildSessionsCsv([session], [], [])).toContain('Dnes jsem cvičil,Odcvičený den (bez sérií),,,');
  });
});

describe('backdated training', () => {
  const now = new Date(2026, 11, 26, 0, 5);
  it.each(['2026-12-26', '2026-12-25', '2024-02-29', '2025-12-31'])('accepts a real past or current day: %s', (date) => {
    expect(isValidTrainingDate(date, localDate(now))).toBe(true);
  });
  it.each(['', '2026-12-27', '2026-02-29', '2026-02-30', '2026-13-01', '2026-00-01', '26.12.2026', '0000-01-01'])('rejects invalid or future dates: %s', (date) => {
    expect(isValidTrainingDate(date, localDate(now))).toBe(false);
    expect(() => createSession('owner', 'workout-a', { date }, now)).toThrow('Vyber platné datum');
  });
  it('records a past attendance day without changing older sessions or pretending it happened today', () => {
    const before = JSON.stringify(oldSession);
    const customWorkout = { id: 'check-in', name: 'Posilovna', exercises: [] };
    const session = createSession('owner', customWorkout.id, { date: '2026-12-24', customWorkout, attendanceOnly: true }, now);
    expect(session.date).toBe('2026-12-24');
    expect(session.isRetrospective).toBe(true);
    expect(session.completed).toBe(true);
    expect(session.sets).toEqual([]);
    expect(session.endTime).toBeUndefined();
    expect(session.startTime).toBe(now.toISOString());
    expect(buildSessionsCsv([session, oldSession], WORKOUTS, EXERCISES).split('\r\n').map((line) => line.split(',')[0])).toEqual(['date', '2026-12-20', '2026-12-24']);
    const backup = JSON.parse(buildBackupJson({ users: [], workouts: WORKOUTS, exercises: EXERCISES, sessions: [oldSession, session] }));
    expect(backup.sessions[1].date).toBe('2026-12-24');
    expect(JSON.stringify(oldSession)).toBe(before);
  });
  it('retains the selected date and retrospective flag when a detailed session is restored', () => {
    const session = createSession('owner', 'workout-a', { date: '2026-12-23' }, now);
    expect(session.completed).toBe(false);
    const restored = JSON.parse(JSON.stringify({ ...session, sets: [{ exerciseId: 'squat', sets: [{ reps: 8, weight: 12.5 }] }] }));
    expect(restored.date).toBe('2026-12-23');
    expect(restored.isRetrospective).toBe(true);
    expect(restored.sets[0].sets[0].weight).toBe(12.5);
    expect(createSession('owner', 'workout-a', { date: '2026-12-26' }, now).isRetrospective).toBeUndefined();
  });
  it('bases suggestions on the exercise date, not the time an old workout was entered', () => {
    const enteredLater = { ...oldSession, id: 'backdated', date: '2026-12-01', startTime: '2026-12-26T10:00:00.000Z', sets: [{ exerciseId: 'leg-press', sets: [{ reps: 10, weight: 50 }] }] };
    expect(suggestExercises(EXERCISES, [enteredLater, oldSession], 'owner')[0].exerciseId).toBe('squat');
  });
});

describe('training suggestions', () => {
  const target = { exerciseId: 'squat', targetSets: 3, targetReps: '8–12', referenceWeight: '' };
  it('does not suggest increasing weight after one good set or incomplete targets', () => {
    expect(progressionHint(target, [{ reps: 12, weight: 20 }])).toContain('stejnou váhu');
    expect(progressionHint(target, [{ reps: 7, weight: 20 }])).toContain('sniž váhu');
  });
  it('makes increases conditional on technique and completing every target set', () => {
    expect(progressionHint(target, Array.from({ length: 3 }, () => ({ reps: 12, weight: 20 })))).toContain('Pokud byla technika čistá');
  });
  it('suggests available full-body exercises and uses only the current user’s completed history', () => {
    const suggestion = suggestExercises(EXERCISES, [oldSession], 'owner');
    expect(suggestion).toHaveLength(5);
    expect(suggestion[0].exerciseId).toBe('squat');
    expect(new Set(suggestion.map((entry) => entry.exerciseId)).size).toBe(5);
    expect(suggestExercises(EXERCISES, [oldSession], 'someone-else')[0].exerciseId).toBe('leg-press');
    expect(suggestExercises(EXERCISES, [{ ...oldSession, completed: false }], 'owner')[0].exerciseId).toBe('leg-press');
  });
  it('does not propose deleted exercises', () => {
    const available = EXERCISES.filter((exercise) => !['leg-press', 'squat', 'bulgarian-squat'].includes(exercise.id));
    expect(suggestExercises(available, [oldSession], 'owner')).toHaveLength(4);
    expect(suggestExercises([], [oldSession], 'owner')).toEqual([]);
  });
});
