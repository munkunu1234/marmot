import { calcPenalty } from './src/types/meeting';

const participant = { arrivedAt: undefined };
const scheduledAt = 1785828600000;
const endedAt = 1785830429000;

console.log("Penalty at endedAt:", calcPenalty(participant, scheduledAt, endedAt, endedAt));
console.log("Penalty at now (1 min later):", calcPenalty(participant, scheduledAt, endedAt + 60000, endedAt));
console.log("Penalty at now (10 min later):", calcPenalty(participant, scheduledAt, endedAt + 600000, endedAt));
