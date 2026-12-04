from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone

from .descontos import POLITICAS, ZERO


class Status(models.TextChoices):
    ABERTA = "aberta", "Aberta"
    DIAGNOSTICO = "diagnostico", "Em diagnóstico"
    AGUARDANDO = "aguardando", "Aguardando aprovação"
    APROVADA = "aprovada", "Aprovada"
    EXECUCAO = "execucao", "Em execução"
    CONCLUIDA = "concluida", "Concluída"
    ENTREGUE = "entregue", "Entregue"
    CANCELADA = "cancelada", "Cancelada"


TRANSICOES = {
    Status.ABERTA: (Status.DIAGNOSTICO, Status.CANCELADA),
    Status.DIAGNOSTICO: (Status.AGUARDANDO, Status.CANCELADA),
    Status.AGUARDANDO: (Status.APROVADA, Status.DIAGNOSTICO, Status.CANCELADA),
    Status.APROVADA: (Status.EXECUCAO, Status.DIAGNOSTICO, Status.CANCELADA),
    Status.EXECUCAO: (Status.CONCLUIDA, Status.CANCELADA),
    Status.CONCLUIDA: (Status.ENTREGUE,),
}


class OrdemServico(models.Model):
    cliente = models.ForeignKey("cadastros.Cliente", on_delete=models.PROTECT)
    veiculo = models.ForeignKey("cadastros.Veiculo", on_delete=models.PROTECT)
    mecanico = models.ForeignKey(
        "cadastros.Funcionario", on_delete=models.PROTECT, null=True, blank=True
    )
    aberto_em = models.DateTimeField(auto_now_add=True, db_index=True)
    atualizado_em = models.DateTimeField(auto_now=True)
    previsao_entrega = models.DateField(null=True, blank=True)
    quilometragem = models.PositiveIntegerField()
    reclamacao = models.TextField("reclamação")
    diagnostico = models.TextField("diagnóstico", blank=True)
    observacoes = models.TextField("observações", blank=True)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.ABERTA, db_index=True
    )
    tipo_desconto = models.CharField(
        max_length=12,
        default="nenhum",
        choices=[
            ("nenhum", "Sem desconto"),
            ("fixo", "Fixo (R$)"),
            ("percentual", "Percentual (%)"),
        ],
    )
    valor_desconto = models.DecimalField(max_digits=12, decimal_places=2, default=ZERO)
    versao = models.PositiveIntegerField(default=1)
    versao_aprovada = models.PositiveIntegerField(null=True, editable=False)
    concluido_em = models.DateTimeField(null=True, editable=False)
    chave = models.UUIDField(unique=True, editable=False)

    class Meta:
        ordering = ("-aberto_em",)
        permissions = [
            ("atender", "Pode operar a recepção e os pagamentos"),
            ("executar", "Pode trabalhar em ordens atribuídas"),
            ("gerenciar_equipe", "Pode gerenciar responsáveis e contas vinculadas"),
            ("gerenciar_estoque", "Pode gerenciar estoque"),
            ("consultar_financeiro", "Pode consultar o financeiro global"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(status__in=Status.values), name="status_os_valido"
            ),
            models.CheckConstraint(
                condition=models.Q(valor_desconto__gte=0), name="desconto_os_positivo"
            ),
            models.CheckConstraint(
                condition=~models.Q(status=Status.EXECUCAO) | models.Q(mecanico__isnull=False),
                name="execucao_exige_mecanico",
            ),
        ]

    def __str__(self):
        return f"OS #{self.pk:05d}" if self.pk else "Nova ordem"

    @property
    def mao_de_obra(self):
        return sum((item.subtotal for item in self.itens_servico.all()), ZERO)

    @property
    def valor_pecas(self):
        return sum((item.subtotal for item in self.itens_peca.all()), ZERO)

    @property
    def desconto(self):
        return POLITICAS[self.tipo_desconto].calcular(
            self.mao_de_obra + self.valor_pecas, self.valor_desconto
        )

    def calcular_total(self):
        subtotal = self.mao_de_obra + self.valor_pecas
        return subtotal - POLITICAS[self.tipo_desconto].calcular(subtotal, self.valor_desconto)

    @property
    def total(self):
        return self.calcular_total()

    @property
    def pago(self):
        return sum((pagamento.valor for pagamento in self.pagamentos.all()), ZERO)

    @property
    def saldo(self):
        return self.total - self.pago

    def exigir_orcamento_editavel(self):
        if self.status not in (Status.ABERTA, Status.DIAGNOSTICO):
            raise ValidationError("Retorne ao diagnóstico para revisar o orçamento.")

    def revisar_orcamento(self):
        self.exigir_orcamento_editavel()
        self.versao += 1
        self.versao_aprovada = None
        self.calcular_total()

    def transicionar(self, destino):
        if destino not in TRANSICOES.get(self.status, ()):
            raise ValidationError("Mudança de etapa indisponível para o estado atual.")
        if destino == Status.AGUARDANDO and not (
            self.itens_servico.exists() or self.itens_peca.exists()
        ):
            raise ValidationError("Adicione pelo menos um item ao orçamento.")
        if destino == Status.APROVADA:
            self.versao_aprovada = self.versao
        if destino == Status.DIAGNOSTICO and self.status in (Status.AGUARDANDO, Status.APROVADA):
            self.versao += 1
            self.versao_aprovada = None
        if destino == Status.EXECUCAO and (
            self.versao_aprovada != self.versao or not self.mecanico_id
        ):
            raise ValidationError("A execução exige orçamento aprovado e mecânico responsável.")
        if destino == Status.CONCLUIDA:
            if self.itens_servico.filter(realizado_em__isnull=True).exists():
                raise ValidationError(
                    "Registre todos os serviços executados antes de concluir a ordem."
                )
            self.concluido_em = timezone.now()
        self.status = destino

    def aprovar(self):
        self.transicionar(Status.APROVADA)

    def iniciar_execucao(self):
        self.transicionar(Status.EXECUCAO)

    def concluir(self):
        self.transicionar(Status.CONCLUIDA)

    def cancelar(self):
        self.transicionar(Status.CANCELADA)

    def registrar_entrega(self):
        self.transicionar(Status.ENTREGUE)


