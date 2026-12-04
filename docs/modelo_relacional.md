# Modelo relacional

| Tabela | Relacionamentos e restrições |
| --- | --- |
| Cliente | Documento opcional e único quando informado |
| Funcionario | Conta de usuário opcional e exclusiva |
| Veiculo | Proprietário protegido, placa canônica única |
| CategoriaServico, CategoriaPeca | Nome único por catálogo |
| Servico, Peca | Categoria protegida. Valores monetários não negativos. SKU único em peça |
| OrdemServico | Cliente, veículo e mecânico protegidos. Status e abertura indexados, chave de reenvio única |
| ItemServico, ItemPeca | Itens vinculados à ordem, com referência protegida ao catálogo, quantidade positiva e preço histórico |
| HistoricoOrdemServico | Usuário e ordem protegidos, timestamp e descrição |
| MovimentacaoEstoque | Peça, usuário e eventual item protegidos, variação diferente de zero, saldo não negativo. Uma movimentação de cada tipo por item |
| Pagamento | Ordem e usuário protegidos, valor positivo e chave de reenvio única |

`Pessoa` e `ItemOrdem` são abstrações do ORM. As respectivas subclasses concretas recebem os campos comuns. Eventos e pagamentos protegem o histórico contra exclusão da ordem ou do autor. Catálogos e pessoas podem ser inativados.
