import { describe, expect, it } from 'vitest';
import { extractYoutubeId, parseYoutubeField } from './youtubeId';

const ID = 'dQw4w9WgXcQ';

describe('extractYoutubeId: formatos aceitos', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}`,
    `http://www.youtube.com/watch?v=${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    `youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&t=42s`,
    `https://www.youtube.com/watch?feature=share&v=${ID}`,
    `https://www.youtube.com/watch?v=${ID}&list=PL1234567890&index=3`,
    `https://m.youtube.com/watch?v=${ID}`,
    `m.youtube.com/watch?v=${ID}&feature=youtu.be`,
    `https://youtu.be/${ID}`,
    `youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=AbCdEfGhIj`,
    `https://youtu.be/${ID}?t=30`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://youtube.com/shorts/${ID}?feature=share`,
    `https://m.youtube.com/shorts/${ID}`,
    `  https://youtu.be/${ID}  `, // espaços em volta
  ])('%s', (link) => {
    expect(extractYoutubeId(link)).toBe(ID);
  });

  it('aceita IDs com - e _', () => {
    expect(extractYoutubeId('https://youtu.be/a-b_c-d_e-f')).toBe('a-b_c-d_e-f');
  });
});

describe('extractYoutubeId: links recusados', () => {
  it.each([
    ['vazio', ''],
    ['só o ID, sem link', ID],
    ['ID com 10 caracteres', 'https://youtu.be/dQw4w9WgXc'],
    ['ID com 12 caracteres', 'https://youtu.be/dQw4w9WgXcQQ'],
    ['ID com caractere inválido', 'https://youtu.be/dQw4w9WgX!Q'],
    ['watch sem v', 'https://www.youtube.com/watch?t=42'],
    ['só playlist', 'https://www.youtube.com/playlist?list=PL1234567890'],
    ['canal', 'https://www.youtube.com/@canal'],
    ['canal antigo', 'https://www.youtube.com/channel/UC1234567890abcdefghij'],
    ['página inicial', 'https://www.youtube.com/'],
    ['outro domínio', `https://vimeo.com/watch?v=${ID}`],
    ['domínio parecido', `https://youtube.com.golpe.net/watch?v=${ID}`],
    ['subdomínio estranho', `https://music.youtube.com/watch?v=${ID}`],
    ['shorts com caminho a mais', `https://youtube.com/shorts/${ID}/extra`],
    ['youtu.be com caminho a mais', `https://youtu.be/${ID}/extra`],
    ['protocolo javascript', `javascript:alert(1)//youtu.be/${ID}`],
    ['texto qualquer', 'música boa demais'],
  ])('%s', (_, link) => {
    expect(extractYoutubeId(link)).toBeNull();
  });
});

describe('parseYoutubeField', () => {
  it('campo vazio = sem vídeo, sem erro', () => {
    expect(parseYoutubeField('   ')).toEqual({ ok: true, id: null });
  });

  it('link válido devolve o ID', () => {
    expect(parseYoutubeField(`https://youtu.be/${ID}`)).toEqual({ ok: true, id: ID });
  });

  it('link inválido devolve mensagem de erro', () => {
    const r = parseYoutubeField('https://www.youtube.com/@canal');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/inválido/);
  });
});
