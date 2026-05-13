import { useState, useEffect, useRef, useMemo } from 'react';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Exercise {
  name: string;
  sets: number;
  reps: string;
  note?: string;
}

interface Workout {
  id: string;
  label: string;
  exercises: Exercise[];
}

interface Period {
  week: number;
  phase: string;
  phaseShort: string;
  rest: number;
}

interface RoburState {
  currentWeek: number;
  completed: Record<string, string>;
}

// ── Data ──────────────────────────────────────────────────────────────────────

const PERIODIZATION: Period[] = [
  { week: 1,  phase: 'Domínio',     phaseShort: 'Dom.',   rest: 60  },
  { week: 2,  phase: 'Base',        phaseShort: 'Base',   rest: 60  },
  { week: 3,  phase: 'Base',        phaseShort: 'Base',   rest: 75  },
  { week: 4,  phase: 'Força',       phaseShort: 'Força',  rest: 90  },
  { week: 5,  phase: 'Força',       phaseShort: 'Força',  rest: 105 },
  { week: 6,  phase: 'Recuperação', phaseShort: 'Recup.', rest: 60  },
  { week: 7,  phase: 'Base',        phaseShort: 'Base',   rest: 75  },
  { week: 8,  phase: 'Base',        phaseShort: 'Base',   rest: 90  },
  { week: 9,  phase: 'Força',       phaseShort: 'Força',  rest: 105 },
  { week: 10, phase: 'Base',        phaseShort: 'Base',   rest: 90  },
  { week: 11, phase: 'Base',        phaseShort: 'Base',   rest: 105 },
  { week: 12, phase: 'Força',       phaseShort: 'Força',  rest: 120 },
];

const WORKOUTS: Workout[] = [
  {
    id: 'A', label: 'Upper',
    exercises: [
      { name: 'Supino Reto',                 sets: 3, reps: '6',    note: 'Rest-pause na última (blocos de 2)' },
      { name: 'Remada Curvada',              sets: 3, reps: '8'    },
      { name: 'Desenvolvimento c/ Halteres', sets: 2, reps: '8'    },
      { name: 'Barra Fixa',                  sets: 2, reps: 'Falha' },
      { name: 'Crucifixo + Tríceps Corda',   sets: 2, reps: '10',  note: 'Contração total' },
      { name: 'Rosca Direta Barra W',        sets: 3, reps: '10'   },
      { name: 'Rosca Scott na Máquina',      sets: 2, reps: '6'    },
    ],
  },
  {
    id: 'B', label: 'Lower',
    exercises: [
      { name: 'Agachamento Livre', sets: 4, reps: '6–8'  },
      { name: 'RDL',               sets: 2, reps: '6–8'  },
      { name: 'Búlgaro',           sets: 2, reps: '6–8'  },
      { name: 'Cadeira Extensora', sets: 2, reps: '8–10' },
      { name: 'Cadeira Flexora',   sets: 3, reps: '8'    },
      { name: 'Panturrilha em Pé', sets: 2, reps: '10'   },
    ],
  },
  {
    id: 'C', label: 'Upper+',
    exercises: [
      { name: 'Supino Inclinado c/ Barra', sets: 3, reps: '6–8'  },
      { name: 'Remada Serrote',            sets: 3, reps: '10',  note: 'Estímulo balestrin' },
      { name: 'Elevação Lateral Sentado',  sets: 2, reps: '8–10', note: 'Drop-set mecânico' },
      { name: 'Puxada na Máquina',         sets: 3, reps: '6–10' },
      { name: 'Rosca Martelo Bilateral',   sets: 2, reps: '8–10', note: 'Drop mecânico → uni' },
      { name: 'Tríceps c/ Corda',          sets: 2, reps: '6'    },
    ],
  },
  {
    id: 'D', label: 'Lower+',
    exercises: [
      { name: 'Levantamento Terra Tradicional', sets: 2, reps: '4–6'  },
      { name: 'Agachamento no Smith',           sets: 3, reps: '6–8'  },
      { name: 'Abdutora + Adutora',             sets: 2, reps: '6–10' },
      { name: 'Cadeira Flexora',                sets: 3, reps: '6–10' },
      { name: 'Stiff',                          sets: 3, reps: '10'   },
      { name: 'Panturrilha Sentado',            sets: 3, reps: '10'   },
    ],
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'robur_v1';

function loadState(): RoburState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as RoburState;
  } catch {}
  return { currentWeek: 1, completed: {} };
}

