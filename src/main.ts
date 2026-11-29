import questions from '../data/questions.json';
import { type Question, makeChoices, isCorrect, shuffle } from './quiz';

const app = document.querySelector<HTMLDivElement>('#app')!;
const order = shuffle(questions as Question[]);
let index = 0;
let score = 0;

function render() {
  if (index >= order.length) {
    app.innerHTML = `<h1>結果</h1><p>${order.length}問中 ${score}問正解</p>`;
    return;
  }

  const q = order[index];
  const sentenceHtml = q.sentence.replace(q.target, `<u>${q.target}</u>`);
  app.innerHTML = `
    <p>${index + 1} / ${order.length}</p>
    <p class="sentence">${sentenceHtml}</p>
    <div class="choices"></div>
    <p class="result"></p>
  `;

  const choicesEl = app.querySelector('.choices')!;
  const resultEl = app.querySelector('.result')!;

  for (const choice of makeChoices(q)) {
    const button = document.createElement('button');
    button.textContent = choice;
    button.addEventListener('click', () => {
      const correct = isCorrect(q, choice);
      if (correct) score++;
      resultEl.textContent = correct
        ? `⭕ 正解！ ${q.target}（${q.answer}）：${q.meaningKo}`
        : `❌ 不正解… 正解は「${q.answer}」：${q.meaningKo}`;
      choicesEl.querySelectorAll('button').forEach((b) => (b.disabled = true));

      const next = document.createElement('button');
      next.textContent = '次へ';
      next.addEventListener('click', () => {
        index++;
        render();
      });
      resultEl.after(next);
    });
    choicesEl.append(button);
  }
}

render();