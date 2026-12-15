/** Aviso enquanto o servidor gratuito acorda. Vale para todas as telas. */
import { useServidorAcordando } from '../storage/servidor';

export function AvisoServidor() {
  const acordando = useServidorAcordando();
  // A região fica sempre na página: assim o leitor de tela anuncia o texto quando ele entra.
  return (
    <div className="aviso-servidor" role="status">
      {acordando && (
        <p>
          <strong>Acordando o servidor…</strong> Ele dorme quando ninguém usa. Pode levar uns 2 minutos.
        </p>
      )}
    </div>
  );
}
