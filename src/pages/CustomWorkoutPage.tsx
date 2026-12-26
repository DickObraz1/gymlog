import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ExerciseChooser from '../components/ExerciseChooser';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useSessionHistory } from '../hooks/useSessionHistory';
import { useWorkouts } from '../hooks/useWorkouts';
import { formatTrainingDate, isValidTrainingDate, localDate, suggestExercises } from '../lib/training';
import type { Exercise, WorkoutExercise } from '../types';

export default function CustomWorkoutPage() {
  const navigate = useNavigate();
  const { currentUser } = useCurrentUser();
  const { exercises, saveExercise } = useWorkouts();
  const { sessions, startSession } = useSessionHistory();
  const [name, setName] = useState('Vlastní trénink');
  const [date, setDate] = useState(() => localDate());
  const [selected, setSelected] = useState<WorkoutExercise[]>([]);
  const [attendanceOnly, setAttendanceOnly] = useState(false);
  const [error, setError] = useState('');
  const [suggested, setSuggested] = useState(false);
  const submitting = useRef(false);
  const today = localDate();
  const isRetrospective = isValidTrainingDate(date, today) && date < today;
  const dateLabel = isValidTrainingDate(date, today) ? formatTrainingDate(date) : '';
  if (!currentUser) return null;

  const add = (exercise: Exercise) => {
    if (!exercises.some((item) => item.id === exercise.id)) saveExercise(exercise);
    setSelected((previous) => previous.some((item) => item.exerciseId === exercise.id) ? previous :
      [...previous, { exerciseId: exercise.id, targetSets: 3, targetReps: '8–12', referenceWeight: '' }]);
    setError('');
  };

  const suggest = () => {
    const proposal = suggestExercises(exercises, sessions, currentUser.id);
    setSelected((previous) => [...previous, ...proposal.filter((item) => !previous.some((entry) => entry.exerciseId === item.exerciseId))]);
    setSuggested(true);
    setError(proposal.length ? '' : 'V katalogu chybí cviky pro návrh. Přidej si vlastní níže.');
  };

  const start = () => {
    if (submitting.current) return;
    if (!isValidTrainingDate(date)) { setError('Vyber platné datum, nejpozději dnešní.'); return; }
    if (!attendanceOnly && !selected.length) { setError('Vyber alespoň jeden cvik nebo si nech cviky navrhnout.'); return; }
    const customWorkout = { id: `custom-${crypto.randomUUID()}`, name: name.trim() || 'Vlastní trénink', exercises: attendanceOnly ? [] : selected };
    submitting.current = true;
    const session = startSession(currentUser.id, customWorkout.id, { customWorkout, attendanceOnly, date });
    navigate(attendanceOnly ? `/session/${session.id}` : `/workout/custom/${session.id}`, { replace: true });
  };

  return (
    <div className="page-content custom-workout-page">
      <button className="btn-ghost" onClick={() => navigate('/')}>← Domů</button>
      <h1>Zapsat trénink</h1>
      <p className="text-muted">Dnes i zpětně. Vlastní cviky nebo jen záznam, že jsi cvičil.</p>
      <label className="field-label">Datum cvičení
        <input type="date" value={date} min="0001-01-01" max={today} required
          onChange={(event) => { setDate(event.target.value); setError(''); }} />
      </label>
      <div className="date-shortcuts">
        <button className="btn-secondary" onClick={() => { setDate(localDate()); setError(''); }}>Dnes</button>
        <button className="btn-secondary" onClick={() => {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          setDate(localDate(yesterday)); setError('');
        }}>Včera</button>
      </div>
      <div className="choice-tabs" aria-label="Způsob zápisu">
        <button aria-pressed={!attendanceOnly} onClick={() => setAttendanceOnly(false)}>Zapsat cviky</button>
        <button aria-pressed={attendanceOnly} onClick={() => setAttendanceOnly(true)}>Jen zaznamenat den</button>
      </div>
      <label className="field-label">Název tréninku
        <input type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Např. Prsa a záda" />
      </label>

      {attendanceOnly ? (
        <div className="card guidance-card">
          <h2>{dateLabel ? `${dateLabel} · odcvičeno ✓` : 'Záznam odcvičeného dne'}</h2>
          <p>Uloží se vybrané datum a název. Den uvidíš v historii a přehledu pravidelnosti, bez vymyšlených vah nebo sérií.</p>
        </div>
      ) : (
        <>
          {isRetrospective ? <div className="card guidance-card"><h2>Zpětný zápis · {dateLabel}</h2><p>Vyber cviky, které jsi odcvičil. Doplň jen série a váhy, které si pamatuješ. Pro samotný den zvol „Jen zaznamenat den“.</p></div> : <div className="card guidance-card">
            <h2>Pomoc s výběrem</h2>
            <p>Návrh pro celé tělo: nohy, tlak, tah, zadní strana stehen a ramena. Pokud už některé cviky znáš z historie, dostanou přednost.</p>
            <button className="btn-secondary" onClick={suggest}>✨ Navrhnout cviky</button>
            {suggested && <p role="status">Návrh je přidaný. Cviky můžeš odebrat a cíle upravit. Zvol jen pohyby, které zvládáš; při únavě uber.</p>}
          </div>}
          <section aria-label="Vybrané cviky" className="form-stack">
            <h2>Tvůj trénink · {selected.length} cviků</h2>
            {!selected.length && <p className="text-muted">{isRetrospective ? 'Vyber odcvičené cviky z nabídky níže.' : 'Použij návrh nebo vyber cviky z nabídky níže.'}</p>}
            {selected.map((item, index) => {
              const exercise = exercises.find((entry) => entry.id === item.exerciseId);
              return (
                <div className="card selected-exercise" key={item.exerciseId}>
                  <div className="selected-exercise-heading">
                    <strong>{index + 1}. {exercise?.emoji} {exercise?.name ?? item.exerciseId}</strong>
                    <button className="btn-ghost" aria-label={`Odebrat ${exercise?.name}`} onClick={() => setSelected((previous) => previous.filter((entry) => entry.exerciseId !== item.exerciseId))}>✕</button>
                  </div>
                  <div className="target-fields">
                    <label className="field-label">Série
                      <select value={item.targetSets} onChange={(event) => setSelected((previous) => previous.map((entry) => entry.exerciseId === item.exerciseId ? { ...entry, targetSets: Number(event.target.value) } : entry))}>
                        {[1, 2, 3, 4, 5, 6].map((count) => <option key={count} value={count}>{count}</option>)}
                      </select>
                    </label>
                    <label className="field-label">Opakování
                      <select value={item.targetReps} onChange={(event) => setSelected((previous) => previous.map((entry) => entry.exerciseId === item.exerciseId ? { ...entry, targetReps: event.target.value } : entry))}>
                        {['5–8', '8–12', '12–15', '15–20'].map((range) => <option key={range}>{range}</option>)}
                      </select>
                    </label>
                  </div>
                </div>
              );
            })}
          </section>
          <details className="card" open={selected.length === 0 || undefined}>
            <summary>Přidat cvik z nabídky nebo vlastní</summary>
            <ExerciseChooser exercises={exercises} selectedIds={selected.map((item) => item.exerciseId)} onAdd={add} />
          </details>
        </>
      )}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="btn-primary" onClick={start}>{attendanceOnly ? 'Uložit odcvičený den' : isRetrospective ? 'Doplnit série a váhy' : 'Začít zapisovat trénink'}</button>
    </div>
  );
}
