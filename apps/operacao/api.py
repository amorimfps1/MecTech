import json
from uuid import uuid4

from django.contrib.auth import authenticate, login, logout
from django.core.exceptions import PermissionDenied, ValidationError
from django.core.paginator import Paginator
from django.db import IntegrityError
from django.db.models import Q
from django.http import Http404, JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from apps.cadastros.models import Cliente, Peca, Veiculo

from . import forms, selectors, services
from .access import ATENDER, EQUIPE, ESTOQUE, EXECUTAR, FINANCEIRO, exigir, ordens_visiveis
from .models import TRANSICOES, HistoricoOrdemServico, MovimentacaoEstoque, OrdemServico, Status
from .views import BUSCA, FORMULARIOS, ROTULOS_ACOES, dinheiro, obter_modulo


def _json_body(request):
    if not request.body:
        return {}
    try:
        data = json.loads(request.body.decode("utf-8"))
        return data if isinstance(data, dict) else {}
    except (UnicodeDecodeError, json.JSONDecodeError):
        return {}


def _form_errors(form):
    errors = {}
    for field, errs in form.errors.items():
        key = "non_field" if field == "__all__" else field
        errors[key] = [str(e) for e in errs]
    messages_list = [msg for msgs in errors.values() for msg in msgs]
    return {
        "detail": messages_list[0] if messages_list else "Dados inválidos.",
        "errors": errors,
    }


def _api_auth_required(view_func):
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"detail": "Autenticação necessária."}, status=401)
        try:
            return view_func(request, *args, **kwargs)
        except PermissionDenied:
            return JsonResponse(
                {"detail": "Você não tem permissão para esta operação."}, status=403
            )
        except Http404:
            return JsonResponse({"detail": "Registro não encontrado."}, status=404)

    return wrapped


def _serialize_user(user):
    func = getattr(user, "funcionario", None)
    return {
        "id": user.pk,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "email": user.email,
        "is_superuser": user.is_superuser,
        "groups": list(user.groups.values_list("name", flat=True)),
        "funcionario": {
            "id": func.pk,
            "nome": func.nome,
            "cargo": func.cargo,
            "especialidade": func.especialidade,
        }
        if func
        else None,
        "permissions": {
            "pode_cadastrar": user.has_perm(ATENDER),
            "pode_executar": user.has_perm(EXECUTAR),
            "pode_estoque": user.has_perm(ESTOQUE),
            "pode_financeiro": user.has_perm(FINANCEIRO),
            "pode_configurar": user.is_superuser,
            "pode_equipe": user.has_perm(EQUIPE),
        },
    }


def _serialize_ordem_resumo(os):
    return {
        "id": os.pk,
        "numero": str(os),
        "status": os.status,
        "status_label": os.get_status_display(),
        "aberto_em": os.aberto_em.isoformat(),
        "atualizado_em": os.atualizado_em.isoformat(),
        "previsao_entrega": os.previsao_entrega.isoformat() if os.previsao_entrega else None,
        "concluido_em": os.concluido_em.isoformat() if os.concluido_em else None,
        "quilometragem": os.quilometragem,
        "reclamacao": os.reclamacao,
        "versao": os.versao,
        "versao_aprovada": os.versao_aprovada,
        "total": str(os.total),
        "pago": str(os.pago),
        "saldo": str(os.saldo),
        "cliente": {
            "id": os.cliente_id,
            "nome": os.cliente.nome,
            "telefone": os.cliente.telefone,
        },
        "veiculo": {
            "id": os.veiculo_id,
            "placa": os.veiculo.placa,
            "marca": os.veiculo.marca,
            "modelo": os.veiculo.modelo,
            "ano_modelo": os.veiculo.ano_modelo,
        },
        "mecanico": {
            "id": os.mecanico_id,
            "nome": os.mecanico.nome,
            "especialidade": os.mecanico.especialidade,
        }
        if os.mecanico
        else None,
    }


