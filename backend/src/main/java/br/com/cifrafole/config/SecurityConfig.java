package br.com.cifrafole.config;

import java.time.Duration;
import java.util.List;

import br.com.cifrafole.common.ErroJson;
import br.com.cifrafole.common.Erros;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Segurança da API: sem sessão nem cookies (o front manda o token no cabeçalho
 * Authorization), CORS só para o domínio do front, e tudo fechado por padrão.
 * Rotas públicas: health check (e, na etapa 2, cadastro, login e renovação).
 */
@Configuration
public class SecurityConfig {

	@Bean
	SecurityFilterChain api(HttpSecurity http, ErroJson erroJson) throws Exception {
		http
				// Sem cookies de sessão, não há CSRF a proteger.
				.csrf(AbstractHttpConfigurer::disable)
				.cors(Customizer.withDefaults())
				.sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.httpBasic(AbstractHttpConfigurer::disable)
				.formLogin(AbstractHttpConfigurer::disable)
				.logout(AbstractHttpConfigurer::disable)
				.requestCache(AbstractHttpConfigurer::disable)
				.authorizeHttpRequests(a -> a
						.requestMatchers("/actuator/health", "/error").permitAll()
						.anyRequest().authenticated())
				.exceptionHandling(e -> e
						.authenticationEntryPoint((req, res, ex) -> erroJson.escrever(res, 401,
								Erros.NAO_AUTENTICADO, "Entre na sua conta para continuar."))
						.accessDeniedHandler((req, res, ex) -> erroJson.escrever(res, 403,
								Erros.ACESSO_NEGADO, "Você não tem acesso a isto.")));
		return http.build();
	}

	@Bean
	CorsConfigurationSource corsConfigurationSource(CifrafoleProperties props) {
		CorsConfiguration cors = new CorsConfiguration();
		cors.setAllowedOrigins(props.corsOrigins().stream().map(String::trim).filter(s -> !s.isEmpty()).toList());
		cors.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE", "OPTIONS"));
		cors.setAllowedHeaders(List.of("Authorization", "Content-Type"));
		cors.setAllowCredentials(false);
		cors.setMaxAge(Duration.ofHours(1));
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/**", cors);
		return source;
	}
}
