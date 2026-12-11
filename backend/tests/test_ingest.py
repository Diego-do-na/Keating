from app.ingest import dividir

CONTRATO = """CONTRATO DE ARRENDAMIENTO DE LOCAL COMERCIAL
Que celebran por una parte Juan Pérez y por la otra Comercial XYZ, S.A. de C.V.

CLÁUSULAS

PRIMERA. OBJETO. El arrendador da en arrendamiento el local ubicado en Zapopan.
SEGUNDA. RENTA. La renta mensual será de $25,000.00 pesos.
TERCERA. PENA CONVENCIONAL. En caso de retraso se pagará el 20% diario.
DÉCIMA PRIMERA. JURISDICCIÓN. Las partes se someten a los tribunales de Mérida.
"""


def test_divide_por_ordinales():
    pre, cl = dividir(CONTRATO)
    assert "CONTRATO DE ARRENDAMIENTO" in pre
    assert [c.n for c in cl] == [1, 2, 3, 4]
    assert cl[0].titulo.startswith("PRIMERA")
    assert "Mérida" in cl[3].texto


def test_divide_por_clausula_numerada():
    t = "Cláusula 1. Objeto del contrato y alcance.\nCláusula 2. Pago mensual puntual.\nCláusula 3. Vigencia de un año forzoso."
    _, cl = dividir(t)
    assert len(cl) == 3


def test_respaldo_por_parrafos():
    t = "Este es un párrafo suficientemente largo para contar como cláusula.\n\nY este es otro párrafo suficientemente largo también."
    _, cl = dividir(t)
    assert len(cl) == 2
