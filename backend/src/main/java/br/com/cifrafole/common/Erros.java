package br.com.cifrafole.common;

/** Códigos de erro estáveis da API (campo {@code codigo} de {@link ErroResponse}). */
public final class Erros {

	public static final String DADOS_INVALIDOS = "dados_invalidos";
	public static final String JSON_INVALIDO = "json_invalido";
	public static final String PARAMETRO_INVALIDO = "parametro_invalido";
	public static final String NAO_AUTENTICADO = "nao_autenticado";
	public static final String ACESSO_NEGADO = "acesso_negado";
	public static final String NAO_ENCONTRADO = "nao_encontrado";
	public static final String METODO_NAO_PERMITIDO = "metodo_nao_permitido";
	public static final String TIPO_NAO_SUPORTADO = "tipo_nao_suportado";
	public static final String CORPO_GRANDE_DEMAIS = "corpo_grande_demais";
	public static final String MUITAS_TENTATIVAS = "muitas_tentativas";
	public static final String LIMITE_BUSCAS = "limite_buscas";
	public static final String COTA_YOUTUBE = "cota_youtube";
	public static final String YOUTUBE_INDISPONIVEL = "youtube_indisponivel";
	public static final String ERRO_INTERNO = "erro_interno";

	private Erros() {
	}
}
