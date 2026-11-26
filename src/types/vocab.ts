export type MasteryStatus = 'unseen' | 'learning' | 'mastered';

export type StudyMode = 'flashcards' | 'learn' | 'test' | 'match' | 'story';

export type AppView = 'library' | 'deck' | 'editor' | 'import';

export interface Flashcard {
  id: string;
  term: string;
  definition: string;
  example?: string;
  starred?: boolean;
  /** 0 = unseen, 1 = familiar/learning, 2+ = mastered */
  streak: number;
  status: MasteryStatus;
}

export interface SavedStory {
  id: string;
  title: string;
  paragraphs: string[];
  wordsUsed: Array<{ term: string; definition: string }>;
  tone: string;
  createdAt: number;
}

export interface StudySet {
  id: string;
  title: string;
  description: string;
  termLang: string;
  defLang: string;
  cards: Flashcard[];
  createdAt: number;
  updatedAt: number;
  bestMatchSeconds?: number;
  stories?: SavedStory[];
}

export interface TestConfig {
  questionCount: number;
  includeMultipleChoice: boolean;
  includeWritten: boolean;
  includeTrueFalse: boolean;
  starredOnly: boolean;
  answerWith: 'definition' | 'term';
}
