from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from .fields import CampoDocumento, CampoPlaca


class Pessoa(models.Model):
    nome = models.CharField(max_length=150)
    telefone = models.CharField(max_length=30, blank=True)
    ativo = models.BooleanField(default=True)

    class Meta:
        abstract = True
        ordering = ("nome", "pk")

    def __str__(self):
        return self.nome


class Cliente(Pessoa):
    documento = CampoDocumento(max_length=14, unique=True, blank=True, null=True)
    email = models.EmailField(blank=True)
    endereco = models.CharField("endereço", max_length=255, blank=True)
    observacoes = models.TextField("observações", blank=True)


class Funcionario(Pessoa):
    cargo = models.CharField(max_length=100)
    especialidade = models.CharField(max_length=100, blank=True)
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="funcionario",
        null=True,
        blank=True,
        verbose_name="usuário",
    )


class Veiculo(models.Model):
    proprietario = models.ForeignKey(
        Cliente, on_delete=models.PROTECT, related_name="veiculos", verbose_name="proprietário"
    )
    placa = CampoPlaca(max_length=7, unique=True)
    marca = models.CharField(max_length=80)
    modelo = models.CharField(max_length=100)
    ano_fabricacao = models.PositiveSmallIntegerField(
        "ano de fabricação", blank=True, null=True, validators=[MinValueValidator(1)]
    )
    ano_modelo = models.PositiveSmallIntegerField(
        "ano do modelo", blank=True, null=True, validators=[MinValueValidator(1)]
    )
    cor = models.CharField(max_length=50, blank=True)
    motorizacao = models.CharField("motorização", max_length=80, blank=True)
    combustivel = models.CharField("combustível", max_length=50, blank=True)
    chassi = models.CharField(max_length=17, blank=True)
    observacoes = models.TextField("observações", blank=True)
    quilometragem = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ("placa",)

    def __str__(self):
        return f"{self.placa} - {self.marca} {self.modelo}"


class CategoriaServico(models.Model):
    nome = models.CharField(max_length=100, unique=True)

    class Meta:
        ordering = ("nome",)

    def __str__(self):
        return self.nome


class Servico(models.Model):
    nome = models.CharField(max_length=150)
    descricao = models.TextField("descrição", blank=True)
    tempo_estimado = models.PositiveIntegerField("tempo estimado (minutos)", blank=True, null=True)
    categoria = models.ForeignKey(
        CategoriaServico, on_delete=models.PROTECT, related_name="servicos"
    )
    preco_base = models.DecimalField(
        "preço base", max_digits=12, decimal_places=2, validators=[MinValueValidator(Decimal("0"))]
    )
    ativo = models.BooleanField(default=True)

    class Meta:
        ordering = ("nome", "pk")
        constraints = [
            models.CheckConstraint(
                condition=models.Q(preco_base__gte=0), name="servico_preco_base_gte_0"
            ),
        ]

    def __str__(self):
        return self.nome


class CategoriaPeca(models.Model):
    nome = models.CharField(max_length=100, unique=True)

    class Meta:
        ordering = ("nome",)

    def __str__(self):
        return self.nome


class Peca(models.Model):
    nome = models.CharField(max_length=150)
    sku = models.CharField("SKU", max_length=64, unique=True)
    fabricante = models.CharField(max_length=100, blank=True)
    descricao = models.TextField("descrição", blank=True)
    categoria = models.ForeignKey(CategoriaPeca, on_delete=models.PROTECT, related_name="pecas")
    preco_venda = models.DecimalField(
        "preço de venda",
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    preco_custo = models.DecimalField(
        "preço de custo",
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0"))],
    )
    quantidade = models.PositiveIntegerField(default=0)
    estoque_minimo = models.PositiveIntegerField("estoque mínimo", default=0)
    ativo = models.BooleanField(default=True)

    class Meta:
        ordering = ("nome", "pk")
        constraints = [
            models.CheckConstraint(
                condition=models.Q(preco_venda__gte=0), name="peca_preco_venda_gte_0"
            ),
            models.CheckConstraint(
                condition=models.Q(preco_custo__gte=0), name="peca_preco_custo_gte_0"
            ),
        ]

    def __str__(self):
        return self.nome