def _serialize_ordem_detalhe(request, os):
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

    data = _serialize_ordem_resumo(os)
    data.update(
        {
            "diagnostico": os.diagnostico,
            "observacoes": os.observacoes,
            "tipo_desconto": os.tipo_desconto,
            "valor_desconto": str(os.valor_desconto),
            "mao_de_obra": str(os.mao_de_obra),
            "valor_pecas": str(os.valor_pecas),
            "desconto": str(os.desconto),
            "cliente": {
                "id": os.cliente.pk,
                "nome": os.cliente.nome,
                "documento": os.cliente.documento,
                "telefone": os.cliente.telefone,
                "email": os.cliente.email,
            },
            "veiculo": {
                "id": os.veiculo.pk,
                "placa": os.veiculo.placa,
                "marca": os.veiculo.marca,
                "modelo": os.veiculo.modelo,
                "ano_fabricacao": os.veiculo.ano_fabricacao,
                "ano_modelo": os.veiculo.ano_modelo,
                "cor": os.veiculo.cor,
                "motorizacao": os.veiculo.motorizacao,
                "combustivel": os.veiculo.combustivel,
                "chassi": os.veiculo.chassi,
                "quilometragem": os.veiculo.quilometragem,
            },
            "acoes": acoes,
            "permissoes": {
                "pode_editar_tecnico": aberta,
                "pode_atribuir": recepcao and aberta,
                "pode_editar_itens": editavel,
                "pode_registrar_servico": os.status == Status.EXECUCAO,
                "pode_pagar": recepcao and os.status in selectors.ENCERRADAS and os.saldo > 0,
                "pode_imprimir": recepcao,
            },
            "itens_servico": [
                {
                    "id": item.pk,
                    "servico_id": item.servico_id,
                    "nome": item.nome,
                    "quantidade": item.quantidade,
                    "preco_unitario": str(item.preco_unitario),
                    "subtotal": str(item.subtotal),
                    "realizado_em": item.realizado_em.isoformat() if item.realizado_em else None,
                    "realizado_por": item.realizado_por.username if item.realizado_por else None,
                }
                for item in os.itens_servico.select_related("realizado_por").all()
            ],
            "itens_peca": [
                {
                    "id": item.pk,
                    "peca_id": item.peca_id,
                    "sku": item.peca.sku,
                    "estoque_atual": item.peca.quantidade,
                    "nome": item.nome,
                    "quantidade": item.quantidade,
                    "preco_unitario": str(item.preco_unitario),
                    "subtotal": str(item.subtotal),
                }
                for item in os.itens_peca.select_related("peca").all()
            ],
            "eventos": [
                {
                    "id": ev.pk,
                    "descricao": ev.descricao,
                    "usuario": ev.usuario.username,
                    "criado_em": ev.criado_em.isoformat(),
                }
                for ev in os.eventos.select_related("usuario").all()
            ],
            "pagamentos": [
                {
                    "id": pg.pk,
                    "forma": pg.forma,
                    "forma_label": pg.get_forma_display(),
                    "valor": str(pg.valor),
                    "recebido_em": pg.recebido_em.isoformat(),
                    "usuario": pg.usuario.username,
                }
                for pg in os.pagamentos.select_related("usuario").all()
            ]
            if recepcao
            else [],
        }
    )
    return data


@require_GET
@ensure_csrf_cookie
def csrf_token(request):
    return JsonResponse({"ok": True})


@require_GET
def me(request):
    if not request.user.is_authenticated:
        return JsonResponse({"detail": "Não autenticado."}, status=401)
    return JsonResponse(_serialize_user(request.user))


@require_POST
@csrf_exempt
def api_login(request):
    body = _json_body(request)
    username = (body.get("username") or "").strip()
    password = body.get("password") or ""
    if not username or not password:
        return JsonResponse({"detail": "Informe usuário e senha."}, status=400)
    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"detail": "Usuário ou senha inválidos."}, status=400)
    if not user.is_active:
        return JsonResponse({"detail": "Esta conta está desativada."}, status=403)
    login(request, user)
    return JsonResponse(_serialize_user(user))


@require_POST
def api_logout(request):
    logout(request)
    return JsonResponse({"ok": True})


