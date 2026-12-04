import os
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from uuid import NAMESPACE_URL, uuid5

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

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

        novas = self.carregar_apresentacao(admin, mecanico, servicos)
        self.stdout.write(
            self.style.SUCCESS(
                f"Cenários demonstrativos prontos. Ordens adicionais criadas: {novas}."
            )
        )
        if not senha:
            self.stdout.write(
                "Para acessar os usuários demo, defina senhas com manage.py changepassword."
            )

    def carregar_apresentacao(self, admin, mecanico, servicos):
        equipe = [mecanico]
        for nome, especialidade in (
            ("Bianca Reis (demo)", "Freios e suspensão"),
            ("Diego Martins (demo)", "Elétrica automotiva"),
        ):
            pessoa, _ = Funcionario.objects.get_or_create(
                nome=nome, defaults={"cargo": "Mecânico", "especialidade": especialidade}
            )
            equipe.append(pessoa)

        categoria, _ = CategoriaServico.objects.get_or_create(nome="Freios e suspensão")
        inspecao, _ = Servico.objects.get_or_create(
            nome="Inspeção de suspensão",
            categoria=categoria,
            defaults={
                "descricao": "Inspeção de buchas, terminais e amortecedores no elevador.",
                "tempo_estimado": 45,
                "preco_base": Decimal("180.00"),
            },
        )
        servicos = [*servicos, inspecao]
        categoria, _ = CategoriaPeca.objects.get_or_create(nome="Freios e suspensão")
        pecas = []
        for sku, nome, preco, minimo, saldo in (
            ("DEMO-AM03", "Amortecedor dianteiro", "320.00", 4, 24),
            ("DEMO-BS04", "Kit de buchas da suspensão", "88.50", 5, 20),
            ("DEMO-DF05", "Disco de freio dianteiro", "195.00", 5, 3),
        ):
            peca, criada = Peca.objects.get_or_create(
                sku=sku,
                defaults={
                    "nome": nome,
                    "categoria": categoria,
                    "fabricante": "Linha Demo",
                    "descricao": "Peça fictícia para o inventário da apresentação.",
                    "preco_venda": Decimal(preco),
                    "preco_custo": Decimal(preco) / 2,
                    "estoque_minimo": minimo,
                },
            )
            if criada:
                tipo = MovimentacaoEstoque.Tipo
                movimentar_manualmente(
                    admin,
                    peca,
                    tipo.ENTRADA,
                    saldo + 2,
                    "Recebimento de fornecedor fictício",
                    chave(sku),
                )
                movimentar_manualmente(
                    admin,
                    peca,
                    tipo.AJUSTE,
                    saldo,
                    "Contagem de inventário de demonstração",
                    chave(f"{sku}:ajuste"),
                )
            pecas.append(peca)

        veiculos = []
        for i, (nome, placa, marca, modelo, ano, cor, motor) in enumerate(
            (
                ("Ana Ribeiro", "DMO1A21", "Toyota", "Yaris", 2021, "Prata", "1.5"),
                ("Bruno Teixeira", "DMO2B32", "Fiat", "Strada", 2022, "Branca", "1.3"),
                ("Clara Mendes", "DMO3C43", "Volkswagen", "T-Cross", 2020, "Cinza", "1.0 turbo"),
                ("Daniel Rocha", "DMO4D54", "Hyundai", "Creta", 2023, "Preta", "2.0"),
                ("Elisa Barros", "DMO5E65", "Renault", "Duster", 2019, "Verde", "1.6"),
                ("Felipe Moreira", "DMO6F76", "Honda", "City", 2024, "Azul", "1.5"),
            ),
            start=1,
        ):
            cliente, _ = Cliente.objects.get_or_create(
                email=f"apresentacao{i}@example.test",
                defaults={
                    "nome": nome,
                    "telefone": f"(00) 90000-000{i}",
                    "endereco": f"Rua da Oficina Fictícia, {i * 10}",
                    "observacoes": "Cadastro fictício para demonstração acadêmica.",
                },
            )
            veiculo, _ = Veiculo.objects.get_or_create(
                placa=placa,
                defaults={
                    "proprietario": cliente,
                    "marca": marca,
                    "modelo": modelo,
                    "ano_fabricacao": ano,
                    "ano_modelo": ano + 1,
                    "cor": cor,
                    "motorizacao": motor,
                    "combustivel": "Flex",
                },
            )
            veiculos.append(veiculo)

        hoje = timezone.localdate()
        referencia_mes = hoje.year * 12 + hoje.month - 1
        formas = Pagamento.Forma.values
        criadas = 0
        for mes in range(5, -1, -1):
            ano, indice = divmod(referencia_mes - mes, 12)
            dia = hoje if mes == 0 else date(ano, indice + 1, 15)
            for i, veiculo in enumerate(veiculos[:2]):
                numero = 5 - mes
                ordem = self.criar_atendimento(
                    admin,
                    f"historico:{veiculo.placa}:{numero}",
                    veiculo,
                    equipe[numero % len(equipe)],
                    Status.ENTREGUE,
                    "Revisão periódica conforme quilometragem",
                    servicos[numero + i],
                    km=31000 + numero * 2200 + i * 4000,
                    forma=formas[(numero + i) % len(formas)],
                    desconto=("percentual", Decimal("10.00")) if i == 0 else None,
                )
                if ordem is not None:
                    if dia < hoje:
                        self.datar_atendimento(ordem, dia)
                    criadas += 1

        for i, (destino, reclamacao, diagnostico) in enumerate(
            (
                (Status.AGUARDANDO, "Batida seca em piso irregular", "Buchas dianteiras com folga"),
                (Status.EXECUCAO, "Instabilidade em curvas", "Amortecedor com vazamento"),
                (Status.CONCLUIDA, "Desgaste irregular dos pneus", "Suspensão revisada e alinhada"),
                (
                    Status.CANCELADA,
                    "Ruído na dianteira",
                    "Serviço interrompido a pedido do cliente",
                ),
            )
        ):
            ordem = self.criar_atendimento(
                admin,
                f"fluxo:{i}",
                veiculos[i + 2],
                equipe[i % len(equipe)],
                destino,
                reclamacao,
                inspecao,
                km=58300 + i * 7100,
                peca=pecas[i % 2],
                diagnostico=diagnostico,
                previsao=hoje + timedelta(days=2) if i < 2 else None,
                desconto=("fixo", Decimal("25.00")) if i == 0 else None,
                forma=Pagamento.Forma.DEBITO,
                parcial=Decimal("80.00"),
            )
            criadas += ordem is not None
        return criadas

    def criar_atendimento(
        self,
        admin,
        referencia,
        veiculo,
        mecanico,
        destino,
        reclamacao,
        servico,
        *,
        km,
        peca=None,
        diagnostico="",
        previsao=None,
        desconto=None,
        forma=None,
        parcial=None,
    ):
        ordens = OrdemServico.objects.all()
        identificador = chave(referencia)
        if ordens.filter(chave=identificador).exists():
            return None
        veiculo.refresh_from_db(fields=["quilometragem"])
        ordem = abrir_ordem(
            admin,
            identificador,
            veiculo,
            mecanico=mecanico,
            quilometragem=max(km, veiculo.quilometragem),
            reclamacao=reclamacao,
            previsao_entrega=previsao,
        )

        def aplicar(acao, **dados):
            return operar(ordens, ordem.pk, admin, acao, dados)

        aplicar(Status.DIAGNOSTICO)
        aplicar("tecnico", diagnostico=diagnostico or "Inspeção e revisão periódica registradas.")
        aplicar("servico", catalogo=servico, quantidade=1)
        if peca is not None:
            aplicar("peca", catalogo=peca, quantidade=2)
        if desconto is not None:
            aplicar("desconto", tipo_desconto=desconto[0], valor_desconto=desconto[1])
        ordem = aplicar(Status.AGUARDANDO)
        if destino == Status.AGUARDANDO:
            return ordem
        aplicar(Status.APROVADA, versao=ordem.versao)
        ordem = aplicar(Status.EXECUCAO)
        if destino == Status.EXECUCAO:
            return ordem
        if destino == Status.CANCELADA:
            return aplicar(Status.CANCELADA)

        for item_id in ordem.itens_servico.values_list("pk", flat=True):
            aplicar("realizar-servico", item_id=item_id)
        ordem = aplicar(Status.CONCLUIDA)
        aplicar(
            "pagamento",
            valor=parcial if parcial is not None else ordem.total,
            forma=forma,
            chave=chave(f"{referencia}:pagamento"),
        )
        return aplicar(Status.ENTREGUE) if destino == Status.ENTREGUE else ordem

    def datar_atendimento(self, ordem, dia):
        # A data fictícia é aplicada apenas aos registros que a carga acabou de criar.
        inicio = timezone.make_aware(datetime.combine(dia, time(9)))
        realizado = inicio + timedelta(hours=2)
        concluido = realizado + timedelta(minutes=30)
        recebido = concluido + timedelta(minutes=10)
        OrdemServico.objects.filter(pk=ordem.pk).update(
            aberto_em=inicio, concluido_em=concluido, atualizado_em=recebido
        )
        ordem.itens_servico.update(realizado_em=realizado)
        ordem.pagamentos.update(recebido_em=recebido)
        instantes = {
            "Serviço realizado": realizado,
            "Etapa atualizada para Concluída": concluido,
            "Pagamento recebido": recebido,
            "Etapa atualizada para Entregue": recebido + timedelta(minutes=5),
        }
        for descricao, instante in instantes.items():
            ordem.eventos.filter(descricao__startswith=descricao).update(criado_em=instante)
        ordem.eventos.filter(criado_em__gt=recebido + timedelta(minutes=5)).update(criado_em=inicio)
