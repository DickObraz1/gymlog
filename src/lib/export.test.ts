import { describe, it, expect } from 'vitest';
import { buildSessionsCsv } from './export';
import type { WorkoutSession, Workout, Exercise } from '../types';

const workouts: Workout[] = [
  { id: 'workout-a', name: 'Trénink A', exercises: [] },
];

const exercises: Exercise[] = [
  { id: 'squat', name: 'Dřep s osou', muscleGroup: 'Nohy', instructions: '', emoji: '🏋️' },
];

describe('buildSessionsCsv', () => {
  it('returns just the header row for empty history', () => {
    expect(buildSessionsCsv([], workouts, exercises)).toBe(
      'date,workout_name,exercise_name,set_number,reps,weight_kg'
    );
  });

  it('emits the correct header', () => {
    const csv = buildSessionsCsv([], workouts, exercises);
    const [header] = csv.split('\r\n');
    expect(header).toBe('date,workout_name,exercise_name,set_number,reps,weight_kg');
  });

  it('formats decimal weights with a comma and quotes the field', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's1',
        userId: 'u1',
        workoutId: 'workout-a',
        date: '2026-08-10',
        startTime: '2026-08-10T10:00:00.000Z',
        completed: true,
        sets: [
          {
            exerciseId: 'squat',
            sets: [
              { reps: 5, weight: 92.5 },
              { reps: 5, weight: 100 },
            ],
          },
        ],
      },
    ];

    const csv = buildSessionsCsv(sessions, workouts, exercises);
    const lines = csv.split('\r\n');

    expect(lines[1]).toBe('2026-08-10,Trénink A,Dřep s osou,1,5,"92,5"');
    expect(lines[2]).toBe('2026-08-10,Trénink A,Dřep s osou,2,5,100');
  });

  it('sorts by date ascending and preserves logged order within a date', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's2',
        userId: 'u1',
        workoutId: 'workout-a',
        date: '2026-08-12',
        startTime: '2026-08-12T10:00:00.000Z',
        completed: true,
        sets: [{ exerciseId: 'squat', sets: [{ reps: 5, weight: 80 }] }],
      },
      {
        id: 's1',
        userId: 'u1',
        workoutId: 'workout-a',
        date: '2026-08-10',
        startTime: '2026-08-10T10:00:00.000Z',
        completed: true,
        sets: [{ exerciseId: 'squat', sets: [{ reps: 5, weight: 70 }] }],
      },
    ];

    const csv = buildSessionsCsv(sessions, workouts, exercises);
    const lines = csv.split('\r\n');

    expect(lines[1]).toContain('2026-08-10');
    expect(lines[2]).toContain('2026-08-12');
  });

  it('falls back to raw ids when workout or exercise lookup misses', () => {
    const sessions: WorkoutSession[] = [
      {
        id: 's1',
        userId: 'u1',
        workoutId: 'unknown-workout',
        date: '2026-08-10',
        startTime: '2026-08-10T10:00:00.000Z',
        completed: true,
        sets: [{ exerciseId: 'unknown-exercise', sets: [{ reps: 5, weight: 50 }] }],
      },
    ];

    const csv = buildSessionsCsv(sessions, [], []);
    const lines = csv.split('\r\n');

    expect(lines[1]).toBe('2026-08-10,unknown-workout,unknown-exercise,1,5,50');
  });
});
