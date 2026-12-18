# Watchman

<p align="center">
  <a href="README.md">English</a> · <strong>Português (Brasil)</strong>
</p>

<p align="center">
  <img src="public/logo.png" alt="Watchman" width="480">
</p>

<p align="center">
  <a href="https://github.com/Diaszano/watchman/actions/workflows/ci.yml">
    <img alt="CI" src="https://github.com/Diaszano/watchman/actions/workflows/ci.yml/badge.svg?branch=main">
  </a>
  <a href="https://github.com/Diaszano/watchman/releases">
    <img alt="GitHub release" src="https://img.shields.io/github/v/release/Diaszano/watchman?style=flat-square">
  </a>
  <a href="LICENSE">
    <img alt="License: MIT" src="https://img.shields.io/github/license/Diaszano/watchman?style=flat-square">
  </a>
  <a href="https://github.com/diaszano/watchman/pkgs/container/watchman">
    <img alt="GHCR" src="https://img.shields.io/badge/GHCR-disponível-blue?style=flat-square&logo=github">
  </a>
</p>

Um protetor de tela interativo para navegador que mantém a tela visualmente ativa para ajudar a reduzir o risco de **burn-in em OLED** — com um visual agradável. Escrito inteiramente em TypeScript.

Dez modos de animação, configurações ajustáveis em tempo real, mecanismo anti burn-in, playlists, suporte a PWA/offline e implantação com Docker em um único comando.

---

## Recursos

- **10 modos de animação** — Logo DVD, Relógio Digital, Sistema de Partículas, Bolhas Flutuantes, Campo Estelar (paralaxe), Chuva Matrix, Linhas Neon, Formas Geométricas, Logo Personalizado (envio de imagem) e Texto Personalizado.
- **Mecanismo anti burn-in** — deslocamento sutil abrangendo o canvas e o fundo (com margem ampliada para evitar bordas expostas) e movimento próprio de cada modo para reduzir o risco de retenção em telas OLED (a movimentação por software reduz o risco de retenção, mas não garante eliminação total de burn-in; fundo preto puro permanece disponível).
- **Configuração em tempo real** — velocidade, quantidade de objetos, tamanho, cores, fundo (sólido, gradiente ou imagem), opacidade (canvas), brilho (toda a cena: fundo + canvas, mantendo controles legíveis fora do filtro) e limite de FPS.
- **Controles relevantes por animação** — cada modo exibe somente as configurações que o afetam.
- **Playlist automática** — selecione favoritos, defina o intervalo de troca e escolha a ordem sequencial ou aleatória.
- **Screen Wake Lock API** — mantém a tela ligada durante a execução, recupera o bloqueio automaticamente e exibe um aviso quando o recurso não é suportado.
- **API de tela cheia**, **atalhos de teclado**, **interface que se oculta automaticamente** e **monitor de FPS** opcional.
- **Painel de atalhos integrado** — pressione `H` a qualquer momento para ver todos os atalhos.
- **Preferências persistentes** — as configurações são salvas no LocalStorage e restauradas na próxima visita.
- **Temas claro e escuro** e interface em **inglês ou português**.
- **Diálogo de configurações acessível** — semântica nativa de diálogo e gerenciamento do foco pelo teclado.
- **PWA** — instalável e disponível offline por meio de um service worker.
- Compatível com **High-DPI, 4K e ultrawide**, com canvas dimensionado pelo DPR e limitado para manter o desempenho previsível.

## Renderização

O canvas acompanha a proporção de pixels do dispositivo, limitada a 2 para manter o desempenho previsível em telas de alta resolução. Use o limite de FPS (30, 60, 120 ou ilimitado) para equilibrar fluidez e consumo de energia. Imagens de fundo e logos enviados permanecem neste navegador por meio do IndexedDB e são limitados a 5 MiB, até 8192 px por lado e 16,7 megapixels (16.777.216 pixels) cada.

## Capturas de tela

| Início                   | Reprodução                     |
| ------------------------ | ------------------------------ |
| ![Início](docs/home.png) | ![Reprodução](docs/player.png) |

## Atalhos de teclado

| Tecla     | Ação                          |
| --------- | ----------------------------- |
| `F`       | Ativar ou sair da tela cheia  |
| `Espaço`  | Pausar ou continuar           |
| `Esc`     | Sair da tela cheia            |
| `S`       | Abrir ou fechar configurações |
| `N`       | Próxima animação              |
| `P`       | Animação anterior             |
| `H` / `?` | Abrir ou fechar os atalhos    |

`Esc` também fecha o painel de configurações quando ele está aberto.

## Tecnologias

