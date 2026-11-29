-- 032 (versão 1.8.1): e-mails em cópia no chamado
ALTER TABLE chamados ADD COLUMN IF NOT EXISTS emails_copia text;
COMMENT ON COLUMN chamados.emails_copia IS 'E-mails que recebem cópia das atualizações do chamado separados por ponto e vírgula (informados pelo cliente ou pela equipe).';
ALTER TABLE emails_saida ADD COLUMN IF NOT EXISTS cc text;
COMMENT ON COLUMN emails_saida.cc IS 'Destinatários em cópia, separados por vírgula (formato do Gmail).';

-- a view expande c.* na criação: recriar para incluir a coluna nova
DROP VIEW IF EXISTS vw_chamados_sla;
CREATE VIEW vw_chamados_sla AS
SELECT c.*,
       cl.nome_fantasia                                   AS cliente_nome,
       resp.nome                                          AS responsavel_nome,
       CASE
         WHEN c.status IN ('resolvido','fechado') THEN
           CASE WHEN c.prazo_solucao IS NULL OR c.resolvido_em <= c.prazo_solucao
                THEN 'cumprido' ELSE 'violado' END
         WHEN c.status = 'aguardando_cliente'  THEN 'pausado'
         WHEN c.prazo_solucao IS NULL          THEN 'sem_sla'
         WHEN now() > c.prazo_solucao          THEN 'estourado'
         WHEN fn_minutos_uteis_entre(now(), c.prazo_solucao)
              <= 0.2 * fn_minutos_uteis_entre(c.criado_em, c.prazo_solucao) THEN 'em_risco'
         ELSE 'no_prazo'
       END                                                AS situacao_sla,
       (c.primeira_resposta_em IS NULL AND c.prazo_1a_resposta IS NOT NULL
        AND now() > c.prazo_1a_resposta)                  AS resposta_atrasada,
       (SELECT coalesce(sum(a.minutos), 0) FROM apontamentos a
         WHERE a.chamado_id = c.id AND a.status <> 'rejeitado') AS minutos_apontados
  FROM chamados c
  JOIN clientes cl   ON cl.id = c.cliente_id
  LEFT JOIN usuarios resp ON resp.id = c.responsavel_id;
COMMENT ON VIEW vw_chamados_sla IS 'Chamados com situação do SLA (no prazo, em risco, estourado) e nomes de cliente/responsável.';
