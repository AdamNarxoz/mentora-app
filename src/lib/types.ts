export type Lang = "ru" | "kz" | "en";

export interface BaseItem {
  id: string;
  createdAt: number;
  updatedAt: number;
}

export interface Subject extends BaseItem {
  name: string;
  color: string;
  description?: string;
}

export type ExtractStatus = "ready" | "pending" | "failed" | "none";

export interface FileItem extends BaseItem {
  subjectId: string | null;
  name: string;
  mime: string;
  size: number;
  text: string;
  extractStatus: ExtractStatus;
  hasBlob: boolean;
}

export interface Cheatsheet extends BaseItem {
  subjectId: string | null;
  title: string;
  topic: string;
  content: string;
  sourceFileIds: string[];
  lang: Lang;
}

export interface Question {
  question: string;
  options: string[];
  answer: number;
  explanation: string;
}

export interface TestAttempt {
  date: number;
  score: number;
  total: number;
}

export interface Quiz extends BaseItem {
  subjectId: string | null;
  title: string;
  questions: Question[];
  attempts: TestAttempt[];
  lang: Lang;
}

export interface Card {
  front: string;
  back: string;
  known?: boolean;
}

export interface Deck extends BaseItem {
  subjectId: string | null;
  title: string;
  cards: Card[];
  lang: Lang;
}

export interface Task extends BaseItem {
  title: string;
  due: string | null;
  done: boolean;
  subjectId: string | null;
  priority: "low" | "medium" | "high";
}

export interface JournalEntry extends BaseItem {
  date: string;
  subjectId: string | null;
  minutes: number;
  note: string;
}

export interface ChatMessage {
  role: "user" | "model";
  text: string;
  ts: number;
}

export interface Chat extends BaseItem {
  title: string;
  messages: ChatMessage[];
  subjectId: string | null;
}

export interface Summary extends BaseItem {
  fileId: string;
  subjectId: string | null;
  title: string;
  content: string;
  lang: Lang;
}

export interface CollectionMap {
  subjects: Subject;
  files: FileItem;
  cheatsheets: Cheatsheet;
  quizzes: Quiz;
  decks: Deck;
  tasks: Task;
  journal: JournalEntry;
  chats: Chat;
  summaries: Summary;
}

export type CollectionName = keyof CollectionMap;

export const COLLECTIONS: CollectionName[] = [
  "subjects",
  "files",
  "cheatsheets",
  "quizzes",
  "decks",
  "tasks",
  "journal",
  "chats",
  "summaries",
];

export function isCollection(name: string): name is CollectionName {
  return (COLLECTIONS as string[]).includes(name);
}
