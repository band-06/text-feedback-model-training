import argparse
import json
from pathlib import Path

import torch
from torch import nn
from transformers import AutoConfig, AutoModel, AutoTokenizer

MODEL_NAME = "intfloat/multilingual-e5-small"
CHECKPOINT = Path(__file__).resolve().with_name("best_model.pth")
MAX_LENGTH = 64
THRESHOLD = 0.5


class E5Classifier(nn.Module):
    def __init__(self):
        super().__init__()
        config = AutoConfig.from_pretrained(MODEL_NAME)
        self.model = AutoModel.from_config(config)
        self.classifier = nn.Linear(config.hidden_size, 1)

    def forward(self, input_ids, attention_mask):
        outputs = self.model(input_ids=input_ids, attention_mask=attention_mask)
        mask = attention_mask.unsqueeze(-1).float()
        summed = (outputs.last_hidden_state * mask).sum(dim=1)
        pooled = summed / mask.sum(dim=1).clamp(min=1e-9)
        return self.classifier(pooled).squeeze(-1)


class ReviewClassifier:
    def __init__(self, checkpoint: str | Path = CHECKPOINT):
        checkpoint = Path(checkpoint)
        with checkpoint.open("rb") as file:
            if file.read(64).startswith(b"version https://git-lfs.github.com/spec/v1"):
                raise ValueError(
                    f"{checkpoint} содержит указатель Git LFS. "
                    "Скачайте файл весов по ссылке из README."
                )
            file.seek(0)
            state_dict = torch.load(file, map_location="cpu", weights_only=True)

        self.device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
        self.model = E5Classifier()
        self.model.load_state_dict(state_dict)
        self.model.to(self.device)
        self.model.eval()
        self.tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)

    @torch.inference_mode()
    def predict(self, texts: list[str]) -> list[dict]:
        if not texts:
            return []

        inputs = self.tokenizer(
            texts,
            truncation=True,
            padding="max_length",
            max_length=MAX_LENGTH,
            return_tensors="pt",
        ).to(self.device)
        logits = self.model(inputs["input_ids"], inputs["attention_mask"])
        return [
            {"label": int(score > THRESHOLD), "negative_score": score}
            for score in logits.sigmoid().cpu().tolist()
        ]


def main():
    parser = argparse.ArgumentParser(description="Поиск негативных отзывов.")
    parser.add_argument("texts", nargs="+", metavar="ТЕКСТ")
    parser.add_argument(
        "--checkpoint",
        type=Path,
        default=CHECKPOINT,
        help="Путь к файлу весов (по умолчанию best_model.pth рядом со скриптом)",
    )
    args = parser.parse_args()
    try:
        classifier = ReviewClassifier(args.checkpoint)
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps(classifier.predict(args.texts), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
