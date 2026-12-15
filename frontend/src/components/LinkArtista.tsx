/** Nome do artista, que leva para a página com as músicas dele. */
import { Link } from 'react-router-dom';
import { caminhoArtista } from '../app/artista';

export function LinkArtista({ nome, className }: { nome: string; className?: string }) {
  return (
    <Link to={caminhoArtista(nome)} className={'link-artista' + (className ? ` ${className}` : '')}>
      {nome}
    </Link>
  );
}
