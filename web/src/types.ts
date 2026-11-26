export type Difficulty = 'Easy' | 'Medium' | 'Hard';

export interface Question {
  id: string;
  subject: string;
  topic: string;
  difficulty: Difficulty;
  question_type: string;
  stem: string;
  options: string[];
  correct_index: number;
}

export interface SubjectBlueprint {
  name: string;
  total: number;
  difficulty_quotas: Record<Difficulty, number>;
  topics: string[];
}

export interface ExamBlueprint {
  exam_name: string;
  version: string;
  total_questions: number;
  duration_minutes: number;
  subjects: SubjectBlueprint[];
  question_types: string[];
}

export interface GeneratedPaper {
  seed: string;
  terminal_id: string | null;
  seat_shuffled: boolean;
  paper_hash: string;
  total_questions: number;
  breakdown: Record<string, { total: number; difficulty: Record<string, number> }>;
  canonical_ids: string[];
  questions: Question[];
}

export interface BeaconPulse {
  source: 'curby-live' | 'offline-simulated';
  round: string | number;
  timestamp: string;
  cid: string;
  pulse_hash: string;
  seed: string;
  fallback_reason?: string;
}
