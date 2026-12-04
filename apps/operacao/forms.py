from uuid import uuid4

from django import forms
from django.utils import timezone

from apps.cadastros.models import Cliente, Funcionario, Peca, Servico, Veiculo

from .descontos import CENTAVO, ZERO
from .models import MovimentacaoEstoque, OrdemServico, Pagamento, Status


class FormularioComChave(forms.Form):
    chave = forms.UUIDField(initial=uuid4, widget=forms.HiddenInput)


class NovaOrdemForm(FormularioComChave, forms.ModelForm):
    veiculo = forms.ModelChoiceField(queryset=Veiculo.objects.filter(proprietario__ativo=True))
    mecanico = forms.ModelChoiceField(
        queryset=Funcionario.objects.filter(ativo=True), required=False
    )

    class Meta:
        model = OrdemServico
        fields = (
            "veiculo",
            "mecanico",
            "quilometragem",
            "previsao_entrega",
            "reclamacao",
            "observacoes",
        )
        widgets = {"previsao_entrega": forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d")}

    def clean_previsao_entrega(self):
        data = self.cleaned_data["previsao_entrega"]
        if data and data < timezone.localdate():
            raise forms.ValidationError("A data de entrega não pode estar no passado.")
        return data


class AtribuicaoForm(forms.ModelForm):
    mecanico = forms.ModelChoiceField(
        queryset=Funcionario.objects.filter(ativo=True), required=False
    )

    class Meta:
        model = OrdemServico
        fields = ("mecanico", "previsao_entrega")
        widgets = {"previsao_entrega": forms.DateInput(attrs={"type": "date"}, format="%Y-%m-%d")}

    def clean_mecanico(self):
        mecanico = self.cleaned_data["mecanico"]
        if self.instance.status == Status.EXECUCAO and mecanico is None:
            raise forms.ValidationError("A execução exige um mecânico responsável.")
        return mecanico


class TecnicoForm(forms.ModelForm):
    class Meta:
        model = OrdemServico
        fields = ("diagnostico", "observacoes")


class DescontoForm(forms.ModelForm):
    valor_desconto = forms.DecimalField(
        label="Valor do desconto", max_digits=12, decimal_places=2, min_value=ZERO
    )

    class Meta:
        model = OrdemServico
        fields = ("tipo_desconto", "valor_desconto")


class ItemForm(forms.Form):
    quantidade = forms.IntegerField(min_value=1, max_value=100000, initial=1)
    preco_unitario = forms.DecimalField(
        label="Preço unitário (R$)",
        max_digits=12,
        decimal_places=2,
        min_value=ZERO,
        required=False,
        help_text="Em branco, usa o preço atual do catálogo.",
    )


class ServicoItemForm(ItemForm):
    catalogo = forms.ModelChoiceField(label="Serviço", queryset=Servico.objects.filter(ativo=True))
    field_order = ("catalogo", "quantidade", "preco_unitario")


class PecaItemForm(ItemForm):
    catalogo = forms.ModelChoiceField(label="Peça", queryset=Peca.objects.filter(ativo=True))
    field_order = ("catalogo", "quantidade", "preco_unitario")


class AprovarForm(forms.Form):
    versao = forms.IntegerField(min_value=1)


class VersaoEdicaoForm(forms.Form):
    versao_edicao = forms.IntegerField(min_value=1)


class ReferenciaItemForm(forms.Form):
    item_id = forms.IntegerField(min_value=1)


class RemoverItemForm(VersaoEdicaoForm, ReferenciaItemForm):
    pass


class PagamentoForm(FormularioComChave):
    forma = forms.ChoiceField(choices=Pagamento.Forma.choices)
    valor = forms.DecimalField(max_digits=12, decimal_places=2, min_value=CENTAVO)


class EstoqueForm(FormularioComChave):
    peca = forms.ModelChoiceField(label="Peça", queryset=Peca.objects.all())
    tipo = forms.ChoiceField(choices=MovimentacaoEstoque.Tipo.choices[:3])
    quantidade = forms.IntegerField(
        min_value=0, max_value=1000000, help_text="Para ajuste, informe o saldo contado."
    )
    motivo = forms.CharField(max_length=200)


class PeriodoForm(forms.Form):
    inicio = forms.DateField(
        label="De", required=False, widget=forms.DateInput(attrs={"type": "date"})
    )
    fim = forms.DateField(
        label="Até", required=False, widget=forms.DateInput(attrs={"type": "date"})
    )

    def clean(self):
        dados = super().clean()
        inicio, fim = dados.get("inicio"), dados.get("fim")
        if inicio and fim and fim < inicio:
            self.add_error("fim", "A data final deve ser igual ou posterior à inicial.")
        return dados


class FiltroOrdemForm(PeriodoForm):
    q = forms.CharField(label="Buscar OS ou placa", required=False)
    status = forms.ChoiceField(choices=[("", "Todos"), *Status.choices], required=False)
    cliente = forms.ModelChoiceField(queryset=Cliente.objects.all(), required=False)
    veiculo = forms.ModelChoiceField(queryset=Veiculo.objects.all(), required=False)
    mecanico = forms.ModelChoiceField(queryset=Funcionario.objects.all(), required=False)

    def __init__(self, *args, recepcao=True, **kwargs):
        super().__init__(*args, **kwargs)
        if not recepcao:
            for campo in ("cliente", "veiculo", "mecanico"):
                self.fields.pop(campo)
