import { useNavigate } from 'react-router-dom';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { useWorkouts } from '../hooks/useWorkouts';
import { useSessionHistory } from '../hooks/useSessionHistory';
import { localDate } from '../lib/training';

export default function HomePage() {
  const { currentUser } = useCurrentUser();
  const { workouts } = useWorkouts();
  const { sessions, getLastSessionForWorkout } = useSessionHistory();
  const navigate = useNavigate();
  const today = new Date();
  const weekStart = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (today.getDay() + 6) % 7);
  const weekDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index);
    return { date: localDate(date), label: date.toLocaleDateString('cs-CZ', { weekday: 'short' }) };
  });
  const trainedDays = new Set(sessions.filter((session) => session.userId === currentUser?.id && session.completed).map((session) => session.date));
  const daysThisWeek = weekDays.filter((day) => trainedDays.has(day.date)).length;
  const customDrafts = sessions.filter((session) => session.userId === currentUser?.id && !session.completed && session.customWorkout);

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date();
    const diff = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (diff === 0) return 'Dnes';
    if (diff === 1) return 'Včera';
    if (diff < 7) return `Před ${diff} dny`;
    return d.toLocaleDateString('cs-CZ', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="page-content" style={{ paddingTop: 'max(24px, calc(env(safe-area-inset-top) + 16px))' }}>
      <div style={{ marginBottom: 28 }}>
        <h1>Ahoj, {currentUser?.name}! 👋</h1>
        <p className="text-muted" style={{ marginTop: 6 }}>Připraven na trénink?</p>
      </div>

      <div className="card weekly-card">
        <div className="selected-exercise-heading"><h2>Tento týden</h2><strong>{daysThisWeek} {daysThisWeek === 1 ? 'den' : daysThisWeek >= 2 && daysThisWeek <= 4 ? 'dny' : 'dní'}</strong></div>
        <div className="week-days">{weekDays.map((day) => <div key={day.date} className={trainedDays.has(day.date) ? 'trained' : ''} aria-label={`${day.label}: ${trainedDays.has(day.date) ? 'odcvičeno' : 'bez záznamu'}`}><span>{day.label}</span><strong>{trainedDays.has(day.date) ? '✓' : '·'}</strong></div>)}</div>
        <p className="text-muted">Pravidelnost se počítá. Volné dny patří k regeneraci.</p>
      </div>

      <button className="btn-primary" style={{ marginBottom: 10 }} onClick={() => navigate('/workout/new')}>+ Vlastní trénink / dnes jsem cvičil</button>
      <p className="text-muted" style={{ fontSize: 13, marginBottom: 20 }}>Vyber vlastní cviky, nech si je navrhnout nebo jen zaznamenej dnešní cvičení.</p>

      {customDrafts.map((session) => <button key={session.id} className="btn-secondary" style={{ marginBottom: 12, textAlign: 'left' }} onClick={() => navigate(`/workout/custom/${session.id}`)}>Pokračovat: {session.customWorkout?.name}<small style={{ display: 'block', marginTop: 4 }}>{new Date(`${session.date}T12:00:00`).toLocaleDateString('cs-CZ')} · {session.sets.length} uložených cviků</small></button>)}

      <details className="card guidance-card" style={{ marginBottom: 24 }}>
        <summary>Jak postupně budovat svaly</summary>
        <p>Procvičuj hlavní svalové skupiny alespoň dvakrát týdně a zátěž přidávej postupně podle toho, jak se zotavuješ.</p>
        <p>U cviku sleduj rozsah opakování. Nejdřív se zlepšuj se stejnou vahou; až zvládáš horní hranici ve všech sériích čistě, zvaž malé zvýšení váhy.</p>
        <p>Návrh cviků je výchozí bod, který si můžeš upravit. Výsledky ovlivňuje i spánek, jídlo a pravidelnost.</p>
        <a href="https://acsm.org/resistance-training-guidelines-update-2026/" target="_blank" rel="noreferrer">Zásady podle ACSM ↗</a>
      </details>

      <h3 style={{ marginBottom: 14, color: 'var(--text2)', fontWeight: 500, fontSize: 14, textTransform: 'uppercase', letterSpacing: 1 }}>
        Přednastavené tréninky
      </h3>

      {workouts.map((workout) => {
        const lastSession = currentUser
          ? getLastSessionForWorkout(currentUser.id, workout.id)
          : null;
        const exerciseCount = workout.exercises.length;

        return (
          <div
            key={workout.id}
            className="card"
            style={{ cursor: 'pointer', marginBottom: 12 }}
            onClick={() => navigate(`/workout/${workout.id}`)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h2 style={{ fontSize: 22, marginBottom: 6 }}>{workout.name}</h2>
                <p className="text-muted" style={{ fontSize: 14 }}>
                  {exerciseCount} cviků
                </p>
              </div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: 'var(--blue-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--blue)',
                  fontSize: 20,
                  flexShrink: 0,
                }}
              >
                →
              </div>
            </div>

            {lastSession && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <p style={{ fontSize: 13, color: 'var(--text3)' }}>
                  Naposledy: <span style={{ color: 'var(--text2)' }}>{formatDate(lastSession.date)}</span>
                </p>
              </div>
            )}
            {!lastSession && (
              <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <p style={{ fontSize: 13, color: 'var(--text3)' }}>Zatím neodcvičeno</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
