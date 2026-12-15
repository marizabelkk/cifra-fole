package br.com.cifrafole.config;

import java.time.Duration;
import java.util.List;

import br.com.cifrafole.common.ErroJson;
import br.com.cifrafole.common.Erros;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.oauth2.server.resource.web.DefaultBearerTokenResolver;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

/**
 * Segurança da API: sem sessão nem cookies (o front manda o access token no cabeçalho
 * Authorization), CORS só para o domínio do front, e tudo fechado por padrão.
 * Rotas públicas: health check, /api/auth/* (cadastro, login, renovar, sair) e a busca de
 * vídeos, que sem login tem um limite menor, por IP.
 */
@Configuration
@EnableScheduling
public class SecurityConfig {

	private static final String ROTAS_AUTH = "/api/auth/";

	@Bean
	SecurityFilterChain api(HttpSecurity http, ErroJson erroJson) throws Exception {
		AuthenticationEntryPoint naoAutenticado = (req, res, ex) -> {
			res.setHeader("WWW-Authenticate", "Bearer");
			erroJson.escrever(res, 401, Erros.NAO_AUTENTICADO, "Entre na sua conta para continuar.");
		};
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
						.requestMatchers("/actuator/health", "/actuator/health/liveness", "/error").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/auth/cadastro", "/api/auth/login",
								"/api/auth/renovar", "/api/auth/sair").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/youtube/busca").permitAll()
						.anyRequest().authenticated())
				.oauth2ResourceServer(o -> o
						.jwt(Customizer.withDefaults())
						.bearerTokenResolver(ignorarNasRotasDeAuth())
						.authenticationEntryPoint(naoAutenticado))
				.exceptionHandling(e -> e
						.authenticationEntryPoint(naoAutenticado)
						.accessDeniedHandler((req, res, ex) -> erroJson.escrever(res, 403,
								Erros.ACESSO_NEGADO, "Você não tem acesso a isto.")));
		return http.build();
	}

	/**
	 * Em /api/auth/* o cabeçalho Authorization é ignorado: um access token vencido que o
	 * front mande junto não pode impedir justamente a renovação ou o login.
	 */
	private static BearerTokenResolver ignorarNasRotasDeAuth() {
		DefaultBearerTokenResolver padrao = new DefaultBearerTokenResolver();
		return req -> req.getRequestURI().startsWith(ROTAS_AUTH) ? null : padrao.resolve(req);
	}

	@Bean
	PasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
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
