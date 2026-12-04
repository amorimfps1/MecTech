from django.apps import apps
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError
from django.test import TestCase

from .forms import (
    CategoriaPecaForm,
    CategoriaServicoForm,
    ClienteForm,
    FuncionarioForm,
    PecaForm,
    ServicoForm,
    VeiculoForm,
)
from .models import CategoriaPeca, CategoriaServico, Cliente, Funcionario, Peca, Pessoa, Veiculo


class CadastrosTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.cliente = Cliente.objects.create(nome="Cliente de teste")
        cls.categoria_peca = CategoriaPeca.objects.create(nome="Filtros")
        cls.categoria_servico = CategoriaServico.objects.create(nome="Manutenção")

    def dados_veiculo(self, placa, quilometragem=0):
        return {
            "proprietario": self.cliente.pk,
            "placa": placa,
            "marca": "Marca",
            "modelo": "Modelo",
            "quilometragem": quilometragem,
        }

    def dados_peca(self, **alteracoes):
        return {
            "nome": "Filtro",
            "sku": "FL-1",
            "categoria": self.categoria_peca.pk,
            "preco_venda": "50.00",
            "preco_custo": "20.00",
            "estoque_minimo": 2,
            "ativo": True,
            **alteracoes,
        }

    def test_configuracao_e_heranca(self):
        self.assertEqual(apps.get_app_config("cadastros").name, "apps.cadastros")
        self.assertTrue(Pessoa._meta.abstract)
        self.assertTrue(issubclass(Cliente, Pessoa))
        self.assertTrue(issubclass(Funcionario, Pessoa))

    def test_cliente_aceita_cpf_e_cnpj_com_mascara(self):
        for entrada, esperado in (
            ("529.982.247-25", "52998224725"),
            ("11.222.333/0001-81", "11222333000181"),
            ("12.abc.345/01de-35", "12ABC34501DE35"),
        ):
            with self.subTest(entrada=entrada):
                form = ClienteForm({"nome": "Cliente", "documento": entrada})
                self.assertTrue(form.is_valid(), form.errors)
                cliente = form.save()
                cliente.refresh_from_db()
                self.assertEqual(cliente.documento, esperado)

    def test_cliente_rejeita_documento_invalido(self):
        for documento in ("000.000.000-00", "52998224724", "11222333000180", "529x98224725"):
            with self.subTest(documento=documento):
                form = ClienteForm({"nome": "Cliente", "documento": documento})
                self.assertTrue(form.has_error("documento", "invalid"))

    def test_documento_opcional_e_unicidade_canonica(self):
        form = ClienteForm({"nome": "Sem documento", "documento": " "})
        self.assertTrue(form.is_valid(), form.errors)
        self.assertIsNone(form.save().documento)
        cliente = Cliente.objects.create(nome="Com CPF", documento="529.982.247-25")
        duplicado = ClienteForm({"nome": "Outro cliente", "documento": "52998224725"})
        self.assertTrue(duplicado.has_error("documento", "unique"))
        edicao = ClienteForm({"nome": cliente.nome, "documento": "52998224725"}, instance=cliente)
        self.assertTrue(edicao.is_valid(), edicao.errors)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Cliente.objects.create(nome="Outro cliente", documento="52998224725")

    def test_placa_antiga_e_mercosul_sao_normalizadas(self):
        for entrada, esperado in (("abc-1234", "ABC1234"), ("def1a23", "DEF1A23")):
            with self.subTest(entrada=entrada):
                form = VeiculoForm(self.dados_veiculo(entrada))
                self.assertTrue(form.is_valid(), form.errors)
                self.assertEqual(form.save().placa, esperado)

    def test_veiculo_rejeita_placa_invalida_duplicada_e_quilometragem_negativa(self):
        Veiculo.objects.create(proprietario=self.cliente, placa="abc-1234", marca="A", modelo="B")
        self.assertTrue(VeiculoForm(self.dados_veiculo("ABC1234")).has_error("placa", "unique"))
        self.assertTrue(VeiculoForm(self.dados_veiculo("AB12C34")).has_error("placa", "invalid"))
        self.assertTrue(
            VeiculoForm(self.dados_veiculo("DEF1A23", -1)).has_error("quilometragem", "min_value")
        )
        with self.assertRaises(ProtectedError):
            self.cliente.delete()

    def test_funcionario_tem_usuario_opcional_e_exclusivo(self):
        modelo_usuario = get_user_model()
        usuario = modelo_usuario._default_manager.create(
            **{modelo_usuario.USERNAME_FIELD: "mecanico@example.com"}
        )
        dados = {"nome": "Mecânico", "cargo": "Mecânico", "ativo": True}
        sem_usuario = FuncionarioForm(dados)
        self.assertTrue(sem_usuario.is_valid(), sem_usuario.errors)
        self.assertIsNone(sem_usuario.save().usuario)
        com_usuario = FuncionarioForm({**dados, "usuario": usuario.pk})
        self.assertTrue(com_usuario.is_valid(), com_usuario.errors)
        funcionario = com_usuario.save()
        self.assertTrue(
            FuncionarioForm({**dados, "usuario": usuario.pk}).has_error("usuario", "unique")
        )
        usuario.delete()
        funcionario.refresh_from_db()
        self.assertIsNone(funcionario.usuario)

    def test_formularios_de_categoria_validam_nome_duplicado(self):
        self.assertTrue(CategoriaPecaForm({"nome": "Filtros"}).has_error("nome", "unique"))
        self.assertTrue(CategoriaServicoForm({"nome": "Manutenção"}).has_error("nome", "unique"))

    def test_precos_e_estoque_minimo_nao_podem_ser_negativos(self):
        servico = ServicoForm(
            {
                "nome": "Serviço",
                "categoria": self.categoria_servico.pk,
                "preco_base": "-0.01",
            }
        )
        self.assertTrue(servico.has_error("preco_base", "min_value"))
        for campo in ("preco_venda", "preco_custo", "estoque_minimo"):
            with self.subTest(campo=campo):
                form = PecaForm(self.dados_peca(**{campo: "-1"}))
                self.assertTrue(form.has_error(campo, "min_value"))

    def test_peca_rejeita_sku_duplicado(self):
        form = PecaForm(self.dados_peca())
        self.assertTrue(form.is_valid(), form.errors)
        form.save()
        self.assertTrue(PecaForm(self.dados_peca()).has_error("sku", "unique"))

    def test_formulario_de_peca_preserva_estoque(self):
        criacao = PecaForm(self.dados_peca(quantidade=999))
        self.assertNotIn("quantidade", criacao.fields)
        self.assertTrue(criacao.is_valid(), criacao.errors)
        peca = criacao.save()
        self.assertEqual(peca.quantidade, 0)
        edicao = PecaForm(self.dados_peca(nome="Filtro novo", quantidade=999), instance=peca)
        self.assertTrue(edicao.is_valid(), edicao.errors)
        Peca.objects.filter(pk=peca.pk).update(quantidade=10)
        edicao.save()
        peca.refresh_from_db()
        self.assertEqual((peca.nome, peca.quantidade), ("Filtro novo", 10))

    def test_estoque_negativo_e_bloqueado_no_modelo_e_no_banco(self):
        form = PecaForm(self.dados_peca())
        self.assertTrue(form.is_valid(), form.errors)
        peca = form.save()
        peca.quantidade = -1
        with self.assertRaises(ValidationError) as erro:
            peca.full_clean()
        self.assertIn("quantidade", erro.exception.message_dict)
        with self.assertRaises(IntegrityError), transaction.atomic():
            Peca.objects.filter(pk=peca.pk).update(quantidade=-1)

    def test_campos_complementares_sao_persistidos(self):
        veiculo = VeiculoForm(
            {
                **self.dados_veiculo("ABC1234"),
                "ano_fabricacao": 2020,
                "ano_modelo": 2021,
                "cor": "Cinza",
                "motorizacao": "1.6",
                "combustivel": "Flex",
                "chassi": "9BWZZZ377VT004251",
                "observacoes": "Veículo de teste",
            }
        )
        funcionario = FuncionarioForm(
            {
                "nome": "Mecânico",
                "cargo": "Mecânico",
                "telefone": "11900000000",
            }
        )
        servico = ServicoForm(
            {
                "nome": "Revisão",
                "categoria": self.categoria_servico.pk,
                "preco_base": "100.00",
                "descricao": "Revisão básica",
                "tempo_estimado": 45,
            }
        )
        peca = PecaForm(self.dados_peca(fabricante="Fabricante", descricao="Filtro de óleo"))
        for form, valores in (
            (
                veiculo,
                {
                    "ano_fabricacao": 2020,
                    "ano_modelo": 2021,
                    "cor": "Cinza",
                    "motorizacao": "1.6",
                    "combustivel": "Flex",
                    "chassi": "9BWZZZ377VT004251",
                    "observacoes": "Veículo de teste",
                },
            ),
            (funcionario, {"telefone": "11900000000"}),
            (servico, {"descricao": "Revisão básica", "tempo_estimado": 45}),
            (peca, {"fabricante": "Fabricante", "descricao": "Filtro de óleo"}),
        ):
            with self.subTest(form=type(form).__name__):
                self.assertTrue(form.is_valid(), form.errors)
                registro = form.save()
                registro.refresh_from_db()
                self.assertEqual({campo: getattr(registro, campo) for campo in valores}, valores)

    def test_edicao_sem_alterar_quilometragem_preserva_atualizacoes_concorrentes(self):
        veiculo = Veiculo.objects.create(
            proprietario=self.cliente, placa="ABC1234", marca="A", modelo="B", quilometragem=100
        )
        Veiculo.objects.filter(pk=veiculo.pk).update(quilometragem=120)
        veiculo.refresh_from_db()
        dados = {
            **self.dados_veiculo("ABC1234", quilometragem=100),
            "initial-quilometragem": "100",
            "cor": "Azul",
        }
        form = VeiculoForm(dados, instance=veiculo)
        self.assertTrue(form.is_valid(), form.errors)
        Veiculo.objects.filter(pk=veiculo.pk).update(quilometragem=130)
        atualizado = form.save()
        atualizado.refresh_from_db()
        self.assertEqual((atualizado.cor, atualizado.quilometragem), ("Azul", 130))

    def test_edicao_concorrente_da_quilometragem_rejeita_conflito(self):
        veiculo = Veiculo.objects.create(
            proprietario=self.cliente, placa="ABC1234", marca="A", modelo="B", quilometragem=100
        )
        dados = {
            **self.dados_veiculo("ABC1234", quilometragem=110),
            "initial-quilometragem": "100",
            "cor": "Azul",
        }
        form = VeiculoForm(dados, instance=veiculo)
        self.assertTrue(form.is_valid(), form.errors)
        Veiculo.objects.filter(pk=veiculo.pk).update(quilometragem=120)
        with self.assertRaisesMessage(ValidationError, "A quilometragem foi atualizada."):
            form.save()
        veiculo.refresh_from_db()
        self.assertEqual((veiculo.cor, veiculo.quilometragem), ("", 120))
        self.assertTrue(
            VeiculoForm(dados, instance=veiculo).has_error(
                "quilometragem", "conflito_quilometragem"
            )
        )

        dados["initial-quilometragem"] = "120"
        dados["quilometragem"] = 130
        form = VeiculoForm(dados, instance=veiculo)
        self.assertTrue(form.is_valid(), form.errors)
        self.assertEqual(form.save().quilometragem, 130)
