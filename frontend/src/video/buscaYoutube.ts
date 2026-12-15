/** Sugestão de vídeos do YouTube pela API do app. O limite de buscas é menor sem login. */
import { apiAberta } from '../storage/api';

export interface VideoSugerido {
  youtubeId: string;
  /** Texto puro, nunca HTML. */
  titulo: string;
  canal: string;
  miniatura: string | null;
  /** Pronta para mostrar ("4:12"), ou null se não deu para saber. */
  duracao: string | null;
}

/** O servidor aceita até 200 caracteres. */
const CONSULTA_MAX = 200;

/** "título artista", ou vazio enquanto não há título. */
export function consultaDaMusica(titulo: string, artista: string): string {
  if (!titulo.trim()) return '';
  return `${titulo} ${artista}`.replace(/\s+/g, ' ').trim().slice(0, CONSULTA_MAX).trim();
}

export const buscarVideos = (consulta: string) =>
  apiAberta<VideoSugerido[]>(`/api/youtube/busca?q=${encodeURIComponent(consulta)}`);

/** Busca no site do YouTube: a saída quando a do app não está disponível. */
export const youtubeSearchUrl = (consulta: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(consulta)}`;
