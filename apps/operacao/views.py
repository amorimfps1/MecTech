from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.exceptions import ValidationError
from django.core.paginator import Paginator
from django.db import IntegrityError
from django.db.models import Q
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from apps.cadastros import forms as cadastros

from . import forms, selectors, services
from .access import ATENDER, EQUIPE, ESTOQUE, EXECUTAR, FINANCEIRO, exigir, ordens_visiveis
from .models import TRANSICOES, HistoricoOrdemServico, MovimentacaoEstoque, OrdemServico, Status

MODULOS = {
    "clientes": (
        "Clientes",
        cadastros.ClienteForm,
        ("nome", "documento", "telefone", "email", "ativo"),
    ),
    "veiculos": (
        "Veículos",
        cadastros.VeiculoForm,
        ("placa", "marca", "modelo", "proprietario", "quilometragem"),
    ),
    "funcionarios": (
        "Funcionários",
        cadastros.FuncionarioForm,
        ("nome", "cargo", "especialidade", "ativo"),
    ),
    "servicos": (
        "Catálogo de serviços",
        cadastros.ServicoForm,
        ("nome", "categoria", "preco_base", "ativo"),
    ),
    "pecas": (
        "Catálogo de peças",
        cadastros.PecaForm,
        ("sku", "nome", "categoria", "quantidade", "preco_venda", "ativo"),
    ),
    "categorias-servicos": ("Categorias de serviço", cadastros.CategoriaServicoForm, ("nome",)),
    "categorias-pecas": ("Categorias de peça", cadastros.CategoriaPecaForm, ("nome",)),
}
BUSCA = {
    "clientes": ("nome", "documento", "email"),
    "veiculos": ("placa", "marca", "modelo", "proprietario__nome"),
    "funcionarios": ("nome", "cargo", "especialidade"),
    "servicos": ("nome", "categoria__nome"),
    "pecas": ("nome", "sku", "categoria__nome"),
}
FORMULARIOS = {
    "tecnico": ("Ficha técnica", forms.TecnicoForm),
    "atribuicao": ("Responsável e entrega", forms.AtribuicaoForm),
    "servico": ("Adicionar serviço", forms.ServicoItemForm),
    "peca": ("Adicionar peça", forms.PecaItemForm),
    "desconto": ("Aplicar desconto", forms.DescontoForm),
    "pagamento": ("Registrar pagamento", forms.PagamentoForm),
}
ROTULOS_ACOES = {
    Status.DIAGNOSTICO: "Iniciar diagnóstico",
    Status.AGUARDANDO: "Enviar para aprovação",
    Status.APROVADA: "Aprovar orçamento",
    Status.EXECUCAO: "Iniciar execução",
    Status.CONCLUIDA: "Concluir serviços",
    Status.ENTREGUE: "Registrar entrega",
    Status.CANCELADA: "Cancelar ordem",
}


def dinheiro(valor):
    return f"R$ {valor:,.2f}".translate(str.maketrans(".,", ",."))


def obter_modulo(usuario, modulo):
    if modulo not in MODULOS:
        raise Http404()
    exigir(usuario, ESTOQUE if modulo in {"pecas", "categorias-pecas"} else ATENDER)
    return MODULOS[modulo]


def rotulo(modelo, campo):
    return str(modelo._meta.get_field(campo).verbose_name).capitalize()


def valor_campo(registro, campo):
    display = getattr(registro, f"get_{campo}_display", None)
    valor = display() if display else getattr(registro, campo)
    if isinstance(valor, bool):
        return "Ativo" if valor else "Inativo"
    if campo.startswith("preco_"):
        return dinheiro(valor)
    return valor if valor is not None and valor != "" else "—"


@login_required
def listagem(request, modulo):
    titulo, formulario, campos = obter_modulo(request.user, modulo)
    modelo = formulario._meta.model
    consulta = modelo.objects.all()
    for campo in campos:
        if modelo._meta.get_field(campo).many_to_one:
            consulta = consulta.select_related(campo)
    q = request.GET.get("q", "").strip()[:100]
    if q:
        consulta = consulta.filter(
            Q(
                *[(f"{campo}__icontains", q) for campo in BUSCA.get(modulo, ("nome",))],
                _connector=Q.OR,
            )
        )
    page = Paginator(consulta.order_by(*modelo._meta.ordering, "pk"), 25).get_page(
        request.GET.get("page")
    )
    return render(
        request,
        "listagem.html",
        {
            "titulo": titulo,
            "modulo": modulo,
            "q": q,
            "page": page,
            "pode_editar": modulo != "funcionarios" or request.user.has_perm(EQUIPE),
            "cabecalhos": [rotulo(modelo, campo) for campo in campos],
            "linhas": [
                {"pk": obj.pk, "celulas": [valor_campo(obj, campo) for campo in campos]}
                for obj in page
            ],
        },
    )


