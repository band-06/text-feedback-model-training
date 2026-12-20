// Логика страницы: отправка отзыва в /api/analyze и отображение результата.
const analyzeBtn = document.getElementById("analyzeBtn");
const sampleBtn = document.getElementById("sampleBtn");
const reviewInput = document.getElementById("reviewInput");
const resultBox = document.getElementById("resultBox");
const resultBadge = document.getElementById("resultBadge");
const resultMeter = document.getElementById("resultMeter");
const resultScore = document.getElementById("resultScore");
const resultLabel = document.getElementById("resultLabel");
const progressBar = document.getElementById("progressBar");
const modelStatus = document.getElementById("modelStatus");

const SAMPLES = [
  "Заказ так и не привезли, деньги тоже не вернули. Ужасный сервис!",
  "Всё понравилось, доставка быстрая, товар качественный. Спасибо!",
  "Товар пришёл битый, поддержка молчит вторую неделю. Больше не закажу.",
  "Нормально, но курьер опоздал на час без предупреждения.",
];

sampleBtn.addEventListener("click", () => {
  reviewInput.value = SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
});

analyzeBtn.addEventListener("click", async () => {
  const text = reviewInput.value.trim();
  if (!text) {
    reviewInput.focus();
    return;
  }

  analyzeBtn.disabled = true;
  modelStatus.textContent = "Загрузка весов best_model.pth и предсказание…";
  progressBar.style.width = "55%";

  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ texts: [text] }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Ошибка запроса");
    }

    const result = data.results[0];
    const negative = result.negative_score;
    const isNegative = result.label === 1;

    resultBox.hidden = false;
    resultBadge.textContent = isNegative ? "Негативный" : "Нейтральный / позитивный";
    resultBadge.className = "wb-badge " + (isNegative ? "wb-badge--neg" : "wb-badge--pos");
    resultScore.textContent = negative.toFixed(2);
    resultMeter.style.width = (negative * 100).toFixed(1) + "%";
    resultLabel.textContent = String(result.label);
    progressBar.style.width = "100%";
    modelStatus.textContent = "Модель готова. Веса загружены.";
  } catch (error) {
    resultBox.hidden = false;
    resultBadge.textContent = "Ошибка";
    resultBadge.className = "wb-badge wb-badge--neg";
    resultScore.textContent = "—";
    resultMeter.style.width = "0";
    resultLabel.textContent = String(error.message || error);
    modelStatus.textContent = "Не удалось получить предсказание.";
  } finally {
    analyzeBtn.disabled = false;
  }
});
