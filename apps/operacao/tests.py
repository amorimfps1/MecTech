import os
from decimal import Decimal
from io import StringIO
from unittest.mock import patch
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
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

from . import services
from .access import ordens_visiveis
from .models import (
    HistoricoOrdemServico,
    ItemPeca,
    ItemServico,
    MovimentacaoEstoque,
    OrdemServico,
    Pagamento,
    Status,
)


class WorkshopTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        usuarios = get_user_model().objects
        cls.admin = usuarios.create_superuser(username="admin", password=None)
        cls.recepcao = usuarios.create_user(username="recepcao")
        cls.tecnico = usuarios.create_user(username="tecnico")
        for usuario, codigo in ((cls.recepcao, "atender"), (cls.tecnico, "executar")):
            grupo = Group.objects.create(name=codigo)
            grupo.permissions.add(
                Permission.objects.get(
                    content_type__app_label="operacao",
                    codename=codigo,
                )
            )
            usuario.groups.add(grupo)
        cls.mecanico = Funcionario.objects.create(
            nome="Alex",
            cargo="Mecanico",
            usuario=cls.tecnico,
        )
        cls.proprietario = Cliente.objects.create(nome="Cliente da oficina")
        cls.veiculo = Veiculo.objects.create(
            proprietario=cls.proprietario,
            placa="ABC1D23",
            marca="Fiat",
            modelo="Uno",
            quilometragem=100,
        )
        cls.servico = Servico.objects.create(
            categoria=CategoriaServico.objects.create(nome="Revisao"),
            nome="Inspecao",
            preco_base=Decimal("100.05"),
        )
        categoria = CategoriaPeca.objects.create(nome="Filtros")
        cls.peca = Peca.objects.create(
            categoria=categoria,
            sku="F1",
            nome="Filtro de oleo",
            preco_venda=Decimal("20.00"),
            preco_custo=Decimal("10.00"),
            quantidade=8,
        )
        cls.peca_escassa = Peca.objects.create(
            categoria=categoria,
            sku="F2",
            nome="Filtro de ar",
            preco_venda=Decimal("15.00"),
            preco_custo=Decimal("7.00"),
            quantidade=1,
        )

    def abrir(self, chave=None, mecanico=None, quilometragem=120):
        return services.abrir_ordem(
            self.recepcao,
            chave or uuid4(),
            self.veiculo,
            mecanico=mecanico,
            quilometragem=quilometragem,
            reclamacao="Ruido no motor",
        )

    def operar(self, ordem, acao, usuario=None, **dados):
        usuario = usuario or self.recepcao
        return services.operar(ordens_visiveis(usuario), ordem.pk, usuario, acao, dados)

    def incluir_servico(self, ordem):
        return self.operar(ordem, "servico", catalogo=self.servico, quantidade=1)

    def aprovar(self, ordem):
        for etapa in (Status.DIAGNOSTICO, Status.AGUARDANDO):
            ordem = self.operar(ordem, etapa)
        return self.operar(ordem, Status.APROVADA, versao=ordem.versao)

    def test_movimento_manual_recusa_reenvio_com_quantidade_diferente(self):
        tipo = MovimentacaoEstoque.Tipo.AJUSTE
        chave = uuid4()
        movimento = services.movimentar_manualmente(
            self.admin, self.peca, tipo, 5, "Contagem", chave
        )
        repetido = services.movimentar_manualmente(
            self.admin, self.peca, tipo, 5, "Contagem", chave
        )
        self.assertEqual(repetido.pk, movimento.pk)
        with self.assertRaises(ValidationError):
            services.movimentar_manualmente(self.admin, self.peca, tipo, 6, "Contagem", chave)
        self.peca.refresh_from_db()
        self.assertEqual(self.peca.quantidade, 5)
        self.assertEqual(MovimentacaoEstoque.objects.count(), 1)

    def test_edicao_obsoleta_do_orcamento_nao_repete_item(self):
        ordem = self.abrir()
        versao = ordem.versao
        self.operar(ordem, "servico", catalogo=self.servico, quantidade=1, versao_edicao=versao)
        with self.assertRaises(ValidationError):
            self.operar(ordem, "servico", catalogo=self.servico, quantidade=1, versao_edicao=versao)
        self.assertEqual(ordem.itens_servico.count(), 1)

    def test_reenvio_da_abertura_preserva_ordem_e_quilometragem(self):
        chave = uuid4()
        ordem = self.abrir(chave=chave)
        repetida = self.abrir(chave=chave)
        with self.assertRaises(ValidationError):
            self.abrir(chave=chave, quilometragem=130)

        self.assertEqual(repetida.pk, ordem.pk)
        self.assertEqual(OrdemServico.objects.count(), 1)
        self.assertEqual(ordem.eventos.count(), 1)
        self.veiculo.refresh_from_db()
        self.assertEqual(self.veiculo.quilometragem, 120)
        with self.assertRaises(ValidationError):
            self.abrir(quilometragem=119)

    def test_orcamento_exige_item_e_revisao_invalida_aprovacao(self):
        ordem = self.operar(self.abrir(mecanico=self.mecanico), Status.DIAGNOSTICO)
        with self.assertRaises(ValidationError):
            self.operar(ordem, Status.AGUARDANDO)
        ordem = self.incluir_servico(ordem)
        ordem = self.operar(ordem, Status.AGUARDANDO)
        ordem = self.operar(ordem, Status.APROVADA, versao=ordem.versao)
        versao_aprovada = ordem.versao
        self.assertEqual(ordem.versao_aprovada, versao_aprovada)
        with self.assertRaises(ValidationError):
            self.incluir_servico(ordem)

        ordem = self.operar(ordem, Status.DIAGNOSTICO)
        ordem = self.incluir_servico(ordem)
        self.assertIsNone(ordem.versao_aprovada)
        self.assertGreater(ordem.versao, versao_aprovada)
        with self.assertRaises(ValidationError):
            self.operar(ordem, Status.EXECUCAO)

    def test_post_de_aprovacao_obsoleta_preserva_orcamento_atual(self):
        ordem = self.incluir_servico(self.abrir())
        ordem = self.operar(ordem, Status.DIAGNOSTICO)
        ordem = self.operar(ordem, Status.AGUARDANDO)
        versao_antiga = ordem.versao
        ordem = self.operar(ordem, Status.DIAGNOSTICO)
        self.assertGreater(ordem.versao, versao_antiga)
        ordem = self.incluir_servico(ordem)
        ordem = self.operar(ordem, Status.AGUARDANDO)
        eventos = ordem.eventos.count()

        self.client.force_login(self.recepcao)
        url = reverse("acao_ordem", args=[ordem.pk, Status.APROVADA])
        detalhe = reverse("ordem", args=[ordem.pk])
        self.assertRedirects(self.client.post(url, {"versao": versao_antiga}), detalhe)
        ordem.refresh_from_db()
        self.assertEqual(ordem.status, Status.AGUARDANDO)
        self.assertIsNone(ordem.versao_aprovada)
        self.assertEqual(ordem.eventos.count(), eventos)

        self.assertRedirects(self.client.post(url, {"versao": ordem.versao}), detalhe)
        ordem.refresh_from_db()
        self.assertEqual(ordem.status, Status.APROVADA)
        self.assertEqual(ordem.versao_aprovada, ordem.versao)
        self.assertEqual(ordem.eventos.count(), eventos + 1)

    def test_execucao_reverte_todo_estoque_se_a_segunda_peca_faltar(self):
        ordem = self.abrir(mecanico=self.mecanico)
        for peca in (self.peca, self.peca_escassa):
            self.operar(ordem, "peca", catalogo=peca, quantidade=2)
        ordem = self.aprovar(ordem)
        eventos = ordem.eventos.count()

        with self.assertRaises(ValidationError):
            self.operar(ordem, Status.EXECUCAO)

        ordem.refresh_from_db()
        self.peca.refresh_from_db()
        self.peca_escassa.refresh_from_db()
        self.assertEqual(ordem.status, Status.APROVADA)
        self.assertEqual(ordem.versao_aprovada, ordem.versao)
        self.assertEqual((self.peca.quantidade, self.peca_escassa.quantidade), (8, 1))
        self.assertFalse(MovimentacaoEstoque.objects.exists())
        self.assertEqual(ordem.eventos.count(), eventos)

    def test_cancelamento_estorna_consumos_uma_vez(self):
        ordem = self.abrir(mecanico=self.mecanico)
        self.operar(ordem, "peca", catalogo=self.peca, quantidade=2)
        self.operar(ordem, "peca", catalogo=self.peca_escassa, quantidade=1)
        ordem = self.aprovar(ordem)
        ordem = self.operar(ordem, Status.EXECUCAO, usuario=self.tecnico)
        self.peca.refresh_from_db()
        self.peca_escassa.refresh_from_db()
        self.assertEqual((self.peca.quantidade, self.peca_escassa.quantidade), (6, 0))

        self.operar(ordem, Status.CANCELADA)
        with self.assertRaises(ValidationError):
            self.operar(ordem, Status.CANCELADA)
        self.peca.refresh_from_db()
        self.peca_escassa.refresh_from_db()
        self.assertEqual((self.peca.quantidade, self.peca_escassa.quantidade), (8, 1))
        tipo = MovimentacaoEstoque.Tipo
        self.assertCountEqual(
            MovimentacaoEstoque.objects.values_list("peca_id", "tipo", "variacao", "saldo_apos"),
            [
                (self.peca.pk, tipo.CONSUMO, -2, 6),
                (self.peca_escassa.pk, tipo.CONSUMO, -1, 0),
                (self.peca.pk, tipo.ESTORNO, 2, 8),
                (self.peca_escassa.pk, tipo.ESTORNO, 1, 1),
            ],
        )

    def test_preco_do_item_e_preservado_apos_alteracao_do_catalogo(self):
        ordem = self.incluir_servico(self.abrir())
        ordem = self.operar(ordem, "peca", catalogo=self.peca, quantidade=2)
        ordem = self.operar(
            ordem,
            "peca",
            catalogo=self.peca_escassa,
            quantidade=1,
            preco_unitario=Decimal("0.00"),
        )
        Servico.objects.filter(pk=self.servico.pk).update(preco_base=Decimal("200.00"))
        Peca.objects.filter(pk=self.peca.pk).update(preco_venda=Decimal("30.00"))

        ordem.refresh_from_db()
        self.assertEqual(ordem.mao_de_obra, Decimal("100.05"))
        self.assertEqual(ordem.valor_pecas, Decimal("40.00"))
        self.assertEqual(ordem.total, Decimal("140.05"))

    def test_descontos_calculam_total_e_rejeitam_valores_acima_do_limite(self):
        ordem = self.incluir_servico(self.abrir())
        for tipo, valor, desconto, total in (
            ("fixo", "25.00", "25.00", "75.05"),
            ("percentual", "10.00", "10.01", "90.04"),
            ("nenhum", "0.00", "0.00", "100.05"),
        ):
            with self.subTest(tipo=tipo):
                ordem = self.operar(
                    ordem, "desconto", tipo_desconto=tipo, valor_desconto=Decimal(valor)
                )
                self.assertEqual(ordem.desconto, Decimal(desconto))
                self.assertEqual(ordem.total, Decimal(total))
        versao = ordem.versao
        for tipo, valor in (("fixo", "100.06"), ("percentual", "100.01")):
            with self.subTest(tipo=tipo), self.assertRaises(ValidationError):
                self.operar(ordem, "desconto", tipo_desconto=tipo, valor_desconto=Decimal(valor))
        ordem.refresh_from_db()
        self.assertEqual(ordem.versao, versao)
        self.assertEqual(ordem.total, Decimal("100.05"))

    def test_pagamentos_parciais_idempotentes_e_limitados_ao_saldo(self):
        ordem = self.incluir_servico(self.abrir(mecanico=self.mecanico))
        dados = {"forma": Pagamento.Forma.PIX, "valor": Decimal("40.00"), "chave": uuid4()}
        with self.assertRaises(ValidationError):
            self.operar(ordem, "pagamento", **dados)
        ordem = self.aprovar(ordem)
        ordem = self.operar(ordem, Status.EXECUCAO)
        with self.assertRaises(ValidationError):
            self.operar(ordem, Status.CONCLUIDA)
        item = ordem.itens_servico.get()
        self.client.force_login(self.tecnico)
        url = reverse("acao_ordem", args=[ordem.pk, "realizar-servico"])
        self.assertRedirects(
            self.client.post(url, {"item_id": item.pk}), reverse("ordem", args=[ordem.pk])
        )
        item.refresh_from_db()
        self.assertIsNotNone(item.realizado_em)
        self.assertEqual(item.realizado_por, self.tecnico)
        eventos_execucao = ordem.eventos.count()
        self.operar(ordem, "realizar-servico", usuario=self.tecnico, item_id=item.pk)
        self.assertEqual(ordem.eventos.count(), eventos_execucao)
        ordem = self.operar(ordem, Status.CONCLUIDA)
        self.assertIsNotNone(ordem.concluido_em)

        self.operar(ordem, "pagamento", **dados)
        eventos = ordem.eventos.count()
        self.operar(ordem, "pagamento", **dados)
        self.assertEqual(ordem.eventos.count(), eventos)
        self.assertEqual(ordem.pagamentos.count(), 1)
        self.assertEqual(ordem.saldo, Decimal("60.05"))
        for valor in ("0.00", "60.06"):
            with self.subTest(valor=valor), self.assertRaises(ValidationError):
                self.operar(
                    ordem,
                    "pagamento",
                    forma=Pagamento.Forma.PIX,
                    valor=Decimal(valor),
                    chave=uuid4(),
                )

        ordem = self.operar(ordem, Status.ENTREGUE)
        self.operar(
            ordem, "pagamento", forma=Pagamento.Forma.PIX, valor=Decimal("60.05"), chave=uuid4()
        )
        self.assertEqual(ordem.pagamentos.count(), 2)
        self.assertEqual(ordem.pago, Decimal("100.05"))
        self.assertEqual(ordem.saldo, Decimal("0.00"))

    def test_tecnico_so_acessa_ordens_atribuidas_e_acoes_permitidas(self):
        propria = self.abrir(mecanico=self.mecanico)
        outra = self.abrir()
        url = reverse("ordem", args=[propria.pk])
        self.assertRedirects(
            self.client.get(url), f"{reverse('login')}?next={url}", fetch_redirect_response=False
        )
        self.client.force_login(self.tecnico)
        lista = self.client.get(reverse("ordens"))
        self.assertEqual(lista.status_code, 200)
        self.assertEqual([ordem.pk for ordem in lista.context["ordens"]], [propria.pk])
        self.assertContains(self.client.get(url), str(propria))
        self.assertEqual(self.client.get(reverse("ordem", args=[outra.pk])).status_code, 404)
        self.assertEqual(
            self.client.post(
                reverse("acao_ordem", args=[outra.pk, Status.DIAGNOSTICO])
            ).status_code,
            404,
        )
        self.assertEqual(
            self.client.post(reverse("acao_ordem", args=[propria.pk, "servico"])).status_code, 403
        )
        self.assertEqual(self.client.get(reverse("imprimir", args=[propria.pk])).status_code, 403)
        transicao = reverse("acao_ordem", args=[propria.pk, Status.DIAGNOSTICO])
        self.assertEqual(self.client.get(transicao).status_code, 405)
        self.assertRedirects(self.client.post(transicao), url)
        propria.refresh_from_db()
        self.assertEqual(propria.status, Status.DIAGNOSTICO)

    def test_recepcao_abre_ordem_e_acessa_kanban_e_impressao(self):
        self.client.force_login(self.recepcao)
        url = reverse("nova_ordem")
        self.assertTemplateUsed(self.client.get(url), "formulario.html")
        dados = {
            "chave": str(uuid4()),
            "veiculo": self.veiculo.pk,
            "quilometragem": 120,
            "reclamacao": "Ruido no motor",
        }
        self.assertEqual(self.client.post(url, dados).status_code, 302)
        ordem = OrdemServico.objects.get()
        self.assertRedirects(self.client.post(url, dados), reverse("ordem", args=[ordem.pk]))
        self.assertEqual(OrdemServico.objects.count(), 1)
        kanban = self.client.get(reverse("ordens"), {"kanban": "1", "q": self.veiculo.placa})
        self.assertContains(kanban, f'href="{reverse("ordem", args=[ordem.pk])}"')
        coluna = next(
            coluna
            for coluna in kanban.context["colunas"]
            if coluna["titulo"] == Status.ABERTA.label
        )
        self.assertEqual([item.pk for item in coluna["ordens"]], [ordem.pk])
        self.assertTrue(kanban.context["kanban"])
        self.assertContains(
            self.client.get(reverse("imprimir", args=[ordem.pk])), dados["reclamacao"]
        )
        self.assertEqual(self.client.get(reverse("estoque")).status_code, 403)
        self.assertEqual(self.client.get(reverse("financeiro")).status_code, 403)

    def test_estoque_post_duplicado_e_interfaces_de_gestao(self):
        self.client.force_login(self.admin)
        ordem = self.abrir()
        dashboard = self.client.get(reverse("dashboard"))
        self.assertContains(dashboard, f'href="{reverse("ordem", args=[ordem.pk])}"')
        self.assertTemplateUsed(self.client.get(reverse("financeiro")), "financeiro.html")
        url = reverse("estoque")
        dados = {
            "chave": str(uuid4()),
            "peca": self.peca.pk,
            "quantidade": 3,
            "tipo": MovimentacaoEstoque.Tipo.ENTRADA,
            "motivo": "Reposicao",
        }
        self.assertRedirects(self.client.post(url, dados), url)
        self.assertRedirects(self.client.post(url, dados), url)
        self.peca.refresh_from_db()
        self.assertEqual(self.peca.quantidade, 11)
        movimento = MovimentacaoEstoque.objects.get()
        self.assertEqual((movimento.variacao, movimento.saldo_apos), (3, 11))


