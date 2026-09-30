# Proposal — Sistema de Vendas

## Objetivo

Criar um sistema web simples para controlar vendas, clientes, produtos, estoque, pagamentos e entregas.

O sistema será utilizado por três tipos de usuários:

* ADMIN
* VENDEDOR
* ENTREGADOR

## MVP

O MVP terá:

* Cadastro de produtos
* Cadastro de clientes
* Controle de estoque
* Controle de localidades
* Preço base por localidade
* Margem padrão por vendedor
* Alteração de margem por pedido
* Desconto por quantidade
* Criação de pedidos
* Múltiplos pagamentos por pedido
* Controle de entregas
* Auditoria das operações

## Regra comercial

O preço final será calculado automaticamente:

```text
Preço base da localidade
        ↓
Margem padrão do vendedor
        ↓
Margem específica do pedido
        ↓
Desconto por quantidade
        ↓
Preço final
```

O ADMIN controla a política comercial.

O vendedor não pode alterar permanentemente sua margem padrão. Ele pode utilizar uma margem diferente somente no pedido atual, respeitando os limites definidos pelo ADMIN.

## Infraestrutura

O MVP será executado em:

```text
1 site
1 servidor
Docker
Next.js
Prisma
Turso
Traefik
WireGuard
```

Não haverá dependência de Cloudflare, Tailscale ou Kubernetes no MVP.

## Evolução

A arquitetura deverá permitir posteriormente:

* Mais servidores
* Mais sites
* WireGuard entre sites
* K3s
* Alta disponibilidade

## Princípio

Começar simples, com baixo custo operacional, mas mantendo uma arquitetura que permita crescimento futuro.
