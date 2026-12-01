"""Microsserviço de Catálogo do Luminé (FastAPI).

Camada de apresentação/controle do serviço: só recebe a requisição HTTP,
chama a camada de serviço e devolve JSON. Regras ficam em servico.py,
acesso ao banco em repositorio.py.

Rodar local:  uvicorn main:app --reload --port 8000
Documentação automática: http://localhost:8000/docs
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

import servico

app = FastAPI(title="Luminé — Serviço de Catálogo", version="1.0.0")

# Dados públicos (o que já aparece no site): qualquer front pode ler, só com GET.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["GET"])


def _responder(funcao):
    """Executa a consulta; se o banco falhar, responde 503 (o site então usa o conteúdo de reserva)."""
    try:
        return funcao()
    except Exception as erro:
        print(f"[catalogo] erro ao consultar o banco: {erro}")  # detalhe só no log do servidor
        raise HTTPException(status_code=503, detail="Banco indisponível.")


@app.get("/saude")
def saude():
    """Usado pela hospedagem para saber se o serviço está no ar."""
    return {"status": "ok"}


@app.get("/profissionais")
def profissionais():
    return _responder(servico.listar_profissionais)


@app.get("/servicos")
def servicos():
    return _responder(servico.listar_servicos)


@app.get("/precos")
def precos():
    return _responder(servico.listar_precos)


@app.get("/catalogo")
def catalogo():
    """Tudo o que a página inicial do site precisa, numa chamada só."""
    return _responder(servico.montar_catalogo)
