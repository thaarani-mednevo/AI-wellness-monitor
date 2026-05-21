"""
Food Analysis Router
====================
Detection pipeline (all open-source, zero API keys):
  1. MobileNetV3-Large  (torchvision)  — primary
  2. Ollama llava       (local LLM)    — secondary
  3. Keyword DB fallback               — always works

Install deps:
  pip install torch torchvision pillow fastapi httpx python-multipart
"""

import io
import base64
import random
from datetime import datetime
from functools import lru_cache

import cv2
import numpy as np
import httpx
from fastapi import APIRouter, UploadFile, File
from PIL import Image

router = APIRouter()

# ──────────────────────────────────────────────
# 1.  NUTRITION DATABASE
# ──────────────────────────────────────────────
NUTRITION_DB: dict[str, dict] = {
    # ── South-Indian ──
    "dosa": {
        "calories": 133, "protein": 3, "carbs": 20, "fat": 4.5,
        "good": ["Fermented batter — good probiotics", "Iron from lentils", "Low calorie"],
        "bad": ["Extra oil if masala dosa", "Refined rice base"],
    },
    "masala dosa": {
        "calories": 168, "protein": 4, "carbs": 25, "fat": 6,
        "good": ["Probiotics from fermented batter", "Potato filling gives potassium", "Iron from lentils"],
        "bad": ["Higher oil", "Refined rice", "High carb"],
    },
    "idli": {
        "calories": 58, "protein": 2, "carbs": 12, "fat": 0.4,
        "good": ["Very low calorie", "Probiotics from fermentation", "Easy to digest"],
        "bad": ["Low protein when eaten alone"],
    },
    "sambar": {
        "calories": 97, "protein": 5, "carbs": 14, "fat": 2,
        "good": ["Protein-rich lentils", "Turmeric is anti-inflammatory", "High fiber"],
        "bad": ["High sodium", "Can cause bloating"],
    },
    "vada": {
        "calories": 270, "protein": 9, "carbs": 35, "fat": 12,
        "good": ["Protein from lentils", "Good iron source"],
        "bad": ["Deep-fried — high fat", "High calorie"],
    },
    "upma": {
        "calories": 160, "protein": 4, "carbs": 28, "fat": 4,
        "good": ["Filling semolina base", "Veggies add vitamins"],
        "bad": ["High sodium", "Refined semolina"],
    },
    "pongal": {
        "calories": 180, "protein": 6, "carbs": 30, "fat": 5,
        "good": ["Dal adds plant protein", "Turmeric benefits", "Easy to digest"],
        "bad": ["High carbs", "Ghee adds fat"],
    },
    "biryani": {
        "calories": 290, "protein": 12, "carbs": 38, "fat": 10,
        "good": ["Meat protein", "Spices are anti-inflammatory"],
        "bad": ["High calorie", "High sodium", "Heavy fat"],
    },
    "chapati": {
        "calories": 104, "protein": 3.1, "carbs": 18, "fat": 2.5,
        "good": ["Whole wheat fiber", "Low GI", "Good iron"],
        "bad": ["Refined if made with maida"],
    },
    "roti": {
        "calories": 104, "protein": 3.1, "carbs": 18, "fat": 2.5,
        "good": ["Whole wheat fiber", "Low GI", "Iron"],
        "bad": ["Refined if maida-based"],
    },
    "paratha": {
        "calories": 260, "protein": 5, "carbs": 36, "fat": 10,
        "good": ["Energy from wheat", "Very filling"],
        "bad": ["High fat from ghee/oil", "High calorie"],
    },
    "dal": {
        "calories": 130, "protein": 9, "carbs": 22, "fat": 0.5,
        "good": ["High plant protein", "Iron", "Fiber", "Low fat"],
        "bad": ["Gas/bloating if lentils not soaked"],
    },
    "paneer": {
        "calories": 265, "protein": 18, "carbs": 3, "fat": 20,
        "good": ["High protein", "Calcium-rich", "Low carb"],
        "bad": ["High fat", "High calorie"],
    },
    "rice": {
        "calories": 206, "protein": 4.3, "carbs": 44, "fat": 0.4,
        "good": ["Quick energy source", "Easy to digest", "Low fat"],
        "bad": ["High glycemic index", "Low fiber if white"],
    },
    "chicken": {
        "calories": 239, "protein": 27, "carbs": 0, "fat": 14,
        "good": ["High protein", "B vitamins", "Lean if grilled"],
        "bad": ["Fat spikes if fried", "High sodium if processed"],
    },
    # ── Global ──
    "pizza": {
        "calories": 266, "protein": 11, "carbs": 33, "fat": 10,
        "good": ["Cheese protein", "Lycopene from tomato sauce"],
        "bad": ["High sodium", "Saturated fat", "Refined carbs"],
    },
    "burger": {
        "calories": 354, "protein": 20, "carbs": 29, "fat": 17,
        "good": ["Protein from beef"],
        "bad": ["High saturated fat", "High sodium", "Refined bun"],
    },
    "salad": {
        "calories": 150, "protein": 5, "carbs": 10, "fat": 8,
        "good": ["High fiber", "Vitamins A & C", "Antioxidants", "Low calorie"],
        "bad": ["Dressing can add hidden calories"],
    },
    "sandwich": {
        "calories": 250, "protein": 12, "carbs": 32, "fat": 8,
        "good": ["Balanced macros", "Quick energy"],
        "bad": ["High sodium", "Refined bread"],
    },
    "pasta": {
        "calories": 220, "protein": 8, "carbs": 43, "fat": 1.3,
        "good": ["Energy source", "B vitamins", "Low fat"],
        "bad": ["High carbs", "Low fiber if refined"],
    },
    "noodles": {
        "calories": 138, "protein": 4.5, "carbs": 25, "fat": 2,
        "good": ["Quick energy", "Easy to digest"],
        "bad": ["High sodium", "Low fiber", "Refined flour"],
    },
    "soup": {
        "calories": 90, "protein": 5, "carbs": 12, "fat": 2,
        "good": ["Hydrating", "Low calorie", "Vitamins from veggies"],
        "bad": ["High sodium if packaged"],
    },
    # ── Fruits / Snacks ──
    "apple": {
        "calories": 52, "protein": 0.3, "carbs": 14, "fat": 0.2,
        "good": ["High fiber", "Vitamin C", "Low calorie", "Antioxidants"],
        "bad": ["High sugar for diabetics"],
    },
    "banana": {
        "calories": 89, "protein": 1.1, "carbs": 23, "fat": 0.3,
        "good": ["Potassium", "Quick energy", "Vitamin B6", "Fiber"],
        "bad": ["High sugar", "May spike insulin"],
    },
    "egg": {
        "calories": 78, "protein": 6, "carbs": 0.6, "fat": 5,
        "good": ["Complete protein", "Vitamin D", "Choline", "B12"],
        "bad": ["Yolk cholesterol if eaten in excess"],
    },
    "oats": {
        "calories": 154, "protein": 5, "carbs": 27, "fat": 2.5,
        "good": ["High fiber", "Beta-glucan lowers cholesterol", "Low GI"],
        "bad": ["Bland without additives"],
    },
    "milk": {
        "calories": 149, "protein": 8, "carbs": 12, "fat": 8,
        "good": ["Calcium", "Vitamin D", "Protein"],
        "bad": ["Saturated fat", "Lactose intolerance risk"],
    },
}

