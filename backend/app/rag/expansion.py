"""Expansión controlada de consultas jurídicas de contratos."""

from __future__ import annotations

import re
import unicodedata


TABLA_EXPANSION: dict[str, tuple[str, ...]] = {
    "pena convencional": ("cláusula penal", "pena", "responsabilidad"),
    "clausula penal": ("cláusula penal", "pena", "responsabilidad"),
    "deposito en garantia": ("depósito", "garantía", "fianza"),
    "deposito": ("depósito", "garantía", "fianza"),
    "jurisdiccion merida": ("competencia territorial", "sumisión expresa", "domicilio"),
    "jurisdiccion": ("competencia territorial", "sumisión expresa", "domicilio"),
    "subordinacion laboral": ("subordinación", "relación de trabajo", "prestación de un trabajo personal"),
    "subordinacion": ("subordinación", "relación de trabajo"),
    "trabajador subordinado": ("subordinación", "relación de trabajo"),
    "intereses moratorios": ("interés moratorio", "mora", "incumplimiento"),
    "intereses de mora": ("interés moratorio", "mora", "incumplimiento"),
    "prestacion de servicios": ("contrato de prestación de servicios", "servicios técnicos", "honorario"),
    "servicios profesionales": ("contrato de prestación de servicios", "servicios técnicos", "honorario"),
    "arrendamiento": ("contrato de arrendamiento", "renta", "uso temporal"),
    "renta atrasada": ("arrendamiento", "mora", "rescisión"),
    "datos personales": ("datos personales", "tratamiento", "consentimiento", "titular"),
    "proteccion de datos": ("datos personales", "tratamiento", "privacidad"),
    "compraventa": ("contrato de compraventa", "precio cierto", "propiedad"),
    "venta mercantil": ("contrato mercantil", "compraventa", "comercio"),
    "contrato mercantil": ("contrato mercantil", "comercio", "compraventa"),
    "incumplimiento": ("mora", "resolución", "rescisión", "daños"),
    "rescision": ("rescisión", "resolución", "incumplimiento"),
    "indemnizacion": ("indemnización", "daños", "perjuicios"),
    "confidencialidad": ("datos personales", "privacidad", "información"),
    "pago anticipado": ("pago anticipado", "arrendamiento", "renta"),
}


def _sin_acento(texto: str) -> str:
    normalizado = unicodedata.normalize("NFD", texto.lower())
    return "".join(c for c in normalizado if unicodedata.category(c) != "Mn")


def _normalizar(texto: str) -> str:
    return re.sub(r"\s+", " ", _sin_acento(texto)).strip()


def expandir_consulta(consulta: str) -> str:
    """Devuelve la consulta original seguida de términos legales añadidos."""
    consulta_n = _normalizar(consulta)
    añadidos: list[str] = []
    for clave, términos in TABLA_EXPANSION.items():
        if clave in consulta_n:
            for término in términos:
                término_n = _normalizar(término)
                if término_n not in consulta_n and término_n not in [(_normalizar(x)) for x in añadidos]:
                    añadidos.append(término)
    if not añadidos:
        return consulta
    return consulta + " " + " ".join(añadidos)


def obtener_terminos_expansion(consulta: str) -> tuple[str, ...]:
    """Lista los términos legales añadidos sin modificar la consulta original."""
    consulta_n = _normalizar(consulta)
    términos: list[str] = []
    for clave, candidatos in TABLA_EXPANSION.items():
        if clave in consulta_n:
            for término in candidatos:
                if término not in términos:
                    términos.append(término)
    return tuple(términos)
