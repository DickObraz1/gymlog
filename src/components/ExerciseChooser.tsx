import { useState } from 'react';
import type { Exercise } from '../types';

interface Props {
  exercises: Exercise[];
  selectedIds: string[];
  onAdd: (exercise: Exercise) => void;
}

export default function ExerciseChooser({ exercises, selectedIds, onAdd }: Props) {
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [muscleGroup, setMuscleGroup] = useState('');
  const [error, setError] = useState('');
  const available = exercises.filter((exercise) => !selectedIds.includes(exercise.id)
    && `${exercise.name} ${exercise.muscleGroup}`.toLocaleLowerCase('cs').includes(query.toLocaleLowerCase('cs')));

  const create = () => {
    if (!name.trim()) { setError('Napiš název cviku.'); return; }
    const existing = exercises.find((exercise) => exercise.name.trim().toLocaleLowerCase('cs') === name.trim().toLocaleLowerCase('cs'));
    if (existing && selectedIds.includes(existing.id)) {
      setError('Tento cvik už v tréninku máš.'); return;
    }
    onAdd(existing ?? { id: crypto.randomUUID(), name: name.trim(), muscleGroup: muscleGroup.trim() || 'Vlastní cvik', emoji: '💪', instructions: '' });
    setName(''); setMuscleGroup(''); setCreating(false); setQuery(''); setError('');
  };

  return (
    <div className="exercise-chooser">
      <label className="field-label">
        Najít cvik
        <input type="text" placeholder="Název nebo svalová skupina" value={query} onChange={(event) => setQuery(event.target.value)} />
      </label>
      <div className="exercise-options">
        {available.map((exercise) => (
          <button type="button" className="exercise-option" key={exercise.id} onClick={() => onAdd(exercise)}>
            <span aria-hidden="true">{exercise.emoji}</span>
            <span><strong>{exercise.name}</strong><small>{exercise.muscleGroup}</small></span>
            <span aria-hidden="true">＋</span>
          </button>
        ))}
        {!available.length && <p className="text-muted">Žádný další cvik nenalezen. Můžeš si vytvořit vlastní.</p>}
      </div>
      {creating ? (
        <div className="card form-stack">
          <h3>Nový cvik</h3>
          <label className="field-label">Název cviku
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Např. Tlaky s jednoručkami" />
          </label>
          <label className="field-label">Svalová skupina (nepovinné)
            <input type="text" value={muscleGroup} onChange={(event) => setMuscleGroup(event.target.value)} maxLength={80} placeholder="Např. Prsa" />
          </label>
          {error && <p role="alert" className="form-error">{error}</p>}
          <button type="button" className="btn-primary" onClick={create}>Přidat vlastní cvik</button>
          <button type="button" className="btn-ghost" onClick={() => { setCreating(false); setError(''); }}>Zrušit</button>
        </div>
      ) : <button type="button" className="btn-secondary" onClick={() => setCreating(true)}>+ Vytvořit nový cvik</button>}
    </div>
  );
}
