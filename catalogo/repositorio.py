"""Camada de acesso a dados: busca as linhas no Supabase (API REST do PostgreSQL).

Só esta camada sabe que o banco é o Supabase. Se o banco mudar, só este arquivo muda.
"""
import os

import httpx
from dotenv import load_dotenv

load_dotenv()  # lê o .env local; na nuvem as variáveis vêm do painel da hospedagem

SUPABASE_URL = os.environ["SUPABASE_URL"]
# Chave pública: o banco aplica as regras de RLS como para um visitante (só leitura).
SUPABASE_KEY = os.environ["SUPABASE_PUBLISHABLE_KEY"]


def _buscar(tabela: str, filtros: dict) -> list[dict]:
    """GET /rest/v1/<tabela>?<filtros> e devolve a lista de linhas."""
    resposta = httpx.get(
        f"{SUPABASE_URL}/rest/v1/{tabela}",
        params=filtros,
        headers={"apikey": SUPABASE_KEY},
        timeout=10,
    )
    resposta.raise_for_status()  # erro HTTP vira exceção
    return resposta.json()


def buscar_profissionais() -> list[dict]:
    """Profissionais ativas, cada uma com suas fotos, na ordem definida no painel."""
    return _buscar("profissionais", {
        "select": "*,fotos(*)",
        "ativo": "eq.true",
        "order": "ordem",
        "fotos.order": "ordem",
    })


def buscar_servicos() -> list[dict]:
    """Serviços com a lista de profissionais que atendem cada um."""
    return _buscar("servicos", {
        "select": "*,servico_profissional(profissional_id)",
        "order": "ordem",
    })


def buscar_tabelas() -> list[dict]:
    """Tabelas de preço com seus itens e as profissionais de cada tabela."""
    return _buscar("tabelas_preco", {
        "select": "*,tabela_preco_profissional(profissional_id),itens_preco(*)",
        "order": "ordem",
        "itens_preco.order": "ordem",
    })


def buscar_fotos_espaco() -> list[dict]:
    """Fotos do espaço (as que não pertencem a nenhuma profissional)."""
    return _buscar("fotos", {"profissional_id": "is.null", "order": "ordem"})
