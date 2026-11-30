import questions from '../data/questions.json';
import { type Question, makeChoices, isCorrect, shuffle } from './quiz';

type Level = 'N3' | 'N2' | 'N1';
type Miss = { q: Question; picked: string };
type Session = {
  label: string;
  level: Level | null; // null = 오답노트 다시 풀기 (합격증 없음)
  list: Question[];
  i: number;
  score: number;
  misses: Miss[];
};

const app = document.querySelector<HTMLDivElement>('#app')!;
const all = questions as Question[];
const PASS_RATE = 0.7;
const STORE_KEY = 'kanjiquiz.wrongIds';
let session: Session | null = null;

// ---------- 오답노트 저장 (localStorage 불가 환경에서도 동작) ----------
function loadWrongIds(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return memoryWrong;
  }
}
let memoryWrong: string[] = [];
function saveWrongIds(ids: string[]) {
  memoryWrong = ids;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(ids));
  } catch {
    /* 저장 불가 시 메모리에만 유지 */
  }
}
function markResult(q: Question, correct: boolean) {
  const ids = loadWrongIds().filter((id) => id !== q.id);
  if (!correct) ids.push(q.id);
  saveWrongIds(ids);
}
function wrongQuestions(): Question[] {
  const ids = loadWrongIds();
  return all.filter((q) => ids.includes(q.id));
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
function sentenceHtml(q: Question): string {
  return esc(q.sentence).replace(esc(q.target), `<u>${esc(q.target)}</u>`);
}
function levelOf(q: Question): string {
  return q.tags.find((t) => /^N[1-3]$/.test(t)) ?? '';
}

// ---------- 1) 레벨 선택 ----------
function showLevel() {
  const wrongCount = wrongQuestions().length;
  app.innerHTML = `
    <div class="mascot">🐰</div>
    <h1>漢字読みクイズ</h1>
    <p class="sub">읽는 법을 맞혀 봐요! 먼저 레벨을 골라 주세요 ✏️</p>
    <div class="grid three">
      <button class="lv n3" data-lv="N3">N3<small>기초</small></button>
      <button class="lv n2" data-lv="N2">N2<small>중급</small></button>
      <button class="lv n1" data-lv="N1">N1<small>상급·비즈니스</small></button>
    </div>
    <div class="row">
      <button class="plain" id="notebook" ${wrongCount ? '' : 'disabled'}>📒 오답노트 (${wrongCount})</button>
    </div>
    <p class="note">틀린 문제는 자동으로 오답노트에 쌓이고, 다시 맞히면 사라져요.</p>`;
  app.querySelectorAll<HTMLButtonElement>('[data-lv]').forEach((b) =>
    b.addEventListener('click', () => showCount(b.dataset.lv as Level)),
  );
  app.querySelector('#notebook')!.addEventListener('click', showNotebook);
}

// ---------- 2) 문항 수 선택 ----------
function showCount(level: Level) {
  const pool = all.filter((q) => q.tags.includes(level));
  app.innerHTML = `
    <div class="mascot">🐥</div>
    <h2>${level} · 몇 문제 풀까요?</h2>
    <div class="grid three">
      ${[10, 20, 30]
        .map(
          (n) =>
            `<button class="lv" data-n="${n}" ${pool.length < n ? 'disabled' : ''}>${n}<small>문제</small></button>`,
        )
        .join('')}
    </div>
    <p class="note">${Math.round(PASS_RATE * 100)}% 이상 맞히면 합격증서를 받을 수 있어요 🎓</p>
    <div class="row"><button class="back" id="back">← 레벨 다시 고르기</button></div>`;
  app.querySelectorAll<HTMLButtonElement>('[data-n]').forEach((b) =>
    b.addEventListener('click', () => {
      const n = Number(b.dataset.n);
      session = { label: level, level, list: shuffle(pool).slice(0, n), i: 0, score: 0, misses: [] };
      showQuestion();
    }),
  );
  app.querySelector('#back')!.addEventListener('click', showLevel);
}

// ---------- 3) 퀴즈 ----------
function showQuestion() {
  const s = session!;
  if (s.i >= s.list.length) return showResult();
  const q = s.list[s.i];
  app.innerHTML = `
    <div class="meta"><span>${esc(s.label)}</span><span>${s.i + 1} / ${s.list.length}</span></div>
    <div class="bar"><i style="width:${(s.i / s.list.length) * 100}%"></i></div>
    <div class="card">
      <p class="sentence">${sentenceHtml(q)}</p>
      <div class="choices"></div>
      <p class="fb"></p>
      <div class="row" id="nextRow"></div>
    </div>`;
  const choicesEl = app.querySelector('.choices')!;
  const fb = app.querySelector('.fb')!;
  for (const choice of makeChoices(q)) {
    const button = document.createElement('button');
    button.textContent = choice;
    button.addEventListener('click', () => {
      const correct = isCorrect(q, choice);
      markResult(q, correct);
      if (correct) s.score++;
      else s.misses.push({ q, picked: choice });
      choicesEl.querySelectorAll('button').forEach((b) => {
        (b as HTMLButtonElement).disabled = true;
        if (b.textContent === q.answer) b.classList.add('ok');
      });
      if (!correct) button.classList.add('ng');
      fb.textContent = correct
        ? `⭕ 정답! ${q.target}（${q.answer}）: ${q.meaningKo}`
        : `❌ 아쉬워요… 정답은「${q.answer}」: ${q.meaningKo}`;
      const next = document.createElement('button');
      next.className = 'mint';
      next.textContent = s.i + 1 >= s.list.length ? '결과 보기 🎉' : '다음 →';
      next.addEventListener('click', () => {
        s.i++;
        showQuestion();
      });
      app.querySelector('#nextRow')!.append(next);
    });
    choicesEl.append(button);
  }
}

// ---------- 4) 결과 ----------
function showResult() {
  const s = session!;
  const total = s.list.length;
  const rate = s.score / total;
  const pct = Math.round(rate * 100);
  const passed = rate >= PASS_RATE && s.level !== null;
  app.innerHTML = `
    <div class="mascot">${rate >= PASS_RATE ? '🎉' : '💪'}</div>
    <h2>결과 (${esc(s.label)})</h2>
    <div class="card center">
      <p class="score">${s.score} / ${total}</p>
      <p><span class="badge">정답률 ${pct}%</span></p>
      <p>${
        passed
          ? '합격! 정말 대단해요 👏 아래에서 합격증서를 만들어 보세요.'
          : rate >= PASS_RATE
            ? '합격 점수예요! (오답노트 복습에는 증서가 발급되지 않아요)'
            : `합격 기준은 ${Math.round(PASS_RATE * 100)}%예요. 오답노트로 복습하고 다시 도전!`
      }</p>
      <div class="row">
        ${s.misses.length ? '<button class="pink" id="review">📒 틀린 문제 보기</button>' : ''}
        <button class="sky" id="again">🔁 다시 하기</button>
        <button class="plain" id="home">🏠 처음으로</button>
      </div>
    </div>
    <div id="certArea"></div>`;
  app.querySelector('#review')?.addEventListener('click', () => showMisses(s));
  app.querySelector('#again')!.addEventListener('click', () => (s.level ? showCount(s.level) : showNotebook()));
  app.querySelector('#home')!.addEventListener('click', showLevel);
  if (passed) showCertificate(s, pct);
}

// 이번 회차에서 틀린 문제 목록
function showMisses(s: Session) {
  app.innerHTML = `
    <div class="mascot">📒</div>
    <h2>이번에 틀린 문제 (${s.misses.length})</h2>
    <div class="card">${s.misses.map((m) => missItem(m.q, m.picked)).join('')}</div>
    <div class="row">
      <button class="pink" id="retry">틀린 문제만 다시 풀기</button>
      <button class="back" id="back">← 결과로</button>
    </div>`;
  app.querySelector('#retry')!.addEventListener('click', () => startRetry(s.misses.map((m) => m.q), '오답 복습'));
  app.querySelector('#back')!.addEventListener('click', showResult);
}
function missItem(q: Question, picked?: string): string {
  return `<div class="wrong-item">
    <div class="s">${sentenceHtml(q)}</div>
    <div class="a">${picked ? `<span class="x">내 답: ${esc(picked)}</span> → ` : ''}정답 <b>${esc(q.answer)}</b> · ${esc(q.meaningKo)} ${levelOf(q) ? `(${levelOf(q)})` : ''}</div>
  </div>`;
}
function startRetry(list: Question[], label: string) {
  session = { label, level: null, list: shuffle(list), i: 0, score: 0, misses: [] };
  showQuestion();
}

// 누적 오답노트
function showNotebook() {
  const list = wrongQuestions();
  if (!list.length) return showLevel();
  app.innerHTML = `
    <div class="mascot">📒</div>
    <h2>오답노트 (${list.length})</h2>
    <div class="card">${list.map((q) => missItem(q)).join('')}</div>
    <div class="row">
      <button class="pink" id="retry">전부 다시 풀기</button>
      <button class="back" id="back">← 처음으로</button>
    </div>`;
  app.querySelector('#retry')!.addEventListener('click', () => startRetry(list, '오답노트'));
  app.querySelector('#back')!.addEventListener('click', showLevel);
}

// ---------- 5) 합격증서 + 이메일 ----------
function drawCertificate(canvas: HTMLCanvasElement, name: string, s: Session, pct: number) {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const font = `'Zen Maru Gothic','Hiragino Maru Gothic ProN','Yu Gothic','Malgun Gothic',sans-serif`;
  ctx.fillStyle = '#fff8ee';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#4a3b32';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, W - 48, H - 48);
  ctx.strokeStyle = '#ff8fa3';
  ctx.lineWidth = 4;
  ctx.setLineDash([2, 12]);
  ctx.lineCap = 'round';
  ctx.strokeRect(44, 44, W - 88, H - 88);
  ctx.setLineDash([]);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#4a3b32';
  ctx.font = `64px ${font}`;
  ctx.fillText('🎓', W / 2, 120);
  ctx.font = `900 54px ${font}`;
  ctx.fillText('合格証書', W / 2, 190);
  ctx.font = `700 22px ${font}`;
  ctx.fillStyle = '#8d7b6e';
  ctx.fillText('漢字読みクイズ  合格証', W / 2, 228);
  ctx.fillStyle = '#4a3b32';
  ctx.font = `900 46px ${font}`;
  ctx.fillText(`${name || 'お名前'} さん`, W / 2, 316);
  ctx.strokeStyle = '#4a3b32';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 230, 334);
  ctx.lineTo(W / 2 + 230, 334);
  ctx.stroke();
  ctx.font = `700 24px ${font}`;
  ctx.fillText(`${s.label} 漢字読みクイズで`, W / 2, 390);
  ctx.fillText(`${s.list.length}問中 ${s.score}問正解（正答率 ${pct}%）`, W / 2, 428);
  ctx.fillText('見事、合格しました！おめでとうございます。', W / 2, 466);
  const d = new Date();
  ctx.fillStyle = '#8d7b6e';
  ctx.font = `700 20px ${font}`;
  ctx.fillText(`${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日  ·  漢字読みクイズ 🐰`, W / 2, 530);
}

