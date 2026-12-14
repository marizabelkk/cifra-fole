-- Contas. O e-mail é guardado em minúsculas e é único.
CREATE TABLE usuario (
    id         UUID         PRIMARY KEY,
    nome       VARCHAR(100) NOT NULL,
    email      VARCHAR(254) NOT NULL,
    senha_hash VARCHAR(100) NOT NULL,
    criado_em  TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT usuario_email_unico UNIQUE (email),
    CONSTRAINT usuario_email_minusculo CHECK (email = lower(email))
);
