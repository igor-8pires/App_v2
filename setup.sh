#!/usr/bin/env bash
# ============================================================================
# setup.sh — Bootstrap do projeto Sistema de Vendas (MVP)
# Next.js + TS + Tailwind + shadcn/ui + Prettier + Jest + Prisma + Auth.js
# ============================================================================

set -euo pipefail

PROJECT_NAME="${1:-sistema-vendas}"

echo "==> Criando projeto Next.js: $PROJECT_NAME"
npx --yes create-next-app@latest "$PROJECT_NAME" \
  --typescript \
  --tailwind \
  --eslint \
  --app \
  --src-dir \
  --import-alias "@/*" \
  --use-npm \
  --no-turbopack

cd "$PROJECT_NAME"

echo "==> Fixando versão do Node"
echo "20" > .nvmrc

echo "==> Instalando shadcn/ui"
npx --yes shadcn@latest init -d

echo "==> Instalando Prettier"
npm install -D prettier eslint-config-prettier

cat > .prettierrc <<'EOF'
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "all",
  "printWidth": 100
}
EOF

cat > .prettierignore <<'EOF'
node_modules
.next
dist
build
*.md
EOF

# Garante que o eslint não brigue com o prettier
if [ -f .eslintrc.json ]; then
  node -e "
    const fs = require('fs');
    const path = '.eslintrc.json';
    const cfg = JSON.parse(fs.readFileSync(path, 'utf8'));
    cfg.extends = Array.isArray(cfg.extends) ? cfg.extends : [cfg.extends].filter(Boolean);
    if (!cfg.extends.includes('prettier')) cfg.extends.push('prettier');
    fs.writeFileSync(path, JSON.stringify(cfg, null, 2));
  "
fi

echo "==> Instalando Jest + Testing Library"
npm install -D jest @types/jest ts-jest @testing-library/react @testing-library/jest-dom jest-environment-jsdom

cat > jest.config.js <<'EOF'
const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEach: [],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testEnvironment: 'jsdom',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

module.exports = createJestConfig(customJestConfig);
EOF

cat > jest.setup.ts <<'EOF'
import '@testing-library/jest-dom';
EOF

echo "==> Instalando Prisma, Zod e Auth.js"
npm install prisma @prisma/client zod
npm install next-auth@beta

echo "==> Inicializando Prisma (provider sqlite)"
npx --yes prisma init --datasource-provider sqlite

echo "==> Criando estrutura modular"
mkdir -p src/modules/{users,products,customers,pricing,orders,payments,inventory,deliveries}
mkdir -p src/app/{login,dashboard,produtos,clientes,precos,pedidos,estoque,entregas,usuarios,auditoria}

echo "==> Criando .env.example"
cat > .env.example <<'EOF'
DATABASE_URL="file:./dev.db"
AUTH_SECRET=""
EOF

if [ ! -f .env ]; then
  cp .env.example .env
fi

echo "==> Adicionando scripts úteis ao package.json"
npm pkg set scripts.test="jest"
npm pkg set scripts.test:watch="jest --watch"
npm pkg set scripts.format="prettier --write ."
npm pkg set scripts."prisma:migrate"="prisma migrate dev"
npm pkg set scripts."prisma:studio"="prisma studio"

echo ""
echo "==> Setup concluído em ./$PROJECT_NAME"
echo "Próximos passos:"
echo "  1. cd $PROJECT_NAME"
echo "  2. Copiar o schema.prisma completo para prisma/schema.prisma"
echo "  3. npm run prisma:migrate -- --name init"
echo "  4. npm run dev"
