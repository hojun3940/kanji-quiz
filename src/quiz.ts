export type Question = {
  id: string;
  sentence: string;
  target: string;
  answer: string;
  distractors: string[];
  otherValidReadings: string[];
  meaningKo: string;
  tags: string[];
};

// 배열을 무작위로 섞는다 (Fisher–Yates)
export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// 정답 + 오답 3개를 섞어서 보기 4개를 만든다
export function makeChoices(q: Question): string[] {
  return shuffle([q.answer, ...q.distractors]);
}

export function isCorrect(q: Question, choice: string): boolean {
  return choice === q.answer;
}