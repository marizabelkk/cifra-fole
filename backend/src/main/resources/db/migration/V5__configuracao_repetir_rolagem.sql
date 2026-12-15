-- Rolagem automática: "Repetir ao chegar no fim" e os segundos de espera antes de voltar ao topo.
-- Quem já tem configuração fica com os padrões do front (ligado, 5 segundos).
ALTER TABLE configuracao
    ADD COLUMN repetir        BOOLEAN  NOT NULL DEFAULT TRUE,
    ADD COLUMN espera_repetir SMALLINT NOT NULL DEFAULT 5,
    ADD CONSTRAINT configuracao_espera_repetir CHECK (espera_repetir IN (3, 5, 10));
