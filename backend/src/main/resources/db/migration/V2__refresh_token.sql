-- Refresh tokens. Guardamos só o hash SHA-256 (hex), nunca o token.
-- Cada login abre uma "família"; cada renovação marca o token atual como usado e cria
-- outro na mesma família. Se um token já usado voltar, a família inteira é revogada.
CREATE TABLE refresh_token (
    id          UUID        PRIMARY KEY,
    usuario_id  UUID        NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    familia     UUID        NOT NULL,
    token_hash  VARCHAR(64) NOT NULL,
    criado_em   TIMESTAMPTZ NOT NULL,
    expira_em   TIMESTAMPTZ NOT NULL,
    usado_em    TIMESTAMPTZ,
    revogado_em TIMESTAMPTZ,
    CONSTRAINT refresh_token_hash_unico UNIQUE (token_hash)
);

CREATE INDEX refresh_token_familia_idx ON refresh_token (familia);
CREATE INDEX refresh_token_usuario_idx ON refresh_token (usuario_id);
CREATE INDEX refresh_token_expira_idx ON refresh_token (expira_em);