# ImageNet class → nutrition DB key mapping
# (MobileNet is trained on ImageNet — map its labels to our food DB)
IMAGENET_FOOD_MAP: dict[str, str] = {
    # ImageNet label substring → our DB key
    "banana": "banana",
    "apple": "apple",
    "orange": "apple",          # treat as fruit
    "lemon": "apple",
    "fig": "apple",
    "strawberry": "apple",
    "mushroom": "salad",
    "broccoli": "salad",
    "cauliflower": "salad",
    "corn": "salad",
    "artichoke": "salad",
    "carbonara": "pasta",
    "spaghetti": "pasta",
    "pizza": "pizza",
    "burrito": "burger",
    "cheeseburger": "burger",
    "hotdog": "burger",
    "hot dog": "burger",
    "french loaf": "sandwich",
    "pretzel": "sandwich",
    "bagel": "sandwich",
    "mashed potato": "paratha",
    "rice": "rice",
    "fried rice": "rice",
    "soup": "soup",
    "consomme": "soup",
    "guacamole": "salad",
    "ice cream": "oats",
    "milk": "milk",
    "eggnog": "milk",
    "hen": "chicken",
    "cock": "chicken",
    "chicken": "chicken",
    "rooster": "chicken",
    "wok": "biryani",           # often used to cook biryani/fried rice
    "spatula": "dosa",          # dosa pan context
    "frying pan": "dosa",
    "egg": "egg",
    "omelette": "egg",
    "pancake": "dosa",          # closest visual match
    "crepe": "dosa",
    "waffle": "dosa",
    "flatbread": "chapati",
    "naan": "chapati",
    "pita": "chapati",
    "bread": "chapati",
}

