# Defesa oral — MecTech

Atualizado em 04/12/2026. Roteiro sugerido de 12 minutos, sujeito ao tempo oficial da disciplina. A divisão das falas e os resultados da demonstração precisam ser confirmados no ensaio.

## Roteiro de apresentação

| Tempo | Conteúdo |
| --- | --- |
| 2 min | Explicar o problema da oficina e apresentar a OS como ponto de ligação entre atendimento, estoque e pagamentos. |
| 2 min | Mostrar o monólito Django MVT e explicar o fluxo de uma requisição da view até o model ou service e de volta ao template. |
| 3 min | Ler o diagrama e apresentar os quatro pilares de POO com exemplos do domínio. |
| 4 min | Percorrer o atendimento e confirmar a persistência. |
| 1 min | Retomar as decisões técnicas e apresentar a evidência de validação disponível. |

## Sequência recomendada de demonstração

1. Preparar um banco de demonstração com dados fictícios. Em um banco de demonstração com migrações aplicadas e `DJANGO_DEBUG=1`, executar `python manage.py seed_demo`. Para as contas fictícias, usar `MECTECH_DEMO_PASSWORD` na criação ou definir a senha com `python manage.py changepassword`. [Comando de demonstração](../apps/operacao/management/commands/seed_demo.py)
2. Entrar com um perfil autorizado, localizar um cliente e abrir uma OS para um veículo vinculado.
3. Adicionar um serviço e uma peça. Mostrar quantidade, preço unitário registrado, subtotal, desconto e total.
4. Atribuir um mecânico ativo, passar a OS ao diagnóstico, encaminhar o orçamento para aprovação e aprovar a versão atual. Para demonstrar a proteção do orçamento, voltar ao diagnóstico, editar e solicitar nova aprovação.
5. Iniciar a execução e comparar o estoque antes e depois da baixa. Em outra OS em execução, demonstrar o caminho de cancelamento e localizar o estorno vinculado.
6. Como mecânico atribuído, registrar a realização dos itens de serviço. Concluir a OS, registrar um pagamento parcial e comparar valor total, recebido e saldo pendente.
7. Anotar o identificador da OS, reiniciar o servidor com o mesmo banco e reabrir o registro. Comparar status, itens, histórico e pagamento. Registrar o resultado no ensaio.

Registrar no ensaio as etapas executadas e os valores observados. Os fluxos verificados na entrega constam no relatório de testes. [Verificação de entrega](testes.md)

## Arquitetura e diagrama

Na abertura de uma OS, `nova_ordem()` valida `NovaOrdemForm` e chama `abrir_ordem()`. A operação grava usando o ORM. Para as ações da OS, `acao_ordem()` despacha para `operar()`. Mostrar como os templates recebem dados das views e como `ordens_visiveis()` delimita as ordens acessíveis. [Views](../apps/operacao/views.py) · [Forms](../apps/operacao/forms.py) · [Serviços](../apps/operacao/services.py) · [Acesso](../apps/operacao/access.py)

No diagrama, mostrar a herança de `Pessoa` e `ItemOrdem`, a associação do veículo com a OS e a composição por itens. Seguir o vínculo entre `ItemPeca` e `MovimentacaoEstoque` para explicar como a baixa pode ser rastreada até o atendimento. [Diagrama](diagrama_classes.mmd) · [Modelos](../apps/operacao/models.py)

## Quatro pilares e arquivos para apresentar

| Pilar | Ponto para mostrar |
| --- | --- |
| Abstração | `Pessoa.Meta.abstract` reúne campos. `PoliticaDesconto.calcular(self, subtotal, valor)` define o contrato de comportamento. [Cadastros](../apps/cadastros/models.py) · [Descontos](../apps/operacao/descontos.py) |
| Herança | `Cliente(Pessoa)` e `Funcionario(Pessoa)`; `ItemServico(ItemOrdem)` e `ItemPeca(ItemOrdem)`. [Cadastros](../apps/cadastros/models.py) · [Operação](../apps/operacao/models.py) |
| Encapsulamento | `OrdemServico.transicionar()` concentra as regras de mudança de status. `operar()` coordena persistência e histórico. [Modelo](../apps/operacao/models.py) · [Serviços](../apps/operacao/services.py) |
| Polimorfismo | `calcular_total()` chama a política selecionada em `POLITICAS`. Trocar o tipo de desconto na interface muda a implementação chamada. [Modelo](../apps/operacao/models.py) · [Descontos](../apps/operacao/descontos.py) |

```python
    def calcular_total(self):
        subtotal = self.mao_de_obra + self.valor_pecas
        return subtotal - POLITICAS[self.tipo_desconto].calcular(subtotal, self.valor_desconto)
```

```python
        if destino == Status.APROVADA:
            self.versao_aprovada = self.versao
        if destino == Status.DIAGNOSTICO:
            self.versao_aprovada = None
```

Mostrar no segundo trecho que retornar ao diagnóstico limpa a aprovação. Ao editar o orçamento, `revisar_orcamento()` incrementa `versao`. Para a discussão de estoque, localizar `WorkshopTests.test_execucao_reverte_todo_estoque_se_a_segunda_peca_faltar` e ler o cenário de falha. [Guia de POO](poo.md) · [Teste de operação](../apps/operacao/tests.py)

## Perguntas possíveis da professora

**Por que Django com arquitetura monolítica?** O fluxo usa entidades relacionadas e pode ser executado em uma aplicação com um banco. A divisão entre models, views, templates e services facilita explicar onde cada responsabilidade fica.

**Qual é a diferença entre um modelo abstrato Django e uma ABC de Python?** Um modelo com `Meta.abstract = True` compartilha campos com os filhos sem gerar tabela própria. Uma ABC expressa um contrato de comportamento e pode exigir que subclasses implementem um método.

**Por que guardar o preço unitário no item?** A OS precisa preservar o valor negociado mesmo quando o catálogo muda. Para editar um orçamento aprovado, a OS volta ao diagnóstico, operação que limpa `versao_aprovada`. As alterações incrementam `versao` e a aprovação verifica a versão exibida.

**Por que usar `Decimal`?** Ele permite operar com valores decimais e aplicar regras de arredondamento explícitas. No modelo, `DecimalField` define a precisão e a escala previstas para o valor armazenado.

**Por que envolver histórico e baixa de estoque em uma transação?** A transação oferece uma unidade de confirmação ou reversão. Para demonstrar consistência, o ensaio deve mostrar o que é persistido quando uma etapa falha e o que acontece quando a operação é repetida.

**Como comprovar que os dados persistem?** Consultar a mesma OS após reiniciar a aplicação com o mesmo banco e comparar dados e vínculos, usando o identificador registrado antes do reinício.
