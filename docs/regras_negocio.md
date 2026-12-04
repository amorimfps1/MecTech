# Regras de negócio

- A placa brasileira é normalizada antes da persistência. A abertura de ordem preserva cliente, quilometragem de entrada e vínculo com o veículo.
- A ordem avança por aberta, diagnóstico, aprovação pendente, aprovada, em execução, concluída e entregue. Cancelamento é permitido até a execução. Durante a execução, cada item de serviço deve ser confirmado. A confirmação grava data, usuário e evento. Após a conclusão podem ser registrados recebimentos e a entrega.
- Diagnóstico permite editar itens. Rejeição ou revisão da aprovação retorna a ordem ao diagnóstico. A aprovação exige conferir a versão corrente. Preços são gravados em cada item e descontos aplicam estratégias fixas, percentuais ou sem desconto.
- A execução consome as peças na transação que muda o status. Uma falha de saldo desfaz todos os consumos daquela operação. Cancelar em execução estorna os consumos auditados.
- Estoque manual registra entrada, saída e ajuste para o saldo contado. Cada evento guarda autor, motivo, variação e saldo resultante.
- Faturamento é o valor das ordens concluídas no período. Recebimentos têm data própria. O saldo a receber é a diferença entre o valor da ordem concluída e seus pagamentos, limitado por validação transacional.
- O mecânico enxerga as ordens atribuídas ao seu cadastro ativo e pode registrar a ficha técnica e etapas autorizadas. A recepção aprova orçamentos, registra pagamentos e gerencia cadastros de atendimento. Estoque, relatórios globais e vínculo de contas têm permissões próprias.
