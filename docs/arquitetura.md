# Arquitetura do MecTech

O monólito Django usa dois aplicativos instalados. `apps/cadastros` agrupa clientes, funcionários, veículos, serviços e peças. `apps/operacao` concentra o ciclo da oficina e seus estoques e recebimentos. As telas usam Django Templates com HTML, CSS e JavaScript.

`views.py` verifica permissões, valida formulários e escolhe a resposta. `access.py` limita os registros de mecânicos aos vínculos ativos. `services.py` coordena transações e auditoria. `models.py` representa os objetos e centraliza transições e totais. `selectors.py` reúne consultas e agrega valores monetários com Decimal. Os grupos são provisionados após migrações.

O SQLite usa transações IMMEDIATE para adquirir a reserva de escrita antes da leitura em serviços críticos. Consultas de alteração especificam também select_for_update para facilitar uma futura adoção de PostgreSQL. Uma migração de infraestrutura exigirá validar o driver, os bloqueios e a instalação com aquele banco.