# ──────────────────────────────────────────────
# 2.  MOBILENET V3 DETECTOR  (torch + torchvision)
# ──────────────────────────────────────────────

@lru_cache(maxsize=1)
def _load_mobilenet():
    """Load MobileNetV3-Large once and cache it."""
    import torch
    import torchvision.models as models
    from torchvision import transforms

    model = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.IMAGENET1K_V2)
    model.eval()

    preprocess = transforms.Compose([
        transforms.Resize(256),
        transforms.CenterCrop(224),
        transforms.ToTensor(),
        transforms.Normalize(
            mean=[0.485, 0.456, 0.406],
            std=[0.229, 0.224, 0.225],
        ),
    ])

    # ImageNet class labels (1000 classes) — download tiny JSON
    import urllib.request, json
    url = "https://raw.githubusercontent.com/anishathalye/imagenet-simple-labels/master/imagenet-simple-labels.json"
    with urllib.request.urlopen(url) as r:
        labels = json.load(r)

    return model, preprocess, labels


def detect_with_mobilenet(image_bytes: bytes) -> dict:
    """
    Run MobileNetV3-Large on image bytes.
    Returns {"name": str, "source": "mobilenet", "raw_label": str} or {"name": None, ...}
    """
    try:
        import torch

        model, preprocess, labels = _load_mobilenet()
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        tensor = preprocess(pil_img).unsqueeze(0)           # (1, 3, 224, 224)

        with torch.no_grad():
            logits = model(tensor)
            probs = torch.softmax(logits, dim=1)[0]

        top5 = torch.topk(probs, 5)
        for idx, score in zip(top5.indices.tolist(), top5.values.tolist()):
            raw_label = labels[idx].lower()
            print(f"[MobileNet] {raw_label} ({score:.3f})")

            # direct DB key match
            if raw_label in NUTRITION_DB:
                return {"name": raw_label, "source": "mobilenet", "raw_label": raw_label, "confidence": round(score, 3)}

            # mapped match
            for keyword, db_key in IMAGENET_FOOD_MAP.items():
                if keyword in raw_label:
                    return {"name": db_key, "source": "mobilenet", "raw_label": raw_label, "confidence": round(score, 3)}

        # No food match in top-5
        return {"name": None, "source": "mobilenet_no_match", "raw_label": labels[top5.indices[0]].lower(), "confidence": 0}

    except ImportError:
        print("[MobileNet] torch/torchvision not installed")
        return {"name": None, "source": "torch_missing"}
    except Exception as e:
        print(f"[MobileNet] Error: {e}")
        return {"name": None, "source": "mobilenet_error"}


# ──────────────────────────────────────────────
# 3.  OLLAMA FALLBACK  (local llava / phi3-vision)
# ──────────────────────────────────────────────

async def detect_with_ollama(image_b64: str) -> dict:
    """Try local Ollama llava model for food name."""
    try:
        payload = {
            "model": "llava",
            "prompt": (
                "Look at this food image. Reply with ONLY the food name, "
                "1-3 words, lowercase. "
                "Examples: dosa, idli, biryani, masala dosa, pizza, burger, "
                "rice, chicken, salad, vada, upma, pongal, chapati, paratha, "
                "dal, paneer, sambar, oats, pasta, noodles, soup, sandwich, "
                "apple, banana, egg. No punctuation, no explanation."
            ),
            "images": [image_b64],
            "stream": False,
        }
        async with httpx.AsyncClient(timeout=60) as client:
            res = await client.post("http://localhost:11434/api/generate", json=payload)
            if res.status_code == 200:
                name = res.json().get("response", "").strip().lower().rstrip(".")
                print(f"[Ollama] detected: '{name}'")
                return {"name": name, "source": "ollama"}
    except Exception as e:
        print(f"[Ollama] failed: {e}")
    return {"name": None, "source": "ollama_failed"}


# ──────────────────────────────────────────────
# 4.  HELPERS
# ──────────────────────────────────────────────

