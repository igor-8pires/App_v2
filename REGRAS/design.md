# Design — Sistema de Vendas

## 1. Arquitetura

O MVP será um monólito modular.

```text
Browser
   ↓
Next.js
   ├── React
   ├── Server Components
   ├── Server Actions
   └── Route Handlers
          ↓
       Services
          ↓
       Prisma
          ↓
        Turso
```

Não haverá backend separado no MVP.

---

# 2. Stack

## Frontend

* Next.js
* React
* TypeScript
* Tailwind CSS
* shadcn/ui

## Backend

* Next.js
* Prisma
* Zod
* Auth.js

## Banco

* Turso
* LibSQL
* Prisma ORM

## Infraestrutura

* Linux
* Docker
* Docker Compose
* Traefik
* Let's Encrypt
* WireGuard

As versões dos pacotes devem ser fixadas.

---

# 3. Estrutura da aplicação

```text
src/
├── app/
│   ├── login/
│   ├── dashboard/
│   ├── produtos/
│   ├── clientes/
│   ├── precos/
│   ├── pedidos/
│   ├── estoque/
│   ├── entregas/
│   ├── usuarios/
│   └── auditoria/
│
├── modules/
│   ├── users/
│   ├── products/
│   ├── customers/
│   ├── pricing/
│   ├── orders/
│   ├── payments/
│   ├── inventory/
│   └── deliveries/
│
├── components/
├── lib/
└── prisma/
```

---

# 4. Cálculo de preço

O cálculo deverá ocorrer exclusivamente no backend.

```text
sellerId
customer.locationId
productId
quantity
        ↓
BasePrice
        ↓
SellerProfile
        ↓
Order margin
        ↓
QuantityDiscount
        ↓
Final Price
```

O frontend apenas solicita o cálculo e apresenta o resultado.

---

# 5. Fluxo de venda

```text
Vendedor
   ↓
Seleciona cliente
   ↓
Sistema identifica localidade
   ↓
Seleciona produto
   ↓
Informa quantidade
   ↓
Sistema calcula preço
   ↓
Vendedor pode ajustar margem
   ↓
Sistema valida limites
   ↓
Aplica desconto por quantidade
   ↓
Adiciona item ao pedido
   ↓
Adiciona pagamentos
   ↓
Confirma pedido
   ↓
Valida estoque
   ↓
Baixa estoque
   ↓
Cria entrega
```

---

# 6. Banco de dados

Um único banco Turso será utilizado.

```text
Turso
 │
 ├── Users
 ├── Categories
 ├── Products
 ├── Locations
 ├── Customers
 ├── BasePrices
 ├── SellerProfiles
 ├── QuantityDiscounts
 ├── Orders
 ├── OrderItems
 ├── Payments
 ├── StockMovements
 ├── Deliveries
 ├── DeliveryOccurrences
 └── AuditLogs
```

Não serão utilizados bancos separados para ADMIN, VENDEDOR e ENTREGADOR.

---

# 7. Transações

Operações críticas devem ser tratadas de forma transacional.

Principalmente:

```text
Confirmar pedido
    ↓
Validar estoque
    ↓
Registrar saída
    ↓
Registrar pedido
```

O sistema não deve permitir que apenas parte da operação seja concluída.

---

# 8. Interface

## ADMIN

Dashboard com:

* Vendas
* Estoque
* Produtos
* Preços
* Vendedores
* Entregas
* Auditoria

## VENDEDOR

Dashboard com:

* Clientes
* Produtos
* Novo pedido
* Pedidos
* Preços

## ENTREGADOR

Dashboard com:

* Entregas atribuídas
* Status
* Ocorrências

A interface deve ser responsiva, principalmente para o vendedor e entregador.

---

# 9. Infraestrutura

```text
                  INTERNET
                     │
                    DNS
                     │
                 Firewall
                     │
                  Traefik
                     │
                   HTTPS
                     │
                  Next.js
                     │
                   Prisma
                     │
                   Turso

Administrador
      │
  WireGuard
      │
   Servidor
```

A aplicação pública utiliza HTTPS.

O acesso administrativo ao servidor ocorre pelo WireGuard.

---

# 10. Docker

Produção:

```text
Docker
 ├── Traefik
 └── Next.js
```

O banco Turso não ficará dentro do Docker.

O MVP não utilizará Kubernetes.

---

# 11. Segurança

* HTTPS
* Firewall
* WireGuard
* RBAC
* Validação com Zod
* Autorização no backend
* Cookies seguros
* Secrets fora do Git
* Auditoria
* SSH por chave
* SSH não exposto publicamente

---

# 12. Backup

Devem existir backups de:

* Banco
* Configuração Docker
* Configuração Traefik
* Configuração WireGuard
* Variáveis/configurações necessárias para reconstrução

O backup deve ser armazenado fora do servidor.

---

# 13. Evolução

A arquitetura deverá permitir posteriormente:

```text
             Site A
                │
            WireGuard
                │
        ┌───────┴───────┐
        │               │
     Site B           Site C
```

Posteriormente poderá ser avaliada a utilização de K3s.

O MVP não depende de:

* Cloudflare
* Tailscale
* Kubernetes
* Redis
* Microserviços
