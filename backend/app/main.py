"""Keating API. Correr: cd backend && uvicorn app.main:app --reload --port 8010"""
from __future__ import annotations

import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import config, ingest, llm, store
from .routes import informe, juicio, sparring
from .schemas import ContratoOut


@asynccontextmanager
async def lifespan(app: FastAPI):
    asyncio.create_task(llm.warmup())
    yield


app = FastAPI(title="Keating", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"], allow_methods=["*"], allow_headers=["*"])
app.include_router(sparring.router)
app.include_router(juicio.router)
app.include_router(informe.router)


@app.get("/api/status")
async def status():
    return await llm.status()


@app.post("/api/contrato", response_model=ContratoOut)
async def subir_contrato(archivo: UploadFile = File(...)):
    data = await archivo.read()
    if len(data) > config.MAX_PDF_MB * 1024 * 1024:
        raise HTTPException(413, f"El PDF pasa de {config.MAX_PDF_MB} MB")
    nombre = archivo.filename or "contrato.pdf"
    if nombre.lower().endswith(".txt"):
        texto = data.decode("utf-8", errors="ignore")
    else:
        try:
            texto = ingest.pdf_a_texto(data)
        except Exception as exc:  # PDF dañado o no es PDF
            raise HTTPException(400, f"No pude leer el PDF: {exc}") from exc
    if len(texto.strip()) < 100:
        raise HTTPException(422, "El PDF no tiene texto (¿es un escaneo?)")
    preambulo, clausulas = ingest.dividir(texto)
    return store.guardar(ingest.titulo_de(texto, nombre), preambulo, clausulas)