@login_required
def editar(request, modulo, pk=None):
    titulo, formulario, _ = obter_modulo(request.user, modulo)
    if modulo == "funcionarios":
        exigir(request.user, EQUIPE)
    objeto = get_object_or_404(formulario._meta.model, pk=pk) if pk is not None else None
    form = formulario(request.POST if request.method == "POST" else None, instance=objeto)
    if request.method == "POST" and form.is_valid():
        try:
            objeto = form.save()
        except ValidationError as erro:
            form.add_error(None, erro)
        except IntegrityError:
            form.add_error(None, "O registro conflita com dados que já foram cadastrados.")
        else:
            messages.success(request, "Cadastro atualizado.")
            return redirect("detalhe", modulo=modulo, pk=objeto.pk)
    return render(
        request,
        "formulario.html",
        {
            "titulo": f"{'Editar' if objeto else 'Cadastrar'} · {titulo}",
            "form": form,
            "voltar": reverse("detalhe", args=[modulo, pk])
            if pk is not None
            else reverse("listagem", args=[modulo]),
        },
    )


@login_required
def detalhe(request, modulo, pk):
    _, formulario, _ = obter_modulo(request.user, modulo)
    modelo = formulario._meta.model
    objeto = get_object_or_404(modelo, pk=pk)
    ordem_campo = {"clientes": "cliente", "veiculos": "veiculo", "funcionarios": "mecanico"}.get(
        modulo
    )
    relacionados = []
    if modulo == "clientes":
        relacionados.append(
            {
                "titulo": "Veículos vinculados",
                "linhas": [
                    {
                        "url": reverse("detalhe", args=["veiculos", veiculo.pk]),
                        "texto": str(veiculo),
                    }
                    for veiculo in objeto.veiculos.all()
                ],
            }
        )
    if ordem_campo:
        historico = list(
            selectors.resumo_ordens(ordens_visiveis(request.user).filter(**{ordem_campo: objeto}))
        )
        linhas = []
        for os in historico:
            executada = os.status in selectors.ENCERRADAS
            itens = [item.nome for item in os.itens_servico.all()] + [
                item.nome for item in os.itens_peca.all()
            ]
            complemento = f"{os.get_status_display()} · {os.quilometragem} km"
            if executada:
                complemento += f" · {dinheiro(os.total)} · {', '.join(itens)}"
            linhas.append(
                {
                    "url": reverse("ordem", args=[os.pk]),
                    "texto": str(os),
                    "complemento": complemento,
                }
            )
        relacionados.append({"titulo": "Histórico de atendimentos", "linhas": linhas})
        if modulo in ("clientes", "veiculos"):
            concluido = [os for os in historico if os.status in selectors.ENCERRADAS]
            relacionados.append(
                {
                    "titulo": "Histórico financeiro",
                    "linhas": [
                        {
                            "texto": "Total de serviços concluídos",
                            "complemento": dinheiro(sum(os.total for os in concluido)),
                        },
                        {
                            "texto": "Total recebido",
                            "complemento": dinheiro(sum(os.pago for os in concluido)),
                        },
                        *[
                            {
                                "url": reverse("ordem", args=[os.pk]),
                                "texto": str(os),
                                "complemento": f"Recebido {dinheiro(os.pago)} · Saldo {dinheiro(os.saldo)}",
                            }
                            for os in concluido
                        ],
                    ],
                }
            )
    campos = [campo for campo in formulario.Meta.fields]
    if modulo == "pecas":
        campos.append("quantidade")
    return render(
        request,
        "detalhe.html",
        {
            "titulo": str(objeto),
            "modulo": modulo,
            "objeto": objeto,
            "relacionados": relacionados,
            "pode_editar": modulo != "funcionarios" or request.user.has_perm(EQUIPE),
            "campos": [(rotulo(modelo, campo), valor_campo(objeto, campo)) for campo in campos],
        },
    )


