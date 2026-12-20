// Логика страницы: анализ отзывов, таблица классификации и весов классов.
const analyzeBtn = document.getElementById("analyzeBtn");
const sampleBtn = document.getElementById("sampleBtn");
const reviewInput = document.getElementById("reviewInput");
const resultBox = document.getElementById("resultBox");
const resultBody = document.getElementById("resultBody");
const progressBar = document.getElementById("progressBar");
const modelStatus = document.getElementById("modelStatus");
const classifyAllBtn = document.getElementById("classifyAllBtn");
const reviewsBody = document.getElementById("reviewsBody");

const MAX_TEXTS = 30;

const SAMPLES = [
  "Заказ так и не привезли, деньги тоже не вернули. Ужасный сервис!",
  "Всё понравилось, доставка быстрая, товар качественный. Спасибо!",
  "Товар пришёл битый, поддержка молчит вторую неделю. Больше не закажу.",
  "Нормально, но курьер опоздал на час без предупреждения.",
];

const HTML_ENTITIES = { 38: "amp;", 60: "lt;", 62: "gt;", 34: "quot;", 39: "#39;" };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => "&" + HTML_ENTITIES[ch.charCodeAt(0)]);
}

function classLabel(winner) {
  return winner === "negative" ? "Негативный (1)" : "Нейтральный / позитивный (0)";
}

function weightCell(score, isWinner) {
  const percent = Math.max(0, Math.min(100, score * 100));
  return (
    `<div class="wb-weight${isWinner ? " wb-weight--win" : ""}">` +
    `<span class="wb-weight__num">${score.toFixed(2)}</span>` +
    `<div class="wb-weight__bar"><div class="wb-weight__fill" style="width:${percent.toFixed(1)}%"></div></div>` +
    `</div>`
  );
}

function winnerCell(result) {
  const isNegative = result.winner === "negative";
  return (
    `<span class="wb-badge ${isNegative ? "wb-badge--neg" : "wb-badge--pos"}">` +
    `${isNegative ? "✔ Негативный" : "✔ Нейтральный / позитивный"}</span>`
  );
}

function setRowResult(row, result) {
  const negCell = row.querySelector("[data-neg]");
  const posCell = row.querySelector("[data-pos]");
  const winner = row.querySelector("[data-winner]");
  if (negCell) negCell.innerHTML = weightCell(result.negative_score, result.winner === "negative");
  if (posCell) posCell.innerHTML = weightCell(result.positive_score, result.winner === "positive");
  if (winner) winner.innerHTML = winnerCell(result);
  row.classList.add(result.winner === "negative" ? "wb-row--neg" : "wb-row--pos");
}

async function requestAnalysis(texts) {
  const response = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ texts }),
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "Ошибка запроса");
  }
  return data.results;
}

sampleBtn.addEventListener("click", () => {
  reviewInput.value = SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
});

analyzeBtn.addEventListener("click", async () => {
  const texts = reviewInput.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, MAX_TEXTS);
  if (!texts.length) {
    reviewInput.focus();
    return;
  }

  analyzeBtn.disabled = true;
  modelStatus.textContent = "Загрузка весов best_model.pth и предсказание…";
  progressBar.style.width = "55%";

  try {
    const results = await requestAnalysis(texts);
    resultBox.hidden = false;
    resultBody.innerHTML = results
      .map((result, index) => (
        `<tr class="${result.winner === "negative" ? "wb-row--neg" : "wb-row--pos"}">` +
        `<td>${index + 1}</td>` +
        `<td class="wb-cell-text">${escapeHtml(result.text)}</td>` +
        `<td>${escapeHtml(classLabel(result.winner))}</td>` +
        `<td>${weightCell(result.negative_score, result.winner === "negative")}</td>` +
        `<td>${weightCell(result.positive_score, result.winner === "positive")}</td>` +
        `<td>${winnerCell(result)}</td>` +
        `</tr>`
      ))
      .join("");
    progressBar.style.width = "100%";
    modelStatus.textContent = "Модель готова. Веса загружены.";
  } catch (error) {
    resultBox.hidden = false;
    resultBody.innerHTML =
      `<tr><td colspan="6" class="wb-cell-error">${escapeHtml(error.message || error)}</td></tr>`;
    modelStatus.textContent = "Не удалось получить предсказание.";
  } finally {
    analyzeBtn.disabled = false;
  }
});

// Собирает строки таблицы отзывов вместе с текстом для классификации.
function collectTableItems() {
  const rows = Array.from(reviewsBody.querySelectorAll("tr")).slice(0, MAX_TEXTS);
  const items = [];
  rows.forEach((row) => {
    const cell = row.querySelector(".wb-cell-text");
    const text = cell ? cell.textContent.trim() : "";
    if (text) items.push({ row: row, text: text });
  });
  return items;
}

// Классифицирует строки таблицы: по умолчанию все строки, можно передать подмножество.
async function classifyTableRows(items, statusText) {
  if (!items.length) return;
  classifyAllBtn.disabled = true;
  progressBar.style.width = "20%";
  modelStatus.textContent = statusText || "Классификация отзывов из таблицы…";

  try {
    for (let start = 0; start < items.length; start += MAX_TEXTS) {
      const chunk = items.slice(start, start + MAX_TEXTS);
      const texts = chunk.map((item) => item.text);
      const results = await requestAnalysis(texts);
      chunk.forEach((item, index) => {
        const result = results[index];
        if (result) setRowResult(item.row, result);
      });
      const done = start + chunk.length;
      progressBar.style.width = Math.round((done / items.length) * 100) + "%";
    }
    progressBar.style.width = "100%";
    modelStatus.textContent = "Модель готова. Веса загружены.";
  } catch (error) {
    modelStatus.textContent = "Не удалось классифицировать отзывы: " + (error.message || error);
  } finally {
    classifyAllBtn.disabled = false;
  }
}

function classifyAllReviews(statusText) {
  return classifyTableRows(collectTableItems(), statusText);
}

classifyAllBtn.addEventListener("click", () => {
  classifyAllReviews();
});

// Автоматически заполняем колонки весов при открытии страницы,
// чтобы таблица не оставалась с пустыми значениями.
classifyAllReviews("Загрузка модели и классификация отзывов…");
