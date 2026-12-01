"use client";

import { useMemo, useState } from "react";
import type { FotoGaleria } from "@/lib/tipos";
import { atributosFoto } from "@/lib/util";
import Lightbox from "./Lightbox";

type Filtro = { id: string; rotulo: string; categorias: string[] | null };

const FILTROS: Filtro[] = [
  { id: "todos", rotulo: "Tudo", categorias: null },
  { id: "makes", rotulo: "Makes & penteados", categorias: ["gleicy"] },
  { id: "unhas", rotulo: "Unhas", categorias: ["evelyne", "kamila"] },
  { id: "tattoo", rotulo: "Tattoo", categorias: ["ganesha"] },
  { id: "espaco", rotulo: "Espaço", categorias: ["geral"] },
];

const FOTOS_FECHADA = 12; // quantas fotos aparecem antes de "Ver todas"

// Mosaico com filtros. Fechado, mostra as primeiras fotos com degradê e o botão "Ver todas".
export default function Galeria({ fotos }: { fotos: FotoGaleria[] }) {
  const [filtro, setFiltro] = useState("todos");
  const [expandida, setExpandida] = useState(false);
  const [aberta, setAberta] = useState<number | null>(null);

  const lista = useMemo(() => {
    const cats = FILTROS.find((f) => f.id === filtro)?.categorias;
    return cats ? fotos.filter((f) => cats.includes(f.categoria)) : fotos;
  }, [filtro, fotos]);

  const temMais = lista.length > FOTOS_FECHADA;
  const visiveis = expandida ? lista : lista.slice(0, FOTOS_FECHADA);

  const escolher = (id: string) => {
    setFiltro(id);
    setExpandida(false);
  };

  return (
    <>
      <div className="chips" role="group" aria-label="Filtrar galeria">
        {FILTROS.map((f) => (
          <button key={f.id} className="chip" type="button" aria-pressed={filtro === f.id} onClick={() => escolher(f.id)}>
            {f.rotulo}
          </button>
        ))}
      </div>
      <div className={`gal-box${expandida || !temMais ? " aberta" : ""}`}>
        <div className="galeria">
          {visiveis.map((f, i) => (
            <button key={f.id} type="button" onClick={() => setAberta(i)} aria-label={`Ampliar: ${f.legenda}`}>
              <img {...atributosFoto(f, "(max-width:600px) 48vw, 280px")} alt={f.legenda} loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      </div>
      {temMais && (
        <div className="mais">
          <button
            className="botao botao--linha"
            type="button"
            aria-expanded={expandida}
            onClick={() => {
              if (expandida) document.getElementById("galeria")?.scrollIntoView({ behavior: "smooth" });
              setExpandida(!expandida);
            }}
          >
            {expandida ? "Mostrar menos" : `Ver todas as fotos (${lista.length})`}
          </button>
        </div>
      )}
      <Lightbox fotos={lista} inicio={aberta} aoFechar={() => setAberta(null)} />
    </>
  );
}
