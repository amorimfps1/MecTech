import re

from django import forms
from django.core.exceptions import ValidationError
from django.db import models

CPF = re.compile(r"(?:[0-9]{11}|[0-9]{3}\.[0-9]{3}\.[0-9]{3}-[0-9]{2})")
CNPJ = re.compile(
    r"(?:[A-Z0-9]{12}[0-9]{2}|"
    r"[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{3}/[A-Z0-9]{4}-[0-9]{2})",
    re.ASCII | re.IGNORECASE,
)
PLACA = re.compile(r"[A-Z]{3}-?[0-9][A-Z0-9][0-9]{2}", re.ASCII | re.IGNORECASE)


def digito_verificador(base, pesos):
    resto = sum((ord(caractere) - 48) * peso for caractere, peso in zip(base, pesos)) % 11
    return str(0 if resto < 2 else 11 - resto)


def normalizar_documento(valor):
    valor = (valor or "").strip()
    if not valor:
        return None

    if CPF.fullmatch(valor):
        documento = re.sub(r"[.-]", "", valor)
        pesos = (range(10, 1, -1), range(11, 1, -1))
    elif CNPJ.fullmatch(valor):
        documento = re.sub(r"[./-]", "", valor).upper()
        pesos = ((5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2), (6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2))
    else:
        raise ValidationError("Informe um CPF ou CNPJ válido.", code="invalid")

    primeiro = digito_verificador(documento[:-2], pesos[0])
    segundo = digito_verificador(documento[:-2] + primeiro, pesos[1])
    if len(set(documento)) == 1 or documento[-2:] != primeiro + segundo:
        raise ValidationError("Informe um CPF ou CNPJ válido.", code="invalid")
    return documento


def normalizar_placa(valor):
    if valor in (None, ""):
        return valor
    valor = valor.strip()
    if not PLACA.fullmatch(valor):
        raise ValidationError("Informe uma placa brasileira válida.", code="invalid")
    return valor.replace("-", "").upper()


class CampoNormalizadoFormulario(forms.CharField):
    def __init__(self, *, normalizar, **kwargs):
        self.normalizar = normalizar
        super().__init__(**kwargs)

    def to_python(self, value):
        return self.normalizar(super().to_python(value))

    def widget_attrs(self, widget):
        attrs = super().widget_attrs(widget)
        # O tamanho máximo se aplica ao valor normalizado, após remover a máscara.
        attrs.pop("maxlength", None)
        return attrs


class CampoNormalizado(models.CharField):
    def to_python(self, value):
        return self.normalizar(super().to_python(value))

    def pre_save(self, model_instance, add):
        valor = self.to_python(super().pre_save(model_instance, add))
        setattr(model_instance, self.attname, valor)
        return valor

    def formfield(self, **kwargs):
        return super().formfield(
            form_class=CampoNormalizadoFormulario, normalizar=self.normalizar, **kwargs
        )


class CampoDocumento(CampoNormalizado):
    normalizar = staticmethod(normalizar_documento)


class CampoPlaca(CampoNormalizado):
    normalizar = staticmethod(normalizar_placa)