@_api_auth_required
@require_GET
def api_busca_global(request):
    q = request.GET.get("q", "").strip()[:100]
    if not q:
        return JsonResponse({"ordens": [], "veiculos": [], "clientes": []})

    visiveis = ordens_visiveis(request.user)
    placa_q = q.replace("-", "")
    cond_os = Q(veiculo__placa__icontains=placa_q) | Q(cliente__nome__icontains=q)
    identificador = q.upper().removeprefix("OS").strip().removeprefix("#")
    if identificador.isascii() and identificador.isdigit() and len(identificador) <= 18:
        cond_os |= Q(pk=int(identificador))

    ordens_res = [
        {
            "id": os.pk,
            "numero": str(os),
            "placa": os.veiculo.placa,
            "modelo": f"{os.veiculo.marca} {os.veiculo.modelo}",
            "cliente": os.cliente.nome,
            "status": os.status,
            "status_label": os.get_status_display(),
        }
        for os in visiveis.select_related("veiculo", "cliente").filter(cond_os)[:6]
    ]

    veiculos_res = []
    clientes_res = []
    if request.user.has_perm(ATENDER):
        veiculos_res = [
            {
                "id": v.pk,
                "placa": v.placa,
                "marca": v.marca,
                "modelo": v.modelo,
                "proprietario": v.proprietario.nome,
            }
            for v in Veiculo.objects.select_related("proprietario").filter(
                Q(placa__icontains=placa_q)
                | Q(modelo__icontains=q)
                | Q(marca__icontains=q)
                | Q(proprietario__nome__icontains=q)
            )[:5]
        ]
        clientes_res = [
            {
                "id": c.pk,
                "nome": c.nome,
                "documento": c.documento,
                "telefone": c.telefone,
            }
            for c in Cliente.objects.filter(
                Q(nome__icontains=q) | Q(documento__icontains=q) | Q(telefone__icontains=q)
            )[:5]
        ]

    return JsonResponse(
        {
            "ordens": ordens_res,
            "veiculos": veiculos_res,
            "clientes": clientes_res,
        }
    )


@_api_auth_required
@require_GET
def api_dashboard(request):
    visiveis = ordens_visiveis(request.user)
    recentes = [_serialize_ordem_resumo(os) for os in selectors.resumo_ordens(visiveis)[:8]]
    abertas = visiveis.exclude(status__in=(*selectors.ENCERRADAS, Status.CANCELADA))
    indicadores = [
        {
            "key": "veiculos_oficina",
            "rotulo": "Veículos na oficina",
            "valor": abertas.order_by().values("veiculo").distinct().count(),
            "tipo": "numero",
            "icone": "car-front",
        },
        {
            "key": "ordens_abertas",
            "rotulo": "Ordens abertas",
            "valor": abertas.count(),
            "tipo": "numero",
            "icone": "clipboard-list",
        },
        {
            "key": "aguardando",
            "rotulo": "Aguardando aprovação",
            "valor": abertas.filter(status=Status.AGUARDANDO).count(),
            "tipo": "numero",
            "icone": "clock",
        },
        {
            "key": "em_execucao",
            "rotulo": "Em execução",
            "valor": abertas.filter(status=Status.EXECUCAO).count(),
            "tipo": "numero",
            "icone": "wrench",
        },
        {
            "key": "concluidas",
            "rotulo": "Ordens concluídas",
            "valor": visiveis.filter(status__in=selectors.ENCERRADAS).count(),
            "tipo": "numero",
            "icone": "circle-check",
        },
    ]

    alertas = []
    faturadas = []
    if request.user.has_perm(ESTOQUE):
        baixo = selectors.estoque_baixo().select_related("categoria")
        indicadores.append(
            {
                "key": "estoque_baixo",
                "rotulo": "Peças abaixo do mínimo",
                "valor": baixo.count(),
                "tipo": "numero",
                "icone": "package",
            }
        )
        alertas = [
            {
                "id": p.pk,
                "sku": p.sku,
                "nome": p.nome,
                "categoria": p.categoria.nome,
                "quantidade": p.quantidade,
                "estoque_minimo": p.estoque_minimo,
            }
            for p in baixo[:8]
        ]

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
                {
                    "key": "faturamento_mensal",
                    "rotulo": "Faturamento mensal",
                    "valor": str(resumo["faturamento"]),
                    "valor_formatado": dinheiro(resumo["faturamento"]),
                    "tipo": "moeda",
                    "icone": "receipt",
                },
                {
                    "key": "pagamentos_pendentes",
                    "rotulo": "Pagamentos pendentes",
                    "valor": str(pendente),
                    "valor_formatado": dinheiro(pendente),
                    "tipo": "moeda",
                    "icone": "wallet",
                },
                {
                    "key": "ticket_medio_mensal",
                    "rotulo": "Ticket médio mensal",
                    "valor": str(resumo["ticket"]),
                    "valor_formatado": dinheiro(resumo["ticket"]),
                    "tipo": "moeda",
                    "icone": "chart-no-axes-column",
                },
            ]
        )

    atividades = [
        {
            "id": ev.pk,
            "ordem_id": ev.ordem_id,
            "ordem_numero": str(ev.ordem),
            "descricao": ev.descricao,
            "usuario": ev.usuario.username,
            "criado_em": ev.criado_em.isoformat(),
        }
        for ev in HistoricoOrdemServico.objects.filter(ordem__in=visiveis).select_related(
            "usuario", "ordem"
        )[:8]
    ]

    return JsonResponse(
        {
            "indicadores": indicadores,
            "recentes": recentes,
            "alertas": alertas,
            "atividades": atividades,
            "graficos": selectors.grafico(visiveis.only("status"), faturadas),
        }
    )


