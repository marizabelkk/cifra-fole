package br.com.cifrafole.common;

/**
 * Formato único de erro da API: {@code {"codigo": "...", "mensagem": "..."}}.
 * O código é estável (o front decide o que fazer por ele); a mensagem é para pessoas,
 * em português.
 */
public record ErroResponse(String codigo, String mensagem) {
}
