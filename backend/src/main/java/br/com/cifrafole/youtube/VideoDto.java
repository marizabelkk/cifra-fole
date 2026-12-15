package br.com.cifrafole.youtube;

/**
 * Vídeo sugerido. {@code titulo} e {@code canal} são texto puro (nunca HTML).
 *
 * @param miniatura endereço da imagem no YouTube, ou nulo
 * @param duracao   pronta para mostrar ("4:12", "1:02:03"), ou nula se não deu para saber
 */
record VideoDto(String youtubeId, String titulo, String canal, String miniatura, String duracao) {

	VideoDto comDuracao(String nova) {
		return new VideoDto(youtubeId, titulo, canal, miniatura, nova);
	}
}
