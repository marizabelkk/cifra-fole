/** Sugestão de vídeos do YouTube: pela API do app (com login) ou abrindo o site (sem login). */
import { api } from '../storage/api';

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
  api<VideoSugerido[]>(`/api/youtube/busca?q=${encodeURIComponent(consulta)}`);

export const youtubeSearchUrl = (consulta: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(consulta)}`;
