/* ========== УТИЛИТЫ ========== */

const $ = (id) => document.getElementById(id);

function todayStr() {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

/* ========== ПРОФИЛЬ ========== */

const ZODIAC = [
  [20, 'Козерог', 'Водолей'], [19, 'Водолей', 'Рыбы'],
  [20, 'Рыбы', 'Овен'], [20, 'Овен', 'Телец'],
  [20, 'Телец', 'Близнецы'], [21, 'Близнецы', 'Рак'],
  [22, 'Рак', 'Лев'], [23, 'Лев', 'Дева'],
  [22, 'Дева', 'Весы'], [23, 'Весы', 'Скорпион'],
  [22, 'Скорпион', 'Стрелец'], [21, 'Стрелец', 'Козерог']
];

function getZodiac(day, month) {
  const [limit, before, after] = ZODIAC[month - 1];
  return day <= limit ? before : after;
}

function getAge(birthDate) {
  const b = new Date(birthDate);
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age--;
  return age;
}

function loadProfile() {
  const raw = localStorage.getItem('profile');
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function renderProfile() {
  const p = loadProfile();
  if (!p) return;
  $('birthDate').value = p.birthDate || '';
  $('interests').value = p.interests || '';
  if (p.birthDate) {
    const [y, m, d] = p.birthDate.split('-').map(Number);
    const zodiac = getZodiac(d, m);
    const age = getAge(p.birthDate);
    $('profileResult').textContent = `Возраст: ${age}, знак зодиака: ${zodiac}`;
  }
}

$('saveProfile').addEventListener('click', () => {
  const birthDate = $('birthDate').value;
  const interests = $('interests').value.trim();
  if (!birthDate) {
    $('profileResult').textContent = 'Введи дату рождения.';
    return;
  }
  const profile = { birthDate, interests };
  localStorage.setItem('profile', JSON.stringify(profile));
  renderProfile();
  loadNews(); // интересы изменились — пересчитать подборку
});

/* ========== ПРИВЫЧКИ ========== */

function loadHabits() {
  const raw = localStorage.getItem('habits');
  if (!raw) return { list: [], marks: {} };
  try { return JSON.parse(raw); } catch { return { list: [], marks: {} }; }
}

function saveHabits(data) {
  localStorage.setItem('habits', JSON.stringify(data));
}

function renderHabits() {
  const data = loadHabits();
  const date = $('selectedDate').value || todayStr();
  const listEl = $('habitList');
  listEl.innerHTML = '';

  if (data.list.length === 0) {
    listEl.innerHTML = '<li class="note">Пока нет привычек. Добавь первую.</li>';
    return;
  }

  data.list.forEach((habit) => {
    const done = !!(data.marks[date] && data.marks[date][habit]);
    const li = document.createElement('li');
    if (done) li.classList.add('done');
    li.innerHTML = `
      <span>${escapeHtml(habit)}</span>
      <button data-habit="${escapeHtml(habit)}">${done ? '✅' : '⬜'}</button>
    `;
    li.querySelector('button').addEventListener('click', () => {
      toggleHabit(habit, date);
    });
    listEl.appendChild(li);
  });
}

function toggleHabit(habit, date) {
  const data = loadHabits();
  if (!data.marks[date]) data.marks[date] = {};
  data.marks[date][habit] = !data.marks[date][habit];
  saveHabits(data);
  renderHabits();
}

$('addHabit').addEventListener('click', () => {
  const name = $('habitName').value.trim();
  if (!name) return;
  const data = loadHabits();
  if (!data.list.includes(name)) data.list.push(name);
  saveHabits(data);
  $('habitName').value = '';
  renderHabits();
});

$('selectedDate').addEventListener('change', renderHabits);

/* ========== НОВОСТИ ========== */

// Демо-новости (если реальный источник недоступен).
// Замени URL на свой JSON, когда подключишь реальный источник.
const NEWS_URL = 'https://raw.githubusercontent.com/GitForSmth/Personal-Dashboard/main/news.json';

const FALLBACK_NEWS = [
  { title: 'Пример новости о технологиях', url: 'https://example.com/tech', source_name: 'Демо', category: 'технологии' },
  { title: 'Пример новости о спорте', url: 'https://example.com/sport', source_name: 'Демо', category: 'спорт' },
  { title: 'Пример новости о науке', url: 'https://example.com/science', source_name: 'Демо', category: 'наука' }
];

function loadFeedback() {
  const raw = localStorage.getItem('feedback');
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

function saveFeedback(fb) {
  localStorage.setItem('feedback', JSON.stringify(fb));
}

function getInterestsArray() {
  const p = loadProfile();
  if (!p || !p.interests) return [];
  return p.interests.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
}

function scoreNews(news, interests, feedback) {
  let score = 0;
  const reasons = [];

  const title = (news.title || '').toLowerCase();
  const cat = (news.category || '').toLowerCase();

  // Совпадение с интересами
  const matched = interests.find(i => title.includes(i) || cat.includes(i));
  if (matched) {
    score += 1.0;
    reasons.push(`совпадение с интересом «${matched}» (+1.0)`);
  }

  // Обратная связь по категории
  const fb = feedback[cat] || 0;
  if (fb > 0) {
    score += fb * 0.6;
    reasons.push(`положительные оценки категории (+${(fb * 0.6).toFixed(1)})`);
  } else if (fb < 0) {
    score += fb * 0.8;
    reasons.push(`отрицательные оценки категории (${(fb * 0.8).toFixed(1)})`);
  }

  // Свежесть
  if (news.published_at) {
    const hours = (Date.now() - new Date(news.published_at).getTime()) / 36e5;
    if (hours >= 0 && hours < 24) {
      score += 0.2;
      reasons.push('свежая новость (+0.2)');
    }
  }

  return { score, reasons };
}

async function loadNews() {
  const newsEl = $('news');
  newsEl.innerHTML = '<p class="loading">Загрузка новостей...</p>';

  let data;
  try {
    const res = await fetch(NEWS_URL);
    if (!res.ok) throw new Error('bad status');
    data = await res.json();
    if (!Array.isArray(data)) throw new Error('not array');
    newsEl.dataset.source = 'real';
  } catch (e) {
    data = FALLBACK_NEWS;
    newsEl.dataset.source = 'fallback';
  }

  const interests = getInterestsArray();
  const feedback = loadFeedback();

  const scored = data.map(n => {
    const { score, reasons } = scoreNews(n, interests, feedback);
    return { ...n, _score: score, _reasons: reasons };
  });

  scored.sort((a, b) => b._score - a._score);

  newsEl.innerHTML = '';

  if (newsEl.dataset.source === 'fallback') {
    const warn = document.createElement('p');
    warn.className = 'error';
    warn.textContent = 'Источник новостей недоступен. Показаны демо-новости.';
    newsEl.appendChild(warn);
  }

  scored.slice(0, 15).forEach((n) => {
    const item = document.createElement('article');
    item.className = 'news-item';

    const reasonText = n._reasons.length
      ? 'Причина: ' + n._reasons.join('; ')
      : 'Причина: нейтрально (нет совпадений)';

    item.innerHTML = `
      <h3><a href="${n.url || '#'}" target="_blank" rel="noopener">${escapeHtml(n.title || 'Без названия')}</a></h3>
      <div class="news-meta">${escapeHtml(n.source_name || n.source || 'Источник не указан')}</div>
      <div class="news-reason">${escapeHtml(reasonText)}</div>
      <div class="news-actions">
        <button data-act="like">👍 Интересно</button>
        <button data-act="dislike">👎 Не интересно</button>
      </div>
    `;

    item.querySelector('[data-act="like"]').addEventListener('click', () => rateNews(n, 1));
    item.querySelector('[data-act="dislike"]').addEventListener('click', () => rateNews(n, -1));

    newsEl.appendChild(item);
  });
}

function rateNews(news, value) {
  const fb = loadFeedback();
  const cat = (news.category || 'general').toLowerCase();
  fb[cat] = (fb[cat] || 0) + value;
  saveFeedback(fb);
  loadNews();
}

$('resetFeedback').addEventListener('click', () => {
  localStorage.removeItem('feedback');
  loadNews();
});

/* ========== РАЗВЛЕЧЕНИЯ ========== */

const HOROSCOPES = [
  'День подходит для новых начинаний.',
  'Будьте внимательны к деталям.',
  'Хорошее время для общения.',
  'Отдохните и наберитесь сил.',
  'Возможны неожиданные новости.'
];

const AFFIRMATIONS = [
  'Я справлюсь с любой задачей.',
  'Сегодня мой день.',
  'Я выбираю спокойствие.',
  'Маленькие шаги ведут к большим целям.',
  'Я достоин хорошего.'
];

const TAROT = [
  'Шут', 'Маг', 'Жрица', 'Императрица', 'Император', 'Жрец',
  'Влюблённые', 'Колесница', 'Сила', 'Отшельник', 'Колесо Фортуны',
  'Справедливость', 'Повешенный', 'Смерть', 'Умеренность', 'Дьявол',
  'Башня', 'Звезда', 'Луна', 'Солнце', 'Суд', 'Мир'
];

function hashStr(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function selectedDateOrToday() {
  return $('selectedDate').value || todayStr();
}

$('getHoroscope').addEventListener('click', () => {
  const p = loadProfile();
  const date = selectedDateOrToday();
  const seed = hashStr(date + (p ? p.birthDate : '') + 'horo');
  const text = HOROSCOPES[seed % HOROSCOPES.length];
  $('horoscopeResult').textContent = `${date}: ${text} (развлекательный контент)`;
});

$('getAffirmation').addEventListener('click', () => {
  const date = selectedDateOrToday();
  const seed = hashStr(date + 'aff');
  const text = AFFIRMATIONS[seed % AFFIRMATIONS.length];
  $('affirmationResult').textContent = `${date}: ${text} (развлекательный контент)`;
});

$('drawTarot').addEventListener('click', () => {
  const date = selectedDateOrToday();
  const key = 'tarot_' + date;
  let card = localStorage.getItem(key);
  if (!card) {
    const seed = hashStr(date + 'tarot');
    card = TAROT[seed % TAROT.length];
    localStorage.setItem(key, card);
  }
  $('tarotResult').textContent = `${date}: ${card} (развлекательный контент)`;
});

$('rollDice').addEventListener('click', () => {
  const n = Math.floor(Math.random() * 6) + 1;
  $('diceResult').textContent = `Выпало: ${n}`;
});

/* ========== ВСПОМОГАТЕЛЬНОЕ ========== */

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ========== СТАРТ ========== */

function init() {
  $('selectedDate').value = todayStr();
  renderProfile();
  renderHabits();
  loadNews();
}

init();