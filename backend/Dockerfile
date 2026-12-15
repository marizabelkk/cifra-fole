# syntax=docker/dockerfile:1

# 1) Compila com Java 21.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q package -DskipTests

# Separa o jar em app + lib/: abre mais rápido que o jar único e permite o arquivo de classes abaixo.
RUN java -Djarmode=tools -jar target/cifrafole.jar extract --destination extraido

# 2) Roda só com o JRE, sem root.
FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 --no-create-home cifrafole
WORKDIR /app
COPY --from=build /app/extraido/ ./
# Planos gratuitos têm pouca RAM e uma fração de CPU: memória limitada ao contêiner, coletor
# de lixo simples e só o compilador rápido (C1), que gasta menos CPU na partida.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60 -XX:+ExitOnOutOfMemoryError -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xshare:auto"
# Partida de treino, sem banco: grava as classes já carregadas (AppCDS) para o servidor
# acordar mais depressa. Os valores abaixo só existem neste comando, não ficam na imagem.
RUN JWT_SECRET=so-para-o-treino-da-imagem-sem-valor-real \
    SPRING_FLYWAY_ENABLED=false \
    SPRING_JPA_HIBERNATE_DDL_AUTO=none \
    SPRING_JPA_PROPERTIES_HIBERNATE_BOOT_ALLOW_JDBC_METADATA_ACCESS=false \
    SPRING_JPA_DATABASE_PLATFORM=org.hibernate.dialect.PostgreSQLDialect \
    java -XX:ArchiveClassesAtExit=/app/classes.jsa -Dspring.context.exit=onRefresh -jar cifrafole.jar \
    && test -s /app/classes.jsa && chmod 644 /app/classes.jsa
USER cifrafole
EXPOSE 8080
ENTRYPOINT ["java", "-XX:SharedArchiveFile=/app/classes.jsa", "-jar", "/app/cifrafole.jar"]
