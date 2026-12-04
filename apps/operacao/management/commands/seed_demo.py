import os
from decimal import Decimal
from uuid import NAMESPACE_URL, uuid5

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.cadastros.models import (
    CategoriaPeca,
    CategoriaServico,
    Cliente,
    Funcionario,
    Peca,
    Servico,
    Veiculo,
)
from apps.operacao.models import MovimentacaoEstoque, OrdemServico, Pagamento, Status
from apps.operacao.services import abrir_ordem, movimentar_manualmente, operar


def chave(nome):
    return uuid5(NAMESPACE_URL, f"urn:mectech:demonstracao:{nome}")


class Command(BaseCommand):
    help = "Cria dados fictícios e idempotentes para a apresentação do MecTech."

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("A carga de demonstração requer DJANGO_DEBUG=1.")
        senha = os.getenv("MECTECH_DEMO_PASSWORD")
        if senha:
            try:
                validate_password(senha)
            except ValidationError as erro:
                raise CommandError(" ".join(erro.messages)) from erro

        usuarios = {}
        for login, papel in (
            ("demo.admin", "Administrador"),
            ("demo.recepcao", "Atendente"),
            ("demo.mecanico", "Mecânico"),
        ):
            conta, criada = get_user_model().objects.get_or_create(
                username=login,
                defaults={"first_name": "Demo", "last_name": papel},
            )
            if criada:
                conta.set_password(senha)
                conta.save(update_fields=["password"])
                conta.groups.add(Group.objects.get(name=papel))
            usuarios[login] = conta

        admin = usuarios["demo.admin"]
        if not admin.has_perm("operacao.atender"):
            raise CommandError("O usuário demo.admin preexistente precisa do grupo Administrador.")
        mecanico, _ = Funcionario.objects.get_or_create(
            usuario=usuarios["demo.mecanico"],
            defaults={
                "nome": "Mateus Andrade (demo)",
                "cargo": "Mecânico",
                "especialidade": "Diagnóstico",
            },
        )
        oficina, _ = CategoriaServico.objects.get_or_create(nome="Manutenção preventiva")
        consumiveis, _ = CategoriaPeca.objects.get_or_create(nome="Consumíveis")
        servicos = [
            Servico.objects.get_or_create(
                nome=nome, categoria=oficina, defaults={"preco_base": Decimal(preco)}
            )[0]
            for nome, preco in (
                ("Troca de óleo", "160.00"),
                ("Alinhamento", "125.00"),
                ("Diagnóstico eletrônico", "220.00"),
                ("Revisão preventiva", "290.00"),
                ("Troca de pastilhas de freio", "245.00"),
                ("Balanceamento", "110.00"),
            )
        ]
        pecas = []
        for sku, nome, preco, minimo, inicial in (
            ("DEMO-FL01", "Filtro de óleo", "42.90", 3, 19),
            ("DEMO-OL05", "Óleo sintético 5W30 (1 L)", "62.00", 6, 28),
            ("DEMO-PF02", "Kit de pastilhas dianteiras", "215.00", 5, 3),
        ):
            peca, criada = Peca.objects.get_or_create(
                sku=sku,
                defaults={
                    "nome": nome,
                    "categoria": consumiveis,
                    "preco_venda": Decimal(preco),
                    "preco_custo": Decimal(preco) / 2,
                    "estoque_minimo": minimo,
                },
            )
            if criada:
                movimentar_manualmente(
                    admin,
                    peca,
                    MovimentacaoEstoque.Tipo.ENTRADA,
                    inicial,
                    "Lote inicial demonstrativo",
                    chave(sku),
                )
            pecas.append(peca)

        cenarios = [
            (
                "Helena Castro",
                "QAZ2F84",
                "Fiat",
                "Argo",
                51400,
                Status.ABERTA,
                "Ruído na suspensão",
            ),
            (
                "Rafael Nunes",
                "JGV4H61",
                "Honda",
                "Fit",
                88700,
                Status.DIAGNOSTICO,
                "Marcha lenta irregular",
            ),
            (
                "Camila Oliveira",
                "LMC3T19",
                "Chevrolet",
                "Onix",
                36200,
                Status.AGUARDANDO,
                "Revisão de 40 mil km",
            ),
            (
                "Juliana Souza",
                "SCQ8J20",
                "Hyundai",
                "HB20",
                48200,
                Status.APROVADA,
                "Troca de óleo e verificação",
            ),
            (
                "Pedro Brandão",
                "VBZ1K73",
                "Volkswagen",
                "Polo",
                72600,
                Status.EXECUCAO,
                "Volante vibra em velocidade",
            ),
            (
                "Mariana Lima",
                "ZMT5R03",
                "Toyota",
                "Corolla",
                61800,
                Status.CONCLUIDA,
                "Revisão de rotina",
            ),
            (
                "Lucas Ferreira",
                "NYG1N45",
                "Renault",
                "Sandero",
                93200,
                Status.ENTREGUE,
                "Ruído no freio",
            ),
        ]
        etapas = [
            Status.ABERTA,
            Status.DIAGNOSTICO,
            Status.AGUARDANDO,
            Status.APROVADA,
            Status.EXECUCAO,
            Status.CONCLUIDA,
            Status.ENTREGUE,
        ]
        for i, (nome, placa, marca, modelo, km, destino, reclamacao) in enumerate(cenarios):
            if OrdemServico.objects.filter(chave=chave(placa)).exists():
                continue
            cliente, _ = Cliente.objects.get_or_create(
                email=f"cliente{i + 1}@example.test", defaults={"nome": nome}
            )
            veiculo, _ = Veiculo.objects.get_or_create(
                placa=placa,
                defaults={
                    "proprietario": cliente,
                    "marca": marca,
                    "modelo": modelo,
                    "quilometragem": km,
                },
            )
            ordem = abrir_ordem(
                admin,
                chave(placa),
                veiculo,
                mecanico=mecanico,
                quilometragem=km,
                reclamacao=reclamacao,
            )
            ordens = OrdemServico.objects.all()
            operar(
                ordens,
                ordem.pk,
                admin,
                "servico",
                {"catalogo": servicos[i % len(servicos)], "quantidade": 1},
            )
            operar(ordens, ordem.pk, admin, "peca", {"catalogo": pecas[i % 2], "quantidade": 1})
            for etapa in etapas[1 : etapas.index(destino) + 1]:
                dados = {"versao": ordem.versao} if etapa == Status.APROVADA else {}
                if etapa == Status.CONCLUIDA:
                    for item_id in ordem.itens_servico.values_list("pk", flat=True):
                        operar(ordens, ordem.pk, admin, "realizar-servico", {"item_id": item_id})
                ordem = operar(ordens, ordem.pk, admin, etapa, dados)
            if destino in (Status.CONCLUIDA, Status.ENTREGUE):
                valor = Decimal("60.00") if destino == Status.CONCLUIDA else ordem.total
                operar(
                    ordens,
                    ordem.pk,
                    admin,
                    "pagamento",
                    {
                        "chave": chave(f"{placa}:pagamento"),
                        "forma": Pagamento.Forma.PIX,
                        "valor": valor,
                    },
                )

        self.stdout.write(self.style.SUCCESS("Cenários demonstrativos integrados ao banco."))
        if not senha:
            self.stdout.write(
                "Para acessar os usuários demo, defina senhas com manage.py changepassword."
            )
