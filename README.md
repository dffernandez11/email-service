<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

# Email Service

El **Email Service** es un microservicio diseñado bajo una arquitectura **Event-Driven** (dirigida por eventos) responsable de la gestión y envío de correos electrónicos transaccionales. Este servicio no expone endpoints REST para el envío de correos, sino que consume eventos de **RabbitMQ** publicados por otros servicios (como el `Users Service`).

## 🏗️ Arquitectura

El servicio actúa como un consumidor puro que reacciona a eventos del sistema. Su diseño garantiza desacoplamiento, resiliencia y tolerancia a fallos mediante mecanismos de reintento y colas de mensajes muertos (DLQ).

### Diagrama de Arquitectura

```mermaid
graph TD
    subgraph Producers ["Producers (Otros Microservicios)"]
        US[Users Service]
        OS[Other Settings]
    end

    subgraph RabbitMQ ["RabbitMQ Cluster"]
        EX_AUTH[Exchange: users_auth_exchange]
        EX_RETRY[Exchange: email_retry_exchange]
        EX_DLQ[Exchange: email_dlq_exchange]

        Q_USER[Queue: email_user_created]
        Q_RESET[Queue: email_password_reset]
        Q_RETRY[Queue: email_retry_queue]
        Q_DLQ[Queue: email_dlq_queue]
    end

    subgraph EmailServiceApp ["Email Service (NestJS)"]
        C_AUTH[EmailUserAuthConsumer]
        C_RETRY[EmailRetryConsumer]
        C_DLQ[EmailDLQConsumer]

        SVC[EmailService]
        TPL[TemplateService]

        subgraph ZohoModule ["ZohoMail Module"]
            Z_KEEPER[ZohoMailService] -->|Delega| FB[ProviderFallbackService]
            FB -->|1. Intenta| Z_PROV[ProviderZohoService]
        end
    end

    subgraph External ["Proveedores Externos"]
        SMTP[Zoho Mail SMTP]
    end

    %% Flows from Producers
    US -->|Publica Eventos| EX_AUTH
    OS --> EX_AUTH

    %% RabbitMQ Routing
    EX_AUTH -->|Route: user.created| Q_USER
    EX_AUTH -->|Route: password.reset| Q_RESET

    %% Consumer Processing
    Q_USER -->|Consume| C_AUTH
    Q_RESET -->|Consume| C_AUTH

    C_AUTH -->|Usan| SVC

    %% Service Logic
    SVC -->|Sanitiza/Renderiza| TPL
    SVC -->|sendEmail| Z_KEEPER

    %% External Sending
    Z_PROV -->|SMTP| SMTP

    %% Retry Flow (Fallback)
    FB -.->|2. Fallo: Publica| EX_RETRY
    EX_RETRY --> Q_RETRY
    Q_RETRY -->|Consume| C_RETRY
    C_RETRY -->|Reintento Directo| Z_PROV

    %% DLQ Flow
    C_RETRY -.->|Max Intentos Excedido| EX_DLQ
    EX_DLQ --> Q_DLQ
    Q_DLQ -->|Consume| C_DLQ
```

## 🧩 Módulos Principales

### 1. RabbitMQ Consumers

Los _Consumers_ son los puntos de entrada del servicio. Se suscriben a colas específicas y procesan los mensajes entrantes.

| Consumer                | Descripción                                                                                                                         | Colas Escuchadas                                                     |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `EmailUserAuthConsumer` | Procesa eventos relacionados con autenticación y usuarios.                                                                          | `email_user_created`, `email_password_reset`, `email_2fa_code`, etc. |
| `EmailRetryConsumer`    | Maneja los reintentos de correos que fallaron en el primer envío. Implementa _Exponential Backoff_ (opcional) o reintentos simples. | `email_retry_queue`                                                  |
| `EmailDLQConsumer`      | Procesa mensajes que excedieron el número máximo de reintentos. Registra el fallo para auditoría o intervención manual.             | `email_dlq_queue`                                                    |

### 2. Core & Services

