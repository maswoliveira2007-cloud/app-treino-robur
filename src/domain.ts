export type WorkoutId = 'A' | 'B' | 'C' | 'D';
export type Phase = 'Domínio' | 'Força' | 'Recuperação';
export type Muscle = 'costas' | 'biceps' | 'peito' | 'triceps' | 'ombros' | 'posteriores' | 'quadriceps' | 'gluteos' | 'lombar';

export interface Exercise {
  id: string;
  name: string;
  compound: boolean;
  primary: Muscle[];
  secondary: Muscle[];
  instructions: string[];
  gifUrl: string;
  gifSource: string;
  supersetWith?: string;
}

export interface Workout {
  id: WorkoutId;
  name: string;
  shortName: string;
  day: string;
  exercises: Exercise[];
}

export interface SetEntry {
  id?: string;
  load: number | null;
  reps: number | null;
  completed: boolean;
  updatedAt?: string;
}

export interface Prescription {
  phase: Phase;
  sets: number;
  reps: string;
  rir: string;
  rest: number;
}

const guide = (movement: string) => [
  `Ajuste a posição e estabilize o tronco antes de iniciar ${movement}.`,
  'Execute a fase concêntrica com intenção e retorne de forma controlada.',
  'Respire sem perder a posição e interrompa se houver dor articular.',
];

const GIF_ROOT = 'https://fitnessprogramer.com/wp-content/uploads';
const GIF_BY_EXERCISE: Record<string, string> = {
  'barra-fixa': '2021/02/Pull-up.gif',
  'puxada-pronada': '2021/02/Lat-Pulldown.gif',
  'puxada-supinada': '2021/04/Reverse-Lat-Pulldown.gif',
  pulldown: '2021/05/Cable-Straight-Arm-Pulldown.gif',
  'cadeira-flexora-a': '2021/08/Seated-Leg-Curl.gif',
  stiff: '2022/01/Stiff-Leg-Deadlift.gif',
  'flexao-nordica': '2021/06/Nordic-Hamstring-Curl.gif',
  'supino-inclinado': '2021/02/Incline-Barbell-Bench-Press.gif',
  'supino-reto-maquina': '2021/02/Chest-Press-Machine.gif',
  'crucifixo-maquina': '2021/02/Pec-Deck-Fly.gif',
  'triceps-corda': '2021/06/Rope-Pushdown.gif',
  'elevacao-lateral': '2021/02/Dumbbell-Lateral-Raise.gif',
  'posterior-ombro': '2021/02/Rear-Delt-Machine-Flys.gif',
  'cadeira-flexora-c': '2021/08/Seated-Leg-Curl.gif',
  'levantamento-terra': '2021/02/Barbell-Deadlift.gif',
  'cadeira-extensora': '2021/02/LEG-EXTENSION.gif',
  'agachamento-frontal': '2021/06/front-squat.gif',
  'remada-curvada-step': '2021/02/Barbell-Bent-Over-Row.gif',
  'encolhimento-barra': '2021/02/Barbell-Shrug.gif',
  'remada-baixa': '2021/02/Seated-Cable-Row.gif',
  'rosca-scott': '2021/04/Lever-Preacher-Curl.gif',
  'rosca-direta-w': '2022/02/Cable-Reverse-Grip-EZ-bar-Biceps-Curl.gif',
};

const exercise = (
  id: string,
  name: string,
  compound: boolean,
  primary: Muscle[],
  secondary: Muscle[],
  supersetWith?: string,
): Exercise => ({
  id,
  name,
  compound,
  primary,
  secondary,
  instructions: guide(`o exercício ${name}`),
  gifUrl: `${GIF_ROOT}/${GIF_BY_EXERCISE[id]}`,
  gifSource: 'Fitness Programer',
  supersetWith,
});

