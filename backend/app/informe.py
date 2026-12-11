"""Informe de auditoría: resumen ejecutivo (Qwen local) y HTML imprimible. Sin recursos externos."""
from __future__ import annotations

import re
from datetime import datetime
from html import escape

from . import llm, store
from .schemas import Fundamento, InformeIn

AVISO = "Simulación con fines de preparación. No constituye asesoría legal."
LOCAL = "Generado localmente: este contrato no salió de esta computadora."
_ORDEN = {"alto": 0, "medio": 1, "bajo": 2}


def _e(valor: object) -> str:
    return escape(str(valor if valor is not None else ""), quote=True)


def _fundamentos(body: InformeIn) -> list[Fundamento]:
    """Fundamentos únicos (ley+artículo) de ataques, defensas y veredicto, en orden."""
    vistos: set[tuple[str, str, str]] = set()
    out: list[Fundamento] = []
    fuentes = [a.fundamentos for a in body.ataques] + [d.resultado.fundamentos for d in body.defensas]
    if body.veredicto:
        fuentes.append(body.veredicto.fundamentos)
    for lista in fuentes:
        for f in lista:
            clave = (f.ley, f.articulo, f.tipo)
            if clave not in vistos:
                vistos.add(clave)
                out.append(f)
    return out


def _etiqueta(f: Fundamento) -> str:
    return f"{f.ley} art. {f.articulo}" if f.articulo else f.ley


def _quitar_todas_las_citas(texto: str) -> str:
    """Quita toda cita explícita a un artículo (fallo cerrado)."""
    patron = re.compile(
        r"(?:CCJ|CCF|Código(?:\s+(?:Civil|Federal|de\s+Jalisco)){1,4})\s*(?:art(?:í?culos?)?\.?\s*)?\d+(?:-[A-Za-z0-9]+)?"
        r"|\bart(?:í?culos?)?\.?\s*\d+(?:-[A-Za-z0-9]+)?(?:\s+(?:del?|de la)\s+(?:CCJ|CCF|Código(?:\s+(?:Civil|Federal|de\s+Jalisco)){1,4}))?",
        re.IGNORECASE,
    )
    return " ".join(patron.sub("", texto).split())


def _limpiar_citas(texto: str, fundamentos: list[Fundamento]) -> str:
    """Quita las citas que no estén respaldadas por los fundamentos recuperados.

    Falla cerrado: si no hay fundamentos o la validación falla por cualquier motivo,
    se quitan TODAS las citas explícitas de artículos.
    """
    permitidos = [{"ley": f.ley, "articulo": f.articulo} for f in fundamentos if f.articulo]
    if not permitidos:
        return _quitar_todas_las_citas(texto)
    try:
        from .rag import validar_citas
        _, _, invalidas = validar_citas(texto, permitidos)
    except Exception:
        return _quitar_todas_las_citas(texto)
    for cita in sorted(set(invalidas), key=len, reverse=True):
        texto = texto.replace(cita, "")
    return " ".join(texto.split()) if invalidas else texto.strip()


def conteos(body: InformeIn) -> dict[str, int]:
    c = {"alto": 0, "medio": 0, "bajo": 0}
    for a in body.ataques:
        if a.riesgo in c:
            c[a.riesgo] += 1
    return c


def _datos_para_resumen(body: InformeIn, titulo: str) -> str:
    c = conteos(body)
    lineas = [f"Contrato: {titulo}. El usuario representa al {body.rol_usuario}.",
              f"Riesgos: {c['alto']} altos, {c['medio']} medios, {c['bajo']} bajos."]
    defs = {d.n: d for d in body.defensas}
    for a in sorted(body.ataques, key=lambda a: _ORDEN.get(a.riesgo, len(_ORDEN))):
        d = defs.get(a.n)
        extra = f" Defensa calificada {d.resultado.puntaje}/100." if d else " Sin defender."
        lineas.append(f"- Cláusula {a.n} ({a.riesgo}): {a.ataque}{extra}")
    v = body.veredicto
    if v:
        lineas.append(f"Juicio simulado: actor {v.prob_actor}%, demandado {v.prob_demandado}%. {v.resumen}")
        lineas += [f"- Argumento débil: {x}" for x in v.argumentos_debiles]
        lineas.append(f"Cláusulas decisivas: {v.clausulas_decisivas}")
    return "\n".join(lineas)


