import { Question } from '../types';
import { QUESTIONS_S1 } from './questions-s1';
import { QUESTIONS_S2 } from './questions-s2';
import { QUESTIONS_S3 } from './questions-s3';
import { QUESTIONS_S4 } from './questions-s4';

export const ALL_QUESTIONS: Question[] = [
  ...QUESTIONS_S1,
  ...QUESTIONS_S2,
  ...QUESTIONS_S3,
  ...QUESTIONS_S4,
];
