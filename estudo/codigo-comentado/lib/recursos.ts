/*
 * ============================================================================
 * lib/recursos.ts — "INTERRUPTOR" DO AGENDAMENTO ONLINE
 * ============================================================================
 * Uma constante true/false que liga ou desliga uma funcionalidade inteira.
 * Isso se chama "feature flag" (bandeira de recurso).
 *
 * Quem lê esta constante (procure por AGENDAMENTO_ONLINE no projeto):
 *   - app/page.tsx ............. escolhe qual formulário mostrar
 *   - app/privacidade/page.tsx . escolhe qual aviso de privacidade mostrar
 *   - app/api/pedidos e horarios  respondem 404 se estiver desligado
 *   - painel: layout, página inicial, agenda e bloqueios
 *
 * Pergunta provável: "por que não apagaram o código do agendamento online?"
 *  -> Ele foi feito e testado, mas o cliente decidiu atender pelo WhatsApp
 *     (as profissionais já usam o MinhaAgenda e duas agendas dariam conflito).
 *     Deixar desligado permite religar no futuro trocando só esta linha.
 * ============================================================================
 */

// Chaves para ligar/desligar recursos inteiros do projeto.

/**
 * Agendamento online (pedidos gravados no banco).
 *
 * false (atual): o formulário do site só monta a mensagem e abre o WhatsApp da profissional.
 *   Nada é gravado; Agenda e Bloqueios somem do painel; /api/pedidos e /api/horarios respondem 404.
 * true: a cliente envia um pedido (com código), a equipe confirma/recusa na Agenda do painel,
 *   os horários ocupados/bloqueados somem do site. Todo o código continua no projeto:
 *   components/AgendamentoOnline.tsx, app/api/pedidos, app/api/horarios,
 *   app/painel/(logado)/agenda e bloqueios, tabelas pedidos/bloqueios no banco.
 *
 * Desligado porque as profissionais já usam o MinhaAgenda (maapp): duas agendas gerariam conflito.
 */
export const AGENDAMENTO_ONLINE = false;
