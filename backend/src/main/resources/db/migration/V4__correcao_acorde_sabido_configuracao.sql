-- Correções de acordes ("Este acorde está errado?"), uma por acorde e por instrumento.
-- O símbolo chega já normalizado pelo front (♯/♭ viram #/b, sem espaços). O desenho fica
-- em `dados`, no formato do front; o back só confere o formato, sem interpretar:
--   sanfona: {"baixos": [{"row": "baixo", "note": "A"}], "teclas": [57, 60, 64]}  (MIDI)
--   violao:  {"cordas": [-1, 0, 2, 2, 1, 3], "casaInicial": 1, "pestana": null}
CREATE TABLE correcao_acorde (
    usuario_id    UUID        NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    instrumento   VARCHAR(7)  NOT NULL,
    simbolo       VARCHAR(40) NOT NULL,
    dados         JSONB       NOT NULL,
    atualizada_em TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (usuario_id, instrumento, simbolo),
    CONSTRAINT correcao_instrumento CHECK (instrumento IN ('violao', 'sanfona'))
);

-- Aba Acordes: os que a pessoa marcou como "Já sei".
CREATE TABLE acorde_sabido (
    usuario_id UUID        NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    simbolo    VARCHAR(40) NOT NULL,
    marcado_em TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (usuario_id, simbolo)
);

-- Preferências, uma linha por usuário. Sanfona: só 80 baixos.
-- velocidade = posição no controle de rolagem do front (0 a 5).
CREATE TABLE configuracao (
    usuario_id    UUID        PRIMARY KEY REFERENCES usuario (id) ON DELETE CASCADE,
    instrumento   VARCHAR(7)  NOT NULL,
    baixos        SMALLINT    NOT NULL,
    tema          VARCHAR(5)  NOT NULL,
    tamanho_letra SMALLINT    NOT NULL,
    acompanhar    BOOLEAN     NOT NULL,
    velocidade    SMALLINT    NOT NULL,
    atualizada_em TIMESTAMPTZ NOT NULL,
    CONSTRAINT configuracao_instrumento CHECK (instrumento IN ('violao', 'sanfona')),
    CONSTRAINT configuracao_baixos CHECK (baixos = 80),
    CONSTRAINT configuracao_tema CHECK (tema IN ('light', 'dark')),
    CONSTRAINT configuracao_tamanho_letra CHECK (tamanho_letra BETWEEN 12 AND 28),
    CONSTRAINT configuracao_velocidade CHECK (velocidade BETWEEN 0 AND 5)
);
