# Distribuição das tarefas — MecTech

Atualizado em 04/12/2026.

As frentes abaixo correspondem a arquivos existentes. A autoria individual, as matrículas e a divisão das falas aguardam confirmação da equipe.

| Frente | Artefatos de referência | Integrantes, contribuições e evidências |
| --- | --- | --- |
| Arquitetura e persistência | [Rotas](../config/urls.py), [configuração](../config/settings.py) e migrações dos apps `cadastros` e `operacao`. | Pendente |
| Cadastros e catálogo | [Modelos](../apps/cadastros/models.py), [campos normalizados](../apps/cadastros/fields.py) e [forms](../apps/cadastros/forms.py). | Pendente |
| Ordens e orçamentos | `OrdemServico`, `ItemOrdem` e subclasses nos [modelos operacionais](../apps/operacao/models.py), além das [políticas de desconto](../apps/operacao/descontos.py). | Pendente |
| Estoque e financeiro | `movimentar_manualmente()`, `aplicar_transicao()` e `registrar_pagamento()` nos [serviços](../apps/operacao/services.py). | Pendente |
| Interface e acesso | [Views](../apps/operacao/views.py), [lista e Kanban](../templates/ordens.html), [dashboard](../templates/dashboard.html) e [permissões](../apps/operacao/access.py). | Pendente |
| Testes e dados de demonstração | [CadastrosTests](../apps/cadastros/tests.py), [WorkshopTests](../apps/operacao/tests.py) e [seed_demo](../apps/operacao/management/commands/seed_demo.py). | Pendente |
| Documentação e defesa | [Relatório](relatorio.md), [guia de POO](poo.md) e [roteiro](defesa_oral.md). | Pendente |

Para cada frente, registrar quem realizou a atividade, qual foi a contribuição e a evidência correspondente, como commit, PR ou revisão identificável. Em trabalhos compartilhados, registrar a contribuição de cada integrante. Confirmar os responsáveis pelas falas durante o ensaio.
