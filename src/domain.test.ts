import assert from 'node:assert/strict';
import test from 'node:test';

import {
  WORKOUTS,
  calculateMuscleScores,
  canCompleteExercise,
  canUnlockWeek,
  getPrescription,
} from './domain.ts';

test('configura o programa aprovado com 22 exercícios', () => {
  assert.deepEqual(WORKOUTS.map(({ id, exercises }) => [id, exercises.length]), [
    ['A', 7], ['B', 6], ['C', 4], ['D', 5],
  ]);
  assert.equal(WORKOUTS[0].exercises.at(-1)?.name, 'Flexão nórdica');
  assert.equal(WORKOUTS[2].exercises[0].name, 'Cadeira flexora');
  assert.equal(WORKOUTS[2].exercises[2].name, 'Cadeira extensora');
  assert.equal(WORKOUTS[3].exercises[1].name, 'Encolhimento de ombro com barra');
});

test('usa cadeira flexora sentada, não mesa flexora, nas demonstrações', () => {
  const seatedCurls = WORKOUTS.flatMap(workout => workout.exercises)
    .filter(exercise => exercise.name === 'Cadeira flexora');
  assert.equal(seatedCurls.length, 2);
  assert.ok(seatedCurls.every(exercise => exercise.gifUrl.endsWith('/2021/08/Seated-Leg-Curl.gif')));
});

test('aplica as três fases do ciclo longo', () => {
  assert.deepEqual(getPrescription(1, false), { phase: 'Domínio', sets: 2, reps: '6–10', rir: '1–2', rest: 90 });
  assert.deepEqual(getPrescription(4, true), { phase: 'Domínio', sets: 2, reps: '6–10', rir: '1–2', rest: 120 });
  assert.deepEqual(getPrescription(5, true), { phase: 'Força', sets: 1, reps: '4–6', rir: '1', rest: 180 });
  assert.deepEqual(getPrescription(11, true), { phase: 'Recuperação', sets: 1, reps: '10–12', rir: '3–4', rest: 120 });
});

test('só conclui exercício com todas as séries preenchidas e marcadas', () => {
  assert.equal(canCompleteExercise([{ load: 0, reps: 8, completed: true }], 1), true);
  assert.equal(canCompleteExercise([{ load: 50, reps: 8, completed: false }], 1), false);
  assert.equal(canCompleteExercise([{ load: 50, reps: 0, completed: true }], 1), false);
  assert.equal(canCompleteExercise([{ load: 50, reps: 8, completed: true }], 2), false);
});

test('só libera a próxima semana com A, B, C e D concluídos', () => {
  assert.equal(canUnlockWeek(2, { '1-A': true, '1-B': true, '1-C': true, '1-D': true }), true);
  assert.equal(canUnlockWeek(2, { '1-A': true, '1-B': true, '1-C': true }), false);
  assert.equal(canUnlockWeek(1, {}), true);
});

test('normaliza pontuação muscular considerando sinergistas pela metade', () => {
  const scores = calculateMuscleScores([
    { primary: ['posteriores'], secondary: ['gluteos'], completedSets: 2 },
    { primary: ['costas'], secondary: ['biceps'], completedSets: 1 },
  ]);
  assert.equal(scores.posteriores, 100);
  assert.equal(scores.gluteos, 50);
  assert.equal(scores.costas, 50);
  assert.equal(scores.biceps, 25);
});
