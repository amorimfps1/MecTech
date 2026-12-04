from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction

from apps.cadastros.models import Funcionario, Peca, Servico, Veiculo

from .descontos import ZERO
from .models import (
    HistoricoOrdemServico,
    ItemPeca,
    ItemServico,
    MovimentacaoEstoque,
    OrdemServico,
    Pagamento,
    Status,
)

Tipo = MovimentacaoEstoque.Tipo


def registrar_evento(ordem, usuario, descricao):
    HistoricoOrdemServico.objects.create(ordem=ordem, usuario=usuario, descricao=descricao)


@transaction.atomic
def abrir_ordem(usuario, chave, veiculo, **dados):
    veiculo = Veiculo.objects.select_for_update().select_related("proprietario").get(pk=veiculo.pk)
    existente = OrdemServico.objects.filter(chave=chave, veiculo=veiculo).first()
    if existente:
        if (existente.quilometragem, existente.reclamacao) != (
            dados["quilometragem"],
            dados["reclamacao"],
        ) or not existente.eventos.filter(usuario=usuario, descricao="Ordem aberta").exists():
            raise ValidationError("Esta referência pertence a uma abertura já registrada.")
        return existente
    if OrdemServico.objects.filter(chave=chave).exists():
        raise ValidationError("Use um novo formulário para abrir a ordem.")
    if not veiculo.proprietario.ativo:
        raise ValidationError("O proprietário precisa estar ativo.")
    if dados["quilometragem"] < veiculo.quilometragem:
        raise ValidationError("A quilometragem deve ser igual ou superior à registrada no veículo.")
    ordem = OrdemServico(chave=chave, veiculo=veiculo, cliente=veiculo.proprietario, **dados)
    ordem.full_clean()
    ordem.save()
    Veiculo.objects.filter(pk=veiculo.pk).update(quilometragem=ordem.quilometragem)
    registrar_evento(ordem, usuario, "Ordem aberta")
    return ordem


def movimentar(peca, variacao, usuario, tipo, motivo, item=None, chave=None):
    if not variacao:
        raise ValidationError("Informe uma movimentação que altere o saldo.")
    saldo = peca.quantidade + variacao
    if saldo < 0:
        raise ValidationError(
            f"Estoque insuficiente para {peca.nome}. Disponível: {peca.quantidade}."
        )
    Peca.objects.filter(pk=peca.pk).update(quantidade=saldo)
    peca.quantidade = saldo
    return MovimentacaoEstoque.objects.create(
        peca=peca,
        usuario=usuario,
        tipo=tipo,
        variacao=variacao,
        saldo_apos=saldo,
        motivo=motivo,
        item=item,
        chave=chave,
    )


@transaction.atomic
def movimentar_manualmente(usuario, peca, tipo, quantidade, motivo, chave):
    peca = Peca.objects.select_for_update().get(pk=peca.pk)
    anterior = MovimentacaoEstoque.objects.filter(chave=chave).first()
    if anterior:
        quantidade_anterior = (
            anterior.saldo_apos if anterior.tipo == Tipo.AJUSTE else abs(anterior.variacao)
        )
        if (
            anterior.usuario_id,
            anterior.peca_id,
            anterior.tipo,
            quantidade_anterior,
            anterior.motivo,
        ) != (usuario.pk, peca.pk, tipo, quantidade, motivo):
            raise ValidationError("Esta movimentação já foi registrada.")
        return anterior
    if quantidade < 0 or tipo not in (Tipo.AJUSTE, Tipo.ENTRADA, Tipo.SAIDA):
        raise ValidationError("Quantidade ou tipo inválido.")
    variacao = {
        Tipo.AJUSTE: quantidade - peca.quantidade,
        Tipo.ENTRADA: quantidade,
        Tipo.SAIDA: -quantidade,
    }[tipo]
    return movimentar(peca, variacao, usuario, tipo, motivo, chave=chave)


def aplicar_transicao(ordem, usuario, destino, dados):
    origem = ordem.status
    if destino == Status.APROVADA and dados.get("versao") != ordem.versao:
        raise ValidationError("O orçamento foi atualizado. Confira os valores antes de aprovar.")
    ordem.transicionar(destino)
    if destino == Status.EXECUCAO:
        if not Funcionario.objects.filter(pk=ordem.mecanico_id, ativo=True).exists():
            raise ValidationError("Atribua um mecânico ativo para iniciar a execução.")
        for item in ordem.itens_peca.order_by("peca_id", "pk"):
            peca = Peca.objects.select_for_update().get(pk=item.peca_id)
            movimentar(peca, -item.quantidade, usuario, Tipo.CONSUMO, str(ordem), item=item)
    if destino == Status.CANCELADA and origem == Status.EXECUCAO:
        for movimento in MovimentacaoEstoque.objects.filter(
            item__ordem=ordem, tipo=Tipo.CONSUMO
        ).order_by("peca_id", "pk"):
            peca = Peca.objects.select_for_update().get(pk=movimento.peca_id)
            movimentar(
                peca, -movimento.variacao, usuario, Tipo.ESTORNO, str(ordem), item=movimento.item
            )
    etapa = ordem.get_status_display()
    if origem == Status.AGUARDANDO and destino == Status.DIAGNOSTICO:
        return "Orçamento rejeitado. Retornou ao diagnóstico."
    if origem == Status.APROVADA and destino == Status.DIAGNOSTICO:
        return "Aprovação invalidada para revisão do orçamento."
    return f"Etapa atualizada para {etapa} · versão {ordem.versao}"


