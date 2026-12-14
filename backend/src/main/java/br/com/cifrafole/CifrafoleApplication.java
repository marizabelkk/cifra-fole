package br.com.cifrafole;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.boot.security.autoconfigure.UserDetailsServiceAutoConfiguration;

/**
 * API do CifraFole: guarda contas, músicas e preferências. Não interpreta cifras;
 * toda a lógica musical fica no front-end.
 */
// Sem o usuário em memória padrão do Spring Security: o login é próprio (pacote auth).
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@ConfigurationPropertiesScan
public class CifrafoleApplication {

	public static void main(String[] args) {
		SpringApplication.run(CifrafoleApplication.class, args);
	}

}
