# Spec — Sistema de Vendas

## 1. Usuários

### ADMIN

Possui acesso completo ao sistema.

Pode:

* Gerenciar usuários
* Gerenciar produtos
* Gerenciar estoque
* Gerenciar localidades
* Definir preços base
* Definir margem padrão dos vendedores
* Definir limites de margem
* Gerenciar descontos por quantidade
* Gerenciar pedidos
* Gerenciar entregas
* Consultar auditoria

### VENDEDOR

Pode:

* Cadastrar clientes
* Criar pedidos
* Consultar produtos
* Consultar estoque
* Consultar seus preços
* Utilizar sua margem padrão
* Alterar a margem somente no pedido atual, quando permitido

Não pode:

* Alterar sua margem padrão
* Alterar margem de outro vendedor
* Alterar preço base
* Alterar regras comerciais globais

### ENTREGADOR

Pode:

* Visualizar suas entregas
* Alterar status da entrega
* Registrar ocorrências

---

# 2. User

Representa qualquer usuário do sistema.

```text
id
name
email
passwordHash
role
active
createdAt
updatedAt
```

Roles:

```text
ADMIN
VENDEDOR
ENTREGADOR
```

Todos os usuários utilizam o mesmo banco.

A separação de acesso é feita por `role`.

---

# 3. Category

Categoria dos produtos.

```text
id
name
description
active
createdAt
updatedAt
```

---

# 4. Product

Produto comercializado.

```text
id
categoryId
name
sku
description
costPrice
active
createdAt
updatedAt
```

O produto possui custo, mas não possui um preço final fixo.

O preço de venda depende da localidade e das regras comerciais.

---

# 5. Location

Representa a localidade utilizada no cálculo do preço.

```text
id
name
city
state
zipCode
active
createdAt
updatedAt
```

No MVP, a localidade pode ser baseada principalmente em cidade/estado.

Exemplo:

```text
Pirassununga - SP
Campinas - SP
São Paulo - SP
```

---

# 6. Customer

Cliente.

```text
id
name
document
phone
email
address
locationId
notes
createdAt
updatedAt
```

A localidade do cliente determina qual preço base será utilizado.

---

# 7. BasePrice

Define o preço base de um produto para uma determinada localidade.

```text
id
productId
locationId
price
active
createdAt
updatedAt
```

Exemplo:

```text
Produto: Café

Pirassununga → R$ 25,00
Campinas      → R$ 27,00
São Paulo     → R$ 30,00
```

O preço base é controlado pelo ADMIN.

---

# 8. SellerProfile

Define a configuração comercial do vendedor.

```text
id
sellerId
defaultMarginPercent
minMarginPercent
maxMarginPercent
allowOrderMarginChange
active
createdAt
updatedAt
```

Exemplo:

```text
Vendedor: João

Margem padrão: 20%
Margem mínima: 10%
Margem máxima: 25%
Pode alterar por pedido: SIM
```

O vendedor não pode alterar sua própria margem padrão.

---

# 9. QuantityDiscount

Define descontos progressivos conforme a quantidade.

```text
id
sellerId
minQuantity
maxQuantity
discountPercent
active
createdAt
updatedAt
```

Exemplo:

```text
1–9      → 0%
10–49    → 5%
50+      → 10%
```

As faixas não podem se sobrepor.

O ADMIN controla as regras.

---

# 10. Cálculo do preço

O preço é calculado utilizando:

```text
Preço base da localidade
        ↓
Margem do vendedor
        ↓
Desconto por quantidade
```

A margem utilizada será:

```text
Se o pedido possuir margem personalizada:
    utilizar margem do pedido

Caso contrário:
    utilizar margem padrão do vendedor
```

### Fórmula

```text
precoComMargem =
    precoBase × (1 + margem / 100)

precoFinal =
    precoComMargem × (1 - desconto / 100)
```

Exemplo:

```text
Preço base: R$ 25,00
Margem: 20%
Desconto: 5%

R$ 25,00 × 1,20 = R$ 30,00

R$ 30,00 × 0,95 = R$ 28,50
```

---

# 11. Order

Representa uma venda.

```text
id
customerId
sellerId
status
defaultMarginPercent
appliedMarginPercent
subtotal
discount
total
createdAt
updatedAt
```

A margem aplicada deve ser armazenada no pedido.