TypeScript · Astro · Bun · CSS · zustand (vanilla) · bun test · Playwright · ESLint · Prettier · PWA · Docker · Nginx.

---

## Instalação

Requer as ferramentas fixadas no [`mise.toml`](mise.toml) (execute `mise install` com o [mise](https://mise.jdx.dev/)).

```bash
git clone https://github.com/Diaszano/watchman.git
cd watchman
bun install
```

Use `bun install --frozen-lockfile` para instalar exatamente o que o `bun.lock` registra; um `bun install` simples pode atualizar o lockfile.

### Desenvolvimento

```bash
bun run dev        # servidor de desenvolvimento do Astro em http://localhost:4321
```

### Outros comandos

```bash
bun run build        # gera a versão de produção em dist/ (BASE_PATH define a base: / por padrão, /watchman/ no Pages)
bun run preview      # abre uma prévia da versão de produção
bun run lint         # executa o ESLint
bun run format       # formata com Prettier
bun run format:check # verifica a formatação sem modificar arquivos
bun run typecheck    # astro sync + tsc
bun run test         # bun test (src/lib e src/scripts)
bun run test:e2e     # teste de fumaça com Playwright sobre um build em /watchman/
bun run test:commits # valida as mensagens dos commits locais
bun run test:release # valida a configuração de release
bun run audit:production # verifica vulnerabilidades nas dependências de produção
```

## Como contribuir

Mensagens de commit e títulos de pull requests seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/):

```text
feat: add a new capability
fix(canvas): correct rendering behavior
chore(ci): maintain automation
```

O `bun install` instala os hooks de git do [Lefthook](https://lefthook.dev/):

| Etapa        | O que roda                                                                                    |
| ------------ | --------------------------------------------------------------------------------------------- |
| `pre-commit` | Nome da branch, Prettier e ESLint nos arquivos preparados; actionlint nos workflows alterados |
| `commit-msg` | commitlint                                                                                    |
| `pre-push`   | Typecheck e testes                                                                            |

As mesmas regras são verificadas em todos os pull requests no CI. Num clone feito antes da troca do Husky, execute `git config --unset core.hooksPath` uma vez para o Lefthook conseguir instalar os hooks.

Consulte o [CONTRIBUTING.md](CONTRIBUTING.md) para conhecer o fluxo de desenvolvimento, a política de branches e a lista de verificação para pull requests.

---

## Docker

Execute localmente a imagem de produção protegida:

```bash
docker compose up --build      # http://localhost:8080
```

Execute o servidor de desenvolvimento do Astro dentro de um contêiner:

```bash
docker compose --profile dev up --build   # http://localhost:4321
```

Por padrão, os dois serviços do Compose escutam apenas em `127.0.0.1`, portanto não ficam expostos a outros dispositivos da rede. Adicione um proxy reverso explícito ou altere o endereço de escuta quando o acesso remoto for intencional.

Para implantação remota, sirva a aplicação por HTTPS, normalmente por meio de um proxy reverso. O [Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/WakeLock) e o [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) exigem um contexto seguro: alterar apenas o endereço de escuta não habilita esses recursos por HTTP em um IP da rede local. Os navegadores consideram `http://localhost` confiável, portanto os exemplos locais acima continuam válidos. HTTPS atende ao requisito de transporte; suporte e permissões do navegador ainda determinam a disponibilidade dos recursos, e a instalação da PWA depende do navegador.

## Implantação em produção

O `Dockerfile` usa uma compilação em múltiplos estágios: o Bun (na versão fixada no `mise.toml`) gera os arquivos estáticos e o NGINX 1.30.3 Alpine Slim serve apenas o conteúdo de `dist/`. O contêiner é executado com o usuário não root `nginx` na porta 8080, fornece o endpoint `/health`, usa um sistema de arquivos raiz somente leitura no Compose e envia cabeçalhos básicos de segurança para o navegador. O `nginx.conf` também configura compressão, cache imutável para arquivos com hash, roteamento das páginas estáticas e revalidação do shell da aplicação e dos metadados da PWA.

A imagem-base do NGINX é fixada por um hash imutável e a do Bun segue o `mise.toml`. Ao atualizar qualquer uma delas, reconstrua a imagem e execute a verificação local do contêiner e a análise do Trivy antes da publicação.

A compilação de produção também atualiza pacotes Alpine com `apk upgrade`. Essas atualizações dependem dos pacotes disponíveis no repositório Alpine no momento da compilação, portanto fixar o digest da imagem-base não garante resultados idênticos.

### Publicação de imagens

Cada push para `main` cujos commits geram um release semântico publica imagens estáveis para `linux/amd64` e `linux/arm64` no GitHub Container Registry (`ghcr.io`) com as tags `latest`, `X.Y.Z`, `X.Y` e `X`.

Conventional Commits determina a próxima versão: `fix`, `perf` e `revert` geram uma correção; `feat` gera uma versão secundária; e uma mudança incompatível gera uma versão principal. O workflow de release grava o `CHANGELOG.md` e a versão em um commit `chore(release): X.Y.Z [skip ci]` direto na `main`, cria a tag Git e publica o GitHub Release automaticamente.

Mantenha as permissões padrão do GitHub Actions em somente leitura. O commit de release, a tag e o GitHub Release são criados com o token do GitHub App de release (variável `RELEASE_APP_ID` e secret `RELEASE_APP_PRIVATE_KEY`); o job da imagem solicita explicitamente escrita em conteúdo e pacotes para publicar as imagens no GHCR e anexar o SBOM.

Proteja `main` com pull requests e as verificações `pr-checks` (nome do branch, título do pull request e commits), `quality` (formatação, lint, análise das dependências de produção, testes, configuração de release e build), `e2e` (testes de navegador do build servido em `/watchman/`), `Dependency Review` e `Container security`.

---

## Arquitetura

O Watchman é um site estático em [Astro](https://astro.build/) com duas rotas: `/` (galeria de animações) e `/play/` (player); o link antigo `/#/play` redireciona para `/play/`. O pipeline de renderização é intencionalmente baseado em canvas: as páginas Astro geram a marcação, scripts simples de navegador controlam o comportamento e um único loop de `requestAnimationFrame` desenha os pixels das animações.

| Rota     | Script de entrada       |
| -------- | ----------------------- |
| `/`      | `src/scripts/home.ts`   |
| `/play/` | `src/scripts/player.ts` |

As dependências seguem uma única direção: `src/pages` usam `src/layouts`, `src/components` e `src/scripts`; `src/scripts` usam `src/lib`; `src/lib` é puro (sem DOM ao ser importado, sem `zustand` e sem importar de `src/scripts`); `src/components` são só marcação `.astro`, sem `<script>`.

- O `src/scripts/animation-loop.ts` lê as configurações com `getState()` do Zustand a cada quadro. Assim, os ajustes aparecem imediatamente. Ele centraliza o dimensionamento por DPR, o limite de FPS, a pausa quando a aba fica oculta e coordena o deslocamento anti burn-in em conjunto entre canvas e fundo.
- Cada **animação é um módulo independente** que expõe uma fábrica `() => { draw(frame) }`. O estado permanece no fechamento da função e é reiniciado ao trocar de animação. Para adicionar uma, crie um módulo, uma entrada no registro em `src/lib/animations/index.ts` e nomes em inglês/português em `src/lib/i18n.ts`; consulte o [guia de contribuição de animações](CONTRIBUTING.md#adding-an-animation).
- A **navegação** são links simples entre as duas páginas estáticas; todo link e arquivo de `public/` passa por `withBase()`, porque o site roda em `/` no Docker e em `/watchman/` no GitHub Pages.
- As **configurações** ficam em um único store fortemente tipado e persistido no LocalStorage por `zustand/middleware`; imagens enviadas são armazenadas separadamente no IndexedDB.

### Estrutura de pastas

```text
src/
 ├── components/   # só marcação .astro (Button, controles, SettingsPanel etc.)
 ├── layouts/      # Base.astro: head, meta de CSP, PWA e scripts compartilhados
 ├── lib/          # regras puras: animações, i18n, configurações, tipos, matemática e cores
 ├── pages/        # index.astro (/) e play.astro (/play/)
 ├── scripts/      # código de navegador: loop de animação, wake lock, tela cheia, atalhos, imagens e store de configurações
 └── styles/       # theme.css (tokens) e global.css (classes nomeadas)
tests/            # bun test de src/lib e src/scripts
tests/e2e/        # teste de fumaça com Playwright (smoke.e2e.ts)
```

### Cabeçalhos de segurança

O build do Astro gera uma `<meta>` de CSP com o hash de cada script e estilo, o que também funciona no GitHub Pages. O nginx acrescenta um cabeçalho `Content-Security-Policy` reduzido, só com o que uma `<meta>` não consegue carregar (`frame-ancestors`, `base-uri`, `object-src`, `form-action`). A PWA vem do `@vite-pwa/astro`.

---

## Segurança

Para relatar uma vulnerabilidade em privado, consulte a [política de segurança](SECURITY.md). Execute `bun audit` para verificar também as ferramentas de desenvolvimento; `bun run audit:production` verifica as dependências de execução.

## Licença

MIT
