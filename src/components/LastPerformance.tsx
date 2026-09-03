import { useEffect, useMemo, useState } from 'react';

import { supabase } from '../config/supabase.ts';
import type { Prescription } from '../domain.ts';
import { suggestNextLoad } from '../progression.ts';
import { createTrainingRepository, type LastPerformance as LastPerformanceData, type LastPerformanceSet } from '../sync/repository.ts';

export function LastPerformance({
  userId, exerciseId, week, prescription, compound, onReuse,
}: {
  userId: string; exerciseId: string; week: number; prescription: Prescription; compound: boolean;
  onReuse: (sets: LastPerformanceSet[]) => void;
}) {
  const [previous, setPrevious] = useState<LastPerformanceData | null>(null);
  useEffect(() => {
    let active = true;
    setPrevious(null);
    if (!supabase || !navigator.onLine) return;
    void createTrainingRepository(supabase).getLastPerformance(userId, exerciseId, week)
      .then(value => { if (active) setPrevious(value); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [exerciseId, userId, week]);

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
