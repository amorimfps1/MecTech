from django.contrib import admin
from django.contrib.auth import views as auth
from django.urls import include, path

from apps.operacao import views

urlpatterns = [
    path("api/", include("apps.operacao.api_urls")),
    path("configuracoes/", admin.site.urls),
    path("entrar/", auth.LoginView.as_view(redirect_authenticated_user=True), name="login"),
    path("sair/", auth.LogoutView.as_view(), name="logout"),
    path("", views.dashboard, name="dashboard"),
    path("cadastros/<slug:modulo>/", views.listagem, name="listagem"),
    path("cadastros/<slug:modulo>/novo/", views.editar, name="criar"),
    path("cadastros/<slug:modulo>/<int:pk>/", views.detalhe, name="detalhe"),
    path("cadastros/<slug:modulo>/<int:pk>/editar/", views.editar, name="editar"),
    path("ordens/", views.ordens, name="ordens"),
    path("ordens/nova/", views.nova_ordem, name="nova_ordem"),
    path("ordens/<int:pk>/", views.ordem, name="ordem"),
    path("ordens/<int:pk>/imprimir/", views.imprimir, name="imprimir"),
    path("ordens/<int:pk>/acoes/<slug:acao>/", views.acao_ordem, name="acao_ordem"),
    path("estoque/", views.estoque, name="estoque"),
    path("financeiro/", views.financeiro, name="financeiro"),
]

admin.site.site_header = "MecTech · Configurações"
admin.site.site_title = "MecTech"
