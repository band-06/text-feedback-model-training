# Классификатор отзывов

Классификатор на базе `intfloat/multilingual-e5-small` ищет негативные отзывы. При обучении класс `1` соответствовал оценкам 1–2, класс `0` — оценкам выше 2.

- `best_model.pth` — локальные веса обученной модели (около 449 МиБ). Не отслеживаются Git.
- `inference.py` — скрипт предсказаний на MPS (GPU Apple). Если PyTorch не видит MPS, скрипт использует CPU.
- `geo-reviews-dataset-2023.csv` — исходный датасет. Для предсказаний он не требуется. Не отслеживается Git. [Источник датасета](https://www.kaggle.com/datasets/kyakovlev/yandex-geo-reviews-dataset-2023)
- `app.py` — веб-сайт отзывов в стиле Wildberries (Flask): форма анализа отзыва, API `/api/analyze`, демо-выборка реальных отзывов из датасета.
- `templates/` и `static/` — HTML-шаблон и оформление сайта (фиолетовая тема, карточки отзывов).
- `requirements.txt` — зависимости для CLI и сайта (`flask`, `torch`, `transformers`).

## Веб-сайт отзывов

Сайт использует тот же [`ReviewClassifier`](inference.py) и веса `best_model.pth`: при первом обращении к `/api/analyze` модель загружается лениво (веса с диска, токенизатор E5 — из кэша Hugging Face или сети). Лимит — 20 текстов за запрос, до 64 токенов на отзыв.

```bash
# из папки проекта
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt   # Windows
# .venv/bin/pip install -r requirements.txt     # macOS/Linux
.venv\Scripts\python app.py                     # Windows
# .venv/bin/python app.py                       # macOS/Linux
```

Затем откройте <http://127.0.0.1:5000>:
- вставьте один или несколько отзывов (по одному на строку, до 30 шт.) и нажмите «Проанализировать» — появится таблица: класс, вес каждого класса (`negative_score` и `positive_score`, сумма = 1), какой класс набрал больший вес (выделен цветом и галочкой);
- в разделе «Таблица классификации отзывов» кнопка «Классифицировать все отзывы» запускает модель по демо-выборке из `geo-reviews-dataset-2023.csv` и заполняет веса классов в таблице;
- рейтинг отзывов показан звёздами (заполнение 0–5);
- ниже — карточки реальных отзывов из датасета (демо-выборка 24 шт.).

API: `POST /api/analyze` с JSON `{"texts": ["...", "..."]}` → `{"results": [{"text": "...", "label": 1, "negative_score": 0.868, "positive_score": 0.132, "winner": "negative"}]}`; `winner` — класс с большим весом (`negative` или `positive`); `GET /health` — проверка сервера.

## Запуск

Скрипт загружает `best_model.pth` из папки, где лежит `inference.py`. Чтобы использовать другой чекпойнт, передайте `--checkpoint /путь/к/весам.pth`.

Установите зависимости в окружение `imgtranslate`, если они ещё не установлены:

```bash
/opt/miniconda3/bin/conda run -n imgtranslate --no-capture-output python -m pip install "torch>=2.6" "transformers>=4.40,<6"
```

Запустите из папки проекта:

```bash
/opt/miniconda3/bin/conda run -n imgtranslate --no-capture-output python inference.py "Заказ так и не привезли" "Всё понравилось, спасибо!"
```

Если конфигурации и токенизатора ещё нет в кэше Hugging Face, они скачаются при первом запуске. После этого для запуска без сети добавьте `HF_HUB_OFFLINE=1` перед командой. Веса загружаются с диска при каждом запуске.

Отзывы передаются отдельными аргументами в кавычках. Скрипт выводит JSON-массив в порядке аргументов. Поле `negative_score` — оценка негативности от 0 до 1. При значении строго выше 0.5 модель возвращает `label: 1`, иначе `label: 0`. Каждый текст ограничен 64 токенами.

## Новый клон репозитория

Скачайте веса и положите файл под именем `best_model.pth` рядом с `inference.py`. Веса и датасет исключены из отслеживания через `.gitignore`. [Скачать best_model.pth](https://media.githubusercontent.com/media/Koldim2001/text-feedback-model-training/9e73f522fe4111a96e668caf52783a2afada2306/best_model.pth)

При необходимости скачайте исходный CSV. [Скачать датасет](https://media.githubusercontent.com/media/Koldim2001/text-feedback-model-training/9e73f522fe4111a96e668caf52783a2afada2306/geo-reviews-dataset-2023.csv)