def exigir_ordens(usuario):
    if not usuario.has_perm(ATENDER):
        exigir(usuario, EXECUTAR)


@login_required
def ordens(request):
    exigir_ordens(request.user)
    consulta = selectors.resumo_ordens(ordens_visiveis(request.user))
    filtro = forms.FiltroOrdemForm(request.GET, recepcao=request.user.has_perm(ATENDER))
    orcamentos = request.GET.get("orcamentos") == "1"
    if orcamentos:
        consulta = consulta.filter(
            status__in=(Status.ABERTA, Status.DIAGNOSTICO, Status.AGUARDANDO, Status.APROVADA)
        )
    if filtro.is_valid():
        dados = filtro.cleaned_data
        consulta = selectors.filtrar_periodo(consulta, "aberto_em", dados)
        for campo in ("status", "cliente", "veiculo", "mecanico"):
            if valor := dados.get(campo):
                consulta = consulta.filter(**{campo: valor})
        if q := dados.get("q"):
            busca_placa = Q(veiculo__placa__icontains=q.replace("-", ""))
            identificador = q.upper().removeprefix("OS").strip().removeprefix("#")
            if identificador.isascii() and identificador.isdigit() and len(identificador) <= 18:
                busca_placa |= Q(pk=int(identificador))
            consulta = consulta.filter(busca_placa)
    kanban = request.GET.get("visual") == "kanban" or request.GET.get("kanban") == "1"
    page = Paginator(consulta, 50).get_page(request.GET.get("page"))
    colunas = (
        [
            {"titulo": rotulo, "ordens": [os for os in page if os.status == valor]}
            for valor, rotulo in Status.choices
        ]
        if kanban
        else []
    )
    return render(
        request,
        "ordens.html",
        {
            "titulo": "Orçamentos" if orcamentos else "Ordens de serviço",
            "ordens": page,
            "page": page,
            "filtro": filtro,
            "kanban": kanban,
            "colunas": colunas,
            "orcamentos": orcamentos,
        },
    )


@login_required
def nova_ordem(request):
    exigir(request.user, ATENDER)
    form = forms.NovaOrdemForm(request.POST if request.method == "POST" else None)
    if request.method == "POST" and form.is_valid():
        try:
            os = services.abrir_ordem(request.user, **form.cleaned_data)
        except ValidationError as erro:
            form.add_error(None, erro)
        except IntegrityError:
            form.add_error(None, "O registro já foi enviado. Abra um novo formulário.")
        else:
            messages.success(request, "Ordem registrada.")
            return redirect("ordem", pk=os.pk)
    return render(
        request,
        "formulario.html",
        {"titulo": "Abrir ordem de serviço", "form": form, "voltar": reverse("ordens")},
    )


def contexto_ordem(request, os, invalido=None):
    recepcao = request.user.has_perm(ATENDER)
    editavel = recepcao and os.status in (Status.ABERTA, Status.DIAGNOSTICO)
    aberta = os.status not in (*selectors.ENCERRADAS, Status.CANCELADA)
    acoes = []
    for destino in TRANSICOES.get(os.status, ()):
        if not recepcao and (
            destino not in (Status.DIAGNOSTICO, Status.EXECUCAO, Status.CONCLUIDA)
            or (destino == Status.DIAGNOSTICO and os.status != Status.ABERTA)
        ):
            continue
        rotulo = ROTULOS_ACOES[destino]
        if destino == Status.DIAGNOSTICO and os.status == Status.AGUARDANDO:
            rotulo = "Rejeitar orçamento"
        elif destino == Status.DIAGNOSTICO and os.status == Status.APROVADA:
            rotulo = "Revisar aprovação"
        acoes.append({"slug": destino, "rotulo": rotulo})
    slugs = ["tecnico"] if aberta else []
    if recepcao and aberta:
        slugs.append("atribuicao")
    if editavel:
        slugs += ["servico", "peca", "desconto"]
    if recepcao and os.status in selectors.ENCERRADAS and os.saldo > 0:
        slugs.append("pagamento")
    formularios = []
    for slug in slugs:
        titulo, classe = FORMULARIOS[slug]
        opcoes = {"instance": os} if slug in ("atribuicao", "tecnico", "desconto") else {}
        form = invalido[1] if invalido and invalido[0] == slug else classe(prefix=slug, **opcoes)
        formularios.append({"slug": slug, "titulo": titulo, "form": form})
    return {
        "titulo": str(os),
        "ordem": os,
        "acoes": acoes,
        "formularios": formularios,
        "pode_editar_itens": editavel,
        "pode_registrar_servico": os.status == Status.EXECUCAO,
        "itens_servico": os.itens_servico.all(),
        "itens_peca": os.itens_peca.all(),
        "eventos": os.eventos.select_related("usuario"),
        "pagamentos": os.pagamentos.select_related("usuario") if recepcao else [],
        "pago": os.pago,
        "saldo": os.saldo,
    }


