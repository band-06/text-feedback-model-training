# Классификатор отзывов

Классификатор на базе `intfloat/multilingual-e5-small` ищет негативные отзывы. При обучении класс `1` соответствовал оценкам 1–2, класс `0` — оценкам выше 2.

- `best_model.pth` — локальные веса обученной модели (около 449 МиБ).
- `inference.py` — скрипт предсказаний на MPS (GPU Apple). Если PyTorch не видит MPS, скрипт использует CPU.
- `geo-reviews-dataset-2023.csv` — исходный датасет. Для предсказаний он не требуется. [Источник датасета](https://www.kaggle.com/datasets/kyakovlev/yandex-geo-reviews-dataset-2023)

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