async def resumen_ejecutivo(body: InformeIn, titulo: str) -> str:
    """5 a 8 líneas para el abogado. Si Ollama falla, un resumen determinista."""
    fundamentos = _fundamentos(body)
    contexto = "\n".join(f"- {_etiqueta(f)}: {f.extracto}" for f in fundamentos)
    system = (
        "Eres un abogado mexicano que prepara a un colega para negociar o litigar un contrato. "
        "Escribe en español de México, directo y sin adornos.\n"
        "Nunca inventes números de artículo: solo cita los de FUNDAMENTOS DISPONIBLES; "
        "si no estás seguro, cita la ley sin número."
    )
    user = (
        f"{_datos_para_resumen(body, titulo)}\n\n"
        f"FUNDAMENTOS DISPONIBLES (solo puedes citar estos):\n{contexto or '(ninguno)'}\n\n"
        "Escribe un resumen ejecutivo de 5 a 8 líneas para el abogado: principales riesgos, "
        "qué cláusulas renegociar primero y cómo salió el juicio si lo hubo. Solo texto, sin encabezados."
    )
    try:
        texto = await llm.chat(system, [{"role": "user", "content": user}])
    except Exception:
        texto = ""
    texto = _limpiar_citas(texto or "", fundamentos) if texto and texto.strip() else ""
    if not texto:
        c = conteos(body)
        texto = (f"Se atacaron {len(body.ataques)} cláusulas: {c['alto']} de riesgo alto, "
                 f"{c['medio']} medio y {c['bajo']} bajo. No se pudo generar el resumen con el modelo local.")
    return texto


def _clase(r: str) -> str:
    return r if r in _ORDEN else "bajo"


def _fund_html(lista: list[Fundamento]) -> str:
    if not lista:
        return '<span class="mut">—</span>'
    return "<br>".join(_e(_etiqueta(f)) for f in lista)


_CSS = """
@page { size: A4; margin: 18mm; }
:root { --bg:#FFFFFF; --soft:#F2F4F3; --borde:#DFE3E1; --texto:#111815; --sec:#3B4540; --mut:#58625D;
  --verde:#234A39; --verde-s:#E6EDEA; --ama:#7A5410; --ama-s:#F7F0E1; --rojo:#8F2F27; --rojo-s:#F6E6E4; }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--texto); font:11pt/1.45 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif; }
.mono { font-family: ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-variant-numeric: tabular-nums; }
.mut { color: var(--mut); }
h1,h2 { font-family: Georgia,"Times New Roman",serif; letter-spacing:-.02em; }
h2 { font-size:15pt; margin:0 0 8px; padding-top:4px; border-bottom:1px solid var(--borde); padding-bottom:4px; }
section { margin: 0 0 18px; }
.portada { page-break-after: always; min-height: 240mm; display:flex; flex-direction:column; justify-content:center; }
.marca { font-family:Georgia,serif; font-weight:600; font-size:34pt; color:var(--verde); letter-spacing:-.03em; }
.portada h1 { font-size:22pt; margin:6px 0 24px; font-weight:600; }
.meta { font-size:11pt; line-height:1.8; }
.meta b { display:inline-block; min-width:90px; font-size:8.5pt; letter-spacing:.08em; text-transform:uppercase; color:var(--mut); font-weight:500; }
.local { margin-top:28px; padding:10px 14px; border:1px solid var(--verde); background:var(--verde-s); color:var(--verde); border-radius:6px; }
.semaforo { display:flex; gap:10px; }
.semaforo div { flex:1; border:1px solid var(--borde); border-radius:6px; padding:8px 12px; }
.semaforo .n { font-size:22pt; font-weight:600; }
.semaforo .t { font-size:8.5pt; letter-spacing:.08em; text-transform:uppercase; }
.alto { background:var(--rojo-s); color:var(--rojo); border-color:var(--rojo) !important; }
.medio { background:var(--ama-s); color:var(--ama); border-color:var(--ama) !important; }
.bajo { background:var(--verde-s); color:var(--verde); border-color:var(--verde) !important; }
table { width:100%; border-collapse:collapse; font-size:9pt; }
th { text-align:left; background:var(--soft); font-size:8pt; letter-spacing:.06em; text-transform:uppercase; color:var(--mut); }
th,td { border:1px solid var(--borde); padding:5px 6px; vertical-align:top; }
tr { page-break-inside: avoid; }
.tag { display:inline-block; padding:0 6px; border:1px solid; border-radius:9px; font-size:8pt; font-weight:600; text-transform:uppercase; }
.resumen p { margin:0 0 6px; white-space:pre-wrap; }
.barra { display:flex; gap:24px; font-size:14pt; margin-bottom:8px; }
.anexo li { margin-bottom:8px; page-break-inside:avoid; }
.aviso { margin-top:20px; padding-top:8px; border-top:1px solid var(--borde); font-size:9pt; color:var(--mut); }
"""


