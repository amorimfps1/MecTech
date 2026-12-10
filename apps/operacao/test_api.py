import json
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import Client, TestCase

from apps.cadastros.models import (
    CategoriaPeca,
    CategoriaServico,
    Cliente,
    Funcionario,
    Peca,
    Servico,
    Veiculo,
)

User = get_user_model()


class ApiRestTestCase(TestCase):
    def setUp(self):
        self.admin_user = User.objects.create_user(
            username="api.admin", password="pass1234", is_superuser=True, is_staff=True
        )
        self.admin_user.groups.add(Group.objects.get(name="Administrador"))

        self.recepcao_user = User.objects.create_user(username="api.recepcao", password="pass1234")
        self.recepcao_user.groups.add(Group.objects.get(name="Atendente"))

        self.mecanico_user = User.objects.create_user(username="api.mecanico", password="pass1234")
        self.mecanico_user.groups.add(Group.objects.get(name="Mecânico"))

        self.mecanico = Funcionario.objects.create(
            nome="Carlos Mecânico",
            cargo="Mecânico Sênior",
            especialidade="Motor",
            usuario=self.mecanico_user,
            ativo=True,
        )
        self.cliente = Cliente.objects.create(
            nome="João Silva",
            documento="52998224725",
            telefone="11999990000",
            ativo=True,
        )
        self.veiculo = Veiculo.objects.create(
            proprietario=self.cliente,
            placa="DMO1A21",
            marca="Volkswagen",
            modelo="Golf",
            quilometragem=50000,
        )
        cat_srv = CategoriaServico.objects.create(nome="Mecânica Geral")
        self.servico = Servico.objects.create(
            nome="Troca de óleo",
            categoria=cat_srv,
            preco_base=Decimal("120.00"),
            ativo=True,
        )
        cat_peca = CategoriaPeca.objects.create(nome="Filtros")
        self.peca = Peca.objects.create(
            nome="Filtro de óleo",
            sku="FLT-001",
            categoria=cat_peca,
            preco_venda=Decimal("45.00"),
            preco_custo=Decimal("25.00"),
            quantidade=10,
            estoque_minimo=3,
            ativo=True,
        )
        self.client = Client()

    def _post_json(self, url, data):
        return self.client.post(url, data=json.dumps(data), content_type="application/json")

    def test_auth_flow_and_rbac(self):
        resp = self.client.get("/api/auth/me/")
        self.assertEqual(resp.status_code, 401)

        resp = self._post_json(
            "/api/auth/login/", {"username": "api.mecanico", "password": "pass1234"}
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["username"], "api.mecanico")
        self.assertFalse(body["permissions"]["pode_cadastrar"])
        self.assertTrue(body["permissions"]["pode_executar"])

        # Mecânico não pode acessar estoque nem financeiro
        self.assertEqual(self.client.get("/api/estoque/").status_code, 403)
        self.assertEqual(self.client.get("/api/financeiro/").status_code, 403)

        self.client.post("/api/auth/logout/")
        self.assertEqual(self.client.get("/api/auth/me/").status_code, 401)

    def test_os_full_lifecycle_via_api(self):
        self._post_json("/api/auth/login/", {"username": "api.admin", "password": "pass1234"})

        # 1. Abrir OS
        resp = self._post_json(
            "/api/ordens/",
            {
                "veiculo": self.veiculo.pk,
                "mecanico": self.mecanico.pk,
                "quilometragem": 50100,
                "reclamacao": "Revisão periódica",
            },
        )
        self.assertEqual(resp.status_code, 201)
        os_data = resp.json()
        os_id = os_data["id"]
        self.assertEqual(os_data["status"], "aberta")

        # 2. Diagnóstico e itens
        resp = self._post_json(f"/api/ordens/{os_id}/acoes/diagnostico/", {})
        self.assertEqual(resp.status_code, 200)
        versao = resp.json()["versao"]

        resp = self._post_json(
            f"/api/ordens/{os_id}/acoes/servico/",
            {"catalogo": self.servico.pk, "quantidade": 1, "versao_edicao": versao},
        )
        self.assertEqual(resp.status_code, 200)
        versao = resp.json()["versao"]

        resp = self._post_json(
            f"/api/ordens/{os_id}/acoes/peca/",
            {"catalogo": self.peca.pk, "quantidade": 2, "versao_edicao": versao},
        )
        self.assertEqual(resp.status_code, 200)
        versao = resp.json()["versao"]

        # 3. Enviar para aprovação e aprovar
        self._post_json(f"/api/ordens/{os_id}/acoes/aguardando/", {})
        resp = self._post_json(f"/api/ordens/{os_id}/acoes/aprovada/", {"versao": versao})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "aprovada")

        # 4. Iniciar execução -> baixa estoque automaticamente (10 -> 8)
        resp = self._post_json(f"/api/ordens/{os_id}/acoes/execucao/", {})
        self.assertEqual(resp.status_code, 200)
        self.peca.refresh_from_db()
        self.assertEqual(self.peca.quantidade, 8)

        # 5. Confirmar serviço realizado e concluir
        servico_item_id = resp.json()["itens_servico"][0]["id"]
        resp = self._post_json(
            f"/api/ordens/{os_id}/acoes/realizar-servico/", {"item_id": servico_item_id}
        )
        self.assertEqual(resp.status_code, 200)
        self.assertIsNotNone(resp.json()["itens_servico"][0]["realizado_em"])

        resp = self._post_json(f"/api/ordens/{os_id}/acoes/concluida/", {})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["status"], "concluida")

        # 6. Pagamento parcial e validação de excesso
        resp_err = self._post_json(
            f"/api/ordens/{os_id}/acoes/pagamento/", {"forma": "pix", "valor": "9999.00"}
        )
        self.assertEqual(resp_err.status_code, 400)

        resp_pg = self._post_json(
            f"/api/ordens/{os_id}/acoes/pagamento/", {"forma": "pix", "valor": "100.00"}
        )
        self.assertEqual(resp_pg.status_code, 200)
        self.assertEqual(Decimal(resp_pg.json()["pago"]), Decimal("100.00"))
        self.assertEqual(Decimal(resp_pg.json()["saldo"]), Decimal("110.00"))

    def test_dashboard_busca_estoque_financeiro_e_cadastros(self):
        self._post_json("/api/auth/login/", {"username": "api.admin", "password": "pass1234"})

        self.assertEqual(self.client.get("/api/dashboard/").status_code, 200)
        self.assertEqual(self.client.get("/api/financeiro/").status_code, 200)

        busca = self.client.get("/api/busca/?q=DMO1A21").json()
        self.assertEqual(len(busca["veiculos"]), 1)

        # Estoque movimentar
        resp_mov = self._post_json(
            "/api/estoque/movimentar/",
            {
                "peca": self.peca.pk,
                "tipo": "entrada",
                "quantidade": 5,
                "motivo": "Reposição teste",
            },
        )
        self.assertEqual(resp_mov.status_code, 201)
        self.assertEqual(resp_mov.json()["saldo_apos"], 15)

        # Cadastros list & detail
        clientes_resp = self.client.get("/api/cadastros/clientes/")
        self.assertEqual(clientes_resp.status_code, 200)
        self.assertEqual(len(clientes_resp.json()["results"]), 1)

        detalhe_resp = self.client.get(f"/api/cadastros/clientes/{self.cliente.pk}/")
        self.assertEqual(detalhe_resp.status_code, 200)
        self.assertEqual(len(detalhe_resp.json()["relacionados"]["veiculos"]), 1)
