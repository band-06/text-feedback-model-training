"""Веб-приложение «Отзывы WB» — сайт отзывов в стиле Wildberries.

Загружает веса best_model.pth через inference.ReviewClassifier и использует
geo-reviews-dataset-2023.csv как источник демо-отзывов. Большие файлы
(веса и датасет) не отслеживаются Git — см. .gitignore.

Запуск:
    python app.py
    затем откройте http://127.0.0.1:5000
"""

import csv
import random
from pathlib import Path

from flask import Flask, jsonify, render_template, request

from inference import ReviewClassifier

BASE_DIR = Path(__file__).resolve().parent
DATASET = BASE_DIR / "geo-reviews-dataset-2023.csv"
DATASET_SAMPLE = 20000
MAX_TEXTS_PER_REQUEST = 30

app = Flask(__name__)
classifier = None


def get_classifier() -> ReviewClassifier:
    """Ленивая загрузка весов best_model.pth при первом запросе."""
    global classifier
    if classifier is None:
        classifier = ReviewClassifier()
    return classifier


def load_demo_reviews(limit: int = 24) -> list[dict]:
    """Читает сэмпл реальных отзывов из датасета для главной страницы."""
    reviews: list[dict] = []
    if not DATASET.exists():
        return reviews
    with DATASET.open("r", encoding="utf-8", errors="replace", newline="") as file:
        reader = csv.DictReader(file)
        for row in reader:
            text = (row.get("text") or "").strip()
            if len(text) < 40:
                continue
            reviews.append(
                {
                    "name": (row.get("name_ru") or "Место").strip(),
                    "address": (row.get("address") or "").strip(),
                    "rating": (row.get("rating") or "").strip().rstrip("."),
                    "rubrics": (row.get("rubrics") or "").strip(),
                    "text": text,
                }
            )
            if len(reviews) >= DATASET_SAMPLE:
                break
    random.seed(42)
    return random.sample(reviews, min(limit, len(reviews)))


@app.route("/")
def index():
    return render_template("index.html", reviews=load_demo_reviews())


@app.route("/api/analyze", methods=["POST"])
def analyze():
    data = request.get_json(silent=True) or {}
    texts = data.get("texts") or []
    single = data.get("text")
    if single and not texts:
        texts = [single]
    texts = [str(text).strip() for text in texts if str(text).strip()]
    if not texts:
        return jsonify({"error": "Передайте хотя бы один текст отзыва."}), 400
    if len(texts) > MAX_TEXTS_PER_REQUEST:
        return jsonify({"error": f"Не больше {MAX_TEXTS_PER_REQUEST} текстов за раз."}), 400
    try:
        results = get_classifier().predict(texts)
    except Exception as error:  # noqa: BLE001 — показываем ошибку пользователю
        return jsonify({"error": f"Ошибка модели: {error}"}), 500
    for text, item in zip(texts, results):
        # negative_score — вероятность класса 1 (негатив); second-tone — вес класса 0.
        negative = float(item["negative_score"])
        positive = 1.0 - negative
        item["text"] = text
        item["positive_score"] = round(positive, 6)
        item["negative_score"] = round(negative, 6)
        # Победитель — класс с большим весом (порог 0.5, как в inference.py).
        item["winner"] = "negative" if negative >= positive else "positive"
    return jsonify({"results": results})


@app.route("/health")
def health():
    return jsonify({"status": "ok", "model": "intfloat/multilingual-e5-small"})


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=False)