def construir_html(body: InformeIn, titulo: str, resumen: str, clausulas: dict[int, str], ahora: datetime | None = None) -> str:
    ahora = ahora or datetime.now()
    fecha = ahora.strftime("%d/%m/%Y %H:%M")
    c = conteos(body)
    defs = {d.n: d for d in body.defensas}
    p: list[str] = []
    p.append(f"""<section class="portada"><div class="marca">KEATING</div>
<h1>Informe de preparación</h1>
<div class="meta"><div><b>Contrato</b> {_e(titulo)}</div><div><b>Rol</b> {_e(body.rol_usuario)}</div>
<div><b>Fecha y hora</b> <span class="mono">{_e(fecha)}</span></div></div>
<div class="local">{_e(LOCAL)}</div></section>""")
    lineas_resumen = [x for x in resumen.split("\n") if x.strip()]
    parrafos = "".join(f"<p>{_e(x)}</p>" for x in lineas_resumen)
    p.append(f'<section class="resumen"><h2>Resumen ejecutivo</h2>{parrafos}</section>')
    p.append(f"""<section><h2>Semáforo de riesgos</h2><div class="semaforo">
<div class="alto"><div class="n mono">{c['alto']}</div><div class="t">Alto</div></div>
<div class="medio"><div class="n mono">{c['medio']}</div><div class="t">Medio</div></div>
<div class="bajo"><div class="n mono">{c['bajo']}</div><div class="t">Bajo</div></div></div></section>""")

    filas = []
    for a in sorted(body.ataques, key=lambda a: (_ORDEN.get(a.riesgo, len(_ORDEN)), a.n)):
        d = defs.get(a.n)
        fund = list(a.fundamentos) + (list(d.resultado.fundamentos) if d else [])
        sin_defender = '<span class="mut">Sin defender</span>'
        defensa_html = _e(d.defensa) if d else sin_defender
        nombre = clausulas.get(a.n, "")
        filas.append(
            f'<tr><td class="mono">CL. {a.n:02d}<br><span class="mut">{_e(nombre)}</span></td>'
            f'<td><span class="tag {_clase(a.riesgo)}">{_e(a.riesgo)}</span></td>'
            f"<td>{_e(a.ataque)}</td><td class=\"mono\">{_e(a.costo_posible) or '—'}</td>"
            f"<td>{defensa_html}</td>"
            f'<td class="mono">{d.resultado.puntaje if d else "—"}</td>'
            f"<td>{_e(d.resultado.redaccion_sugerida) if d else '—'}</td>"
            f"<td>{_fund_html(fund)}</td></tr>"
        )
    cuerpo = "".join(filas) or '<tr><td colspan="8" class="mut">No hay ataques registrados.</td></tr>'
    p.append(f"""<section><h2>Cláusulas atacadas</h2><table><thead><tr><th>CL.</th><th>Riesgo</th><th>Ataque</th>
<th>Costo posible</th><th>Defensa del usuario</th><th>Puntaje</th><th>Redacción sugerida</th><th>Fundamentos</th></tr></thead>
<tbody>{cuerpo}</tbody></table></section>""")

    v = body.veredicto
    if v:
        debiles = "".join(f"<li>{_e(x)}</li>" for x in v.argumentos_debiles) or '<li class="mut">Ninguno señalado.</li>'
        decis = ", ".join(f"CL. {n:02d}" for n in v.clausulas_decisivas) or "—"
        esc = f'<p><b>Escenario:</b> {_e(body.escenario)}</p>' if body.escenario else ""
        p.append(f"""<section><h2>Veredicto del juicio simulado</h2>{esc}
<div class="barra mono"><span>Actor {v.prob_actor}%</span><span>Demandado {v.prob_demandado}%</span></div>
<p>{_e(v.resumen)}</p><h3>Argumentos débiles</h3><ul>{debiles}</ul>
<p><b>Cláusulas decisivas:</b> <span class="mono">{_e(decis)}</span></p></section>""")

    fund = _fundamentos(body)
    if fund:
        items = "".join(
            f"<li><b>{_e(_etiqueta(f))}</b> <span class=\"mut\">({_e(f.tipo)})</span><br>{_e(f.extracto)}"
            + (f'<br><span class="mono">{_e(f.fuente_url)}</span>' if f.fuente_url else "")
            + "</li>"
            for f in fund
        )
        p.append(f'<section class="anexo"><h2>Anexo: fundamentos</h2><ol>{items}</ol></section>')
    p.append(f'<div class="aviso">{_e(AVISO)}</div>')
    return (f'<!doctype html><html lang="es-MX"><head><meta charset="utf-8"><title>Informe de preparación · {_e(titulo)}</title>'
            f'<style>{_CSS}</style></head><body>{"".join(p)}</body></html>')


async def generar(body: InformeIn) -> tuple[str, str]:
    """(html, resumen). El título y los nombres de cláusula salen del store si el contrato existe."""
    contrato = store.obtener(body.id)
    titulo = contrato.titulo if contrato else "Contrato"
    clausulas = {c.n: c.titulo for c in contrato.clausulas} if contrato else {}
    resumen = await resumen_ejecutivo(body, titulo)
    return construir_html(body, titulo, resumen, clausulas), resumen
