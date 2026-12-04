from django import forms
from django.core.exceptions import ValidationError
from django.db import router, transaction

from .models import CategoriaPeca, CategoriaServico, Cliente, Funcionario, Peca, Servico, Veiculo


class ClienteForm(forms.ModelForm):
    class Meta:
        model = Cliente
        fields = ("nome", "documento", "telefone", "email", "endereco", "observacoes", "ativo")


class FuncionarioForm(forms.ModelForm):
    class Meta:
        model = Funcionario
        fields = ("nome", "cargo", "especialidade", "ativo", "usuario", "telefone")


class VeiculoForm(forms.ModelForm):
    class Meta:
        model = Veiculo
        fields = (
            "proprietario",
            "placa",
            "marca",
            "modelo",
            "quilometragem",
            "ano_fabricacao",
            "ano_modelo",
            "cor",
            "motorizacao",
            "combustivel",
            "chassi",
            "observacoes",
        )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["quilometragem"].show_hidden_initial = not self.instance._state.adding

    def clean_quilometragem(self):
        valor = self.cleaned_data["quilometragem"]
        if self.instance._state.adding:
            return valor

        atual = self.instance.quilometragem
        campo = self["quilometragem"]
        enviado = self.data.get(campo.html_initial_name)
        original = atual if enviado is None else campo.field.to_python(enviado)
        self._quilometragem_original = original
        self._alterou_quilometragem = valor != original
        if not self._alterou_quilometragem:
            return atual
        if original != atual:
            raise ValidationError(
                "A quilometragem foi atualizada. Reabra a ficha antes de editá-la.",
                code="conflito_quilometragem",
            )
        return valor

    def save(self, commit=True):
        if not commit or self.instance._state.adding:
            return super().save(commit=commit)

        veiculo = super().save(commit=False)
        banco = router.db_for_write(Veiculo, instance=veiculo)
        campos = [campo for campo in self.Meta.fields if campo != "quilometragem"]
        if self._alterou_quilometragem:
            with transaction.atomic(using=banco):
                atualizados = (
                    Veiculo.objects.using(banco)
                    .filter(pk=veiculo.pk, quilometragem=self._quilometragem_original)
                    .update(quilometragem=veiculo.quilometragem)
                )
                if not atualizados:
                    raise ValidationError(
                        "A quilometragem foi atualizada. Reabra a ficha antes de editá-la.",
                        code="conflito_quilometragem",
                    )
                veiculo.save(using=banco, update_fields=campos)
        else:
            veiculo.save(using=banco, update_fields=campos)
            veiculo.refresh_from_db(using=banco, fields=["quilometragem"])
        return veiculo


class ServicoForm(forms.ModelForm):
    class Meta:
        model = Servico
        fields = ("nome", "categoria", "preco_base", "ativo", "descricao", "tempo_estimado")


class PecaForm(forms.ModelForm):
    class Meta:
        model = Peca
        fields = (
            "nome",
            "sku",
            "categoria",
            "preco_venda",
            "preco_custo",
            "estoque_minimo",
            "ativo",
            "fabricante",
            "descricao",
        )

    def save(self, commit=True):
        if not commit or self.instance._state.adding:
            return super().save(commit=commit)
        peca = super().save(commit=False)
        # A edição do catálogo preserva movimentações registradas desde a leitura da peça.
        peca.save(update_fields=self.Meta.fields)
        return peca


class CategoriaServicoForm(forms.ModelForm):
    class Meta:
        model = CategoriaServico
        fields = ("nome",)


class CategoriaPecaForm(forms.ModelForm):
    class Meta:
        model = CategoriaPeca
        fields = ("nome",)
