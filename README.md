# MecTech — Sistema de Gestão de Oficinas Mecânicas

Projeto acadêmico de Programação Orientada a Objetos em Engenharia de Software. O sistema acompanha o veículo da recepção até a entrega e registra orçamento, consumo de peças e recebimentos.

## Executar no Windows

Com Python 3.11 ou superior, a partir da pasta do projeto, rode no PowerShell:

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed_demo
.\.venv\Scripts\python.exe manage.py changepassword demo.admin
.\.venv\Scripts\python.exe manage.py runserver
```

Abra [MecTech](http://127.0.0.1:8000) e entre como `demo.admin` com a senha definida. Em Linux ou macOS, use `python3 -m venv .venv` e substitua o executável nos demais comandos por `.venv/bin/python`.

O comando `seed_demo` cria clientes, ordens, serviços, peças, estoque e pagamentos fictícios. As contas `demo.recepcao` e `demo.mecanico` podem ser habilitadas com `changepassword`. A variável opcional `MECTECH_DEMO_PASSWORD` configura senha para contas criadas naquela execução. Use `createsuperuser` para uma conta que consiga administrar as contas e grupos na tela Configurações.

Você pode executar `seed_demo` novamente em uma base já carregada. A carga acrescenta 16 ordens de apresentação e preserva os registros existentes. Em uma base nova, são 23 ordens ao todo, com histórico nos seis meses até o mês da primeira carga. Para mostrar atendimentos recorrentes, pesquise pela placa `DMO1A21`. Use `DMO3C43` para apresentar um orçamento em aprovação, `DMO5E65` para mostrar um pagamento parcial e `DMO6F76` para localizar um cancelamento com estorno.

## Apresentar

1. Abra o painel para conferir ordens, faturamento, reposição e eventos recentes.
2. Abra **Ordens de serviço** e alterne entre tabela e Kanban.
3. Abra o orçamento aguardando decisão, imprima a versão e registre a aprovação manual.
4. Inicie a execução para consumir as peças. Confira os eventos no inventário.
5. Confirme a realização de cada item de serviço. Conclua a ordem, registre um pagamento parcial e confira o saldo no financeiro.
6. Entre como mecânico e confira o conjunto de ordens atribuídas.

## Comandos de verificação

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe manage.py test
.\.venv\Scripts\ruff.exe check .
.\.venv\Scripts\ruff.exe format --check .
.\.venv\Scripts\python.exe -m coverage run manage.py test
.\.venv\Scripts\python.exe -m coverage report
```

O SQLite local fica em `db.sqlite3`. Use `MECTECH_DB` para selecionar outro arquivo. O `manage.py` assume desenvolvimento local. Para servir por WSGI ou ASGI, configure explicitamente `DJANGO_DEBUG=0`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, HTTPS e a entrega dos estáticos gerados por `collectstatic`. A carga fictícia exige modo de desenvolvimento.

## Documentação

- [Relatório](docs/relatorio.md), [guia de POO](docs/poo.md) e [roteiro de defesa](docs/defesa_oral.md)
- [Arquitetura](docs/arquitetura.md), [UML](docs/diagrama_classes.md), [modelo relacional](docs/modelo_relacional.md) e [regras da oficina](docs/regras_negocio.md)
- [Requisitos](docs/requisitos.md), [plano e critérios acadêmicos](docs/plano_implementacao.md), [testes](docs/testes.md) e [uso do ECC](docs/ecc_usage.md)
