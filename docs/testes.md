# Verificação do MecTech

Na entrega local, Python 3.13 e Django 5.2.20 executaram **29 testes Django TestCase com sucesso**. A cobertura do código de aplicação foi **85%**. Os módulos de modelos da operação, serviços transacionais e estratégias de desconto obtiveram **96%**, **81%** e **100%**, respectivamente. Testes, migrações e comandos de gerenciamento foram excluídos dessa medição.

| Verificação | Resultado |
| --- | --- |
| `manage.py check` | Sem problemas |
| `makemigrations --check --dry-run` | Sem alterações pendentes |
| `migrate` | Migração incremental e instalação em SQLite vazio concluídas |
| `seed_demo` | Duas execuções em banco novo e verificação automatizada de idempotência |
| `ruff check .` e `ruff format --check .` | Aprovados |
| Chrome desktop | Login, navegação principal, Kanban, impressão e dois gráficos renderizados |
| Chrome com tela emulada de 390 px | Menu recolhível e painel sem rolagem horizontal |
| Fluxos navegados | Aprovação, consumo de estoque, bloqueio de conclusão prematura, confirmação de serviço, conclusão e pagamento parcial |

Casos de cadastros cobrem CPF/CNPJ, placas, unicidade, preço, estoque e edição concorrente de quilometragem. Casos de operação cobrem versões de orçamento, preço histórico, descontos, autorização por objeto, consumo e estorno atômicos, reenvios e saldo de pagamentos.

- [Testes de cadastros](../apps/cadastros/tests.py)
- [Testes de operação](../apps/operacao/tests.py)
