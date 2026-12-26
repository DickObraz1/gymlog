import type { Exercise, SetEntry, Workout, WorkoutExercise, WorkoutSession } from '../types';

export function localDate(date = new Date()): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function isValidTrainingDate(value: string, today = localDate()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '0001-01-01' || value > today) return false;
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isFinite(parsed.getTime()) && localDate(parsed) === value;
}

export function formatTrainingDate(value: string): string {
  return new Date(`${value}T12:00:00`).toLocaleDateString('cs-CZ', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function sessionWorkout(session: WorkoutSession, workouts: Workout[]): Workout | undefined {
  return session.customWorkout ?? workouts.find((workout) => workout.id === session.workoutId);
}

export function createSession(
  userId: string,
  workoutId: string,
  options: { customWorkout?: Workout; attendanceOnly?: boolean; date?: string } = {},
  now = new Date(),
): WorkoutSession {
  const { date = localDate(now), ...details } = options;
  if (!isValidTrainingDate(date, localDate(now))) throw new Error('Vyber platné datum, nejpozději dnešní.');
  return {
    id: crypto.randomUUID(), userId, workoutId,
    date, startTime: now.toISOString(), sets: [],
    completed: options.attendanceOnly === true,
    ...details,
    ...(date < localDate(now) ? { isRetrospective: true } : {}),
  };
}

export function formatNumber(value: number): string {
  return value.toLocaleString('cs-CZ', { maximumFractionDigits: 3, useGrouping: false });
}

export function parseWeight(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized)) return null;
  const weight = Number(normalized);
  return Number.isFinite(weight) && weight >= 0 ? weight : null;
}

export function parseSets(rows: { reps: string; weight: string }[]):
  { sets: SetEntry[]; error?: never } | { error: string; sets?: never } {
  const sets: SetEntry[] = [];
  for (const [index, row] of rows.entries()) {
    // A suggested weight alone does not mean this set was performed.
    if (!row.reps.trim()) continue;
    const reps = Number(row.reps);
    if (!/^\d+$/.test(row.reps.trim()) || !Number.isSafeInteger(reps) || reps <= 0) {
      return { error: `Série ${index + 1}: zadej kladný celý počet opakování.` };
    }
    const weight = parseWeight(row.weight);
    if (weight === null) {
      return { error: `Série ${index + 1}: zadej váhu, třeba 12,5. Pro vlastní váhu napiš 0.` };
    }
    sets.push({ reps, weight });
  }
  return sets.length ? { sets } : { error: 'Vyplň opakování a váhu alespoň u jedné série.' };
}

export function progressionHint(target: WorkoutExercise, previous?: SetEntry[]): string {
  if (!previous?.length) {
    return 'Začni lehčí vahou, se kterou zvládneš cílová opakování plynule. Nech si rezervu na další čisté opakování.';
  }
  const range = target.targetReps.match(/^(\d+)(?:\s*[–−-]\s*(\d+))?$/);
  if (!range) return 'Navazuj na minulé série. Přidávej postupně, jen pokud udržíš čisté provedení.';
  const min = Number(range[1]);
  const max = Number(range[2] ?? range[1]);
  if (previous.some((set) => set.reps < min)) {
    return 'Minule byla některá série pod cílem. Zkus nejdřív dosáhnout spodní hranice opakování; podle potřeby sniž váhu.';
  }
  if (previous.length >= target.targetSets && previous.every((set) => set.reps >= max)) {
    return 'Minule jsi dosáhl horní hranice ve všech sériích. Pokud byla technika čistá a zbyla rezerva, zkus nejmenší dostupné zvýšení váhy. Jinak váhu zopakuj.';
  }
  return 'Zkus stejnou váhu a přidej jedno opakování v některé sérii, pokud to půjde čistě. S vahou nespěchej, dokud nezvládáš horní hranici ve všech cílových sériích.';
}

// A simple editable full-body starting point, not an individualized prescription.
export function suggestExercises(exercises: Exercise[], sessions: WorkoutSession[], userId: string): WorkoutExercise[] {
  const groups = [
    ['leg-press', 'squat', 'bulgarian-squat'],
    ['bench', 'pec-deck'],
    ['seated-row-machine', 'lat-pulldown', 'row'],
    ['leg-curl', 'trap-deadlift'],
    ['lateral-raise', 'shoulder-press', 'reverse-fly'],
  ];
  const history = sessions.filter((s) => s.userId === userId && s.completed)
    .sort((a, b) => b.date.localeCompare(a.date) || b.startTime.localeCompare(a.startTime));
  return groups.flatMap((group) => {
    const available = group.filter((id) => exercises.some((exercise) => exercise.id === id));
    const familiar = history.flatMap((session) => session.sets)
      .find((entry) => available.includes(entry.exerciseId) && entry.sets.length > 0);
    const exerciseId = familiar?.exerciseId ?? available[0];
    if (!exerciseId) return [];
    return [{ exerciseId, targetSets: 3, targetReps: exerciseId === 'lateral-raise' ? '12–15' : '8–12', referenceWeight: '' }];
  });
}
