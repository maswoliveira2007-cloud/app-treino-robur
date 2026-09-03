import type { Phase } from './domain.ts';

export interface LoadSuggestion {
  kind: 'increase' | 'hold' | 'review';
  load: number;
  message: string;
}

interface SuggestionInput {
  phase: Phase;
  repMin: number;
  repMax: number;
  sets: Array<{ load: number; reps: number }>;
  increment: number;
}

const kilos = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

export function suggestNextLoad(input: SuggestionInput): LoadSuggestion {
  const load = Math.max(0, ...input.sets.map(set => set.load));
  if (!input.sets.length) return { kind: 'hold', load, message: 'Repita uma carga confortável e preserve a técnica.' };
  if (input.sets.some(set => set.reps < input.repMin)) {
    return { kind: 'review', load, message: 'Revise a carga para voltar à faixa de repetições.' };
  }
  if (input.phase !== 'Recuperação' && input.sets.every(set => set.reps >= input.repMax)) {
    const next = Math.round((load + input.increment) / input.increment) * input.increment;
    return { kind: 'increase', load: next, message: `Se manteve o RIR-alvo, experimente ${kilos(next)} kg.` };
  }
  return {
    kind: 'hold', load,
    message: input.phase === 'Recuperação' ? 'Mantenha a carga confortável e priorize a recuperação.' : 'Mantenha a carga e consolide a execução.',
  };
}
