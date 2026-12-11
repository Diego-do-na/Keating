"""Configuración de Keating. Todo se puede cambiar con variables de entorno."""
import os

OLLAMA_URL = os.getenv("KEATING_OLLAMA_URL", "http://localhost:11434").rstrip("/")
MODEL = os.getenv("KEATING_MODEL", "qwen2.5:14b")
NUM_CTX = int(os.getenv("KEATING_NUM_CTX", "12288"))
TEMPERATURE = float(os.getenv("KEATING_TEMPERATURE", "0.3"))
TIMEOUT_S = float(os.getenv("KEATING_TIMEOUT", "300"))
# Para modelos con razonamiento (Qwen3): KEATING_THINK=false lo apaga. Vacío = no se envía.
THINK = os.getenv("KEATING_THINK", "").strip().lower()
MAX_PDF_MB = int(os.getenv("KEATING_MAX_PDF_MB", "25"))
