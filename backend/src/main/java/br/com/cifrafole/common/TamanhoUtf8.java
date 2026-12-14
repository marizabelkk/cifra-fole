package br.com.cifrafole.common;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.nio.charset.StandardCharsets;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;

/**
 * Texto com no máximo {@code max} bytes em UTF-8 (o limite que importa para o banco:
 * acentos e símbolos como ♯ ocupam mais de um byte). Nulo é válido.
 */
@Documented
@Constraint(validatedBy = TamanhoUtf8.Validador.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT, ElementType.METHOD })
@Retention(RetentionPolicy.RUNTIME)
public @interface TamanhoUtf8 {

	int max();

	String message() default "até {max} bytes";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};

	class Validador implements ConstraintValidator<TamanhoUtf8, String> {

		private int max;

		@Override
		public void initialize(TamanhoUtf8 anotacao) {
			this.max = anotacao.max();
		}

		@Override
		public boolean isValid(String valor, ConstraintValidatorContext ctx) {
			return valor == null || valor.getBytes(StandardCharsets.UTF_8).length <= max;
		}
	}
}
