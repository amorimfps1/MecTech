from django.contrib.auth.models import Group, Permission

GRUPOS = {
    "Administrador": {
        "atender",
        "executar",
        "gerenciar_estoque",
        "consultar_financeiro",
        "gerenciar_equipe",
    },
    "Atendente": {"atender"},
    "Mecânico": {"executar"},
}


def configurar_grupos(sender, using, **kwargs):
    for nome, codigos in GRUPOS.items():
        grupo, _ = Group.objects.using(using).get_or_create(name=nome)
        permissoes = Permission.objects.using(using).filter(
            content_type__app_label="operacao",
            codename__in=codigos,
        )
        grupo.permissions.add(*permissoes)