@login_required
def ordem(request, pk):
    exigir_ordens(request.user)
    os = get_object_or_404(selectors.resumo_ordens(ordens_visiveis(request.user)), pk=pk)
    return render(request, "ordem.html", contexto_ordem(request, os))


@login_required
def imprimir(request, pk):
    exigir(request.user, ATENDER)
    os = get_object_or_404(selectors.resumo_ordens(ordens_visiveis(request.user)), pk=pk)
    return render(request, "imprimir.html", contexto_ordem(request, os))


@login_required
@require_POST
def acao_ordem(request, pk, acao):
    exigir_ordens(request.user)
    visiveis = ordens_visiveis(request.user)
    os = get_object_or_404(visiveis, pk=pk)
    if (
        acao not in Status.values
        and acao not in FORMULARIOS
        and acao not in ("remover-servico", "remover-peca", "realizar-servico")
    ):
        raise Http404()
    if acao in FORMULARIOS and acao != "tecnico":
        exigir(request.user, ATENDER)
    if acao.startswith("remover-"):
        exigir(request.user, ATENDER)
    if acao in ("atribuicao", "tecnico", "desconto"):
        form = FORMULARIOS[acao][1](request.POST, instance=os, prefix=acao)
    elif acao in FORMULARIOS:
        form = FORMULARIOS[acao][1](request.POST, prefix=acao)
    else:
        form = forms.RemoverItemForm(request.POST) if acao.startswith("remover-") else None
        if acao == Status.APROVADA:
            form = forms.AprovarForm(request.POST)
        elif acao == "realizar-servico":
            form = forms.ReferenciaItemForm(request.POST)
    if form is not None and not form.is_valid():
        if acao not in FORMULARIOS:
            messages.error(request, "Recarregue a ordem e confirme os dados da operação.")
        else:
            os = get_object_or_404(selectors.resumo_ordens(visiveis), pk=pk)
            return render(
                request, "ordem.html", contexto_ordem(request, os, (acao, form)), status=400
            )
    else:
        dados = form.cleaned_data if form is not None else {}
        if acao in ("servico", "peca", "desconto"):
            versao = forms.VersaoEdicaoForm(request.POST)
            if not versao.is_valid():
                messages.error(request, "Recarregue a ordem e confirme o orçamento.")
                return redirect("ordem", pk=pk)
            dados.update(versao.cleaned_data)
        try:
            services.operar(visiveis, pk, request.user, acao, dados)
        except (ValidationError, IntegrityError) as erro:
            mensagem = (
                " ".join(erro.messages)
                if isinstance(erro, ValidationError)
                else "Operação em conflito. Recarregue a ordem."
            )
            messages.error(request, mensagem)
        except visiveis.model.DoesNotExist as erro:
            raise Http404() from erro
        else:
            messages.success(request, "Ordem atualizada.")
    return redirect("ordem", pk=pk)


@login_required
def estoque(request):
    exigir(request.user, ESTOQUE)
    form = forms.EstoqueForm(request.POST if request.method == "POST" else None)
    if request.method == "POST" and form.is_valid():
        try:
            services.movimentar_manualmente(request.user, **form.cleaned_data)
        except ValidationError as erro:
            form.add_error(None, erro)
        except IntegrityError:
            form.add_error(None, "Movimentação em conflito. Atualize a página e confira o saldo.")
        else:
            messages.success(request, "Movimentação registrada.")
            return redirect("estoque")
    modelo = cadastros.PecaForm._meta.model
    q = request.GET.get("q", "").strip()[:100]
    pecas = modelo.objects.select_related("categoria")
    movimentos = MovimentacaoEstoque.objects.select_related("peca", "usuario", "item__ordem")
    if q:
        pecas = pecas.filter(Q(nome__icontains=q) | Q(sku__icontains=q))
        movimentos = movimentos.filter(peca__in=pecas)
    page = Paginator(pecas, 25).get_page(request.GET.get("page"))
    return render(
        request,
        "estoque.html",
        {
            "titulo": "Estoque",
            "pecas": page,
            "movimentos": movimentos[:50],
            "form": form,
            "q": q,
            "page": page,
        },
    )