def _exigir_ordens(usuario):
    if not usuario.has_perm(ATENDER):
        exigir(usuario, EXECUTAR)


@_api_auth_required
@require_http_methods(["GET", "POST"])
def api_ordens(request):
    if request.method == "GET":
        _exigir_ordens(request.user)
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
                busca_placa = Q(veiculo__placa__icontains=q.replace("-", "")) | Q(
                    cliente__nome__icontains=q
                )
                identificador = q.upper().removeprefix("OS").strip().removeprefix("#")
                if identificador.isascii() and identificador.isdigit() and len(identificador) <= 18:
                    busca_placa |= Q(pk=int(identificador))
                consulta = consulta.filter(busca_placa)

        page_size = min(int(request.GET.get("page_size", 50) or 50), 200)
        page = Paginator(consulta, page_size).get_page(request.GET.get("page"))
        items = [_serialize_ordem_resumo(os) for os in page]
        return JsonResponse(
            {
                "results": items,
                "pagination": {
                    "page": page.number,
                    "num_pages": page.paginator.num_pages,
                    "total": page.paginator.count,
                    "has_next": page.has_next(),
                    "has_previous": page.has_previous(),
                },
                "statuses": [{"value": v, "label": lbl} for v, lbl in Status.choices],
            }
        )

    # POST: abrir nova ordem
    exigir(request.user, ATENDER)
    body = _json_body(request)
    data = {
        "chave": body.get("chave") or str(uuid4()),
        "veiculo": body.get("veiculo"),
        "mecanico": body.get("mecanico") or "",
        "quilometragem": body.get("quilometragem"),
        "previsao_entrega": body.get("previsao_entrega") or "",
        "reclamacao": body.get("reclamacao") or "",
        "observacoes": body.get("observacoes") or "",
    }
    form = forms.NovaOrdemForm(data)
    if not form.is_valid():
        return JsonResponse(_form_errors(form), status=400)
    try:
        os = services.abrir_ordem(request.user, **form.cleaned_data)
    except ValidationError as erro:
        return JsonResponse({"detail": " ".join(erro.messages), "errors": {}}, status=400)
    except IntegrityError:
        return JsonResponse(
            {"detail": "O registro já foi enviado. Abra um novo formulário.", "errors": {}},
            status=400,
        )
    os = get_object_or_404(selectors.resumo_ordens(ordens_visiveis(request.user)), pk=os.pk)
    return JsonResponse(_serialize_ordem_detalhe(request, os), status=201)


