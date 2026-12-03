# Contexto de Desenvolvimento: SendIzzi (MVP)

## 1. Visão Geral do Projeto
O **SendIzzi** é uma aplicação multiplataforma (Desktop & Mobile) para transferência rápida de arquivos via rede local (LAN) utilizando pareamento por QR Code. O projeto utiliza uma base de código unificada no frontend (React/TypeScript) empacotada via **Tauri v2**, com um servidor HTTP local embarcado em **Rust (Axum)** rodando no Desktop.

---

## 2. Stack Tecnológica e Ambiente
* **Framework Cross-Platform:** Tauri v2 (Desktop Windows + Mobile Android).
* **Frontend:** React, TypeScript, Vite (porta `1420`).
* **Backend Local (Desktop):** Rust com framework `axum`, `tower_http` (CORS liberado), `local_ip_address` e `dirs`. Porta padrão: `3000`.
* **Leitura de QR Code (Mobile):** Biblioteca `html5-qrcode`.
* **Ambiente Android:** Configurado para rodar com JDK 17 (ajustado via `gradle.properties` para evitar incompatibilidades com versões mais novas do Java) e NDK `27.1.12297006`.

---

## 3. Arquitetura de Pastas (`/src`)
O frontend compartilha o mesmo código entre Desktop e Mobile, separado por responsabilidades e plataforma:

    src/
    ├── components/
    │   ├── common/          # Componentes visuais compartilhados
    │   ├── desktop/         # Views e componentes exclusivos do Desktop (ex: DesktopView.tsx)
    │   └── mobile/          # Views e componentes exclusivos do Mobile (ex: MobileView.tsx, QrScannerView.tsx)
    ├── hooks/
    │   ├── common/          # Hooks compartilhados (ex: useIsMobile.ts)
    │   ├── desktop/         # Hooks específicos de Desktop
    │   └── mobile/          # Hooks específicos de Mobile (ex: useQrScanner.ts)
    ├── services/
    │   └── api.ts           # Cliente HTTP unificado com gerenciamento dinâmico de BaseURL
    ├── types/
    │   ├── network.ts       # Tipagem do retorno da API /info (NetworkInfo)
    │   └── pairing.d.ts     # Tipagens relacionadas ao payload do QR Code
    └── App.tsx              # Ponto de entrada que roteia entre DesktopView e MobileView

---

## 4. Implementações Concluídas

### A. Backend Rust / Axum (Desktop)
O servidor local roda na porta `3000` com CORS habilitado (`Any` para origin, headers e métodos `GET`/`POST`):
* **`GET /status`**: Endpoint de healthcheck.
* **`GET /info`**: Retorna JSON `Info { ip: String, port: u16, name_pc: String }` utilizando `local_ip()` e a variável de ambiente `COMPUTERNAME`.
* **`POST /upload`**: Recebe payload `multipart/form-data`, extrai o arquivo enviado e salva diretamente no diretório padrão de Downloads do sistema (`dirs::download_dir()`).

### B. Roteamento de Plataforma (`App.tsx` e `useIsMobile.ts`)
* O hook `useIsMobile` detecta o ambiente móvel combinando inspeção de `navigator.userAgent` (Android/iOS) e largura de tela (`<= 768px`).
* `App.tsx` renderiza `<MobileView />` ou `<DesktopView />` condicionalmente.

### C. Camada de Rede Dinâmica (`src/services/api.ts`)
* Utiliza `localStorage` (`@sendizzi:api_base_url`) para armazenar a URL do servidor Desktop escaneada pelo celular, mantendo `http://localhost:3000` como fallback padrão para o Desktop.
* Exporta funções tipadas: `getBaseUrl()`, `setBaseUrl(url)`, `apiFetch<T>()`, `fetchNetworkInfo()` e `uploadFile(file: File)` (que envia `FormData` sem forçar o header `Content-Type` manualmente, permitindo que o navegador defina o `boundary`).

### D. Fluxo Mobile (`QrScannerView.tsx` e `MobileView.tsx`)
* **`useQrScanner.ts`**: Gerencia a instância do `Html5Qrcode` com trava de ciclo de vida (`isMounted` + `clearTimeout`) para evitar duplicação da câmera no StrictMode do React 18+.
* **`QrScannerView.tsx`**: Encapsula o viewport da câmera em um contêiner quadrado fixo (`280x280px`) com CSS forçado (`object-fit: cover`) na tag `<video>` interna para evitar distorção de proporção.
* **`MobileView.tsx`**:
  1. Exibe o scanner de QR Code.
  2. Ao ler uma URL válida (`http://...`), salva via `setBaseUrl()` e valida o pareamento chamando `fetchNetworkInfo()` (`/info`).
  3. Exibe o estado conectado com um **Card de Debug** mostrando `name_pc`, `ip` e `port` recebidos do Axum.
  4. Disponibiliza um seletor de arquivos (`<input type="file">`) e botão de envio que dispara `uploadFile()` para a rota `/upload`, exibindo feedback de sucesso ou erro.

---

## 5. Estado Atual e Próximos Passos (Backlog)

1. **Refatoração e Componentização (Dívida Técnica):**
   * O arquivo `src/components/mobile/MobileView.tsx` atualmente concentra múltiplos estados, estilos inline e sub-interfaces (scanner, card de debug, formulário de upload). Deve ser quebrado em subcomponentes menores e mais limpos (ex: `PairedDeviceCard.tsx`, `FileUploader.tsx`).
2. **Feedback Visual no Desktop:**
   * Implementar notificações ou uma lista de histórico em tempo real na `DesktopView` quando um arquivo for recebido via `/upload` pelo Axum (ex: usando Tauri Events `app.emit()`).
3. **Melhorias na Transferência de Arquivos:**
   * Suporte a envio de múltiplos arquivos simultâneos.
   * Barra de progresso real durante o upload (migrando de `fetch` para `XMLHttpRequest` ou `axios` para acompanhar `onUploadProgress`).
4. **DX (Developer Experience) Mobile:**
   * Finalizar ajuste de Hot Reload (HMR) via rede no `vite.config.ts` (`TAURI_DEV_HOST`) para evitar rebuilds constantes do APK Android durante alterações de UI.

---

## 6. Diretrizes para Agentes de IA
* **Modularidade:** Sempre priorize a separação de responsabilidades. Não concentre regras de negócio, chamadas de API e múltiplos blocos de UI em um único componente.
* **Compatibilidade Tauri:** Lembre-se de que alterações em `src/` afetam tanto o build Desktop quanto o Mobile; mantenha dependências específicas de plataforma isoladas em suas respectivas pastas (`desktop/` ou `mobile/`).