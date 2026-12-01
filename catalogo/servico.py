"""Camada de serviço (regras de negócio): transforma as linhas do banco no catálogo do site.

Não sabe nada de HTTP nem do Supabase: recebe dados do repositório e devolve
dicionários no formato que o site espera (camelCase, igual a site/lib/tipos.ts).
"""
import repositorio


def _numero(valor):
    """Preço pode vir nulo (\"sob consulta\"); senão vira número."""
    return None if valor is None else float(valor)


def _foto(f: dict) -> dict:
    return {
        "id": f["id"], "url": f["url"], "urlGrande": f["url_grande"],
        "largura": f["largura"], "altura": f["altura"], "legenda": f["legenda"],
    }


def _profissional(p: dict) -> dict:
    return {
        "id": p["id"], "nome": p["nome"], "especialidade": p["especialidade"], "sobre": p["sobre"],
        "tags": p["tags"], "instagram": p["instagram"], "whatsapp": p["whatsapp"],
        "retratoUrl": p["retrato_url"], "formacao": p["formacao"],
        "fotos": [_foto(f) for f in p["fotos"]],
    }


def listar_profissionais() -> list[dict]:
    return [_profissional(p) for p in repositorio.buscar_profissionais()]


def listar_servicos() -> list[dict]:
    return [
        {
            "id": s["id"], "nome": s["nome"], "descricao": s["descricao"], "fotoUrl": s["foto_url"],
            "rotuloPreco": s["rotulo_preco"],
            "profissionais": [x["profissional_id"] for x in s["servico_profissional"]],
        }
        for s in repositorio.buscar_servicos()
    ]


def listar_precos() -> list[dict]:
    return [
        {
            "id": t["id"], "servicoId": t["servico_id"], "titulo": t["titulo"],
            "profissionais": [x["profissional_id"] for x in t["tabela_preco_profissional"]],
            "itens": [
                {
                    "nome": i["nome"], "tipo": i["tipo"], "valor": _numero(i["valor"]),
                    "valorMax": _numero(i["valor_max"]), "duracaoMin": i["duracao_min"],
                    "obs": i["obs"], "adicional": i["adicional"], "categoria": i["categoria"],
                }
                for i in t["itens_preco"]
            ],
        }
        for t in repositorio.buscar_tabelas()
    ]


def montar_catalogo() -> dict:
    """Tudo o que a página inicial precisa, numa resposta só."""
    linhas_prof = repositorio.buscar_profissionais()
    fotos_espaco = repositorio.buscar_fotos_espaco()

    # Galeria: fotos de cada profissional (na ordem do painel) e depois as do espaço.
    galeria = (
        [{**_foto(f), "categoria": p["id"]} for p in linhas_prof for f in p["fotos"] if f["na_galeria"]]
        + [{**_foto(f), "categoria": "geral"} for f in fotos_espaco if f["na_galeria"]]
    )
    todas_fotos = [f for p in linhas_prof for f in p["fotos"]] + fotos_espaco
    abertura = [_foto(f) for f in todas_fotos if f["na_abertura"]]

    return {
        "profissionais": [_profissional(p) for p in linhas_prof],
        "servicos": listar_servicos(),
        "tabelas": listar_precos(),
        "fotosAbertura": abertura,
        "galeria": galeria,
    }
