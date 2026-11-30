-- 033 (versão 1.9.0): vigência em meses e vencimentos financeiros (parcelas) do contrato
ALTER TABLE contratos ADD COLUMN IF NOT EXISTS vigencia_meses smallint;
DO $$ BEGIN
  ALTER TABLE contratos ADD CONSTRAINT ck_contrato_vigencia CHECK (vigencia_meses IS NULL OR vigencia_meses BETWEEN 1 AND 120);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMENT ON COLUMN contratos.vigencia_meses IS 'Vigência do contrato em meses: início + vigência = validade (data_fim).';
COMMENT ON COLUMN contratos.data_fim IS 'Validade do contrato (último dia de vigência).';
COMMENT ON COLUMN contratos.dia_vencimento IS 'Legado (até 1.8): dia de vencimento único. A partir da 1.9 os vencimentos ficam em contrato_vencimentos.';

CREATE TABLE IF NOT EXISTS contrato_vencimentos (
  id          serial PRIMARY KEY,
  contrato_id integer NOT NULL REFERENCES contratos(id) ON DELETE CASCADE,
  parcela     smallint NOT NULL,
  vencimento  date NOT NULL,
  valor       numeric(12,2) CHECK (valor IS NULL OR valor >= 0),
  descricao   text,
  criado_em   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_contrato_venc ON contrato_vencimentos (contrato_id, vencimento);
CREATE INDEX IF NOT EXISTS ix_contrato_venc_data ON contrato_vencimentos (vencimento);
COMMENT ON TABLE contrato_vencimentos IS 'Vencimentos financeiros (parcelas) do contrato: data e valor de cada pagamento.';
