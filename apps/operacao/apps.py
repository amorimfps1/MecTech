from django.apps import AppConfig
from django.db.models.signals import post_migrate


class OperacaoConfig(AppConfig):
    name = "apps.operacao"
    verbose_name = "Operação da oficina"

    def ready(self):
        from .roles import configurar_grupos

        post_migrate.connect(configurar_grupos, sender=self, dispatch_uid="mectech_grupos")
