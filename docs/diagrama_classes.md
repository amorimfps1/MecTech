# Diagrama de classes

O diagrama cobre os modelos persistentes, as classes abstratas e as estratégias usadas por `OrdemServico.calcular_total`. A abertura transacional registra o primeiro evento imediatamente. A cardinalidade persistida permite outros estados do banco.

```mermaid
classDiagram
direction LR
class Pessoa {
  <<abstract>>
  +str nome
  +str telefone
  +bool ativo
}
class Cliente {
  +str documento
  +str email
  +str endereco
}
class Funcionario {
  +str cargo
  +str especialidade
}
class Veiculo {
  +str placa
  +str marca
  +str modelo
  +int quilometragem
  +str chassi
}
class CategoriaServico {
  +str nome
}
class CategoriaPeca {
  +str nome
}
class Servico {
  +str nome
  +Decimal preco_base
  +int tempo_estimado
  +bool ativo
}
class Peca {
  +str sku
  +str nome
  +Decimal preco_custo
  +Decimal preco_venda
  +int quantidade
  +int estoque_minimo
}
class OrdemServico {
  +int id
  +Status status
  +DateTime aberto_em
  +Date previsao_entrega
  +int quilometragem
  +int versao
  +Optional~int~ versao_aprovada
  +Optional~DateTime~ concluido_em
  +str reclamacao
  +str diagnostico
  +str observacoes
  +Decimal total
  +Decimal pago
  +Decimal saldo
  +str tipo_desconto
  +Decimal valor_desconto
  +transicionar(destino)
  +aprovar()
  +iniciar_execucao()
  +concluir()
  +cancelar()
  +registrar_entrega()
  +revisar_orcamento()
  +calcular_total() Decimal
}
class ItemOrdem {
  <<abstract>>
  +str nome
  +int quantidade
  +Decimal preco_unitario
  +Decimal subtotal
}
class ItemServico {
  +Optional~DateTime~ realizado_em
  +registrar_realizacao(usuario) bool
}
class ItemPeca
class HistoricoOrdemServico {
  +str descricao
  +DateTime criado_em
}
class Pagamento {
  +Decimal valor
  +Forma forma
  +DateTime recebido_em
  +UUID chave
}
class MovimentacaoEstoque {
  +Tipo tipo
  +int variacao
  +int saldo_apos
  +str motivo
  +DateTime criado_em
}
class User {
  +str username
  +has_perm(codigo) bool
}
class PoliticaDesconto {
  <<abstract>>
  +calcular(subtotal, valor)* Decimal
}
class PoliticaSemDesconto
class PoliticaDescontoFixo
class PoliticaDescontoPercentual
Pessoa <|-- Cliente
Pessoa <|-- Funcionario
ItemOrdem <|-- ItemServico
ItemOrdem <|-- ItemPeca
PoliticaDesconto <|-- PoliticaSemDesconto
PoliticaDesconto <|-- PoliticaDescontoFixo
PoliticaDesconto <|-- PoliticaDescontoPercentual
Cliente "1" -- "0..*" Veiculo : proprietario
Cliente "1" -- "0..*" OrdemServico : responsavel
Veiculo "1" -- "0..*" OrdemServico
Funcionario "0..1" -- "0..*" OrdemServico : mecanico
User "0..1" -- "0..1" Funcionario : conta vinculada
User "1" -- "0..*" HistoricoOrdemServico
User "1" -- "0..*" Pagamento
User "0..1" -- "0..*" ItemServico : realizado_por
User "1" -- "0..*" MovimentacaoEstoque
CategoriaServico "1" o-- "0..*" Servico
CategoriaPeca "1" o-- "0..*" Peca
Peca "1" -- "0..*" MovimentacaoEstoque
ItemPeca "0..1" -- "0..*" MovimentacaoEstoque
Servico "1" -- "0..*" ItemServico
Peca "1" -- "0..*" ItemPeca
OrdemServico "1" *-- "0..*" ItemServico
OrdemServico "1" *-- "0..*" ItemPeca
OrdemServico "1" -- "0..*" HistoricoOrdemServico
OrdemServico "1" -- "0..*" Pagamento
OrdemServico ..> PoliticaDesconto : seleciona estrategia
```