def adicionar_item(ordem, acao, dados):
    ordem.exigir_orcamento_editavel()
    catalogo = dados["catalogo"]
    try:
        if acao == "servico":
            registro = Servico.objects.get(pk=catalogo.pk, ativo=True)
            modelo, vinculo, preco = ItemServico, {"servico": registro}, registro.preco_base
        else:
            registro = Peca.objects.get(pk=catalogo.pk, ativo=True)
            modelo, vinculo, preco = ItemPeca, {"peca": registro}, registro.preco_venda
    except (Servico.DoesNotExist, Peca.DoesNotExist) as erro:
        raise ValidationError("O item selecionado está inativo ou indisponível.") from erro
    item = modelo(
        ordem=ordem,
        nome=registro.nome,
        quantidade=dados["quantidade"],
        preco_unitario=dados.get("preco_unitario")
        if dados.get("preco_unitario") is not None
        else preco,
        **vinculo,
    )
    item.full_clean()
    item.save()
    ordem.revisar_orcamento()
    return f"Item incluído · {item.nome}"


def registrar_pagamento(ordem, usuario, valor, forma, chave):
    anterior = Pagamento.objects.filter(chave=chave).first()
    if anterior:
        if (anterior.ordem_id, anterior.usuario_id, anterior.valor, anterior.forma) != (
            ordem.pk,
            usuario.pk,
            valor,
            forma,
        ):
            raise ValidationError("A referência deste pagamento já foi utilizada.")
        return None
    if ordem.status not in (Status.CONCLUIDA, Status.ENTREGUE):
        raise ValidationError("O pagamento é registrado após a conclusão da ordem.")
    if not ZERO < valor <= ordem.saldo:
        raise ValidationError("Informe um valor positivo dentro do saldo pendente.")
    pagamento = Pagamento(ordem=ordem, usuario=usuario, valor=valor, forma=forma, chave=chave)
    pagamento.full_clean()
    pagamento.save()
    return f"Pagamento recebido · R$ {valor}"


@transaction.atomic
def operar(ordens, pk, usuario, acao, dados):
    ordem = ordens.select_for_update().get(pk=pk)
    versao_edicao = dados.get("versao_edicao")
    if versao_edicao is not None and versao_edicao != ordem.versao:
        raise ValidationError("O orçamento foi atualizado. Recarregue antes de continuar.")
    if not usuario.has_perm("operacao.atender"):
        if not usuario.has_perm("operacao.executar"):
            raise PermissionDenied()
        atribuida = Funcionario.objects.filter(
            pk=ordem.mecanico_id, usuario=usuario, ativo=True
        ).exists()
        if not atribuida or (
            acao != "tecnico"
            and acao
            not in (Status.DIAGNOSTICO, Status.EXECUCAO, Status.CONCLUIDA, "realizar-servico")
        ):
            raise PermissionDenied()
        if acao == Status.DIAGNOSTICO and ordem.status != Status.ABERTA:
            raise PermissionDenied()
    if acao in Status.values:
        descricao = aplicar_transicao(ordem, usuario, acao, dados)
    elif acao in ("servico", "peca"):
        descricao = adicionar_item(ordem, acao, dados)
    elif acao == "realizar-servico":
        if ordem.status != Status.EXECUCAO:
            raise ValidationError("Registre serviços realizados durante a execução da ordem.")
        item = ordem.itens_servico.filter(pk=dados["item_id"]).first()
        if not item:
            raise ValidationError("O serviço não pertence a esta ordem.")
        if item.registrar_realizacao(usuario):
            item.save(update_fields=["realizado_em", "realizado_por"])
            descricao = f"Serviço realizado · {item.nome}"[:240]
        else:
            descricao = None
    elif acao in ("remover-servico", "remover-peca"):
        ordem.exigir_orcamento_editavel()
        itens = ordem.itens_servico if acao == "remover-servico" else ordem.itens_peca
        if not itens.filter(pk=dados["item_id"]).delete()[0]:
            raise ValidationError("O item já foi removido ou não pertence a esta ordem.")
        ordem.revisar_orcamento()
        descricao = "Item removido do orçamento"
    elif acao == "desconto":
        ordem.tipo_desconto, ordem.valor_desconto = dados["tipo_desconto"], dados["valor_desconto"]
        ordem.revisar_orcamento()
        descricao = "Desconto revisado"
    elif acao in ("tecnico", "atribuicao"):
        if ordem.status in (Status.CONCLUIDA, Status.ENTREGUE, Status.CANCELADA):
            raise ValidationError("A ordem já foi encerrada.")
        if acao == "atribuicao":
            mecanico = dados["mecanico"]
            if mecanico is None and ordem.status == Status.EXECUCAO:
                raise ValidationError("A execução exige um mecânico responsável.")
            if mecanico and not Funcionario.objects.filter(pk=mecanico.pk, ativo=True).exists():
                raise ValidationError("Atribua um mecânico ativo.")
        for campo, valor in dados.items():
            setattr(ordem, campo, valor)
        descricao = (
            "Ficha técnica atualizada" if acao == "tecnico" else "Responsável e entrega atualizados"
        )
    elif acao == "pagamento":
        descricao = registrar_pagamento(ordem, usuario, **dados)
    else:
        raise ValidationError("Operação desconhecida.")
    if descricao:
        ordem.save()
        registrar_evento(ordem, usuario, descricao)
    return ordem
