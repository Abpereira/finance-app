# Sistema de Gestão Financeira Patrimonial Familiar

## Objetivo

Desenvolver uma aplicação web pessoal para controle financeiro, planejamento patrimonial e acompanhamento de metas financeiras familiares.

O sistema deve substituir completamente a planilha Excel atualmente utilizada.

Não é apenas um sistema de lançamento de despesas.

Deve funcionar como uma central financeira pessoal.

---

# Stack tecnológica

## Frontend

- Next.js (App Router)
- React
- TypeScript
- TailwindCSS
- Shadcn/UI
- Recharts

## Backend

- Supabase

Utilizar:

- PostgreSQL
- Row Level Security (RLS)
- Authentication
- Storage (caso necessário)

## Hospedagem

- Vercel

---

# Perfis

Inicialmente apenas:

- Usuário único

Preparar arquitetura para futuramente suportar:

- Casal
- Múltiplos usuários

---

# Dashboard principal

Ao entrar no sistema exibir:

## Cards principais

- Patrimônio Total
- Reserva de Emergência
- Investimentos
- Saldo do Mês
- Meta Paraguai
- Meta Imóvel
- Independência Financeira

## Gráficos

### Gastos por Categoria

Exemplos:

- Alimentação
- Transporte
- Moradia
- Saúde
- Educação
- Dízimo
- Assinaturas
- Investimentos

### Gastos por Cartão

- Nubank
- XP
- Itaú
- Mercado Pago
- Outros

### Evolução Patrimonial

Linha temporal mensal.

### Evolução da Reserva de Emergência

Linha temporal mensal.

---

# Cadastro de lançamentos

## Campos

Data

Descrição

Categoria

Subcategoria

Valor

Tipo

Opções:

- Receita
- Despesa
- Investimento
- Transferência

Forma de pagamento

Opções:

- Dinheiro
- PIX
- Débito
- Cartão

Cartão

Opções cadastráveis pelo usuário.

Parcelado

Quantidade de parcelas

Parcela Atual

Observações

Status

- Pago
- Pendente

---

# Controle de cartões

Tela específica.

Exibir:

- Limite
- Utilização
- Valor aberto
- Fechamento
- Vencimento

Detalhamento por compra.

Filtros:

- Mês
- Categoria
- Cartão

Objetivo principal:

Permitir saber exatamente quanto cada cartão consumiu.

---

# Custos fixos

Criar tela específica.

Exemplos:

- FIES
- Internet
- Celular
- Previdência
- Prime Video
- Dízimo

Funcionalidade:

Ao iniciar novo mês:

Gerar lançamentos automaticamente.

---

# Fundo de provisões

Criar conceito de provisão.

## Veículos

- IPVA
- Seguro
- Licenciamento
- Pneus
- Troca de óleo
- Manutenção

## Casa

- Reparos
- Pintura
- Eletrodomésticos

## Saúde

- Exames
- Consultas
- Remédios

Campos:

Nome

Valor objetivo

Saldo atual

Aporte mensal

---

# Metas

## Meta Paraguai

Valor alvo:

R$ 5.000

Permitir:

- Registrar aportes
- Registrar resgates
- Calcular percentual concluído

Barra visual de progresso.

---

## Meta Imóvel

Permitir definir:

- Valor do imóvel
- Entrada desejada
- Prazo

Exibir projeções.

---

## Meta Independência Financeira

Objetivo:

Receber renda equivalente a R$ 7.000 mensais.

Permitir configurar:

- Valor alvo mensal
- Taxa de retirada
- Patrimônio necessário

Exibir:

- Patrimônio atual
- Patrimônio necessário
- Percentual concluído

---

# Patrimônio

Cadastro de ativos.

## Renda fixa

- CDB
- Tesouro Selic
- Tesouro Educa+

## Caixa

- Conta corrente
- Caixinhas

Campos

Instituição

Valor Aplicado

Valor Atual

Data Aplicação

Rentabilidade

Observações

---

# Relatórios

## Mensais

Receitas

Despesas

Investimentos

Saldo

Taxa de poupança

---

## Anuais

Total gasto

Total investido

Patrimônio

Evolução

---

# Banco de Dados

## users

id

email

created_at

---

## cards

id

name

limit

closing_day

due_day

active

---

## categories

id

name

type

---

## transactions

id

date

description

amount

type

category_id

card_id

installments

current_installment

paid

notes

---

## fixed_expenses

id

description

amount

category_id

active

---

## goals

id

name

target_amount

current_amount

deadline

goal_type

---

## assets

id

institution

name

asset_type

invested_amount

current_amount

created_at

---

## provisions

id

name

target_amount

monthly_contribution

current_amount

---

# UX

Visual dark mode.

Estilo semelhante:

- Notion
- Nubank
- BTG
- Kinvo

Priorizar:

- leitura rápida
- poucos cliques
- dashboard limpo

---

# Requisitos técnicos

- TypeScript obrigatório
- Componentização
- Server Actions
- Supabase Client
- Validação com Zod
- React Hook Form
- Responsivo
- Mobile First

---

# Funcionalidades futuras

- Importação CSV da planilha antiga
- Integração Open Finance
- Assistente financeiro IA
- Projeção patrimonial
- Simulação de compra x aluguel
- Simulação de aposentadoria
- Alertas automáticos

---

# Critério de sucesso

Ao abrir o dashboard devo saber imediatamente:

- patrimônio atual;
- saldo do mês;
- cartões com maior consumo;
- evolução financeira;
- quanto falta para cada objetivo;
- se estou avançando ou não rumo à independência financeira.