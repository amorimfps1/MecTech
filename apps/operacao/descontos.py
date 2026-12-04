from abc import ABC, abstractmethod
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError

ZERO = Decimal("0.00")
CENTAVO = Decimal("0.01")


class PoliticaDesconto(ABC):
    @abstractmethod
    def calcular(self, subtotal, valor):
        """Devolve o desconto monetário para o subtotal informado."""


class PoliticaSemDesconto(PoliticaDesconto):
    def calcular(self, subtotal, valor):
        return ZERO


class PoliticaDescontoFixo(PoliticaDesconto):
    def calcular(self, subtotal, valor):
        if not ZERO <= valor <= subtotal:
            raise ValidationError("O desconto fixo deve caber no subtotal.")
        return valor


class PoliticaDescontoPercentual(PoliticaDesconto):
    def calcular(self, subtotal, valor):
        if not ZERO <= valor <= 100:
            raise ValidationError("Informe um percentual entre 0 e 100.")
        return (subtotal * valor / 100).quantize(CENTAVO, rounding=ROUND_HALF_UP)


POLITICAS = {
    "nenhum": PoliticaSemDesconto(),
    "fixo": PoliticaDescontoFixo(),
    "percentual": PoliticaDescontoPercentual(),
}
