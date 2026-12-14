# syntax=docker/dockerfile:1

# 1) Compila com Java 21.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn -B -q dependency:go-offline
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 mvn -B -q package -DskipTests

# 2) Roda só com o JRE, sem root.
FROM eclipse-temurin:21-jre
RUN useradd --system --uid 10001 --no-create-home cifrafole
WORKDIR /app
COPY --from=build /app/target/cifrafole.jar app.jar
USER cifrafole
EXPOSE 8080
# Limita a memória ao contêiner (planos gratuitos têm pouca RAM).
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75 -XX:+ExitOnOutOfMemoryError"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