class ItemOrdem(models.Model):
    nome = models.CharField(max_length=255)
    quantidade = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    preco_unitario = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(ZERO)]
    )

    class Meta:
        abstract = True
        constraints = [
            models.CheckConstraint(
                condition=models.Q(quantidade__gt=0, preco_unitario__gte=0),
                name="%(class)s_valores_validos",
            ),
        ]

    @property
    def subtotal(self):
        return self.quantidade * self.preco_unitario


class ItemServico(ItemOrdem):
    ordem = models.ForeignKey(OrdemServico, on_delete=models.CASCADE, related_name="itens_servico")
    servico = models.ForeignKey("cadastros.Servico", on_delete=models.PROTECT)
    realizado_em = models.DateTimeField(null=True, editable=False)
    realizado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, editable=False, on_delete=models.PROTECT
    )

    def registrar_realizacao(self, usuario):
        if self.realizado_em:
            return False
        self.realizado_em = timezone.now()
        self.realizado_por = usuario
        return True


class ItemPeca(ItemOrdem):
    ordem = models.ForeignKey(OrdemServico, on_delete=models.CASCADE, related_name="itens_peca")
    peca = models.ForeignKey("cadastros.Peca", on_delete=models.PROTECT)


class HistoricoOrdemServico(models.Model):
    ordem = models.ForeignKey(OrdemServico, on_delete=models.PROTECT, related_name="eventos")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    descricao = models.CharField(max_length=240)
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ("-criado_em", "-pk")


class MovimentacaoEstoque(models.Model):
    class Tipo(models.TextChoices):
        ENTRADA = "entrada", "Entrada"
        SAIDA = "saida", "Saída"
        AJUSTE = "ajuste", "Ajuste de inventário"
        CONSUMO = "consumo", "Consumo em ordem"
        ESTORNO = "estorno", "Estorno de ordem"

    peca = models.ForeignKey("cadastros.Peca", on_delete=models.PROTECT)
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    item = models.ForeignKey(ItemPeca, on_delete=models.PROTECT, null=True, blank=True)
    tipo = models.CharField(max_length=10, choices=Tipo.choices)
    variacao = models.IntegerField()
    saldo_apos = models.PositiveIntegerField()
    motivo = models.CharField(max_length=200)
    criado_em = models.DateTimeField(auto_now_add=True)
    chave = models.UUIDField(null=True, unique=True, editable=False)

    class Meta:
        ordering = ("-criado_em", "-pk")
        constraints = [
            models.UniqueConstraint(fields=["item", "tipo"], name="movimento_unico_item_tipo"),
            models.CheckConstraint(
                condition=~models.Q(variacao=0), name="estoque_variacao_nao_nula"
            ),
        ]


class Pagamento(models.Model):
    class Forma(models.TextChoices):
        PIX = "pix", "PIX"
        DINHEIRO = "dinheiro", "Dinheiro"
        CREDITO = "credito", "Cartão de crédito"
        DEBITO = "debito", "Cartão de débito"

    ordem = models.ForeignKey(OrdemServico, on_delete=models.PROTECT, related_name="pagamentos")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    forma = models.CharField(max_length=10, choices=Forma.choices)
    valor = models.DecimalField(
        max_digits=12, decimal_places=2, validators=[MinValueValidator(ZERO)]
    )
    recebido_em = models.DateTimeField(auto_now_add=True, db_index=True)
    chave = models.UUIDField(unique=True, editable=False)

    class Meta:
        ordering = ("-recebido_em", "-pk")
        constraints = [
            models.CheckConstraint(
                condition=models.Q(valor__gt=0), name="pagamento_valor_positivo"
            ),
        ]
