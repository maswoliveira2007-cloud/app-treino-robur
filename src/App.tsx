import { useEffect, useMemo, useRef, useState } from 'react';
import { MuscleMap } from '@musclemap/react';
import type { MuscleGroup, MuscleMapValues } from '@musclemap/core';

import {
  WORKOUTS, calculateMuscleScores, canCompleteExercise, canUnlockWeek,
  getPrescription, type Exercise, type SetEntry, type Workout, type WorkoutId,
} from './domain.ts';
import {
  loadTrainingState, workoutKey,
  type ExerciseLog, type RoburState,
} from './storage.ts';
import { applyTheme, loadTheme, type Theme } from './theme.ts';
import { ProfileMenu } from './auth/ProfileMenu.tsx';
import { useAuth } from './auth/AuthProvider.tsx';
import { syncLabel } from './sync/sync-model.ts';
import { useTrainingSync } from './sync/useTrainingSync.ts';
import { LastPerformance } from './components/LastPerformance.tsx';
import type { LocalLastPerformanceSet } from './local-history.ts';
import { AdminPanel } from './admin/AdminPanel.tsx';
import { canEditTraining } from './auth/auth-model.ts';

type MainTab = 'today' | 'weeks' | 'progress';
type ProgressView = 'muscles' | 'load';
const EMPTY_SET: SetEntry = { load: null, reps: null, completed: false };
const PHASE_SUMMARY = [
  { range: '1–4', phase: 'Domínio', detail: '2 séries • 6–10 rep' },
  { range: '5–10', phase: 'Força', detail: '1 série • 4–6 rep' },
  { range: '11–12', phase: 'Recuperação', detail: '1 série • 10–12 rep' },
];
const MUSCLE_TO_MAP: Record<string, MuscleGroup> = {
  costas: 'LATS', biceps: 'BICEPS', peito: 'CHEST', triceps: 'TRICEPS',
  ombros: 'SHOULDERS_SIDE', posteriores: 'HAMSTRINGS', quadriceps: 'QUADS',
  gluteos: 'GLUTES', lombar: 'BACK_LOWER',
};
const MUSCLE_LABELS: Partial<Record<MuscleGroup, string>> = {
  CHEST: 'Peito', LATS: 'Dorsais', BICEPS: 'Bíceps', TRICEPS: 'Tríceps',
  SHOULDERS_SIDE: 'Ombros', HAMSTRINGS: 'Posteriores', QUADS: 'Quadríceps',
  GLUTES: 'Glúteos', BACK_LOWER: 'Lombar',
};

function NavIcon({ name }: { name: MainTab }) {
  if (name === 'today') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12l9-8 9 8"/><path d="M5 10v10h14V10"/></svg>;
  if (name === 'weeks') return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>;
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 19V9M10 19V5M16 19v-7M22 19V2"/></svg>;
}

function ThemeIcon({ theme }: { theme: Theme }) {
  return theme === 'light'
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.42 1.42M17.65 17.65l1.42 1.42M2 12h2M20 12h2M4.93 19.07l1.42-1.42M17.65 6.35l1.42-1.42"/></svg>
    : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 019.5 3.5a8.5 8.5 0 1011 11z"/></svg>;
}

function emptySets(count: number, saved?: ExerciseLog): SetEntry[] {
  return Array.from({ length: count }, (_, index) => saved?.sets[index] ?? { ...EMPTY_SET });
}
function getTodayWorkout(): WorkoutId | null {
  const byDay: Partial<Record<number, WorkoutId>> = { 1: 'A', 2: 'B', 4: 'C', 5: 'D' };
  return byDay[new Date().getDay()] ?? null;
}
function completedWorkoutMap(state: RoburState): Record<string, boolean> {
  return Object.fromEntries(Object.entries(state.workouts).map(([key, log]) => [key, Boolean(log.completedAt)]));
}

function AppHeader({ week, phase, theme, syncStatus, onTheme, onAdmin }: { week: number; phase: string; theme: Theme; syncStatus: string; onTheme: () => void; onAdmin: () => void }) {
  return <header className="app-header">
    <div className="brand" aria-label="ROBUR">ROB<span>UR</span></div>
    <div className="header-context"><strong>Semana {week}</strong><span>{phase}</span></div>
    <button className="icon-button theme-button" onClick={onTheme} aria-label={`Ativar modo ${theme === 'light' ? 'escuro' : 'claro'}`}><ThemeIcon theme={theme}/></button>
    <ProfileMenu syncStatus={syncStatus} onAdmin={onAdmin}/>
  </header>;
}