- **EmailService**: Orquestador principal. Recibe DTOs, sanitiza el contenido HTML (preveniendo XSS), renderiza plantillas y delega el envío a `ZohoMailService`.
- **EmailTemplateRenderer**: Gestiona la carga y compilación de plantillas HTML/Handlebars. Implementa un layout base corporativo.
- **ProviderFallbackService**: Componente crítico de resiliencia. Recibe la petición de envío, intenta ejecutarla con `ProviderZohoService` y, si este falla (por timeout o error de red), captura la excepción y envía el mensaje a la cola de reintentos (`email_retry_exchange`).
- **ProviderZohoService**: Implementación concreta del cliente SMTP para Zoho Mail.

### 3. Sanitización y Seguridad

El servicio implementa `HtmlSanitizer` para limpiar cualquier input de usuario antes de renderizar el HTML, eliminando scripts maliciosos y atributos peligrosos (`onclick`, `javascript:`, etc.).

## 🔄 Flujos de Procesamiento

### Flujo Exitoso: Creación de Usuario

```mermaid
sequenceDiagram
    participant US as Users Service
    participant RMQ as RabbitMQ
    participant C as EmailUserAuthConsumer
    participant S as EmailService
    participant Z as ZohoMailService
    participant FB as ProviderFallbackService
    participant PZ as ProviderZohoService
    participant SMTP as Servidor SMTP

    US->>RMQ: Publica evento 'user.created'
    RMQ->>C: Entrega mensaje
    C->>S: sendEmail(dto)
    S->>S: Sanitiza input & Renderiza Template
    S->>Z: sendEmail(job)
    Z->>FB: sendEmail(job)
    FB->>PZ: sendEmail(job)
    PZ->>SMTP: Envío SMTP
    SMTP-->>PZ: 200 OK
    PZ-->>FB: Retorna éxito
    FB-->>Z: Retorna éxito
    Z-->>S: Retorna éxito
    S-->>C: Retorna éxito
    C-->>RMQ: ACK (Confirmación)
```

### Flujo de Error y Reintento

```mermaid
sequenceDiagram
    participant S as EmailService
    participant Z as ZohoMailService
    participant FB as ProviderFallbackService
    participant PZ as ProviderZohoService
    participant RMQ as RabbitMQ
    participant RC as EmailRetryConsumer

    S->>Z: sendEmail(job)
    Z->>FB: sendEmail(job)
    FB->>PZ: Intenta envío principal
    PZ--xFB: Error (Timeout/Network)
    Note right of FB: Captura excepción y activa Fallback
    FB->>RMQ: Publica en 'email_retry_exchange'
    FB-->>Z: Lanza Error ("Enviado a cola de reintentos")
    Z--xS: Excepción (Manejada por Consumer)

    Note over RMQ, RC: Tiempo después...

    loop Hasta MaxAttempts
        RMQ->>RC: Consume mensaje de Retry
        RC->>PZ: Reintenta envío directo (ProviderZohoService)
        alt Éxito
            PZ-->>RC: OK
            RC-->>RMQ: ACK
        else Fallo
            PZ--xRC: Error
            RC->>RMQ: Re-publica con attempt+1
            RMQ-->>RC: ACK (mensaje original)
        end
    end

    opt Excede MaxAttempts
        RC->>RMQ: Publica en DLQ Exchange
    end
```

### Flujo de Dead Letter Queue (DLQ)

```mermaid
sequenceDiagram
    participant RMQ as RabbitMQ
    participant DLQ as EmailDLQConsumer
    participant DB as MongoDB
    participant NS as NotificationService
    participant SP as Soporte (Admin)

    RMQ->>DLQ: Consume mensaje de DLQ (Max intentos accedidos)
    DLQ->>DLQ: Log Error (Logger)

    rect rgb(255, 240, 240)
        Note right of DLQ: Persistencia de Auditoría
        DLQ->>DB: create(FailedEmail)
        DB-->>DLQ: Documento guardado
    end

    rect rgb(240, 240, 255)
        Note right of DLQ: Alerta a Soporte
        DLQ->>NS: notifySupport(email, reason)
        NS->>SP: Envía alerta (Email/Slack/etc)
    end

    DLQ-->>RMQ: ACK (Mensaje procesado)
```

