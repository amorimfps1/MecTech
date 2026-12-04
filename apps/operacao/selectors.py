from collections import Counter, defaultdict

from django.db.models import F
from django.utils import timezone

from apps.cadastros.models import Peca

from .descontos import CENTAVO, ZERO
from .models import Pagamento, Status

MESES = ("Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez")
ENCERRADAS = (Status.CONCLUIDA, Status.ENTREGUE)


def resumo_ordens(ordens):
    return ordens.select_related("cliente", "veiculo", "mecanico").prefetch_related(
        "itens_servico", "itens_peca", "pagamentos"
    )


def filtrar_periodo(queryset, campo, dados):
    for filtro, comparador in (("inicio", "gte"), ("fim", "lte")):
        if data := dados.get(filtro):
            queryset = queryset.filter(**{f"{campo}__date__{comparador}": data})
    return queryset


def estoque_baixo():
    return Peca.objects.filter(ativo=True, quantidade__lt=F("estoque_minimo"))


def grafico(ordens, faturadas):
    hoje = timezone.localdate()
    mes_absoluto = hoje.year * 12 + hoje.month - 1
    periodo = [divmod(mes_absoluto - delta, 12) for delta in range(5, -1, -1)]
    receitas = defaultdict(lambda: ZERO)
    for ordem in faturadas:
        data = timezone.localtime(ordem.concluido_em)
        receitas[(data.year, data.month - 1)] += ordem.total
    contagens = Counter(ordem.status for ordem in ordens)
    return {
        "meses": [f"{MESES[mes]}/{ano % 100:02d}" for ano, mes in periodo],
        "receitas": [str(receitas[chave]) for chave in periodo],
        "status": list(Status.labels),
        "contagens": [contagens[status] for status in Status.values],
    }


def indicadores_financeiros(ordens, pagamentos):
    faturamento = sum((ordem.total for ordem in ordens), ZERO)
    recebidos = sum((pagamento.valor for pagamento in pagamentos), ZERO)
    pendencias = [{"ordem": ordem, "saldo": ordem.saldo} for ordem in ordens if ordem.saldo > ZERO]
    pendente = sum((linha["saldo"] for linha in pendencias), ZERO)
    return {
        "faturamento": faturamento,
        "recebidos": recebidos,
        "pendente": pendente,
        "ticket": (faturamento / len(ordens)).quantize(CENTAVO) if ordens else ZERO,
        "pendencias": pendencias,
    }


def pagamentos_de(ordens):
    return Pagamento.objects.filter(ordem__in=ordens).select_related(
        "ordem", "ordem__cliente", "usuario"
    )