function fmtTime(s: number): string {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// ── App ───────────────────────────────────────────────────────────────────────

export default function App() {
  const [roburState, setRoburState] = useState<RoburState>(loadState);
  const [activeWorkout, setActiveWorkout] = useState('A');
  const [checked, setChecked] = useState<Set<number>>(new Set());
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerDone, setTimerDone] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { currentWeek, completed } = roburState;

  const period = useMemo(
    () => PERIODIZATION.find(p => p.week === currentWeek)!,
    [currentWeek],
  );

  const workout = useMemo(
    () => WORKOUTS.find(w => w.id === activeWorkout)!,
    [activeWorkout],
  );

  const completedKey = `${currentWeek}-${activeWorkout}`;
  const isCompleted = !!completed[completedKey];
  const isForça = period.phase === 'Força';

  function effectiveSets(sets: number) { return isForça ? 2 : sets; }
  function effectiveReps(reps: string) { return isForça ? '4' : reps; }

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(roburState));
  }, [roburState]);

  useEffect(() => {
    setChecked(new Set());
    resetTimer();
  }, [activeWorkout, currentWeek]);

  useEffect(() => {
    if (!timerRunning) return;
    intervalRef.current = setInterval(() => {
      setTimerRemaining(prev => {
        if (prev <= 1) {
          clearInterval(intervalRef.current!);
          setTimerRunning(false);
          setTimerDone(true);
          if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
          setTimeout(() => {
            setTimerDone(false);
            setTimerRemaining(period.rest);
          }, 2500);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(intervalRef.current!);
  }, [timerRunning, period.rest]);

  function resetTimer() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimerRunning(false);
    setTimerDone(false);
    setTimerRemaining(0);
  }

  function toggleTimer() {
    if (timerRunning) {
      resetTimer();
    } else {
      setTimerDone(false);
      setTimerRemaining(period.rest);
      setTimerRunning(true);
    }
  }

  function toggleCheck(idx: number) {
    setChecked(prev => {
      const next = new Set(prev);
      next.has(idx) ? next.delete(idx) : next.add(idx);
      return next;
    });
  }

  function concludeWorkout() {
    setRoburState(prev => ({
      ...prev,
      completed: { ...prev.completed, [completedKey]: new Date().toISOString() },
    }));
  }

  const timerDisplay = timerRunning || timerDone
    ? fmtTime(timerRemaining)
    : fmtTime(period.rest);

  return (
    <div className="min-h-screen flex flex-col">

      {/* Header */}
      <header className="sticky top-0 z-30 bg-s800 border-b border-s600 px-5 py-3 flex items-center justify-between">
        <div
          className="text-white leading-none tracking-wide"
          style={{ fontFamily: '"Bebas Neue", sans-serif', fontSize: '28px' }}
        >
          ROB<span className="text-brand">UR</span>
        </div>
        <div className="text-right">
          <div className="text-sm font-semibold text-white">
            Semana {currentWeek} · {period.phase}
          </div>
          <div className="text-[10px] uppercase tracking-widest text-g600 font-bold mt-0.5">
            Periodização linear
          </div>
        </div>
      </header>

      {/* Week Strip */}
      <div className="sticky top-[57px] z-20 bg-s800 border-b border-s600">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide px-4 py-2.5">
          {PERIODIZATION.map(p => {
            const weekDone = WORKOUTS.every(w => !!completed[`${p.week}-${w.id}`]);
            const isActive = p.week === currentWeek;
            return (
              <button
                key={p.week}
                onClick={() => setRoburState(prev => ({ ...prev, currentWeek: p.week }))}
                className={[
                  'flex-shrink-0 flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg border transition-all',
                  isActive
                    ? 'bg-brand/10 border-brand-dim text-brand'
                    : weekDone
                    ? 'bg-s700 border-transparent text-g600 opacity-40'
                    : 'bg-s700 border-transparent text-g400',
                ].join(' ')}
              >
                <span className="text-[11px] font-bold leading-none">
                  S{String(p.week).padStart(2, '0')}
                </span>
                <span className="text-[8px] uppercase tracking-wide leading-none opacity-80">
                  {p.phaseShort}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 pb-28 px-4 pt-4 flex flex-col gap-4 max-w-lg mx-auto w-full">

        {/* Workout Tabs */}
        <div className="flex gap-2 overflow-x-auto scrollbar-hide">
          {WORKOUTS.map(w => {
            const done = !!completed[`${currentWeek}-${w.id}`];
            const isActive = w.id === activeWorkout;
            return (
              <button
                key={w.id}
                onClick={() => setActiveWorkout(w.id)}
                className={[
                  'relative flex-shrink-0 px-5 py-2 rounded-xl border text-[11px] font-bold uppercase tracking-widest transition-all',
                  isActive
                    ? 'bg-brand border-transparent text-white shadow-[0_0_14px_rgba(220,38,38,.25)]'
                    : 'bg-s700 border-s500 text-g600',
                ].join(' ')}
              >
                {w.id} · {w.label}
                {done && !isActive && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-brand-dim text-white text-[9px] flex items-center justify-center">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Prescription Bar */}
        <div className="bg-s700 border border-s600 rounded-2xl px-4 py-3 flex items-center gap-5">
          <div>
            <div className="text-base font-bold text-white">{period.phase}</div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-g600 mt-0.5">Fase</div>
          </div>
          <div className="w-px h-6 bg-s500" />
          <div>
            <div className="text-base font-bold text-white">{fmtTime(period.rest)}</div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-g600 mt-0.5">Descanso</div>
          </div>
          <div className="w-px h-6 bg-s500" />
          <div>
            <div className="text-base font-bold text-white">+1kg / rep</div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-g600 mt-0.5">Progressão</div>
          </div>
        </div>

        {/* Timer Card */}
        <button
          onClick={toggleTimer}
          className={[
            'w-full flex items-center gap-4 rounded-2xl px-4 py-4 border transition-all active:scale-[.98]',
            timerDone
              ? 'bg-brand/10 border-brand'
              : timerRunning
              ? 'bg-s600 border-brand-dim'
              : 'bg-s800 border-brand-dim',
          ].join(' ')}
        >
          <div
            className={[
              'w-14 h-14 rounded-full border-2 flex items-center justify-center flex-shrink-0',
              timerDone
                ? 'border-brand shadow-[0_0_24px_rgba(220,38,38,.5)]'
                : 'border-brand shadow-[0_0_10px_rgba(220,38,38,.2)]',
            ].join(' ')}
          >
            <span
              className="text-white leading-none"
              style={{ fontFamily: '"Bebas Neue", sans-serif', fontSize: '26px' }}
            >
              {timerRunning || timerDone ? timerRemaining : period.rest}
            </span>
          </div>

          <div className="flex-1 text-left">
            <div className={['text-xl font-bold leading-none', timerDone ? 'text-brand' : 'text-white'].join(' ')}>
              {timerDone ? 'Pronto!' : timerDisplay}
            </div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-brand mt-1">
              {timerDone ? 'Bora! 💪' : 'Descanso'}
            </div>
            <div className="text-[10px] text-g600 mt-1">
              {timerRunning ? 'toque para parar' : timerDone ? '' : 'toque ▶ para iniciar'}
            </div>
          </div>

          <div
            className={[
              'w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-all',
              timerRunning ? 'bg-s500' : 'bg-brand shadow-[0_0_12px_rgba(220,38,38,.3)]',
            ].join(' ')}
          >
            {timerRunning ? (
              <span className="text-white text-xs font-bold">■</span>
            ) : (
              <svg width="12" height="14" viewBox="0 0 12 14" fill="white" style={{ marginLeft: 2 }}>
                <polygon points="0,0 12,7 0,14" />
              </svg>
            )}
          </div>
        </button>

        {/* Exercise List */}
        <div className="bg-s800 border border-s600 rounded-2xl overflow-hidden">
          {workout.exercises.map((ex, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 px-4 py-3.5 border-b border-s600 last:border-b-0"
            >
              <span className="text-[10px] text-g600 font-mono w-5 flex-shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium text-white">{ex.name}</div>
                {ex.note && (
                  <div className="text-[10px] text-g600 italic mt-0.5">{ex.note}</div>
                )}
              </div>
              <span className={['text-[11px] font-medium flex-shrink-0 mr-1', isForça ? 'text-brand' : 'text-g400'].join(' ')}>
                {effectiveSets(ex.sets)}×{effectiveReps(ex.reps)}
              </span>
              <button
                onClick={() => toggleCheck(idx)}
                className={[
                  'w-7 h-7 rounded-lg border flex-shrink-0 flex items-center justify-center transition-all active:scale-90',
                  checked.has(idx)
                    ? 'bg-brand border-brand text-white'
                    : 'border-s500',
                ].join(' ')}
              >
                {checked.has(idx) && <span className="text-xs text-white">✓</span>}
              </button>
            </div>
          ))}
        </div>

        {/* Note Strip */}
        <div className="bg-brand/5 border border-brand-dim rounded-xl px-4 py-2.5 text-[11px] text-g400 leading-relaxed">
          📋 20min cardio diário a vontade · Progressão: +1kg ou +1rep por semana
        </div>

      </main>

      {/* Sticky Bottom */}
      <div className="fixed bottom-0 left-0 right-0 z-30 px-4 pt-3 pb-6 bg-black/80 backdrop-blur-xl border-t border-s600">
        <div className="max-w-lg mx-auto">
          {isCompleted ? (
            <div className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-s700 border border-s600">
              <span className="text-sm font-bold uppercase tracking-widest text-g600">
                Treino {activeWorkout} Concluído
              </span>
              <span className="text-brand font-bold text-lg">✓</span>
            </div>
          ) : (
            <button
              onClick={concludeWorkout}
              className="w-full py-4 rounded-2xl bg-brand text-white text-sm font-bold uppercase tracking-widest shadow-[0_4px_20px_rgba(220,38,38,.3)] active:scale-[.98] transition-transform"
            >
              Concluir Treino {activeWorkout}
            </button>
          )}
        </div>
      </div>

    </div>
  );
}
