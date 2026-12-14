package br.com.cifrafole.correcao;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.correcao.CorrecaoDtos.Baixo;
import br.com.cifrafole.correcao.CorrecaoDtos.CorrecaoEntrada;
import br.com.cifrafole.correcao.CorrecaoDtos.Pestana;
import org.springframework.http.HttpStatus;

/**
 * Confere o formato dos dados de uma correção e devolve só os campos do instrumento, na
 * forma em que são guardados. Não aplica nenhuma regra de sanfona nem de violão (isso é do
 * front): só tipos, faixas e tamanhos.
 */
public final class FormatoCorrecao {

	static final Set<String> FILEIRAS = Set.of("contrabaixo", "baixo", "maior", "menor", "setima");
	private static final Pattern NOTA = Pattern.compile("^[A-G](#{1,2}|b{1,2})?$");
	static final int MAX_BAIXOS = 20;
	static final int MAX_TECLAS = 40;
	static final int MAX_CASA = 24;
	static final int CASA_INICIAL_MAX = 12;

	private FormatoCorrecao() {
	}

	/**
	 * @param prefixo começo das mensagens de erro (ex.: "correcoes[2].") ou vazio
	 * @return os dados a guardar: sanfona {baixos, teclas}; violão {cordas, casaInicial, pestana}
	 */
	public static Map<String, Object> dados(String instrumento, CorrecaoEntrada e, String prefixo) {
		if (e == null) throw invalido(prefixo + "dados: é obrigatório");
		return "violao".equals(instrumento) ? violao(e, prefixo) : sanfona(e, prefixo);
	}

	private static Map<String, Object> sanfona(CorrecaoEntrada e, String p) {
		if (e.baixos() == null) throw invalido(p + "baixos: é obrigatório");
		if (e.teclas() == null) throw invalido(p + "teclas: é obrigatório");
		if (e.baixos().size() > MAX_BAIXOS) throw invalido(p + "baixos: até " + MAX_BAIXOS + " botões");
		if (e.teclas().size() > MAX_TECLAS) throw invalido(p + "teclas: até " + MAX_TECLAS + " teclas");
		List<Map<String, String>> baixos = new ArrayList<>();
		for (int i = 0; i < e.baixos().size(); i++) {
			Baixo b = e.baixos().get(i);
			String campo = p + "baixos[" + i + "]";
			if (b == null || b.row() == null || !FILEIRAS.contains(b.row())) {
				throw invalido(campo + ".row: contrabaixo, baixo, maior, menor ou setima");
			}
			if (b.note() == null || !NOTA.matcher(b.note()).matches()) {
				throw invalido(campo + ".note: nota inválida");
			}
			Map<String, String> botao = new LinkedHashMap<>();
			botao.put("row", b.row());
			botao.put("note", b.note());
			baixos.add(botao);
		}
		for (int i = 0; i < e.teclas().size(); i++) {
			Integer t = e.teclas().get(i);
			if (t == null || t < 0 || t > 127) throw invalido(p + "teclas[" + i + "]: número MIDI de 0 a 127");
		}
		Map<String, Object> dados = new LinkedHashMap<>();
		dados.put("baixos", baixos);
		dados.put("teclas", List.copyOf(e.teclas()));
		return dados;
	}

	private static Map<String, Object> violao(CorrecaoEntrada e, String p) {
		if (e.cordas() == null || e.cordas().size() != 6) throw invalido(p + "cordas: 6 valores, da 6ª para a 1ª corda");
		for (int i = 0; i < 6; i++) {
			Integer c = e.cordas().get(i);
			if (c == null || c < -1 || c > MAX_CASA) throw invalido(p + "cordas[" + i + "]: -1, 0 ou casa de 1 a " + MAX_CASA);
		}
		Integer inicial = e.casaInicial();
		if (inicial == null || inicial < 1 || inicial > CASA_INICIAL_MAX) {
			throw invalido(p + "casaInicial: de 1 a " + CASA_INICIAL_MAX);
		}
		Map<String, Object> pestana = null;
		Pestana ps = e.pestana();
		if (ps != null) {
			if (ps.casa() == null || ps.casa() < 1 || ps.casa() > MAX_CASA) throw invalido(p + "pestana.casa: de 1 a " + MAX_CASA);
			if (ps.daCorda() == null || ps.ateCorda() == null || ps.daCorda() < 0 || ps.ateCorda() > 5
					|| ps.daCorda() >= ps.ateCorda()) {
				throw invalido(p + "pestana: daCorda e ateCorda de 0 a 5, com daCorda menor");
			}
			pestana = new LinkedHashMap<>();
			pestana.put("casa", ps.casa());
			pestana.put("daCorda", ps.daCorda());
			pestana.put("ateCorda", ps.ateCorda());
		}
		Map<String, Object> dados = new LinkedHashMap<>();
		dados.put("cordas", List.copyOf(e.cordas()));
		dados.put("casaInicial", inicial);
		dados.put("pestana", pestana);
		return dados;
	}

	static ApiException invalido(String mensagem) {
		return new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, mensagem);
	}
}