@_api_auth_required
@require_GET
def api_ordem_detalhe(request, pk):
    _exigir_ordens(request.user)
    os = get_object_or_404(selectors.resumo_ordens(ordens_visiveis(request.user)), pk=pk)
    return JsonResponse(_serialize_ordem_detalhe(request, os))


@_api_auth_required
@require_POST
def api_ordem_acao(request, pk, acao):
    _exigir_ordens(request.user)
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

    body = _json_body(request)

    if acao in ("atribuicao", "tecnico", "desconto"):
        prefix = acao
        prefixed_data = {f"{prefix}-{k}": v for k, v in body.items() if v is not None}
        form = FORMULARIOS[acao][1](prefixed_data, instance=os, prefix=prefix)
    elif acao in FORMULARIOS:
        prefix = acao
        prefixed_data = {f"{prefix}-{k}": v for k, v in body.items() if v is not None}
        if acao == "pagamento" and f"{prefix}-chave" not in prefixed_data:
            prefixed_data[f"{prefix}-chave"] = str(uuid4())
        form = FORMULARIOS[acao][1](prefixed_data, prefix=prefix)
    else:
        form = forms.RemoverItemForm(body) if acao.startswith("remover-") else None
        if acao == Status.APROVADA:
            form = forms.AprovarForm(body)
        elif acao == "realizar-servico":
            form = forms.ReferenciaItemForm(body)

    if form is not None and not form.is_valid():
        return JsonResponse(_form_errors(form), status=400)

    dados = form.cleaned_data if form is not None else {}
    if acao in ("servico", "peca", "desconto"):
        versao_form = forms.VersaoEdicaoForm({"versao_edicao": body.get("versao_edicao")})
        if not versao_form.is_valid():
            return JsonResponse(
                {"detail": "Recarregue a ordem e confirme a versão do orçamento.", "errors": {}},
                status=400,
            )
        dados.update(versao_form.cleaned_data)

    try:
        services.operar(visiveis, pk, request.user, acao, dados)
        motivo_cancelamento = (body.get("motivo") or "").strip()
        if acao == Status.CANCELADA and motivo_cancelamento:
            ordem_atualizada = OrdemServico.objects.get(pk=pk)
            services.registrar_evento(
                ordem_atualizada,
                request.user,
                f"Motivo do cancelamento: {motivo_cancelamento}"[:240],
            )
    except (ValidationError, IntegrityError) as erro:
        mensagem = (
            " ".join(erro.messages)
            if isinstance(erro, ValidationError)
            else "Operação em conflito. Recarregue a ordem."
        )
        return JsonResponse({"detail": mensagem, "errors": {}}, status=400)
    except visiveis.model.DoesNotExist as erro:
        raise Http404() from erro

    os_atualizada = get_object_or_404(selectors.resumo_ordens(visiveis), pk=pk)
    return JsonResponse(_serialize_ordem_detalhe(request, os_atualizada))


@_api_auth_required
@require_GET
def api_estoque(request):
    exigir(request.user, ESTOQUE)
    q = request.GET.get("q", "").strip()[:100]
    baixo = request.GET.get("baixo") == "1"
    pecas = Peca.objects.select_related("categoria")
    movimentos = MovimentacaoEstoque.objects.select_related("peca", "usuario", "item__ordem")
    if q:
        pecas = pecas.filter(Q(nome__icontains=q) | Q(sku__icontains=q))
        movimentos = movimentos.filter(peca__in=pecas)
    if baixo:
        pecas = pecas.filter(ativo=True, quantidade__lt=models_f("estoque_minimo"))

    page_size = min(int(request.GET.get("page_size", 50) or 50), 200)
    page = Paginator(pecas, page_size).get_page(request.GET.get("page"))
    return JsonResponse(
        {
            "pecas": [
                {
                    "id": p.pk,
                    "sku": p.sku,
                    "nome": p.nome,
                    "fabricante": p.fabricante,
                    "categoria": p.categoria.nome,
                    "categoria_id": p.categoria_id,
                    "quantidade": p.quantidade,
                    "estoque_minimo": p.estoque_minimo,
                    "preco_venda": str(p.preco_venda),
                    "preco_custo": str(p.preco_custo),
                    "ativo": p.ativo,
                    "critico": p.ativo and p.quantidade < p.estoque_minimo,
                }
                for p in page
            ],
            "movimentos": [
                {
                    "id": m.pk,
                    "peca_id": m.peca_id,
                    "peca_nome": m.peca.nome,
                    "peca_sku": m.peca.sku,
                    "tipo": m.tipo,
                    "tipo_label": m.get_tipo_display(),
                    "variacao": m.variacao,
                    "saldo_apos": m.saldo_apos,
                    "motivo": m.motivo,
                    "usuario": m.usuario.username,
                    "ordem_id": m.item.ordem_id if m.item else None,
                    "criado_em": m.criado_em.isoformat(),
                }
                for m in movimentos[:50]
            ],
            "alertas_count": selectors.estoque_baixo().count(),
            "pagination": {
                "page": page.number,
                "num_pages": page.paginator.num_pages,
                "total": page.paginator.count,
            },
        }
    )


