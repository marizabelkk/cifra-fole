package br.com.cifrafole.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.cifrafole.IntegrationTest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** Todo erro sai como {codigo, mensagem}, sem detalhes internos. */
@WithMockUser
class ErrosTest extends IntegrationTest {

	record Entrada(@NotBlank(message = "é obrigatório") @Size(max = 5, message = "até 5 caracteres") String nome) {
	}

	@RestController
	static class ControllerDeTeste {

		@PostMapping("/teste/validar")
		String validar(@Valid @RequestBody Entrada entrada) {
			return entrada.nome();
		}

		@GetMapping("/teste/regra")
		String regra() {
			throw new ApiException(HttpStatus.CONFLICT, "email_em_uso", "Este e-mail já tem conta.");
		}

		@GetMapping("/teste/explodir")
		String explodir() {
			throw new IllegalStateException("detalhe interno que não pode vazar");
		}
	}

	@TestConfiguration
	static class Config {
		@Bean
		ControllerDeTeste controllerDeTeste() {
			return new ControllerDeTeste();
		}
	}

	@Test
	void validacaoDevolveOCampoEAMensagem() throws Exception {
		mvc.perform(post("/teste/validar").contentType(MediaType.APPLICATION_JSON).content("{\"nome\":\"comprido demais\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("dados_invalidos"))
				.andExpect(jsonPath("$.mensagem").value("nome: até 5 caracteres"));
	}

	@Test
	void jsonQuebrado() throws Exception {
		mvc.perform(post("/teste/validar").contentType(MediaType.APPLICATION_JSON).content("{nome:"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("json_invalido"));
	}

	@Test
	void tipoDeConteudoErrado() throws Exception {
		mvc.perform(post("/teste/validar").contentType(MediaType.TEXT_PLAIN).content("oi"))
				.andExpect(status().isUnsupportedMediaType())
				.andExpect(jsonPath("$.codigo").value("tipo_nao_suportado"));
	}

	@Test
	void erroDeRegraUsaOCodigoDaRegra() throws Exception {
		mvc.perform(get("/teste/regra"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.codigo").value("email_em_uso"))
				.andExpect(jsonPath("$.mensagem").value("Este e-mail já tem conta."));
	}

	@Test
	void erroInesperadoNaoVazaDetalhes() throws Exception {
		mvc.perform(get("/teste/explodir"))
				.andExpect(status().isInternalServerError())
				.andExpect(jsonPath("$.codigo").value("erro_interno"))
				.andExpect(jsonPath("$.mensagem").value("Algo deu errado no servidor. Tente de novo."))
				.andExpect(jsonPath("$.trace").doesNotExist());
	}

	@Test
	void enderecoInexistente() throws Exception {
		mvc.perform(get("/api/nao-existe"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.codigo").value("nao_encontrado"));
	}

	@Test
	void metodoNaoPermitido() throws Exception {
		mvc.perform(delete("/teste/validar"))
				.andExpect(status().isMethodNotAllowed())
				.andExpect(jsonPath("$.codigo").value("metodo_nao_permitido"));
	}
}
