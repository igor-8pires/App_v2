
# Sistema de Vendas

Aplicacao web para gerenciamento de vendas, clientes, produtos, precos por localidade, margens comerciais, estoque, entregas e auditoria.

O projeto usa Next.js com App Router, TypeScript, Prisma, SQLite, NextAuth e Tailwind CSS.

## Requisitos

- Node.js 20 ou superior
- npm
- Git

## Instalacao

Entre na pasta do projeto e instale as dependencias:

```bash
cd sistema-vendas
npm install
```

Crie um arquivo `.env` na raiz do projeto:

```env
DATABASE_URL="file:./prisma/dev.db"
AUTH_SECRET="uma-chave-secreta-para-desenvolvimento"
```

Gere o cliente Prisma, aplique as migracoes e carregue os dados iniciais:

```bash
npx prisma generate
npm run prisma:migrate
npm run prisma:seed
```

Inicie o servidor de desenvolvimento:

```bash
npm run dev
```

Acesse [http://localhost:3000](http://localhost:3000).

## Usuarios de teste

O seed cria os seguintes usuarios. Todos usam a senha `123456`:

| Perfil | E-mail |
| --- | --- |
| Administrador | `admin@teste.com` |
| Vendedor | `vendedor@teste.com` |
| Entregador | `entregador@teste.com` |

O vendedor recebe um perfil comercial com margem padrao de 20%, margem minima de 10%, margem maxima de 25% e permissao para alterar a margem no pedido.

Para o administrador vender, acesse a area de precos e margens, selecione o usuario administrador e configure o perfil comercial dele.

## Principais funcionalidades

- Dashboard por perfil de usuario.
- Cadastro e consulta de clientes.
- Cadastro e consulta de produtos e categorias.
- Configuracao de localidades e precos base por localidade.
- Configuracao de margem padrao, minima e maxima por vendedor.
- Criacao de pedidos com calculo de margem, desconto por quantidade e verificacao de estoque.
- Entradas, saidas e ajustes manuais de estoque.
- Historico de movimentacoes e registros de auditoria.
- Controle de entregas e ocorrencias.
- Barra superior global com perfil, acesso ao dashboard e logout.

## Rotas principais

| Rota | Funcao |
| --- | --- |
| `/login` | Autenticacao |
| `/dashboard` | Dashboard conforme o perfil |
| `/clientes` | Clientes |
| `/produtos` | Produtos |
| `/localidades` | Localidades e precos base |
| `/precos` | Margens e configuracoes comerciais |
| `/pedidos` | Consulta de pedidos |
| `/pedidos/novo` | Criacao de venda |
| `/estoque` | Posicao e movimentacoes de estoque |
| `/entregas` | Entregas |

## Scripts

```bash
npm run dev             # servidor de desenvolvimento
npm run build           # build de producao
npm run start           # inicia o build de producao
npm run lint            # verifica o codigo
npm test                # executa os testes
npm run format          # formata os arquivos
npm run prisma:migrate  # cria/aplica migracoes
npm run prisma:seed     # carrega dados iniciais
npm run prisma:studio   # abre o Prisma Studio
```

## Banco de dados

O ambiente local usa SQLite. O arquivo do banco e criado em `prisma/dev.db` conforme a variavel `DATABASE_URL`.

Para visualizar os dados:

```bash
npm run prisma:studio
```

Para recriar o banco em desenvolvimento, use o comando Prisma de reset com cuidado, pois ele apaga os dados locais:

```bash
npx prisma migrate reset
```

## Estrutura do projeto

```text
src/app/          Rotas, paginas e componentes de pagina
src/components/   Componentes reutilizaveis de interface
src/lib/          Autenticacao, Prisma e regras de negocio
src/modules/      Actions e consultas por dominio
prisma/           Schema, migracoes e seed do banco
public/           Arquivos publicos
```

## Observacoes de seguranca

- Nao use a senha dos usuarios de teste em producao.
- Defina um `AUTH_SECRET` forte e exclusivo em producao.
- Calculos de preco, margem e estoque sao refeitos no servidor.
- Nao versionar arquivos `.env` ou o banco local com dados reais.

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
