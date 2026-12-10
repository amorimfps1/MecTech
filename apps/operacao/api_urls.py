from django.urls import path

from . import api

urlpatterns = [
    path("auth/csrf/", api.csrf_token, name="api_csrf"),
    path("auth/me/", api.me, name="api_me"),
    path("auth/login/", api.api_login, name="api_login"),
    path("auth/logout/", api.api_logout, name="api_logout"),
    path("busca/", api.api_busca_global, name="api_busca"),
    path("dashboard/", api.api_dashboard, name="api_dashboard"),
    path("ordens/", api.api_ordens, name="api_ordens"),
    path("ordens/<int:pk>/", api.api_ordem_detalhe, name="api_ordem_detalhe"),
    path("ordens/<int:pk>/acoes/<slug:acao>/", api.api_ordem_acao, name="api_ordem_acao"),
    path("estoque/", api.api_estoque, name="api_estoque"),
    path("estoque/movimentar/", api.api_estoque_movimentar, name="api_estoque_movimentar"),
    path("financeiro/", api.api_financeiro, name="api_financeiro"),
    path("cadastros/<slug:modulo>/", api.api_cadastros, name="api_cadastros"),
    path(
        "cadastros/<slug:modulo>/<int:pk>/", api.api_cadastro_detalhe, name="api_cadastro_detalhe"
    ),
]