def models_f(name):
    from django.db.models import F

    return F(name)


@_api_auth_required
@require_POST
def api_estoque_movimentar(request):
    exigir(request.user, ESTOQUE)
    body = _json_body(request)
    data = {
        "peca": body.get("peca"),
        "tipo": body.get("tipo"),
        "quantidade": body.get("quantidade"),
        "motivo": body.get("motivo") or "",
        "chave": body.get("chave") or str(uuid4()),
    }
    form = forms.EstoqueForm(data)
    if not form.is_valid():
        return JsonResponse(_form_errors(form), status=400)
    try:
        movimento = services.movimentar_manualmente(request.user, **form.cleaned_data)
    except ValidationError as erro:
        return JsonResponse({"detail": " ".join(erro.messages), "errors": {}}, status=400)
    except IntegrityError:
        return JsonResponse(
            {"detail": "Movimentação em conflito. Atualize a página e confira o saldo."},
            status=400,
        )
    return JsonResponse(
        {
            "id": movimento.pk,
            "peca_id": movimento.peca_id,
            "saldo_apos": movimento.saldo_apos,
            "variacao": movimento.variacao,
            "tipo": movimento.tipo,
        },
        status=201,
    )


@_api_auth_required
@require_GET
def api_financeiro(request):
    exigir(request.user, FINANCEIRO)
    filtro = forms.PeriodoForm(request.GET)
    if not filtro.is_valid():
        return JsonResponse(_form_errors(filtro), status=400)
    dados = filtro.cleaned_data
    todas = OrdemServico.objects.all()
    concluidas = selectors.resumo_ordens(todas.filter(status__in=selectors.ENCERRADAS))
    os_list = list(selectors.filtrar_periodo(concluidas, "concluido_em", dados))
    pagamentos = list(
        selectors.filtrar_periodo(selectors.pagamentos_de(todas), "recebido_em", dados)
    )
    resumo = selectors.indicadores_financeiros(os_list, pagamentos)
    return JsonResponse(
        {
            "indicadores": [
                {
                    "key": "faturamento",
                    "rotulo": "Faturamento",
                    "valor": str(resumo["faturamento"]),
                    "valor_formatado": dinheiro(resumo["faturamento"]),
                    "icone": "receipt",
                },
                {
                    "key": "recebido",
                    "rotulo": "Recebido",
                    "valor": str(resumo["recebidos"]),
                    "valor_formatado": dinheiro(resumo["recebidos"]),
                    "icone": "wallet",
                },
                {
                    "key": "pendente",
                    "rotulo": "A receber",
                    "valor": str(resumo["pendente"]),
                    "valor_formatado": dinheiro(resumo["pendente"]),
                    "icone": "hourglass",
                },
                {
                    "key": "ticket",
                    "rotulo": "Ticket médio",
                    "valor": str(resumo["ticket"]),
                    "valor_formatado": dinheiro(resumo["ticket"]),
                    "icone": "chart-no-axes-column",
                },
            ],
            "pagamentos": [
                {
                    "id": p.pk,
                    "ordem_id": p.ordem_id,
                    "ordem_numero": str(p.ordem),
                    "cliente": p.ordem.cliente.nome,
                    "forma": p.forma,
                    "forma_label": p.get_forma_display(),
                    "valor": str(p.valor),
                    "recebido_em": p.recebido_em.isoformat(),
                    "usuario": p.usuario.username,
                }
                for p in pagamentos
            ],
            "pendencias": [
                {
                    "ordem_id": linha["ordem"].pk,
                    "ordem_numero": str(linha["ordem"]),
                    "placa": linha["ordem"].veiculo.placa,
                    "cliente": linha["ordem"].cliente.nome,
                    "total": str(linha["ordem"].total),
                    "pago": str(linha["ordem"].pago),
                    "saldo": str(linha["saldo"]),
                }
                for linha in resumo["pendencias"]
            ],
            "graficos": selectors.grafico(os_list, os_list),
        }
    )


