# Task — MVP

## 1. Projeto

* [ ] Criar projeto Next.js + React + TypeScript
* [ ] Configurar Tailwind CSS
* [ ] Configurar shadcn/ui
* [ ] Configurar ESLint
* [ ] Configurar Prettier
* [ ] Fixar versões das dependências
* [ ] Criar `.env.example`
* [ ] Criar estrutura modular

---

# 2. Banco

* [ ] Criar banco Turso
* [ ] Configurar Prisma + LibSQL
* [ ] Criar schema
* [ ] Criar migrations
* [ ] Criar seed
* [ ] Criar ADMIN inicial
* [ ] Criar índices
* [ ] Criar constraints

Entidades:

* [ ] User
* [ ] Category
* [ ] Product
* [ ] Location
* [ ] Customer
* [ ] BasePrice
* [ ] SellerProfile
* [ ] QuantityDiscount
* [ ] Order
* [ ] OrderItem
* [ ] Payment
* [ ] StockMovement
* [ ] Delivery
* [ ] DeliveryOccurrence
* [ ] AuditLog

---

# 3. Autenticação

* [ ] Configurar Auth.js
* [ ] Login
* [ ] Logout
* [ ] Sessão
* [ ] RBAC
* [ ] Proteção de rotas
* [ ] Proteção no backend

---

# 4. Usuários

## ADMIN

* [ ] CRUD de usuários
* [ ] Criar vendedor
* [ ] Criar entregador
* [ ] Ativar/desativar usuário

## VENDEDOR

* [ ] Criar perfil comercial
* [ ] Visualizar margem padrão
* [ ] Visualizar limite de margem

## ENTREGADOR

* [ ] Visualizar perfil
* [ ] Visualizar entregas

---

# 5. Produtos

* [ ] CRUD de produtos
* [ ] CRUD de categorias
* [ ] SKU único
* [ ] Definir custo
* [ ] Ativar/desativar produto
* [ ] Busca de produtos

---

# 6. Localidades

* [ ] CRUD de localidades
* [ ] Cadastrar cidade
* [ ] Cadastrar estado
* [ ] Cadastrar CEP quando necessário
* [ ] Associar cliente à localidade

---

# 7. Preço base

* [ ] Criar BasePrice
* [ ] Associar produto
* [ ] Associar localidade
* [ ] Definir preço base
* [ ] Editar preço base
* [ ] Ativar/desativar preço
* [ ] Registrar alteração no AuditLog

---

# 8. Margem do vendedor

* [ ] Criar SellerProfile
* [ ] Definir margem padrão
* [ ] Definir margem mínima
* [ ] Definir margem máxima
* [ ] Definir se vendedor pode alterar margem por pedido
* [ ] Impedir vendedor de alterar margem padrão

---

# 9. Desconto por quantidade

* [ ] Criar QuantityDiscount
* [ ] Definir quantidade mínima
* [ ] Definir quantidade máxima
* [ ] Definir percentual de desconto
* [ ] Impedir faixas sobrepostas
* [ ] Validar desconto
* [ ] Registrar alterações no AuditLog

Exemplo:

```text
1–9      → 0%
10–49    → 5%
50+      → 10%
```

---

# 10. Cálculo de preço

* [ ] Buscar preço base pela localidade
* [ ] Buscar margem padrão do vendedor
* [ ] Verificar margem personalizada do pedido
* [ ] Validar margem mínima
* [ ] Validar margem máxima
* [ ] Buscar desconto por quantidade
* [ ] Calcular preço final
* [ ] Executar cálculo no backend
* [ ] Retornar preço para o frontend

Fluxo:

```text
BasePrice
   ↓
Margem
   ↓
Quantidade
   ↓
Desconto
   ↓
Preço final
```

---

# 11. Clientes

* [ ] CRUD de clientes
* [ ] Associar localização
* [ ] Busca
* [ ] Histórico de pedidos

---

# 12. Pedidos

* [ ] Criar pedido
* [ ] Selecionar cliente
* [ ] Identificar localidade
* [ ] Adicionar produto
* [ ] Informar quantidade
* [ ] Calcular preço
* [ ] Alterar margem do pedido quando permitido
* [ ] Recalcular preço
* [ ] Aplicar desconto
* [ ] Calcular subtotal
* [ ] Calcular total
* [ ] Confirmar pedido
* [ ] Cancelar pedido
* [ ] Histórico

---

# 13. Histórico de preços

Ao confirmar o pedido, salvar:

* [ ] Preço base
* [ ] Margem padrão
* [ ] Margem aplicada
* [ ] Desconto por quantidade
* [ ] Preço unitário
* [ ] Total

O pedido antigo não deve mudar quando as regras comerciais forem alteradas.

---

# 14. Pagamentos

* [ ] Criar pagamento
* [ ] Permitir múltiplos pagamentos
* [ ] PIX
* [ ] Dinheiro
* [ ] Cartão
* [ ] Outro
* [ ] Permitir pagamento parcial
* [ ] Impedir pagamento acima do total
* [ ] Calcular valor restante
* [ ] Marcar pedido como pago

