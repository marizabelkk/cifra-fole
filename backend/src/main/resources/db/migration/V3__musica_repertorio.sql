-- Músicas. A cifra é guardada como o front mandou (já sem caracteres invisíveis);
-- o back nunca interpreta acordes. O "tom escolhido" é a transposição em semitons.
CREATE TABLE musica (
    id            UUID         PRIMARY KEY,
    usuario_id    UUID         NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    titulo        VARCHAR(200) NOT NULL,
    artista       VARCHAR(200) NOT NULL DEFAULT '',
    estilo        VARCHAR(50)  NOT NULL DEFAULT '',
    tom_original  VARCHAR(8)   NOT NULL DEFAULT '',
    texto_cifra   TEXT         NOT NULL,
    youtube_id    VARCHAR(11),
    favorita      BOOLEAN      NOT NULL DEFAULT false,
    transposicao  SMALLINT     NOT NULL DEFAULT 0,
    criado_em     TIMESTAMPTZ  NOT NULL,
    atualizado_em TIMESTAMPTZ  NOT NULL,
    aberta_em     TIMESTAMPTZ,
    -- Id que a música tinha no localStorage (importação da etapa 4, sem duplicar).
    origem_id     VARCHAR(100),
    CONSTRAINT musica_texto_tamanho CHECK (octet_length(texto_cifra) <= 51200),
    CONSTRAINT musica_transposicao_faixa CHECK (transposicao BETWEEN -11 AND 11),
    CONSTRAINT musica_youtube_formato CHECK (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
    CONSTRAINT musica_origem_unica UNIQUE (usuario_id, origem_id)
);

CREATE INDEX musica_usuario_idx ON musica (usuario_id);

-- Repertórios: listas ordenadas de músicas do mesmo usuário. A mesma música pode
-- aparecer mais de uma vez. O tom de cada item é texto livre, guardado sem interpretar.
CREATE TABLE repertorio (
    id            UUID         PRIMARY KEY,
    usuario_id    UUID         NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    nome          VARCHAR(100) NOT NULL,
    criado_em     TIMESTAMPTZ  NOT NULL,
    atualizado_em TIMESTAMPTZ  NOT NULL
);

CREATE INDEX repertorio_usuario_idx ON repertorio (usuario_id);

-- Apagar uma música tira ela dos repertórios.
CREATE TABLE repertorio_musica (
    repertorio_id UUID       NOT NULL REFERENCES repertorio (id) ON DELETE CASCADE,
    posicao       INTEGER    NOT NULL,
    musica_id     UUID       NOT NULL REFERENCES musica (id) ON DELETE CASCADE,
    tom           VARCHAR(8),
    PRIMARY KEY (repertorio_id, posicao),
    CONSTRAINT repertorio_musica_posicao CHECK (posicao >= 0)
);

CREATE INDEX repertorio_musica_musica_idx ON repertorio_musica (musica_id);