def _serialize_cadastro_item(modulo, obj):
    if modulo == "clientes":
        return {
            "id": obj.pk,
            "nome": obj.nome,
            "documento": obj.documento,
            "telefone": obj.telefone,
            "email": obj.email,
            "endereco": obj.endereco,
            "observacoes": obj.observacoes,
            "ativo": obj.ativo,
        }
    if modulo == "veiculos":
        return {
            "id": obj.pk,
            "proprietario": obj.proprietario_id,
            "proprietario_nome": obj.proprietario.nome,
            "placa": obj.placa,
            "marca": obj.marca,
            "modelo": obj.modelo,
            "quilometragem": obj.quilometragem,
            "ano_fabricacao": obj.ano_fabricacao,
            "ano_modelo": obj.ano_modelo,
            "cor": obj.cor,
            "motorizacao": obj.motorizacao,
            "combustivel": obj.combustivel,
            "chassi": obj.chassi,
            "observacoes": obj.observacoes,
        }
    if modulo == "funcionarios":
        return {
            "id": obj.pk,
            "nome": obj.nome,
            "cargo": obj.cargo,
            "especialidade": obj.especialidade,
            "telefone": obj.telefone,
            "usuario": obj.usuario_id,
            "usuario_username": obj.usuario.username if obj.usuario else None,
            "ativo": obj.ativo,
        }
    if modulo == "servicos":
        return {
            "id": obj.pk,
            "nome": obj.nome,
            "categoria": obj.categoria_id,
            "categoria_nome": obj.categoria.nome,
            "preco_base": str(obj.preco_base),
            "tempo_estimado": obj.tempo_estimado,
            "descricao": obj.descricao,
            "ativo": obj.ativo,
        }
    if modulo == "pecas":
        return {
            "id": obj.pk,
            "nome": obj.nome,
            "sku": obj.sku,
            "fabricante": obj.fabricante,
            "categoria": obj.categoria_id,
            "categoria_nome": obj.categoria.nome,
            "preco_venda": str(obj.preco_venda),
            "preco_custo": str(obj.preco_custo),
            "quantidade": obj.quantidade,
            "estoque_minimo": obj.estoque_minimo,
            "descricao": obj.descricao,
            "ativo": obj.ativo,
        }
    return {"id": obj.pk, "nome": obj.nome}


