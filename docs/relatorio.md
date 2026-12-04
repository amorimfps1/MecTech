# MecTech — Sistema de Gestão de Oficinas Mecânicas

Relatório do Projeto Computacional de Programação Orientada a Objetos, curso de Engenharia de Software. Atualizado em 04/12/2026.

## 2. Identificação dos integrantes

**Pendente:** nomes completos, matrículas e identificação da turma.

## 3. Introdução

Uma oficina precisa relacionar a entrada de um veículo ao diagnóstico, aos serviços autorizados, às peças consumidas e aos pagamentos. O MecTech acompanha esse atendimento ao longo de uma ordem de serviço (OS).

## 4. Descrição do projeto

O MecTech é um sistema web para pequenas e médias oficinas. A OS concentra o histórico do atendimento e liga os cadastros às operações de estoque e financeiro.

## 5. Justificativa

Registros dispersos dificultam saber o que o cliente aprovou, quais peças foram consumidas e quanto ainda falta receber. O projeto usa esse problema para demonstrar como objetos, relacionamentos e regras de negócio podem preservar a coerência do atendimento.

## 6. Objetivos

O objetivo geral é integrar a gestão da oficina e demonstrar os conceitos de POO aplicados ao domínio. Os objetivos específicos são controlar as etapas da OS, preservar os preços negociados, registrar movimentações e pagamentos e disponibilizar consultas operacionais.

## 7. Funcionalidades

O quadro descreve os fluxos identificados no código. A execução integrada ainda precisa ser registrada.

| Área | Implementação observada |
| --- | --- |
| Cadastros | Listagem, criação, edição e detalhe em `listagem()`, `editar()` e `detalhe()`. Modelos para clientes, veículos, funcionários, serviços, peças e categorias. |
| OS e orçamento | Listagem em tabela ou Kanban, filtros, impressão, itens com preço praticado, desconto e aprovação por versão. `OrdemServico.transicionar()` controla as etapas. |
| Estoque | `movimentar_manualmente()` trata entradas, saídas e ajustes. `aplicar_transicao()` registra consumo na execução e estorno no cancelamento de uma OS em execução. |
| Financeiro | `registrar_pagamento()` limita o pagamento ao saldo de OS concluídas ou entregues. `indicadores_financeiros()` distingue faturamento, recebimentos e pendências. |
| Painel e acesso | `dashboard()` usa consultas do ORM. `ordens_visiveis()` restringe a consulta do mecânico às ordens atribuídas a ele enquanto seu cadastro estiver ativo. |

[Código de cadastros](../apps/cadastros/models.py) · [Views](../apps/operacao/views.py) · [Serviços](../apps/operacao/services.py) · [Consultas](../apps/operacao/selectors.py) · [Acesso](../apps/operacao/access.py)

## 8. Temas de POO abordados

As classes abstratas `Pessoa` e `ItemOrdem` compartilham campos entre modelos concretos. `OrdemServico.transicionar()` encapsula a regra de mudança de status. O contrato `PoliticaDesconto.calcular(subtotal, valor)` permite que `OrdemServico.calcular_total()` use uma das três estratégias de desconto. [Guia de POO](poo.md)

## 9. Arquitetura do sistema

O monólito Django MVT está dividido nas aplicações `apps/cadastros` e `apps/operacao`. `config/urls.py` encaminha requisições às views. Forms validam entradas e templates renderizam HTML no servidor. Os models representam o domínio, `services.py` coordena comandos transacionais e `selectors.py` concentra consultas e indicadores. Grupos e permissões são configurados em `roles.py`. [Rotas](../config/urls.py) · [Permissões](../apps/operacao/roles.py)

## 10. Diagrama de classes

O diagrama mostra a herança de `Pessoa` e `ItemOrdem`, as estratégias de desconto e os vínculos da OS com clientes, veículos, itens, pagamentos e histórico. Ele também representa o vínculo opcional entre uma movimentação de estoque e `ItemPeca`. [Diagrama Mermaid](diagrama_classes.mmd) · [Modelos operacionais](../apps/operacao/models.py)

## 11. Persistência de dados

O Django ORM e as migrações de cada app definem o esquema SQLite. `config/settings.py` usa `db.sqlite3` por padrão e permite configurar o caminho por `MECTECH_DB`. Os modelos usam chaves estrangeiras e restrições de banco, como os valores positivos de itens e pagamentos e a unicidade por item e tipo de movimentação. A instalação em banco vazio e a persistência após reinício aguardam registro de verificação. [Configuração](../config/settings.py)

## 12. Tecnologias utilizadas

Python, Django, SQLite, HTML, CSS, JavaScript e Django Template Language compõem a aplicação. O diagrama usa Mermaid. Ruff e coverage estão declarados como ferramentas de desenvolvimento. [Dependências](../requirements.txt) · [Dependências de desenvolvimento](../requirements-dev.txt)

## 13. Bibliotecas utilizadas

| Biblioteca | Uso identificado |
| --- | --- |
| Django `>=5.2.20,<5.3` | ORM, Forms, Authentication, templates, migrações e `TestCase`. |
| Chart.js `4.4.9` | Gráficos carregados pelos templates do dashboard e financeiro quando há dados para os gráficos. |
| Lucide `0.468.0` | Ícones nos indicadores. |
| `decimal` e `abc` da biblioteca padrão | Aritmética monetária e contrato das políticas de desconto. |

[Dependências Python](../requirements.txt) · [Dashboard](../templates/dashboard.html) · [Financeiro](../templates/financeiro.html) · [Políticas de desconto](../apps/operacao/descontos.py)

## 14. Testes realizados

As suítes `CadastrosTests` e `WorkshopTests` foram identificadas por leitura. Elas incluem casos de normalização de documentos e placas, revisão de orçamento, preço histórico, cálculo de desconto, reversão de estoque, pagamentos, autorização, acesso a páginas e reexecução da carga demonstrativa. A execução final aprovou 29 testes e mediu 85% de cobertura no código de aplicação. Os módulos de modelos da operação, serviços transacionais e estratégias de desconto alcançaram 96%, 81% e 100%. As migrações rodaram em banco vazio, a carga fictícia foi reexecutada e o Chrome confirmou os fluxos principais. [Verificação de entrega](testes.md) [Testes de cadastros](../apps/cadastros/tests.py) · [Testes de operação](../apps/operacao/tests.py)

## 15. Repositório

O histórico local foi organizado com Conventional Commits. A URL oficial do repositório remoto permanece pendente.

## 16. Distribuição das tarefas

A divisão por frente pode orientar a organização do grupo. Responsáveis, contribuições e evidências dependem de confirmação dos integrantes. [Distribuição das tarefas](distribuicao_tarefas.md)

## 17. Conclusão

A implementação concentra o atendimento em torno da OS e aplica POO à aprovação do orçamento, ao cálculo de descontos e à relação entre ordens e itens. As validações e o UML acompanham o projeto. Os integrantes devem preencher sua identificação e registrar a divisão real do trabalho para a apresentação.

## 18. Referências

- [Prompt mestre do MecTech](../prompt.md)
- [Requisitos do projeto](requisitos.md)
- [Plano de implementação](plano_implementacao.md)
- [Modelo relacional preliminar](modelo_relacional.md)