def metrica(rotulo, valor, icone):
    return {"rotulo": rotulo, "valor": valor, "icone": icone}


@login_required
def financeiro(request):
    exigir(request.user, FINANCEIRO)
    filtro = forms.PeriodoForm(request.GET)
    dados = filtro.cleaned_data if filtro.is_valid() else {}
    todas = OrdemServico.objects.all()
    concluidas = selectors.resumo_ordens(todas.filter(status__in=selectors.ENCERRADAS))
    os = list(selectors.filtrar_periodo(concluidas, "concluido_em", dados))
    pagamentos = list(
        selectors.filtrar_periodo(selectors.pagamentos_de(todas), "recebido_em", dados)
    )
    resumo = selectors.indicadores_financeiros(os, pagamentos)
    indicadores = [
        metrica("Faturamento", dinheiro(resumo["faturamento"]), "receipt"),
        metrica("Recebido", dinheiro(resumo["recebidos"]), "wallet"),
        metrica("A receber", dinheiro(resumo["pendente"]), "hourglass"),
        metrica("Ticket médio", dinheiro(resumo["ticket"]), "chart-no-axes-column"),
    ]
    return render(
        request,
        "financeiro.html",
        {
            "titulo": "Financeiro",
            "filtro": filtro,
            "indicadores": indicadores,
            "pagamentos": pagamentos,
            "pendencias": resumo["pendencias"],
            "graficos": selectors.grafico(os, os),
        },
    )


@login_required
def dashboard(request):
    visiveis = ordens_visiveis(request.user)
    recentes = selectors.resumo_ordens(visiveis)[:8]
    abertas = visiveis.exclude(status__in=(*selectors.ENCERRADAS, Status.CANCELADA))
    indicadores = [
        metrica(
            "Veículos na oficina",
            abertas.order_by().values("veiculo").distinct().count(),
            "car-front",
        ),
        metrica("Ordens abertas", abertas.count(), "clipboard-list"),
        metrica("Aguardando aprovação", abertas.filter(status=Status.AGUARDANDO).count(), "clock"),
        metrica("Em execução", abertas.filter(status=Status.EXECUCAO).count(), "wrench"),
        metrica(
            "Ordens concluídas",
            visiveis.filter(status__in=selectors.ENCERRADAS).count(),
            "circle-check",
        ),
    ]
    alertas, faturadas = [], []
    if request.user.has_perm(ESTOQUE):
        baixo = selectors.estoque_baixo()
        indicadores.append(metrica("Peças abaixo do mínimo", baixo.count(), "package"))
        alertas = baixo[:8]
    if request.user.has_perm(FINANCEIRO):
        inicio = timezone.localdate().replace(day=1)
        fechadas = selectors.resumo_ordens(visiveis.filter(status__in=selectors.ENCERRADAS))
        faturadas = list(fechadas)
        resumo = selectors.indicadores_financeiros(
            [os for os in faturadas if timezone.localtime(os.concluido_em).date() >= inicio], []
        )
        pendente = sum(os.saldo for os in faturadas)
        indicadores.extend(
            [
                metrica("Faturamento mensal", dinheiro(resumo["faturamento"]), "receipt"),
                metrica("Pagamentos pendentes", dinheiro(pendente), "wallet"),
                metrica("Ticket médio mensal", dinheiro(resumo["ticket"]), "chart-no-axes-column"),
            ]
        )
    return render(
        request,
        "dashboard.html",
        {
            "titulo": "Visão geral",
            "recentes": recentes,
            "indicadores": indicadores,
            "alertas": alertas,
            "atividades": HistoricoOrdemServico.objects.filter(ordem__in=visiveis).select_related(
                "usuario", "ordem"
            )[:8],
            "graficos": selectors.grafico(visiveis.only("status"), faturadas),
        },
    )
