import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useWorkouts } from '../hooks/useWorkouts';
import { useSessionHistory } from '../hooks/useSessionHistory';
import Celebration from '../components/Celebration';
import type { SetEntry } from '../types';
import { formatNumber, formatTrainingDate, parseSets, progressionHint, sessionWorkout } from '../lib/training';

type View = 'picker' | 'logger';

export default function ActiveWorkoutPage() {
  const { workoutId, sessionId: routeSessionId } = useParams<{ workoutId: string; sessionId: string }>();
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { workouts, getExercise } = useWorkouts();
  const {
    getSession,
    startSession,
    updateSessionSets,
    completeSession,
    getLastExerciseEntry,
    getPersonalBest,
    getIncompleteSession,
    deleteSession,
  } = useSessionHistory();

  const session = routeSessionId
    ? getSession(routeSessionId)
    : currentUser && workoutId ? getIncompleteSession(currentUser.id, workoutId) : null;
  const workout = session ? sessionWorkout(session, workouts) : workouts.find((w) => w.id === workoutId);
  const sessionId = session?.id ?? null;
  const startedWorkoutRef = useRef('');
  const [view, setView] = useState<View>('picker');
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [showInstructions, setShowInstructions] = useState(false);
  const [showFinishDialog, setShowFinishDialog] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const completedExercises = new Set(session?.sets.filter((entry) => entry.sets.length > 0).map((entry) => entry.exerciseId));

  useEffect(() => {
    if (routeSessionId || session || !workout || !currentUser) return;
    const key = `${currentUser.id}:${workout.id}`;
    if (startedWorkoutRef.current === key) return;
    startedWorkoutRef.current = key;
    startSession(currentUser.id, workout.id);
  }, [routeSessionId, session, workout, currentUser, startSession]);

  const handleSelectExercise = (exerciseId: string) => {
    setActiveExerciseId(exerciseId);
    setView('logger');
  };

  const handleDone = (exerciseId: string, sets: SetEntry[]) => {
    if (!sessionId || !currentUser) return;

    const prevBest = getPersonalBest(currentUser.id, exerciseId);
    const newBest = Math.max(...sets.map((set) => set.weight), 0);
    if (!session?.isRetrospective && newBest > prevBest && newBest > 0) setShowCelebration(true);

    updateSessionSets(sessionId, exerciseId, sets);
    setView('picker');
    setActiveExerciseId(null);
  };

  const handleFinish = () => {
    if (!sessionId) return;
    completeSession(sessionId);
    navigate(`/session/${sessionId}`, { replace: true });
  };

  const handleDiscard = () => {
    if (!sessionId) return;
    deleteSession(sessionId);
    navigate('/', { replace: true });
  };

  if (!workout || !currentUser || (session && session.userId !== currentUser.id)) {
    return <div className="page-content"><p>Trénink nenalezen.</p></div>;
  }

  if (session?.completed) {
    return <div className="page-content"><p>Tento trénink už je uložený.</p><button className="btn-primary" onClick={() => navigate(`/session/${session.id}`)}>Zobrazit shrnutí</button></div>;
  }

  const totalExercises = workout.exercises.length;
  const doneCount = completedExercises.size;

  return (
    <>
      <Celebration show={showCelebration} onDone={() => setShowCelebration(false)} />

      {/* Top progress bar */}
      <div style={{ padding: '12px 16px 0', paddingTop: 'max(12px, calc(env(safe-area-inset-top) + 8px))', background: 'var(--bg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <button
            className="btn-ghost"
            style={{ padding: '4px 0', color: 'var(--text2)', fontSize: 14 }}
            onClick={() => {
              if (view === 'logger') {
                setView('picker');
                setActiveExerciseId(null);
              } else {
                setShowFinishDialog(true);
              }
            }}
          >
            {view === 'logger' ? '← Zpět' : '✕'}
          </button>
          <span style={{ fontWeight: 700, fontSize: 15 }}>{workout.name}</span>
          <span style={{ fontSize: 13, color: 'var(--text2)' }}>
            {doneCount} / {totalExercises}
          </span>
        </div>
        {session?.isRetrospective && <p className="text-muted" style={{ fontSize: 13, marginBottom: 8 }}>Zpětný zápis · {formatTrainingDate(session.date)}</p>}
        <div className="progress-bar-track">
          <div
            className="progress-bar-fill"
            style={{ width: `${totalExercises > 0 ? (doneCount / totalExercises) * 100 : 0}%` }}
          />
        </div>
      </div>

      {view === 'picker' ? (
        <ExercisePicker
          workout={workout}
          completedExercises={completedExercises}
          getExercise={getExercise}
          getLastExerciseEntry={(id) =>
            currentUser && !session?.isRetrospective ? getLastExerciseEntry(currentUser.id, id) : null
          }
          onSelect={handleSelectExercise}
        />
      ) : (
        activeExerciseId && (
          <ExerciseLogger
            key={activeExerciseId}
            exerciseId={activeExerciseId}
            workout={workout}
            isRetrospective={session?.isRetrospective ?? false}
            getExercise={getExercise}
            getLastExerciseEntry={(id) =>
              currentUser && !session?.isRetrospective ? getLastExerciseEntry(currentUser.id, id) : null
            }
            existingSets={session?.sets.find((entry) => entry.exerciseId === activeExerciseId)?.sets ?? null}
            showInstructions={showInstructions}
            onShowInstructions={() => setShowInstructions(true)}
            onHideInstructions={() => setShowInstructions(false)}
            onDone={handleDone}
          />
        )
      )}

      {/* Floating finish button */}
      {view === 'picker' && (
        <div className="fab">
          <button
            className="btn-primary"
            style={{ background: doneCount === totalExercises ? 'var(--green)' : 'var(--blue)' }}
            onClick={() => setShowFinishDialog(true)}
          >
            {session?.isRetrospective ? 'Uložit zpětný zápis' : 'Ukončit trénink'}
          </button>
        </div>
      )}

      {/* Finish dialog */}
      {showFinishDialog && (
        <div className="modal-overlay center" onClick={() => setShowFinishDialog(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginBottom: 12 }}>{session?.isRetrospective ? 'Uložit zpětný zápis?' : 'Ukončit trénink?'}</h3>
            <p className="text-muted" style={{ marginBottom: 20, fontSize: 15 }}>
              Dokončeno {doneCount} / {totalExercises} cviků.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button className="btn-secondary" onClick={() => setShowFinishDialog(false)}>
                Pokračovat
              </button>
              {doneCount > 0 && (
                <button className="btn-primary" onClick={handleFinish}>
                  Uložit trénink
                </button>
              )}
              <button
                className="btn-ghost"
                onClick={handleDiscard}
                style={{ color: 'var(--red, #ef4444)' }}
              >
                Zahodit trénink
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ─── Exercise Picker ─── */
function ExercisePicker({
  workout,
  completedExercises,
  getExercise,
  getLastExerciseEntry,
  onSelect,
}: {
  workout: ReturnType<typeof useWorkouts>['workouts'][0];
  completedExercises: Set<string>;
  getExercise: ReturnType<typeof useWorkouts>['getExercise'];
  getLastExerciseEntry: (id: string) => { sets: SetEntry[] } | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="page-content workout-picker">
      <p className="text-muted" style={{ marginBottom: 16, fontSize: 14 }}>
        Vyber cvik, který chceš udělat:
      </p>
      <div className="exercise-grid">
        {workout.exercises.map((we) => {
          const ex = getExercise(we.exerciseId);
          if (!ex) return null;
          const done = completedExercises.has(we.exerciseId);
          const last = getLastExerciseEntry(we.exerciseId);
          const lastInfo = last && last.sets.length > 0
            ? `${last.sets.length} sérií · ${formatNumber(last.sets[0].weight)} kg`
            : null;

          return (
            <div
              key={we.exerciseId}
              className="card"
              style={{
                cursor: 'pointer',
                position: 'relative',
                borderColor: done ? 'var(--green)' : 'var(--border)',
                background: done ? 'rgba(34,197,94,0.08)' : 'var(--card)',
                minHeight: 110,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
              onClick={() => onSelect(we.exerciseId)}
            >
              {done && (
                <span
                  style={{
                    position: 'absolute',
                    top: 10,
                    right: 10,
                    fontSize: 16,
                  }}
                >
                  ✅
                </span>
              )}
              <span style={{ fontSize: 28 }}>{ex.emoji}</span>
              <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3 }}>{ex.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text3)' }}>{ex.muscleGroup}</div>
              <div style={{ fontSize: 12, color: 'var(--blue)', marginTop: 2 }}>
                {we.targetSets} × {we.targetReps}
              </div>
              {lastInfo && (
                <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 1 }}>
                  Naposledy: {lastInfo}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Exercise Logger ─── */
function ExerciseLogger({
  exerciseId,
  workout,
  isRetrospective,
  getExercise,
  getLastExerciseEntry,
  existingSets,
  showInstructions,
  onShowInstructions,
  onHideInstructions,
  onDone,
}: {
  exerciseId: string;
  workout: ReturnType<typeof useWorkouts>['workouts'][0];
  isRetrospective: boolean;
  getExercise: ReturnType<typeof useWorkouts>['getExercise'];
  getLastExerciseEntry: (id: string) => { sets: SetEntry[] } | null;
  existingSets: SetEntry[] | null;
  showInstructions: boolean;
  onShowInstructions: () => void;
  onHideInstructions: () => void;
  onDone: (exerciseId: string, sets: SetEntry[]) => void;
}) {
  const workoutExercise = workout.exercises.find((we) => we.exerciseId === exerciseId);
  const exercise = getExercise(exerciseId);
  const lastEntry = getLastExerciseEntry(exerciseId);

  const defaultWeight =
    lastEntry && lastEntry.sets.length > 0 ? String(lastEntry.sets[0].weight).replace('.', ',') : '';

  const [sets, setSets] = useState<{ reps: string; weight: string }[]>(() => {
    if (existingSets) {
      return existingSets.map((s) => ({ reps: String(s.reps), weight: String(s.weight).replace('.', ',') }));
    }
    const count = workoutExercise?.targetSets ?? 3;
    return Array.from({ length: count }, (_, index) => ({
      reps: '',
      weight: lastEntry?.sets[index] ? String(lastEntry.sets[index].weight).replace('.', ',') : defaultWeight,
    }));
  });

  const [error, setError] = useState('');

  if (!exercise || !workoutExercise) return null;

  const updateSet = (idx: number, field: 'reps' | 'weight', value: string) => {
    setError('');
    setSets((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const addSet = () => {
    setSets((prev) => [...prev, { reps: '', weight: defaultWeight }]);
  };

  const handleDone = () => {
    const result = parseSets(sets);
    if (result.error) { setError(result.error); return; }
    if (result.sets) onDone(exerciseId, result.sets);
  };

  return (
    <div className="page-content">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
        <span style={{ fontSize: 32 }}>{exercise.emoji}</span>
        <div style={{ flex: 1 }}>
          <h2 style={{ fontSize: 19 }}>{exercise.name}</h2>
          <p style={{ fontSize: 13, color: 'var(--text3)' }}>{exercise.muscleGroup}</p>
        </div>
        <button
          onClick={onShowInstructions}
          style={{
            width: 36,
            height: 36,
            borderRadius: '50%',
            background: 'var(--bg3)',
            color: 'var(--text2)',
            fontSize: 18,
            flexShrink: 0,
          }}
        >
          ?
        </button>
      </div>

      {/* Info cards */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <div className="card" style={{ flex: 1, padding: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 11, color: 'var(--text3)', marginBottom: 4 }}>Cíl</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--blue)' }}>
            {workoutExercise.targetSets} série
          </div>
          <div style={{ fontSize: 12, color: 'var(--text2)' }}>{workoutExercise.targetReps} op.</div>
        </div>
      </div>

      {isRetrospective ? <p className="card" style={{ marginBottom: 20 }}>Doplň skutečně odcvičené série. Pokud si váhy nepamatuješ, můžeš místo toho zaznamenat pouze odcvičený den.</p> : <div className="card guidance-card" style={{ marginBottom: 20 }}>
        <h3>Tvůj další krok</h3>
        <p>{progressionHint(workoutExercise, lastEntry?.sets)}</p>
        <p className="text-muted">Mezi sériemi si odpočiň přibližně 2–3 minuty, případně déle podle potřeby. Nemusíš každou sérii cvičit do selhání.</p>
        {lastEntry && <div>
          <strong>Minule po sériích</strong>
          <div className="previous-sets">{lastEntry.sets.map((set, index) => <span className="chip" key={index}>{index + 1}. {set.reps}× {formatNumber(set.weight)} kg</span>)}</div>
        </div>}
      </div>}

      {/* Sets */}
      <div style={{ marginBottom: 16 }}>
        {/* Header row */}
        <div style={{ display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) minmax(0, 1fr) 40px', gap: 8, marginBottom: 8 }}>
          <div />
          <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>Opakování</div>
          <div style={{ fontSize: 12, color: 'var(--text3)', textAlign: 'center' }}>Váha (kg)</div>
          <div />
        </div>

        {sets.map((s, i) => (
          <div
            key={i}
            style={{ display: 'grid', gridTemplateColumns: '24px minmax(0, 1fr) minmax(0, 1fr) 40px', gap: 8, marginBottom: 8 }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13,
                color: 'var(--text3)',
                fontWeight: 600,
              }}
            >
              {i + 1}
            </div>
            <input
              type="text"
              className="set-input"
              aria-label={`Opakování, série ${i + 1}`}
              inputMode="numeric"
              placeholder="–"
              value={s.reps}
              onChange={(e) => updateSet(i, 'reps', e.target.value)}
              style={{ minHeight: 56 }}
            />
            <input
              type="text"
              className="set-input"
              aria-label={`Váha, série ${i + 1}`}
              inputMode="decimal"
              placeholder="–"
              value={s.weight}
              onChange={(e) => updateSet(i, 'weight', e.target.value)}
              style={{ minHeight: 56 }}
            />
            <button className="btn-ghost" aria-label={`Odebrat sérii ${i + 1}`} onClick={() => setSets((previous) => previous.filter((_, index) => index !== i))}>✕</button>
          </div>
        ))}
      </div>

      <button
        className="btn-secondary"
        onClick={addSet}
        style={{ marginBottom: 16, color: 'var(--blue)', borderColor: 'var(--blue-light)' }}
      >
        + Přidat sérii
      </button>

      <p className="text-muted" style={{ fontSize: 13, marginBottom: 12 }}>Váha může být 12,5 i 12.5. Vlastní váha = 0 kg přidané zátěže. Ukládají se jen série s vyplněnými opakováními.</p>
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="btn-primary" onClick={handleDone}>
        Uložit cvik ✓
      </button>

      {/* Instructions modal */}
      {showInstructions && (
        <div className="modal-overlay" onClick={onHideInstructions}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 30 }}>{exercise.emoji}</span>
                <div>
                  <h3>{exercise.name}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text3)' }}>{exercise.muscleGroup}</p>
                </div>
              </div>
              <button className="btn-ghost" onClick={onHideInstructions} style={{ fontSize: 20, padding: '4px 8px' }}>
                ✕
              </button>
            </div>
            <p style={{ lineHeight: 1.7, color: 'var(--text2)', fontSize: 15 }}>
              {exercise.instructions || 'U tohoto vlastního cviku zatím není popis techniky. Zvol pohyb, který znáš, nebo si nech provedení ukázat trenérem.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
