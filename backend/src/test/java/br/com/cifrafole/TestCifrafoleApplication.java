package br.com.cifrafole;

import org.springframework.boot.SpringApplication;

public class TestCifrafoleApplication {

	public static void main(String[] args) {
		SpringApplication.from(CifrafoleApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