@_api_auth_required
@require_http_methods(["GET", "POST"])
def api_cadastros(request, modulo):
    titulo, formulario, _ = obter_modulo(request.user, modulo)
    modelo = formulario._meta.model

    if request.method == "GET":
        consulta = modelo.objects.all()
        if modulo == "veiculos":
            consulta = consulta.select_related("proprietario")
        elif modulo == "funcionarios":
            consulta = consulta.select_related("usuario")
        elif modulo in ("servicos", "pecas"):
            consulta = consulta.select_related("categoria")

        if request.GET.get("ativo") == "1" and hasattr(modelo, "ativo"):
            consulta = consulta.filter(ativo=True)

        q = request.GET.get("q", "").strip()[:100]
        if q:
            campos_busca = BUSCA.get(modulo, ("nome",))
            q_limpo = q.replace("-", "") if modulo == "veiculos" else q
            consulta = consulta.filter(
                Q(*[(f"{campo}__icontains", q_limpo) for campo in campos_busca], _connector=Q.OR)
            )

        consulta = consulta.order_by(*modelo._meta.ordering, "pk")
        if request.GET.get("all") == "1":
            return JsonResponse(
                {
                    "titulo": titulo,
                    "modulo": modulo,
                    "results": [_serialize_cadastro_item(modulo, obj) for obj in consulta[:500]],
                    "pode_editar": modulo != "funcionarios" or request.user.has_perm(EQUIPE),
                }
            )

        page_size = min(int(request.GET.get("page_size", 25) or 25), 200)
        page = Paginator(consulta, page_size).get_page(request.GET.get("page"))
        return JsonResponse(
            {
                "titulo": titulo,
                "modulo": modulo,
                "results": [_serialize_cadastro_item(modulo, obj) for obj in page],
                "pode_editar": modulo != "funcionarios" or request.user.has_perm(EQUIPE),
                "pagination": {
                    "page": page.number,
                    "num_pages": page.paginator.num_pages,
                    "total": page.paginator.count,
                },
            }
        )

    # POST: criar registro
    if modulo == "funcionarios":
        exigir(request.user, EQUIPE)
    body = _json_body(request)
    form = formulario(body)
    if not form.is_valid():
        return JsonResponse(_form_errors(form), status=400)
    try:
        objeto = form.save()
    except ValidationError as erro:
        return JsonResponse({"detail": " ".join(erro.messages), "errors": {}}, status=400)
    except IntegrityError:
        return JsonResponse(
            {"detail": "O registro conflita com dados que já foram cadastrados.", "errors": {}},
            status=400,
        )
    return JsonResponse(_serialize_cadastro_item(modulo, objeto), status=201)


@_api_auth_required
@require_http_methods(["GET", "PUT", "PATCH"])
def api_cadastro_detalhe(request, modulo, pk):
    _, formulario, _ = obter_modulo(request.user, modulo)
    modelo = formulario._meta.model
    objeto = get_object_or_404(modelo, pk=pk)

    if request.method in ("PUT", "PATCH"):
        if modulo == "funcionarios":
            exigir(request.user, EQUIPE)
        body = _json_body(request)
        data = dict(body)
        if modulo == "veiculos" and "initial_quilometragem" in body:
            data["initial-quilometragem"] = body["initial_quilometragem"]
        form = formulario(data, instance=objeto)
        if not form.is_valid():
            return JsonResponse(_form_errors(form), status=400)
        try:
            objeto = form.save()
        except ValidationError as erro:
            return JsonResponse({"detail": " ".join(erro.messages), "errors": {}}, status=400)
        except IntegrityError:
            return JsonResponse(
                {
                    "detail": "O registro conflita com dados que já foram cadastrados.",
                    "errors": {},
                },
                status=400,
            )
        return JsonResponse(_serialize_cadastro_item(modulo, objeto))

    # GET detalhe + relacionados
    data = _serialize_cadastro_item(modulo, objeto)
    relacionados = {}
    if modulo == "clientes":
        relacionados["veiculos"] = [
            {
                "id": v.pk,
                "placa": v.placa,
                "marca": v.marca,
                "modelo": v.modelo,
                "quilometragem": v.quilometragem,
            }
            for v in objeto.veiculos.all()
        ]
    ordem_campo = {"clientes": "cliente", "veiculos": "veiculo", "funcionarios": "mecanico"}.get(
        modulo
    )
    if ordem_campo:
        historico = list(
            selectors.resumo_ordens(ordens_visiveis(request.user).filter(**{ordem_campo: objeto}))
        )
        relacionados["ordens"] = [_serialize_ordem_resumo(os) for os in historico]
        if modulo in ("clientes", "veiculos"):
            concluido = [os for os in historico if os.status in selectors.ENCERRADAS]
            relacionados["financeiro"] = {
                "total_concluido": str(sum(os.total for os in concluido)),
                "total_recebido": str(sum(os.pago for os in concluido)),
                "saldo_pendente": str(sum(os.saldo for os in concluido)),
            }

    data["relacionados"] = relacionados
    data["pode_editar"] = modulo != "funcionarios" or request.user.has_perm(EQUIPE)
    return JsonResponse(data)
