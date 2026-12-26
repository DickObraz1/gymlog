import type { WorkoutSession, Workout, Exercise, User } from '../types';
import { sessionWorkout } from './training';

const CSV_HEADER = 'date,workout_name,exercise_name,set_number,reps,weight_kg';

function escapeCsvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

function formatWeight(weight: number): string {
  return weight.toString().replace('.', ',');
}

export function buildSessionsCsv(
  sessions: WorkoutSession[],
  workouts: Workout[],
  exercises: Exercise[]
): string {
  const rows: string[] = [CSV_HEADER];

  const sorted = [...sessions].sort((a, b) => a.date.localeCompare(b.date));

  for (const session of sorted) {
    const workoutName = sessionWorkout(session, workouts)?.name ?? session.workoutId;
    if (session.attendanceOnly) {
      rows.push([session.date, workoutName, 'Odcvičený den (bez sérií)', '', '', ''].map(escapeCsvField).join(','));
    }

    for (const entry of session.sets) {
      const exerciseName = exercises.find((e) => e.id === entry.exerciseId)?.name ?? entry.exerciseId;

      entry.sets.forEach((set, idx) => {
        const row = [
          session.date,
          workoutName,
          exerciseName,
          String(idx + 1),
          String(set.reps),
          formatWeight(set.weight),
        ];
        rows.push(row.map(escapeCsvField).join(','));
      });
    }
  }

  return rows.join('\r\n');
}

export interface BackupData {
  users: User[];
  workouts: Workout[];
  exercises: Exercise[];
  sessions: WorkoutSession[];
}

export function buildBackupJson(data: BackupData): string {
  return JSON.stringify(data, null, 2);
}

export function formatDateForFilename(date: Date): string {
  return date.toISOString().split('T')[0];
}

export function slugifyUsername(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'user'
  );
}

function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function downloadCsv(filename: string, csvContent: string): void {
  downloadTextFile(filename, '\uFEFF' + csvContent, 'text/csv;charset=utf-8;');
}

export function downloadJson(filename: string, jsonContent: string): void {
  downloadTextFile(filename, jsonContent, 'application/json;charset=utf-8;');
}