function BottomNav({ active, onChange }: { active: MainTab; onChange: (tab: MainTab) => void }) {
  const items: Array<[MainTab, string]> = [['today', 'Hoje'], ['weeks', 'Semanas'], ['progress', 'Evolução']];
  return <nav className="bottom-nav" aria-label="Navegação principal">{items.map(([id, label]) =>
    <button key={id} className={active === id ? 'active' : ''} onClick={() => onChange(id)} aria-current={active === id ? 'page' : undefined}>
      <NavIcon name={id}/><span>{label}</span>
    </button>,
  )}</nav>;
}

function ProgressBar({ value }: { value: number }) {
  return <div className="progress-track" aria-label={`${Math.round(value)}% concluído`}><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }}/></div>;
}

function WorkoutCard({ workout, week, state, featured, onOpen }: { key?: string; workout: Workout; week: number; state: RoburState; featured?: boolean; onOpen: () => void }) {
  const log = state.workouts[workoutKey(week, workout.id)];
  const completeExercises = workout.exercises.filter(ex => {
    const p = getPrescription(week, ex.compound);
    return canCompleteExercise(emptySets(p.sets, log?.exercises[ex.id]), p.sets);
  }).length;
  const complete = Boolean(log?.completedAt);
  return <button className={`workout-card ${featured ? 'featured' : ''} ${complete ? 'complete' : ''}`} onClick={onOpen}>
    <span className="workout-letter">{workout.id}</span>
    <span className="workout-copy"><small>{workout.day}{featured ? ' • HOJE' : ''}</small><strong>{workout.name}</strong><span>{workout.exercises.length} exercícios</span><ProgressBar value={(completeExercises / workout.exercises.length) * 100}/></span>
    <span className="workout-state">{complete ? '✓' : '›'}</span>
  </button>;
}

function Timer({ seconds, running, onToggle, onReset }: { seconds: number; running: boolean; onToggle: () => void; onReset: () => void }) {
  const display = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
  return <section className="timer-card" aria-label="Cronômetro de descanso">
    <div><span>DESCANSO</span><strong>{display}</strong><small>{running ? 'Cronômetro em andamento' : 'Pronto para a próxima série'}</small></div>
    <div className="timer-actions"><button onClick={onToggle} aria-label={running ? 'Pausar cronômetro' : 'Iniciar cronômetro'}>{running ? 'Ⅱ' : '▶'}</button><button onClick={onReset} aria-label="Reiniciar cronômetro">↺</button></div>
  </section>;
}

function ExerciseCard({ exercise, week, log, expanded, onExpand, onSetChange, onStartRest, training, onReuse, readOnly }: {
  key?: string; exercise: Exercise; week: number; log?: ExerciseLog; expanded: boolean;
  onExpand: () => void; onSetChange: (index: number, next: SetEntry) => void;
  onStartRest: (seconds: number) => void; training: RoburState; onReuse: (sets: LocalLastPerformanceSet[]) => void; readOnly: boolean;
}) {
  const p = getPrescription(week, exercise.compound);
  const sets = emptySets(p.sets, log);
  const complete = canCompleteExercise(sets, p.sets);
  return <article className={`exercise-card ${expanded ? 'expanded' : ''} ${complete ? 'complete' : ''}`}>
    <button className="exercise-summary" onClick={onExpand} aria-expanded={expanded}>
      <span className="exercise-number">{complete ? '✓' : String(WORKOUTS.flatMap(w => w.exercises).findIndex(e => e.id === exercise.id) + 1).padStart(2, '0')}</span>
      <span><strong>{exercise.name}</strong><small>{sets.filter(set => set.completed).length}/{p.sets} séries • {p.reps} rep</small></span>
      <span className="chevron">{expanded ? '⌃' : '›'}</span>
    </button>
    {expanded && <div className="exercise-detail">
      <figure className="exercise-gif"><img src={exercise.gifUrl} alt={`Demonstração animada de ${exercise.name}`} loading="lazy"/><figcaption>GIF demonstrativo • fonte: {exercise.gifSource}</figcaption></figure>
      <div className="execution-guide"><strong>Como executar</strong><ol>{exercise.instructions.map(line => <li key={line}>{line}</li>)}</ol></div>
      {exercise.supersetWith && <div className="superset-note">Bi-set relacionado. Registre as séries separadamente.</div>}
      {!readOnly && <LastPerformance training={training} exerciseId={exercise.id} week={week} prescription={p} compound={exercise.compound} onReuse={onReuse}/>}
      <div className="set-table">
        <div className="set-heading"><span>Série</span><span>Carga</span><span>Repetições</span><span>Status</span></div>
        {sets.map((set, index) => {
          const valid = set.load !== null && set.load >= 0 && set.load <= 999.5 && set.reps !== null && set.reps >= 1 && set.reps <= 100;
          return <div className="set-row" key={index}>
            <strong>{index + 1}</strong>
            <label><span className="sr-only">Carga da série {index + 1}</span><input disabled={readOnly} inputMode="decimal" type="number" min="0" max="999.5" step="0.5" value={set.load ?? ''} placeholder="kg" onChange={e => onSetChange(index, { ...set, load: e.target.value === '' ? null : Number(e.target.value), completed: false })}/></label>
            <label><span className="sr-only">Repetições da série {index + 1}</span><input disabled={readOnly} inputMode="numeric" type="number" min="1" max="100" value={set.reps ?? ''} placeholder="rep" onChange={e => onSetChange(index, { ...set, reps: e.target.value === '' ? null : Number(e.target.value), completed: false })}/></label>
            <button className={`set-check ${set.completed ? 'checked' : ''}`} disabled={readOnly || !valid} onClick={() => { onSetChange(index, { ...set, completed: !set.completed }); if (!set.completed) onStartRest(p.rest); }} aria-label={`${set.completed ? 'Desmarcar' : 'Concluir'} série ${index + 1}`}>{set.completed ? '✓' : ''}</button>
          </div>;
        })}
      </div>
    </div>}
  </article>;
}