export const WORKOUTS: Workout[] = [
  {
    id: 'A', day: 'Segunda', name: 'Posteriores', shortName: 'Posteriores',
    exercises: [
      exercise('barra-fixa', 'Barra fixa', true, ['costas'], ['biceps']),
      exercise('puxada-pronada', 'Puxada frontal — pegada pronada', true, ['costas'], ['biceps']),
      exercise('puxada-supinada', 'Puxada na máquina — pegada supinada', true, ['costas'], ['biceps']),
      exercise('pulldown', 'Pulldown', false, ['costas'], ['biceps']),
      exercise('cadeira-flexora-a', 'Cadeira flexora', false, ['posteriores'], ['gluteos'], 'stiff'),
      exercise('stiff', 'Stiff', true, ['posteriores', 'gluteos'], ['lombar'], 'cadeira-flexora-a'),
      exercise('flexao-nordica', 'Flexão nórdica', true, ['posteriores'], ['gluteos']),
    ],
  },
  {
    id: 'B', day: 'Terça', name: 'Peito e sinergistas', shortName: 'Peito',
    exercises: [
      exercise('supino-inclinado', 'Supino inclinado com barra', true, ['peito'], ['triceps', 'ombros']),
      exercise('supino-reto-maquina', 'Supino reto na máquina com anilhas', true, ['peito'], ['triceps']),
      exercise('crucifixo-maquina', 'Crucifixo na máquina', false, ['peito'], ['ombros']),
      exercise('triceps-corda', 'Tríceps na polia com corda', false, ['triceps'], ['ombros']),
      exercise('elevacao-lateral', 'Elevação lateral', false, ['ombros'], []),
      exercise('posterior-ombro', 'Posterior de ombro', false, ['ombros'], ['costas']),
    ],
  },
  {
    id: 'C', day: 'Quinta', name: 'Membros inferiores', shortName: 'M. inferiores',
    exercises: [
      exercise('cadeira-flexora-c', 'Cadeira flexora', false, ['posteriores'], ['gluteos']),
      exercise('levantamento-terra', 'Levantamento terra', true, ['posteriores', 'gluteos'], ['lombar', 'costas']),
      exercise('cadeira-extensora', 'Cadeira extensora', false, ['quadriceps'], []),
      exercise('agachamento-frontal', 'Agachamento frontal livre', true, ['quadriceps'], ['gluteos', 'lombar']),
    ],
  },
  {
    id: 'D', day: 'Sexta', name: 'Costas e sinergistas', shortName: 'Costas',
    exercises: [
      exercise('remada-curvada-step', 'Remada curvada no step com barra', true, ['costas'], ['biceps', 'lombar']),
      exercise('encolhimento-barra', 'Encolhimento de ombro com barra', true, ['costas'], ['ombros']),
      exercise('remada-baixa', 'Remada baixa', true, ['costas'], ['biceps']),
      exercise('rosca-scott', 'Rosca Scott na máquina', false, ['biceps'], []),
      exercise('rosca-direta-w', 'Rosca direta com barra W na polia', false, ['biceps'], []),
    ],
  },
];

export function getPrescription(week: number, compound: boolean): Prescription {
  if (week >= 11) return { phase: 'Recuperação', sets: 1, reps: '10–12', rir: '3–4', rest: 120 };
  if (week >= 5) return { phase: 'Força', sets: 1, reps: '4–6', rir: '1', rest: compound ? 180 : 120 };
  return { phase: 'Domínio', sets: 2, reps: '6–10', rir: '1–2', rest: compound ? 120 : 90 };
}

export function canCompleteExercise(entries: SetEntry[], expectedSets: number): boolean {
  return entries.length === expectedSets && entries.every(entry =>
    entry.completed && entry.load !== null && entry.load >= 0 && entry.load <= 999.5 &&
    entry.reps !== null && entry.reps >= 1 && entry.reps <= 100,
  );
}

export function canUnlockWeek(week: number, completed: Record<string, boolean>): boolean {
  if (week <= 1) return true;
  return WORKOUTS.every(workout => completed[`${week - 1}-${workout.id}`]);
}

export function calculateMuscleScores(
  entries: Array<{ primary: Muscle[]; secondary: Muscle[]; completedSets: number }>,
): Partial<Record<Muscle, number>> {
  const raw: Partial<Record<Muscle, number>> = {};
  for (const entry of entries) {
    entry.primary.forEach(muscle => { raw[muscle] = (raw[muscle] ?? 0) + entry.completedSets; });
    entry.secondary.forEach(muscle => { raw[muscle] = (raw[muscle] ?? 0) + entry.completedSets * 0.5; });
  }
  const max = Math.max(0, ...Object.values(raw));
  if (!max) return raw;
  return Object.fromEntries(Object.entries(raw).map(([muscle, score]) => [muscle, Math.round((score / max) * 100)]));
}
