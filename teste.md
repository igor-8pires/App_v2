# Plano sugerido para o novo projeto do zero
## 1. Arquitetura Base
Wrapper + PWA: manifest.json limpo, deixando o cache de interface/assets sob responsabilidade do wrapper (sem sw.js nem fila localStorage no navegador).
Backend / Frontend: Next.js (App Router + Server Actions + TypeScript + Tailwind).
Banco de Dados (Turso Embedded Replica):
Conexão via @libsql/client + @prisma/adapter-libsql apontando para file:./replica.db local.
Sincronização automática com a nuvem via syncUrl, authToken, syncInterval, readYourWrites: true e offline: true nativo do libSQL.
Singleton global (globalThis) para evitar múltiplas travas no arquivo SQLite em desenvolvimento.

## 2. Fases de Construção

### Fase 1 — Fundação & Dados
Criar projeto Next.js limpo, configurar Tailwind, tsconfig, ESLint e Jest.
Definir schema.prisma enxuto (sem campos de sync manual como offlineSyncId) e configurar o Turso Embedded Replica
Implementar autenticação (ADMIN, VENDEDOR, ENTREGADOR) e proteção de rotas.

### Fase 2 — Cadastros & Precificação
CRUD de Localidades, Clientes, Categorias, Produtos (com unidade base e caixa/fardo) e Estoque.
Tabela de Preço Base por localidade, Perfil do Vendedor (margens) e Descontos por quantidade.

### Fase 3 — Pedidos, Orçamentos & Pagamentos
Fluxo de criação de Orçamento (DRAFT) e Pedido (CONFIRMED), com cálculo 100% no servidor.
Controle de pagamentos e baixa parcial/total.

### Fase 4 — Entregas & Impressão / PDF
Atribuição de entregas ao entregador, checklist de carregamento, ocorrências e histórico.
Gerador de PDF vetorial nativo (sem barra/menu do navegador) no padrão do bloco de papel da Pires Bebidas para Pedido/Orçamento, Romaneio (Relação de Carga) e Etiquetas 80×30 mm.

### Fase 5 — Empacotamento no Wrapper & Testes
Validar build de produção, testes unitários/integração e comportamento da réplica embarcada no wrapper.