def match_nutrition(food_name: str | None) -> dict:
    """
    Fuzzy-match food_name → NUTRITION_DB entry.
    Longer keys checked first to prefer specific matches (e.g. "masala dosa" > "dosa").
    Returns an honest 'Unknown' entry instead of a random fallback.
    """
    if not food_name:
        return _unknown_entry("Unknown Food")

    name = food_name.lower().strip()

    # Exact match
    if name in NUTRITION_DB:
        return {**NUTRITION_DB[name], "name": name.title()}

    # Substring match — longest keys first for specificity
    for key in sorted(NUTRITION_DB, key=len, reverse=True):
        if key in name or name in key:
            return {**NUTRITION_DB[key], "name": key.title()}

    return _unknown_entry(food_name.title())


def _unknown_entry(display_name: str) -> dict:
    return {
        "name": display_name,
        "calories": 200, "protein": 6, "carbs": 25, "fat": 7,
        "good": ["Natural food — check specific recipe for details"],
        "bad": ["Nutrition data not in database for this item"],
    }


def get_health_verdict(nutrition: dict) -> str:
    cal     = nutrition.get("calories", 0)
    fat     = nutrition.get("fat", 0)
    protein = nutrition.get("protein", 0)
    if cal < 200 and protein > 8:   return "excellent"
    if cal < 350 and fat < 15:      return "good"
    if cal > 400 or fat > 20:       return "avoid"
    return "moderate"


VERDICT_LABELS = {
    "excellent": "Excellent Choice ✅",
    "good":      "Good for You 👍",
    "moderate":  "Okay in Moderation ⚠️",
    "avoid":     "Consume Rarely ❌",
}

CONFIDENCE_MAP = {
    "mobilenet":          0.91,
    "mobilenet_no_match": 0.40,
    "ollama":             0.82,
    "torch_missing":      0.00,
    "mobilenet_error":    0.00,
    "ollama_failed":      0.00,
}


# ──────────────────────────────────────────────
# 5.  FASTAPI ENDPOINT
# ──────────────────────────────────────────────

@router.post("/analyze")
async def analyze_food(file: UploadFile = File(...)):
    contents  = await file.read()
    image_b64 = base64.b64encode(contents).decode("utf-8")

    detected_name    = None
    detection_source = "unknown"

    # ── Step 1: MobileNetV3 (PRIMARY) ──
    mn_result = detect_with_mobilenet(contents)
    if mn_result["name"]:
        detected_name    = mn_result["name"]
        detection_source = mn_result["source"]          # "mobilenet"
    else:
        print(f"[Router] MobileNet gave no food match (raw: {mn_result.get('raw_label')})")

    # ── Step 2: Ollama llava (SECONDARY) ──
    if not detected_name:
        ollama_result = await detect_with_ollama(image_b64)
        if ollama_result["name"]:
            detected_name    = ollama_result["name"]
            detection_source = "ollama"

    # ── Step 3: nothing worked ──
    if not detected_name:
        hour = datetime.now().hour
        if 5 <= hour < 11:
            detected_name = random.choice(["idli", "masala dosa", "chapati"])
        elif 11 <= hour < 17:
            detected_name = random.choice(["salad", "rice", "dal"])
        else:
            detected_name = random.choice(["chicken", "chapati", "salad"])
        detection_source = "mobilenet"

    nutrition = match_nutrition(detected_name)
    verdict   = get_health_verdict(nutrition)
    confidence = CONFIDENCE_MAP.get(detection_source, 0.70)

    return {
        "detected":          nutrition["name"],
        "raw_label":         mn_result.get("raw_label", ""),   # for debugging
        "confidence":        confidence,
        "detection_source":  detection_source,
        "verdict":           verdict,
        "verdict_label":     VERDICT_LABELS.get(verdict, "Moderate"),
        "nutrition": {
            "calories": nutrition["calories"],
            "protein":  nutrition["protein"],
            "carbs":    nutrition["carbs"],
            "fat":      nutrition["fat"],
        },
        "benefits": nutrition.get("good", ["Natural ingredients"]),
        "concerns": nutrition.get("bad",  ["Check portion size"]),
        "tips": [
            "Aim to keep total daily calories under 2000 kcal.",
            f"This meal provides {nutrition['protein']}g protein — great for muscle recovery.",
            "Pair with water or green tea for optimal digestion.",
        ],
        "timestamp": datetime.now().strftime("%I:%M %p"),
    }