class SeedDemoTests(TestCase):
    @override_settings(DEBUG=True)
    @patch.dict(os.environ, {"MECTECH_DEMO_PASSWORD": ""})
    def test_seed_demo_pode_ser_reexecutado_sem_duplicar_dados(self):
        def estado():
            modelos = (
                get_user_model(),
                CategoriaPeca,
                CategoriaServico,
                Cliente,
                Funcionario,
                Peca,
                Servico,
                Veiculo,
                OrdemServico,
                ItemPeca,
                ItemServico,
                HistoricoOrdemServico,
                MovimentacaoEstoque,
                Pagamento,
            )
            return {
                modelo.__name__: list(modelo.objects.order_by("pk").values()) for modelo in modelos
            }

        call_command("seed_demo", stdout=StringIO())
        self.assertEqual(
            set(OrdemServico.objects.values_list("status", flat=True)), set(Status.values)
        )
        self.assertEqual(
            len(
                {
                    (data.year, data.month)
                    for data in map(
                        timezone.localtime, Pagamento.objects.values_list("recebido_em", flat=True)
                    )
                }
            ),
            6,
        )
        self.assertTrue(
            MovimentacaoEstoque.objects.filter(tipo=MovimentacaoEstoque.Tipo.CONSUMO).exists()
        )
        self.assertTrue(
            MovimentacaoEstoque.objects.filter(tipo=MovimentacaoEstoque.Tipo.ESTORNO).exists()
        )
        veiculo = Veiculo.objects.get(placa="DMO1A21")
        self.assertEqual(OrdemServico.objects.filter(veiculo=veiculo).count(), 6)
        Cliente.objects.filter(email="apresentacao1@example.test").update(
            observacoes="Alteração feita durante o ensaio."
        )
        primeira_execucao = estado()

        call_command("seed_demo", stdout=StringIO())

        self.assertEqual(estado(), primeira_execucao)
