from django.core.exceptions import PermissionDenied

from .models import OrdemServico

ATENDER = "operacao.atender"
EXECUTAR = "operacao.executar"
ESTOQUE = "operacao.gerenciar_estoque"
FINANCEIRO = "operacao.consultar_financeiro"
EQUIPE = "operacao.gerenciar_equipe"


def exigir(usuario, permissao):
    if not usuario.has_perm(permissao):
        raise PermissionDenied()


def ordens_visiveis(usuario):
    ordens = OrdemServico.objects.all()
    if usuario.has_perm(ATENDER):
        return ordens
    if usuario.has_perm(EXECUTAR):
        return ordens.filter(mecanico__usuario=usuario, mecanico__ativo=True)
    return ordens.none()


def navigation(request):
    usuario = request.user
    return {
        "pode_cadastrar": usuario.has_perm(ATENDER),
        "pode_estoque": usuario.has_perm(ESTOQUE),
        "pode_financeiro": usuario.has_perm(FINANCEIRO),
        "pode_configurar": usuario.is_superuser,
        "pode_equipe": usuario.has_perm(EQUIPE),
    }