## ⚙️ Configuración

### 1. Variables de Entorno (Requeridas)

El servicio requiere las siguientes variables en un archivo `.env` o en el entorno de despliegue.

#### Base de Datos & Conectividad

| Variable          | Descripción                                         | Ejemplo                                                                            |
| ----------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `MONGODB_URI`     | URI de conexión a MongoDB                           | `mongodb://user:pass@localhost:27017/microservices-db?authSource=microservices-db` |
| `RABBITMQ_URI`    | URI de conexión al cluster RabbitMQ                 | `amqp://user:pass@localhost:5672`                                                  |
| `ALLOWED_ORIGINS` | Orígenes permitidos para CORS (separados por comas) | `http://example.com`, `https://example.com`                                        |

#### Zoho Mail (Proveedor SMTP)

| Variable          | Descripción                                           |
| ----------------- | ----------------------------------------------------- |
| `ZOHO_HOST`       | Host SMTP (ej. `smtp.zoho.com`)                       |
| `ZOHO_PORT`       | Puerto SMTP (ej. `587` o `465`)                       |
| `ZOHO_USER`       | Usuario/Correo emisor                                 |
| `ZOHO_PASS`       | Contraseña o App Password                             |
| `ZOHO_FROM_NAME`  | Nombre del remitente (ej. "Soporte SYSGTE")           |
| `ZOHO_FROM_EMAIL` | Email del remitente (debe coincidir con USER o alias) |

#### RabbitMQ Exchanges

| Variable               | Descripción                     | Default                |
| ---------------------- | ------------------------------- | ---------------------- |
| `USERS_AUTH_EXCHANGE`  | Exchange de eventos de usuarios | `users_auth_exchange`  |
| `EMAIL_RETRY_EXCHANGE` | Exchange para reintentos        | `email_retry_exchange` |
| `EMAIL_DLQ_EXCHANGE`   | Exchange para Dead Letter       | `email_dlq_exchange`   |

#### General & Soporte

| Variable        | Descripción                                              | Default / Ejemplo  |
| --------------- | -------------------------------------------------------- | ------------------ |
| `PORT`          | Puerto del servidor HTTP                                 | `3035`             |
| `SUPPORT_EMAIL` | Email para notificaciones críticas (DLQ y fallos graves) | `admin@sysgte.com` |

#### Configuración de Reintentos (Opcionales)

| Variable                   | Descripción                       | Default |
| -------------------------- | --------------------------------- | ------- |
| `EMAIL_MAX_RETRY_ATTEMPTS` | Intentos máximos de envío         | `3`     |
| `EMAIL_RETRY_FACTOR`       | Factor multiplicador para backoff | `2`     |
| `EMAIL_MIN_RETRY_TIMEOUT`  | Tiempo mínimo de espera (ms)      | `1000`  |
| `EMAIL_MAX_RETRY_TIMEOUT`  | Tiempo máximo de espera (ms)      | `30000` |

## 📡 Endpoints de Monitoreo

Aunque no expone API REST de negocio, incluye endpoints para orquestadores y balanceadores:

- **Health Check**: `GET /api/v1/health`
  - Verifica liveness (¿está vivo el proceso?).
- **Readiness Check**: `GET /api/v1/ready`
  - Verifica dependencias críticas (RabbitMQ, MongoDB si aplica). Retorna 200 solo si puede procesar mensajes.

## 🚀 Ejecución y Desarrollo

### Instalación

```bash
# Clonar repositorio
git clone https://github.com/dffernandez11/email-service.git
cd email-service

# Instalar dependencias
npm install

# Copiar variables de entorno
cp .env.example .env

# Editar .env con tus configuraciones
nano .env
```

### Ejecutar localmente

```bash
# Desarrollo
npm run start:dev

# Producción
npm run start:prod
```

### Tests

```bash
# Unitarios
npm run test

# Integración (Mocks de RabbitMQ y SMTP)
npm run test:integration
```