---

# 15. Estoque

* [ ] Entrada
* [ ] Saída
* [ ] Ajuste
* [ ] Histórico
* [ ] Baixa automática na confirmação
* [ ] Devolução no cancelamento
* [ ] Impedir estoque negativo
* [ ] Registrar usuário responsável

---

# 16. Entregas

* [ ] Criar entrega após pedido
* [ ] Atribuir entregador
* [ ] Listar entregas
* [ ] Alterar status
* [ ] Marcar como entregue
* [ ] Registrar ocorrência
* [ ] Histórico da entrega

---

# 17. Auditoria

* [ ] Login
* [ ] Alteração de usuário
* [ ] Alteração de produto
* [ ] Alteração de preço base
* [ ] Alteração de margem
* [ ] Alteração de desconto
* [ ] Ajuste de estoque
* [ ] Criação de pedido
* [ ] Cancelamento
* [ ] Pagamento
* [ ] Entrega

---

# 18. Frontend

## Login

* [ ] Tela de login
* [ ] Tratamento de erro
* [ ] Redirecionamento por role

## ADMIN

* [ ] Dashboard
* [ ] Usuários
* [ ] Produtos
* [ ] Localidades
* [ ] Preços
* [ ] Estoque
* [ ] Pedidos
* [ ] Entregas
* [ ] Auditoria

## VENDEDOR

* [ ] Dashboard
* [ ] Clientes
* [ ] Produtos
* [ ] Novo pedido
* [ ] Pedidos

## ENTREGADOR

* [ ] Entregas
* [ ] Detalhes
* [ ] Atualização de status
* [ ] Ocorrência

---

# 19. Docker

* [ ] Criar Dockerfile
* [ ] Configurar Next.js standalone
* [ ] Criar `compose.yml`
* [ ] Configurar health check
* [ ] Configurar produção
* [ ] Testar build
* [ ] Testar container

---

# 20. Servidor

* [ ] Instalar Linux
* [ ] Instalar Docker
* [ ] Configurar firewall
* [ ] Configurar SSH por chave
* [ ] Bloquear SSH público
* [ ] Configurar usuário de deploy

---

# 21. WireGuard

* [ ] Instalar WireGuard
* [ ] Criar chaves
* [ ] Configurar servidor
* [ ] Configurar cliente administrativo
* [ ] Testar conexão
* [ ] Restringir acesso administrativo à VPN

---

# 22. HTTPS

* [ ] Configurar domínio
* [ ] Configurar DNS
* [ ] Configurar Traefik
* [ ] Configurar Let's Encrypt
* [ ] Testar HTTPS
* [ ] Testar renovação

---

# 23. Deploy

* [ ] Criar build de produção
* [ ] Criar imagem Docker versionada
* [ ] Configurar variáveis de ambiente
* [ ] Executar migrations
* [ ] Subir containers
* [ ] Testar aplicação
* [ ] Testar login
* [ ] Testar venda
* [ ] Testar estoque
* [ ] Testar pagamento
* [ ] Testar entrega

---

# 24. Backup

* [ ] Configurar backup do banco
* [ ] Configurar backup das configurações
* [ ] Armazenar backup fora do servidor
* [ ] Testar restauração

---

# 25. Teste final do MVP

* [ ] ADMIN cria vendedor
* [ ] ADMIN define margem padrão
* [ ] ADMIN define limite de margem
* [ ] ADMIN cadastra produto
* [ ] ADMIN cadastra localidade
* [ ] ADMIN define preço base
* [ ] ADMIN cria desconto por quantidade
* [ ] Vendedor cria cliente
* [ ] Cliente possui localidade
* [ ] Vendedor cria pedido
* [ ] Sistema calcula preço correto
* [ ] Vendedor altera margem do pedido
* [ ] Sistema valida limite
* [ ] Sistema aplica desconto por quantidade
* [ ] Pedido aceita múltiplos pagamentos
* [ ] Estoque é baixado
* [ ] Entrega é criada
* [ ] Entregador finaliza entrega
* [ ] Auditoria registra operações
* [ ] Backup pode ser restaurado

---

# Definition of Done

O MVP está pronto quando:

```text
1 site
1 servidor
1 banco Turso
3 roles
Produtos
Clientes
Estoque
Preço por localidade
Margem padrão por vendedor
Margem por pedido
Desconto por quantidade
Múltiplos pagamentos
Entregas
Auditoria
Docker
HTTPS
WireGuard
Backup
```

e o fluxo completo funcionar:

```text
Cliente
  ↓
Localidade
  ↓
Produto
  ↓
Preço base
  ↓
Margem do vendedor
  ↓
Margem do pedido
  ↓
Desconto por quantidade
  ↓
Preço final
  ↓
Pedido
  ↓
Pagamento
  ↓
Estoque
  ↓
Entrega
```
