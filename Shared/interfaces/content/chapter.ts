export type LearningLevel = string;
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'determiner'
  | 'interjection'
  | 'phrasal verb'
  | 'other';

export interface ChapterInfo {
  Chapter_Number: number;
  Chapter_Name: string;
  Level: LearningLevel;
  Description: string;
  New_Words_Count: number;
  Language: 'en-he';
}

export interface ChapterWord {
  Word: string;
  Translation: string;
  Part_Of_Speech: PartOfSpeech;
  Example_Sentence: string;
  Example_Translation: string;
  Difficulty: 1 | 2 | 3;
  Synonyms?: string;
  Pronunciation?: string;
}

export interface ChapterSentence {
  Sentence: string;
  Translation: string;
  Target_Words: string;
  Difficulty: 1 | 2 | 3;
  Missing_Word: string;
}

export interface ChapterPhrase {
  Phrase: string;
  Translation: string;
  Example: string;
  Example_Translation: string;
}

export interface ChapterPackage {
  chapterInfo: ChapterInfo;
  words: ChapterWord[];
  sentences: ChapterSentence[];
  phrases: ChapterPhrase[];
}
