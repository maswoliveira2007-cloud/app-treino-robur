import { useMemo } from 'react';

import type { Prescription } from '../domain.ts';
import { getLocalLastPerformance, type LocalLastPerformanceSet } from '../local-history.ts';
import { suggestNextLoad } from '../progression.ts';
import type { RoburState } from '../storage.ts';

export function LastPerformance({
  training, exerciseId, week, prescription, compound, onReuse,
}: {
  training: RoburState; exerciseId: string; week: number; prescription: Prescription; compound: boolean;
  onReuse: (sets: LocalLastPerformanceSet[]) => void;
}) {
  const previous = useMemo(
    () => getLocalLastPerformance(training, exerciseId, week),
    [exerciseId, training, week],
  );

  const suggestion = useMemo(() => {
    if (!previous) return null;
    const [repMin, repMax] = prescription.reps.split('–').map(Number);
    return suggestNextLoad({ phase: prescription.phase, repMin, repMax, sets: previous.sets, increment: compound ? 5 : 2.5 });
  }, [compound, prescription, previous]);

  if (!previous || !suggestion) return null;
  return <section className="last-performance">
    <div><small>ÚLTIMA VEZ • {new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(new Date(previous.completedAt))}</small><strong>{previous.sets.map(set => `${set.load} kg × ${set.reps}`).join('  ·  ')}</strong></div>
    <p>{suggestion.message}</p>
    <button onClick={() => onReuse(previous.sets.slice(0, prescription.sets))}>Usar novamente</button>
  </section>;
}
