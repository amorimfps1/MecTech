# Programação Orientada a Objetos no MecTech

Atualizado em 04/12/2026. Os recortes abaixo vêm dos arquivos Python. Os testes citados integram a suíte de 29 casos executada na entrega. [Resultados](testes.md)

## Classes, objetos, abstração e herança

Uma instância de `Cliente` representa uma pessoa atendida. `Cliente` e `Funcionario` herdam `nome`, `telefone`, `ativo` e `__str__()` de `Pessoa`. O `Meta.abstract` da base faz com que os campos sejam incorporados aos modelos concretos. O recorte mostra como o cadastro de cliente acrescenta seus próprios campos. [Modelos de cadastros](../apps/cadastros/models.py)

```python
class Cliente(Pessoa):
    documento = CampoDocumento(max_length=14, unique=True, blank=True, null=True)
    email = models.EmailField(blank=True)
    endereco = models.CharField("endereço", max_length=255, blank=True)
    observacoes = models.TextField("observações", blank=True)
```

`ItemOrdem` aplica a mesma técnica a `ItemServico` e `ItemPeca`. Os dois tipos compartilham nome, quantidade, preço unitário e a propriedade `subtotal`. `adicionar_item()` copia nome e preço para o item, preservando o orçamento quando o catálogo muda. [Modelos operacionais](../apps/operacao/models.py) · [Serviços](../apps/operacao/services.py)

```python
    @property
    def subtotal(self):
        return self.quantidade * self.preco_unitario
```

**Testes relacionados:** `CadastrosTests.test_configuracao_e_heranca` e `WorkshopTests.test_preco_do_item_e_preservado_apos_alteracao_do_catalogo`. [Cadastros](../apps/cadastros/tests.py) · [Operação](../apps/operacao/tests.py)

## Encapsulamento

`OrdemServico.transicionar(destino)` consulta `TRANSICOES`, exige item para encaminhar o orçamento e exige aprovação da versão atual e mecânico para iniciar a execução. Métodos como `aprovar()` delegam a essa regra. Na interface, `acao_ordem()` encaminha o comando a `operar()`, e `aplicar_transicao()` chama `ordem.transicionar(destino)` depois de verificar a versão enviada na aprovação. A lógica mantém a mudança de estado no domínio e coordena a gravação no serviço. [Modelo](../apps/operacao/models.py) · [View](../apps/operacao/views.py) · [Serviços](../apps/operacao/services.py)

```python
    def aprovar(self):
        self.transicionar(Status.APROVADA)
```

**Testes relacionados:** `WorkshopTests.test_orcamento_exige_item_e_revisao_invalida_aprovacao` e `WorkshopTests.test_post_de_aprovacao_obsoleta_preserva_orcamento_atual`. [Suíte de operação](../apps/operacao/tests.py)

## Abstração comportamental e polimorfismo

`PoliticaDesconto` usa `ABC` e `@abstractmethod` para exigir `calcular(self, subtotal, valor)`. `PoliticaSemDesconto` retorna zero, `PoliticaDescontoFixo` valida que o valor cabe no subtotal e `PoliticaDescontoPercentual` valida o intervalo de 0 a 100 e arredonda aos centavos. O dicionário `POLITICAS` seleciona a estratégia pelo tipo gravado na OS. O mesmo cálculo serve às três modalidades oferecidas por `DescontoForm`. [Estratégias](../apps/operacao/descontos.py) · [Formulário](../apps/operacao/forms.py) · [Modelo](../apps/operacao/models.py)

```python
    def calcular_total(self):
        subtotal = self.mao_de_obra + self.valor_pecas
        return subtotal - POLITICAS[self.tipo_desconto].calcular(subtotal, self.valor_desconto)
```

**Teste relacionado:** `WorkshopTests.test_descontos_calculam_total_e_rejeitam_valores_acima_do_limite`. [Suíte de operação](../apps/operacao/tests.py)

## Associação, agregação e composição

Um cliente pode ter vários veículos, cada veículo tem um proprietário e a OS referencia um cliente, um veículo e até um mecânico. As categorias agrupam serviços e peças com registros próprios e são um exemplo conceitual de agregação. Cada item tem uma única OS, que pode reunir vários itens de cada tipo. O vínculo usa `CASCADE`, enquanto a referência ao catálogo usa `PROTECT`. Histórico e pagamentos também usam `PROTECT` ao referenciar a ordem. Essas políticas materializam quais objetos são dependentes e quais referências precisam ser preservadas. [Cadastros](../apps/cadastros/models.py) · [Operação](../apps/operacao/models.py)

```python
class ItemServico(ItemOrdem):
    ordem = models.ForeignKey(OrdemServico, on_delete=models.CASCADE, related_name="itens_servico")
    servico = models.ForeignKey("cadastros.Servico", on_delete=models.PROTECT)
```

**Testes relacionados:** `WorkshopTests.test_preco_do_item_e_preservado_apos_alteracao_do_catalogo` e `WorkshopTests.test_pagamentos_parciais_idempotentes_e_limitados_ao_saldo` exercitam vínculos entre ordens, itens, catálogo e pagamentos. [Suíte de operação](../apps/operacao/tests.py)

## Persistência de objetos

O ORM mapeia modelos concretos para tabelas e instâncias para linhas identificadas pela chave primária. `abrir_ordem()` grava a abertura, `operar()` recupera e atualiza a ordem e `registrar_evento()` registra o histórico. `resumo_ordens()` prepara consultas com `select_related()` e `prefetch_related()`. Os models e as migrações descrevem chaves, restrições e índices. O recorte delimita a transação que reúne alteração da OS, estoque e histórico nos comandos relevantes. [Serviços](../apps/operacao/services.py) · [Consultas](../apps/operacao/selectors.py)

```python
@transaction.atomic
def operar(ordens, pk, usuario, acao, dados):
    ordem = ordens.select_for_update().get(pk=pk)
```

**Testes relacionados:** `CadastrosTests.test_campos_complementares_sao_persistidos` e `WorkshopTests.test_execucao_reverte_todo_estoque_se_a_segunda_peca_faltar`. [Cadastros](../apps/cadastros/tests.py) · [Operação](../apps/operacao/tests.py)