function LoadChart({ values }: { values: Array<{ week: number; load: number }> }) {
  if (!values.length) return <div className="empty-chart"><strong>Sem dados ainda</strong><span>Conclua uma série para iniciar a curva de carga.</span></div>;
  const max = Math.max(...values.map(value => value.load), 1);
  const x = (index: number) => 24 + (index * 272) / Math.max(values.length - 1, 1);
  const y = (load: number) => 176 - (load / max) * 136;
  const points = values.map((value, index) => `${x(index)},${y(value.load)}`).join(' ');
  return <svg className="load-chart" viewBox="0 0 320 210" role="img" aria-label="Evolução de carga por semana">
    {[40, 85, 130, 175].map(line => <line key={line} x1="24" x2="296" y1={line} y2={line}/>)}<polyline points={points}/>
    {values.map((value, index) => <g key={`${value.week}-${index}`}><circle cx={x(index)} cy={y(value.load)} r="5"/><text x={x(index)} y="202">S{value.week}</text></g>)}
  </svg>;
}

export default function App() {
  const { profile } = useAuth();
  const userId = profile!.id;
  const [training, setTraining] = useState<RoburState>(() => loadTrainingState(userId));
  const trainingSync = useTrainingSync({ userId, training, setTraining });
  const readOnly = !canEditTraining(profile!.role);
  const [theme, setTheme] = useState<Theme>(loadTheme);
  const [tab, setTab] = useState<MainTab>('today');
  const [openWorkout, setOpenWorkout] = useState<WorkoutId | null>(null);
  const [expandedExercise, setExpandedExercise] = useState<string | null>(null);
  const [progressView, setProgressView] = useState<ProgressView>('muscles');
  const [selectedExercise, setSelectedExercise] = useState(WORKOUTS[0].exercises[0].id);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [timer, setTimer] = useState({ seconds: 120, running: false });
  const [adminOpen, setAdminOpen] = useState(false);
  const deadlineRef = useRef<number | null>(null);
  const completed = useMemo(() => completedWorkoutMap(training), [training]);
  const currentPhase = getPrescription(training.currentWeek, true).phase;
  const todayWorkoutId = getTodayWorkout();

  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' }); }, [openWorkout, tab]);
  useEffect(() => {
    if (!timer.running || !deadlineRef.current) return;
    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current! - Date.now()) / 1000));
      setTimer(current => ({ ...current, seconds: remaining, running: remaining > 0 }));
      if (!remaining && navigator.vibrate) navigator.vibrate([160, 80, 160]);
    }, 250);
    return () => window.clearInterval(id);
  }, [timer.running]);

  function navigate(next: MainTab) { setTab(next); setOpenWorkout(null); setExpandedExercise(null); }
  function startRest(seconds: number) { deadlineRef.current = Date.now() + seconds * 1000; setTimer({ seconds, running: true }); }
  function toggleTimer() { if (timer.running) { deadlineRef.current = null; setTimer(current => ({ ...current, running: false })); } else { deadlineRef.current = Date.now() + timer.seconds * 1000; setTimer(current => ({ ...current, running: true })); } }
  function resetTimer(seconds = 120) { deadlineRef.current = null; setTimer({ seconds, running: false }); }
  function updateSet(workout: Workout, exercise: Exercise, index: number, entry: SetEntry) {
    if (readOnly) return;
    const key = workoutKey(training.currentWeek, workout.id); const count = getPrescription(training.currentWeek, exercise.compound).sets;
    trainingSync.enqueueStateChange(previous => {
      const now = new Date().toISOString();
      const workoutLog = previous.workouts[key] ?? { id: crypto.randomUUID(), updatedAt: now, exercises: {} };
      const sets = emptySets(count, workoutLog.exercises[exercise.id]);
      sets[index] = { ...entry, id: entry.id ?? crypto.randomUUID(), updatedAt: now };
      return { ...previous, updatedAt: now, workouts: { ...previous.workouts, [key]: { ...workoutLog, updatedAt: now, completedAt: undefined, exercises: { ...workoutLog.exercises, [exercise.id]: { sets } } } } };
    });
  }
  function workoutIsReady(workout: Workout) { const log = training.workouts[workoutKey(training.currentWeek, workout.id)]; return workout.exercises.every(exercise => { const count = getPrescription(training.currentWeek, exercise.compound).sets; return canCompleteExercise(emptySets(count, log?.exercises[exercise.id]), count); }); }
  function reuseSets(workout: Workout, exercise: Exercise, previousSets: LocalLastPerformanceSet[]) {
    if (readOnly) return;
    const key = workoutKey(training.currentWeek, workout.id);
    const count = getPrescription(training.currentWeek, exercise.compound).sets;
    trainingSync.enqueueStateChange(previous => {
      const now = new Date().toISOString();
      const workoutLog = previous.workouts[key] ?? { id: crypto.randomUUID(), updatedAt: now, exercises: {} };
      const sets = Array.from({ length: count }, (_, index): SetEntry => ({
        id: crypto.randomUUID(), load: previousSets[index]?.load ?? null, reps: previousSets[index]?.reps ?? null,
        completed: false, updatedAt: now,
      }));
      return { ...previous, updatedAt: now, workouts: { ...previous.workouts, [key]: { ...workoutLog, updatedAt: now, completedAt: undefined, exercises: { ...workoutLog.exercises, [exercise.id]: { sets } } } } };
    });
  }
  function concludeWorkout(workout: Workout) {
    if (readOnly || !workoutIsReady(workout)) return;
    const key = workoutKey(training.currentWeek, workout.id);
    trainingSync.enqueueStateChange(previous => {
      const now = new Date().toISOString();
      return { ...previous, updatedAt: now, workouts: { ...previous.workouts, [key]: { ...previous.workouts[key], completedAt: now, updatedAt: now } } };
    });
    setOpenWorkout(null);
  }

  const muscleValues = useMemo<MuscleMapValues>(() => {
    const entries = WORKOUTS.flatMap(workout => workout.exercises.map(exercise => { const log = training.workouts[workoutKey(training.currentWeek, workout.id)]?.exercises[exercise.id]; return { primary: exercise.primary, secondary: exercise.secondary, completedSets: log?.sets.filter(set => set.completed).length ?? 0 }; }));
    const scores = calculateMuscleScores(entries);
    return Object.fromEntries(Object.entries(scores).map(([muscle, score]) => [MUSCLE_TO_MAP[muscle], { score }]));
  }, [training]);
  const loadHistory = useMemo(() => Array.from({ length: 12 }, (_, index) => index + 1).flatMap(week => {
    for (const workout of WORKOUTS) { const exercise = workout.exercises.find(item => item.id === selectedExercise); if (!exercise) continue; const sets = training.workouts[workoutKey(week, workout.id)]?.exercises[exercise.id]?.sets ?? []; const loads = sets.filter(set => set.completed && set.load !== null).map(set => set.load as number); if (loads.length) return [{ week, load: Math.max(...loads) }]; } return [];
  }), [selectedExercise, training]);

  const activeWorkout = openWorkout ? WORKOUTS.find(workout => workout.id === openWorkout)! : null;
  const activeLog = activeWorkout ? training.workouts[workoutKey(training.currentWeek, activeWorkout.id)] : undefined;
  const activeReady = activeWorkout ? workoutIsReady(activeWorkout) : false;
  const workoutDoneCount = (week: number) => WORKOUTS.filter(workout => completed[workoutKey(week, workout.id)]).length;
  const muscleRanking = (Object.entries(muscleValues) as Array<[MuscleGroup, { score: number } | undefined]>)
    .sort((a, b) => (b[1]?.score ?? 0) - (a[1]?.score ?? 0))
    .slice(0, 5);

  return <div className="app-shell">
    <AppHeader week={training.currentWeek} phase={currentPhase} theme={theme} syncStatus={syncLabel(trainingSync.status)} onAdmin={() => setAdminOpen(true)} onTheme={() => setTheme(current => current === 'light' ? 'dark' : 'light')}/>
    <main className="app-main">
      {activeWorkout ? <section className="screen workout-screen">
        <button className="back-button" onClick={() => { setOpenWorkout(null); setExpandedExercise(null); }}>‹ <span>Hoje</span></button>
        <div className="screen-heading"><div><small>{activeWorkout.day} • TREINO {activeWorkout.id}</small><h1>{activeWorkout.name}</h1></div><span className="phase-pill">{currentPhase}</span></div>
        <div className="prescription-row"><span><strong>{getPrescription(training.currentWeek, true).reps}</strong> rep</span><span><strong>{getPrescription(training.currentWeek, true).rir}</strong> RIR</span><span><strong>{getPrescription(training.currentWeek, true).sets}</strong> série{getPrescription(training.currentWeek, true).sets > 1 ? 's' : ''}</span></div>
        <Timer seconds={timer.seconds} running={timer.running} onToggle={toggleTimer} onReset={() => resetTimer(getPrescription(training.currentWeek, true).rest)}/>
        <div className="section-title"><h2>Exercícios</h2><span>{activeWorkout.exercises.filter(ex => { const p = getPrescription(training.currentWeek, ex.compound); return canCompleteExercise(emptySets(p.sets, activeLog?.exercises[ex.id]), p.sets); }).length}/{activeWorkout.exercises.length}</span></div>
        <div className="exercise-list">{activeWorkout.exercises.map(exercise => <ExerciseCard key={exercise.id} exercise={exercise} week={training.currentWeek} log={activeLog?.exercises[exercise.id]} expanded={expandedExercise === exercise.id} onExpand={() => setExpandedExercise(current => current === exercise.id ? null : exercise.id)} onSetChange={(index, entry) => updateSet(activeWorkout, exercise, index, entry)} onStartRest={startRest} training={training} onReuse={sets => reuseSets(activeWorkout, exercise, sets)} readOnly={readOnly}/>)}</div>
        <button className="primary-button" disabled={readOnly || !activeReady || Boolean(activeLog?.completedAt)} onClick={() => concludeWorkout(activeWorkout)}>{readOnly ? 'Visualização • sem alterações' : activeLog?.completedAt ? 'Treino concluído ✓' : activeReady ? `Concluir treino ${activeWorkout.id}` : 'Concluir treino • faltam exercícios'}</button>
      </section> : tab === 'today' ? <section className="screen">
        <div className="eyebrow">ROBUR • CICLO LONGO</div><h1>Treino de hoje</h1><p className="lead">Semana {training.currentWeek} de 12 • {currentPhase}</p>
        <div className="phase-chips"><span>{getPrescription(training.currentWeek, true).reps} REP</span><span>{getPrescription(training.currentWeek, true).rir} RIR</span><span>{getPrescription(training.currentWeek, true).rest}s</span></div>
        {todayWorkoutId ? <WorkoutCard featured workout={WORKOUTS.find(workout => workout.id === todayWorkoutId)!} week={training.currentWeek} state={training} onOpen={() => setOpenWorkout(todayWorkoutId)}/> : <div className="rest-card"><small>HOJE</small><strong>Dia de recuperação</strong><span>Mobilidade, sono e alimentação também fazem parte do ciclo.</span></div>}
        <div className="section-title"><h2>{todayWorkoutId ? 'Outros treinos' : 'Treinos da semana'}</h2><span>{workoutDoneCount(training.currentWeek)}/4</span></div>
        <div className="workout-list">{WORKOUTS.filter(workout => workout.id !== todayWorkoutId).map(workout => <WorkoutCard key={workout.id} workout={workout} week={training.currentWeek} state={training} onOpen={() => setOpenWorkout(workout.id)}/>)}</div>
      </section> : tab === 'weeks' ? <section className="screen">
        <div className="eyebrow">PERIODIZAÇÃO</div><h1>Seu ciclo</h1><p className="lead">A próxima semana libera após A, B, C e D.</p>
        <div className="cycle-card"><small>SEMANA {training.currentWeek} DE 12</small><strong>{currentPhase}</strong><span>{workoutDoneCount(training.currentWeek)} de 4 treinos</span><ProgressBar value={(workoutDoneCount(training.currentWeek) / 4) * 100}/></div>
        <h2 className="standalone-title">Periodização</h2><div className="phase-list">{PHASE_SUMMARY.map(item => <div className={item.phase === currentPhase ? 'active' : ''} key={item.phase}><span>{item.range}</span><strong>{item.phase}</strong><small>{item.detail}</small></div>)}</div>
        <h2 className="standalone-title">Semanas</h2><div className="week-grid">{Array.from({ length: 12 }, (_, i) => i + 1).map(week => { const unlocked = readOnly || canUnlockWeek(week, completed); const done = WORKOUTS.every(workout => completed[workoutKey(week, workout.id)]); return <button key={week} disabled={!unlocked} className={`${week === training.currentWeek ? 'current' : ''} ${done ? 'done' : ''}`} onClick={() => readOnly ? setTraining(previous => ({ ...previous, currentWeek: week })) : trainingSync.enqueueStateChange(previous => ({ ...previous, currentWeek: week, updatedAt: new Date().toISOString() }))}><span>S{week}</span><small>{done ? '4/4' : readOnly ? 'Visualizar' : unlocked ? `${workoutDoneCount(week)}/4` : 'Bloqueada'}</small></button>; })}</div>
      </section> : <section className="screen">
        <div className="eyebrow">DADOS DA SEMANA {training.currentWeek}</div><h1>Evolução</h1><p className="lead">Volume efetivo e progressão por exercício.</p>
        <div className="segmented"><button className={progressView === 'muscles' ? 'active' : ''} onClick={() => setProgressView('muscles')}>Mapa muscular</button><button className={progressView === 'load' ? 'active' : ''} onClick={() => setProgressView('load')}>Carga</button></div>
        {progressView === 'muscles' ? <><div className="muscle-card"><MuscleMap values={muscleValues} view="BOTH" sex="MALE" monochromeColor="#EF463B" monochromeBaseColor={theme === 'light' ? '#D9D9D5' : '#34343A'} glow={theme === 'dark'} showLegend figureWidth={138} legendMinLabel="Menos" legendMaxLabel="Mais" labels={MUSCLE_LABELS} tooltipFields={['group', 'score', 'sets']} onSelectMuscle={({ group }) => setSelectedMuscle(group)}/></div>
          {selectedMuscle && <div className="muscle-selection"><small>MÚSCULO SELECIONADO</small><strong>{MUSCLE_LABELS[selectedMuscle] ?? selectedMuscle}</strong><span>Toque nas regiões do corpo para comparar o estímulo.</span></div>}
          <h2 className="standalone-title">Mais trabalhados</h2><div className="muscle-ranking">{muscleRanking.map(([muscle, value]) => <div key={muscle}><span>{MUSCLE_LABELS[muscle] ?? muscle}</span><ProgressBar value={value?.score ?? 0}/><strong>{Math.round(value?.score ?? 0)}</strong></div>)}</div>
        </> : <><label className="exercise-select"><span>Exercício</span><select value={selectedExercise} onChange={event => setSelectedExercise(event.target.value)}>{WORKOUTS.flatMap(workout => workout.exercises).map(exercise => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}</select></label>
          <div className="chart-card"><div><small>MELHOR CARGA REGISTRADA</small><strong>{loadHistory.length ? `${Math.max(...loadHistory.map(value => value.load))} kg` : '—'}</strong></div><LoadChart values={loadHistory}/></div>
          <div className="history-list">{loadHistory.map(value => <div key={value.week}><span>Semana {value.week}</span><strong>{value.load} kg</strong></div>)}</div>
        </>}
      </section>}
    </main>
    {!activeWorkout && <BottomNav active={tab} onChange={navigate}/>}
    {adminOpen && profile?.role === 'admin' && <AdminPanel onClose={() => setAdminOpen(false)}/>}
  </div>;
}