function showCertificate(s: Session, pct: number) {
  const area = app.querySelector('#certArea')!;
  area.innerHTML = `
    <div class="card">
      <h2>🎓 합격증서</h2>
      <canvas id="cert" width="900" height="600"></canvas>
      <label for="nm">이름 (증서에 표시)</label>
      <input type="text" id="nm" maxlength="20" placeholder="예: 심호준" />
      <label for="em">이메일 주소</label>
      <input type="email" id="em" placeholder="you@example.com" />
      <p class="fb" id="msg"></p>
      <div class="row">
        <button class="pink" id="send">✉️ 메일로 보내기</button>
        <button class="sky" id="save">⬇️ 이미지 저장</button>
      </div>
      <p class="note">GitHub Pages는 서버가 없어서, 「메일로 보내기」는 내 메일 앱을 열어 내용을 채워 줘요. 증서 이미지는 「이미지 저장」 후 첨부해 주세요.</p>
    </div>`;
  const canvas = area.querySelector<HTMLCanvasElement>('#cert')!;
  const nm = area.querySelector<HTMLInputElement>('#nm')!;
  const em = area.querySelector<HTMLInputElement>('#em')!;
  const msg = area.querySelector('#msg')!;
  const redraw = () => drawCertificate(canvas, nm.value.trim(), s, pct);
  redraw();
  document.fonts?.ready.then(redraw);
  nm.addEventListener('input', redraw);
  area.querySelector('#save')!.addEventListener('click', () => {
    const a = document.createElement('a');
    a.download = `kanji-quiz-${s.label}-certificate.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
  });
  area.querySelector('#send')!.addEventListener('click', () => {
    const addr = em.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) {
      msg.textContent = '⚠️ 이메일 주소를 확인해 주세요.';
      return;
    }
    const who = nm.value.trim() || 'あなた';
    const subject = `【合格証書】漢字読みクイズ ${s.label} 合格`;
    const body = `${who} さん\n\n漢字読みクイズ ${s.label} で ${s.list.length}問中${s.score}問正解（正答率 ${pct}%）、合格しました！おめでとうございます 🎓\n\n※ 証書の画像は「画像を保存」から保存して添付してください。`;
    msg.textContent = '✉️ 메일 앱을 열었어요!';
    location.href = `mailto:${encodeURIComponent(addr)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

showLevel();