Assim, alterações futuras não modificam vendas antigas.

### Status

```text
DRAFT
CONFIRMED
SEPARATING
READY_FOR_DELIVERY
OUT_FOR_DELIVERY
DELIVERED
CANCELLED
```

---

# 12. OrderItem

Representa um produto dentro do pedido.

```text
id
orderId
productId
quantity
basePrice
marginPercent
quantityDiscountPercent
unitPrice
total
createdAt
```

O item deve guardar o preço efetivamente utilizado na venda.

Exemplo:

```text
Preço base: R$ 25,00
Margem: 20%
Desconto: 5%
Preço unitário: R$ 28,50
Quantidade: 20
Total: R$ 570,00
```

---

# 13. Payment

Um pedido pode possuir múltiplos pagamentos.

```text
id
orderId
method
amount
status
paidAt
createdAt
```

Métodos:

```text
DINHEIRO
PIX
CARTAO
OUTRO
```

Exemplo:

```text
Pedido: R$ 500,00

PIX       R$ 300,00
Cartão    R$ 150,00
Dinheiro  R$ 50,00
```

Regras:

* Um pedido pode possuir vários pagamentos
* A soma não pode ultrapassar o total
* Pagamentos parciais são permitidos
* O pedido é totalmente pago quando a soma atingir o total

---

# 14. StockMovement

Registra movimentações de estoque.

```text
id
productId
userId
orderId
type
quantity
reason
createdAt
```

Tipos:

```text
IN
OUT
ADJUSTMENT
```

Regras:

* Venda confirmada gera saída
* Cancelamento pode gerar entrada
* Ajuste gera movimentação
* Histórico não deve ser apagado
* Estoque negativo não é permitido

---

# 15. Delivery

Representa uma entrega.

```text
id
orderId
courierId
status
assignedAt
startedAt
deliveredAt
notes
createdAt
updatedAt
```

Status:

```text
ASSIGNED
OUT_FOR_DELIVERY
DELIVERED
FAILED
CANCELLED
```

---

# 16. DeliveryOccurrence

Registra problemas durante uma entrega.

```text
id
deliveryId
createdBy
type
description
createdAt
```

Tipos:

```text
CUSTOMER_ABSENT
WRONG_ADDRESS
REFUSED
LOGISTICS_PROBLEM
OTHER
```

---

# 17. AuditLog

Registra operações importantes.

```text
id
userId
action
entity
entityId
metadata
createdAt
```

Registrar pelo menos:

* Alteração de preço base
* Alteração de margem padrão
* Alteração de limite de margem
* Alteração de desconto
* Ajuste de estoque
* Criação de pedido
* Cancelamento de pedido
* Pagamentos
* Entregas

---

# 18. Regra de alteração de margem no pedido

O vendedor pode alterar a margem somente se:

```text
allowOrderMarginChange = true
```

A nova margem deve respeitar:

```text
minMarginPercent <= margem <= maxMarginPercent
```

Exemplo:

```text
Margem padrão: 20%
Mínima: 10%
Máxima: 25%
```

O vendedor pode fazer:

```text
15%
18%
20%
25%
```

Mas não:

```text
5%
30%
```

A margem aplicada deve ficar registrada no pedido.

---

# 19. Fluxo de preço

```text
Cliente
   ↓
Localidade do cliente
   ↓
Preço base do produto
   ↓
Margem padrão do vendedor
   ↓
Margem personalizada do pedido
   ↓
Quantidade
   ↓
Desconto por quantidade
   ↓
Preço final
   ↓
OrderItem
```

---

# 20. Regra principal

O sistema deve separar:

```text
Custo
Preço base
Margem
Desconto
Preço final
```

Responsabilidades:

| Regra                       | Responsável   |
| --------------------------- | ------------- |
| Custo do produto            | ADMIN         |
| Preço base por localidade   | ADMIN         |
| Margem padrão               | ADMIN         |
| Limite de margem            | ADMIN         |
| Margem específica do pedido | VENDEDOR      |
| Desconto por quantidade     | ADMIN         |
| Cálculo final               | Sistema       |
| Estoque                     | Sistema/ADMIN |
| Venda                       | VENDEDOR      |
| Entrega                     | ENTREGADOR    |

O preço final nunca deve ser calculado ou validado somente no frontend.
