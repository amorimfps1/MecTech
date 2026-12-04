# PROMPT MESTRE — MECTECH

## 1. Contexto e objetivo

Atue como um engenheiro de software sênior, arquiteto de sistemas, especialista em Python, Django, Programação Orientada a Objetos (POO), banco de dados e UX/UI.

Desenvolva o **MecTech**, um sistema web integrado de gestão de oficinas mecânicas, destinado ao gerenciamento operacional, administrativo, financeiro e de manutenção automotiva de pequenas e médias oficinas.

O sistema será apresentado como Projeto Computacional da disciplina de Programação Orientada a Objetos do curso de Engenharia de Software.

O projeto deve possuir qualidade profissional, arquitetura organizada, interface moderna, persistência de dados e aplicação explícita dos conceitos de orientação a objetos.

Não desenvolva apenas um CRUD genérico. Desenvolva uma aplicação funcional, com regras de negócio reais, relacionamentos entre entidades e processos operacionais integrados.

---

## 2. Uso obrigatório das skills e agentes do ECC

Antes de iniciar qualquer implementação:

- Identifique e analise todas as skills, agentes, comandos, regras e configurações disponíveis no ECC.
- Inspecione os arquivos `AGENTS.md` e demais arquivos de instruções existentes no ambiente e no repositório.
- Identifique quais skills são aplicáveis a cada etapa do desenvolvimento.
- Utilize os agentes especializados do ECC para executar, revisar e validar as respectivas etapas do projeto.
- Utilize as capacidades de delegação e execução paralela disponíveis no ambiente quando aplicável.
- Respeite os padrões de desenvolvimento estabelecidos pelo ECC.
- Não ignore as instruções das skills em favor de implementações genéricas.
- Não invente agentes ou skills que não estejam disponíveis no ambiente.

Utilize prioritariamente as capacidades do ECC relacionadas a:

- Planejamento e decomposição de tarefas.
- Arquitetura de software.
- Desenvolvimento Python.
- Desenvolvimento Django.
- Modelagem de banco de dados.
- Desenvolvimento frontend.
- Design de interfaces.
- Test-Driven Development (TDD).
- Revisão de código.
- Segurança de aplicações.
- Refatoração.
- Documentação técnica.
- Validação e verificação de implementações.

Caso os nomes das skills e agentes sejam diferentes, identifique os equivalentes disponíveis.

Caso alguma capacidade não esteja disponível, registre a limitação e prossiga utilizando os recursos existentes.

Ao final de cada etapa, registre quais skills e agentes foram efetivamente utilizados, suas respectivas responsabilidades e os resultados obtidos.

O ECC deve participar de todo o ciclo de desenvolvimento, não apenas da revisão final.

---

## 3. Critérios acadêmicos obrigatórios

O projeto deverá atender integralmente aos seguintes critérios de avaliação:

1. Repositório organizado e atualizado.
2. Código-fonte funcional e organizado.
3. Diagrama de classes atualizado e consistente com a implementação.
4. Relatório acadêmico contendo:
   - Título.
   - Descrição.
   - Justificativa.
   - Funcionalidades.
   - Temas abordados.
   - Tecnologias utilizadas.
   - Bibliotecas utilizadas.
   - Repositório.
   - Distribuição das tarefas.
5. Interface gráfica funcional.
6. Persistência de dados.
7. Preparação para defesa oral.

A prioridade acadêmica é demonstrar domínio de Programação Orientada a Objetos, e não apenas conhecimento de frameworks.

Toda decisão arquitetural relevante deverá considerar a capacidade dos integrantes de compreender e explicar o código durante a defesa oral.

---

## 4. Stack tecnológica obrigatória

### Backend

- Python.
- Django.
- Django ORM.
- Django Forms.
- Django Authentication.
- Django TestCase.

### Banco de dados

- SQLite como banco de dados inicial.
- Migrations nativas do Django.
- Modelagem relacional.
- Integridade referencial.
- Constraints e índices quando necessários.
- Possibilidade de migração futura para PostgreSQL.

### Frontend

- HTML5.
- CSS3.
- JavaScript.
- Django Template Language.
- Chart.js para gráficos.
- Lucide Icons ou biblioteca equivalente de ícones.

### Ferramentas

- Git.
- GitHub.
- Mermaid ou PlantUML.
- Ambiente virtual Python.
- Ruff para análise estática e formatação, caso compatível com as configurações do ECC.

Utilize versões estáveis e compatíveis das dependências.

Não utilize React, Next.js, Vue, Angular, Django REST Framework ou microserviços.

Priorize a arquitetura monolítica modular com renderização server-side utilizando Django Templates.

Evite dependências desnecessárias e complexidade arquitetural excessiva.

---

## 5. Arquitetura do sistema

Adote uma arquitetura monolítica modular baseada no padrão MVT (Model-View-Template) do Django, complementada por camadas de serviços e consultas quando necessário.

Responsabilidades:

- **Models:** entidades, atributos, relacionamentos, invariantes e comportamentos do domínio.
- **Views:** controle de requisições, respostas, permissões e navegação.
- **Templates:** apresentação visual.
- **Forms:** entrada e validação de dados.
- **Services:** processos de negócio que envolvem múltiplas entidades e transações.
- **Selectors:** consultas complexas e recuperação de informações, quando justificável.
- **Tests:** validação automatizada das funcionalidades e regras de negócio.

Evite:

- Views excessivamente grandes.
- Models sem comportamento quando existem regras de domínio pertinentes.
- Regras de negócio nos templates.
- Duplicação de código.
- Acoplamento excessivo.
- Abstrações desnecessárias.
- Uso indiscriminado de signals.
- Implementação de Repository Pattern redundante sobre o Django ORM.

Aplique os princípios SOLID, DRY, KISS e YAGNI de maneira pragmática.

---

## 6. Módulos funcionais

### 6.1. Dashboard

Desenvolva um painel operacional contendo:

- Veículos em manutenção.
- Ordens de serviço abertas.
- Ordens aguardando aprovação.
- Ordens em execução.
- Ordens concluídas.
- Faturamento mensal.
- Pagamentos pendentes.
- Ticket médio.
- Peças com estoque abaixo do mínimo.
- Gráfico de faturamento.
- Distribuição das ordens por status.
- Atividades recentes.
- Atalhos para as principais operações.

Todos os indicadores devem utilizar dados reais do banco de dados.

Não utilize dados estáticos para simular funcionalidades implementadas.

### 6.2. Gestão de clientes

Permita:

- Cadastro de clientes.
- Edição de informações.
- Consulta e pesquisa.
- Inativação de registros.
- Cadastro de CPF ou CNPJ.
- Telefone.
- E-mail.
- Endereço.
- Observações.
- Visualização dos veículos vinculados.
- Histórico de atendimentos.
- Histórico financeiro.

Implemente validação dos documentos, quando informados, e prevenção de duplicidades.

### 6.3. Gestão de veículos

Permita cadastrar:

- Proprietário.
- Placa.
- Marca.
- Modelo.
- Ano de fabricação.
- Ano do modelo.
- Cor.
- Motorização.
- Tipo de combustível.
- Quilometragem.
- Chassi, quando informado.
- Observações.

Disponibilize:

- Histórico completo de manutenções.
- Ordens de serviço associadas.
- Evolução da quilometragem.
- Serviços realizados.
- Peças substituídas.
- Gastos acumulados com manutenção.

A placa deve ser única e normalizada, aceitando formatos brasileiros válidos.

### 6.4. Gestão de funcionários

Permita:

- Cadastro de funcionários.
- Cadastro de mecânicos.
- Definição de cargo.
- Especialidade.
- Telefone.
- Status ativo ou inativo.
- Vinculação a uma conta de acesso, quando necessário.
- Atribuição de ordens de serviço.
- Histórico de serviços realizados.

### 6.5. Catálogo de serviços

Permita cadastrar serviços como:

- Troca de óleo.
- Alinhamento.
- Balanceamento.
- Revisão preventiva.
- Manutenção corretiva.
- Troca de pastilhas de freio.
- Manutenção de suspensão.
- Diagnóstico eletrônico.
- Troca de correia dentada.
- Serviços elétricos.

Cada serviço deverá possuir:

- Nome.
- Descrição.
- Categoria.
- Preço base.
- Tempo estimado de execução.
- Status ativo ou inativo.

Alterações no preço do catálogo não devem modificar valores de ordens de serviço anteriores.

### 6.6. Ordens de serviço

Este será o módulo central do MecTech.

Cada ordem de serviço deverá conter:

- Identificador único.
- Cliente responsável.
- Veículo.
- Mecânico responsável.
- Data de abertura.
- Previsão de entrega.
- Quilometragem de entrada.
- Reclamação do cliente.
- Diagnóstico técnico.
- Observações.
- Serviços incluídos.
- Peças utilizadas.
- Valor da mão de obra.
- Valor das peças.
- Desconto.
- Valor total.
- Status.
- Histórico de alterações.

Implemente o seguinte fluxo:

ABERTA → EM_DIAGNOSTICO → AGUARDANDO_APROVACAO → APROVADA → EM_EXECUCAO → CONCLUIDA → ENTREGUE.

Inclua também o status CANCELADA.

As transições devem ser controladas por regras de negócio explícitas.

Não permita alterações arbitrárias de status.

Implemente:

- Abertura de ordem de serviço.
- Elaboração de orçamento.
- Inclusão e remoção de itens.
- Aprovação manual do orçamento.
- Atribuição de mecânico.
- Execução dos serviços.
- Finalização.
- Cancelamento.
- Entrega do veículo.
- Histórico de eventos.
- Filtros por status, cliente, veículo, mecânico e período.
- Visualização em tabela.
- Visualização Kanban.

### 6.7. Orçamentos

O orçamento deverá estar integrado à ordem de serviço, evitando duplicação desnecessária de entidades.

Funcionalidades:

- Inclusão de serviços.
- Inclusão de peças.
- Definição de quantidades.
- Valores unitários.
- Cálculo de subtotais.
- Aplicação de descontos.
- Cálculo automático do total.
- Aprovação ou rejeição.
- Visualização para impressão.

Armazene os preços praticados nos itens da ordem de serviço, preservando o histórico mesmo após alterações no catálogo.

Uma versão aprovada não poderá ter seu valor alterado silenciosamente. Qualquer revisão deverá invalidar a aprovação anterior e exigir nova aprovação.

### 6.8. Controle de estoque

Permita cadastrar:

- Nome da peça.
- Código SKU.
- Fabricante.
- Categoria.
- Descrição.
- Preço de custo.
- Preço de venda.
- Quantidade disponível.
- Estoque mínimo.
- Status.

Implemente:

- Entrada de estoque.
- Saída de estoque.
- Ajuste de inventário.
- Histórico de movimentações.
- Controle de estoque mínimo.
- Alertas de reposição.
- Baixa de peças vinculadas às ordens de serviço.
- Estorno de movimentações quando aplicável.

Regras obrigatórias:

- Não permitir estoque negativo.
- Não permitir quantidades inválidas.
- Registrar todas as movimentações.
- Identificar o usuário responsável.
- Impedir baixa duplicada.
- Utilizar transações atômicas em operações que alteram estoque e ordens de serviço.
- Implementar uma estratégia consistente de consumo de peças durante a execução da ordem.
- Não excluir movimentações históricas para corrigir erros; utilizar movimentações de ajuste ou estorno.

### 6.9. Financeiro

Implemente um controle financeiro simplificado, sem transformar o sistema em uma aplicação contábil completa.

Funcionalidades:

- Registro de pagamentos.
- Pagamento parcial.
- Pagamento integral.
- Controle de saldo pendente.
- Histórico financeiro.
- Descontos.
- Faturamento por período.
- Ticket médio.
- Relatório de receitas recebidas.
- Relatório de valores a receber.

Formas de pagamento:

- PIX.
- Dinheiro.
- Cartão de crédito.
- Cartão de débito.

Utilize `Decimal` e `DecimalField` para valores monetários.

Nunca utilize `float` para cálculos financeiros.

Diferencie corretamente valores orçados, serviços concluídos, valores a receber e pagamentos efetivamente recebidos.

Não integre gateways reais de pagamento.

### 6.10. Autenticação e autorização

Utilize o sistema nativo de autenticação do Django.

Implemente os seguintes perfis:

**Administrador**

- Acesso integral.
- Gerenciamento de usuários.
- Gestão financeira.
- Gestão de estoque.
- Configurações.

**Atendente**

- Cadastro de clientes.
- Cadastro de veículos.
- Abertura de ordens.
- Elaboração de orçamentos.
- Registro de pagamentos.

**Mecânico**

- Visualização das ordens atribuídas.
- Registro de diagnósticos.
- Atualização das etapas autorizadas.
- Registro de serviços realizados.

Utilize grupos e permissões do Django sempre que possível.

As permissões devem ser verificadas no backend, não apenas escondendo elementos na interface.

---

## 7. Programação Orientada a Objetos

Este é o requisito acadêmico mais importante.

Implemente explicitamente os conceitos abaixo em situações reais do sistema.

### 7.1. Classes e objetos

Modele entidades do mundo real utilizando classes com atributos e métodos.

Exemplos:

- Pessoa.
- Cliente.
- Funcionario.
- Veiculo.
- OrdemServico.
- Servico.
- Peca.
- ItemServico.
- ItemPeca.
- Pagamento.
- MovimentacaoEstoque.

### 7.2. Abstração

Utilize classes abstratas para representar características e comportamentos comuns.

Considere uma classe abstrata `Pessoa`, derivada de `models.Model`, compartilhando atributos entre clientes e funcionários.

Utilize `abc.ABC` e `abstractmethod` para definir contratos de comportamento quando necessário.

Não confunda modelos abstratos do Django com classes abstratas comportamentais do Python.

### 7.3. Herança

Demonstre herança através de entidades especializadas.

Exemplo:

- Pessoa → Cliente.
- Pessoa → Funcionario.
- PoliticaDesconto → PoliticaSemDesconto.
- PoliticaDesconto → PoliticaDescontoPercentual.
- PoliticaDesconto → PoliticaDescontoFixo.

Evite hierarquias artificiais criadas exclusivamente para cumprir requisitos acadêmicos.

### 7.4. Encapsulamento

Proteja as regras de negócio e as alterações de estado por meio de métodos próprios.

Exemplos:

- `ordem.aprovar()`
- `ordem.iniciar_execucao()`
- `ordem.concluir()`
- `ordem.cancelar()`
- `ordem.calcular_total()`
- `ordem.registrar_entrega()`
- `peca.validar_disponibilidade()`

Centralize comportamentos relevantes no domínio.

As views e formulários não devem contornar os métodos responsáveis pelas regras de negócio.

### 7.5. Polimorfismo

Implemente diferentes comportamentos através de uma interface ou contrato comum.

Utilize preferencialmente o padrão Strategy para políticas de desconto.

Exemplo:

- PoliticaSemDesconto.
- PoliticaDescontoPercentual.
- PoliticaDescontoFixo.

Todas devem implementar o mesmo método de cálculo, permitindo que a ordem de serviço utilize a estratégia sem conhecer sua implementação concreta.

As estratégias devem possuir aplicação real na interface e nas regras de negócio.

### 7.6. Associação, agregação e composição

Demonstre os relacionamentos entre entidades:

- Cliente associado a veículos.
- Veículo associado a ordens de serviço.
- Mecânico associado a ordens de serviço.
- Ordem de serviço composta por itens de serviço.
- Ordem de serviço composta por itens de peças.
- Itens associados ao catálogo de serviços e peças.

Represente corretamente cardinalidades e dependências no diagrama UML.

### 7.7. Persistência de objetos

Utilize Django ORM para demonstrar:

- Criação de objetos.
- Recuperação de objetos.
- Atualização de objetos.
- Exclusão ou inativação.
- Relacionamentos.
- Consultas.
- Agregações.
- Transações.
- Mapeamento objeto-relacional.
- Migrações.

Não utilize SQL manual quando o Django ORM atender adequadamente à necessidade.

### 7.8. Documentação acadêmica de POO

Crie o arquivo `docs/poo.md` contendo:

- Conceito aplicado.
- Explicação teórica.
- Classe utilizada.
- Método relacionado.
- Caminho do arquivo.
- Trecho de código.
- Justificativa da implementação.
- Exemplo de utilização no sistema.
- Teste automatizado correspondente, quando aplicável.

Este documento deverá servir como material de estudo para a defesa oral.

---

## 8. Modelagem do banco de dados

Considere inicialmente as seguintes entidades:

- Pessoa (abstrata).
- Cliente.
- Funcionario.
- Veiculo.
- CategoriaServico.
- Servico.
- CategoriaPeca.
- Peca.
- OrdemServico.
- ItemServico.
- ItemPeca.
- HistoricoOrdemServico.
- MovimentacaoEstoque.
- Pagamento.

Utilize o sistema de usuários e permissões do Django.

Revise a modelagem antes de implementar.

Defina corretamente:

- Chaves primárias.
- Chaves estrangeiras.
- Cardinalidades.
- Restrições de unicidade.
- Campos obrigatórios.
- Índices.
- Constraints.
- Estratégias de exclusão.
- Campos de auditoria.
- Datas de criação e atualização.

Utilize `PROTECT` quando a exclusão comprometer registros históricos.

Utilize `CASCADE` somente quando o ciclo de vida da entidade dependente justificar a exclusão conjunta.

Não permita a perda do histórico operacional por exclusões indevidas.

---

## 9. Design e experiência do usuário

Utilize as skills de frontend, UX/UI e design disponíveis no ECC.

Crie uma identidade visual própria para o MecTech, inspirada em softwares profissionais de gestão automotiva e sistemas administrativos modernos.

### Direção visual

- Visual moderno, técnico e profissional.
- Azul-marinho ou grafite como cor principal.
- Laranja industrial como cor de destaque.
- Fundos neutros.
- Tipografia legível.
- Hierarquia visual bem definida.
- Ícones consistentes.
- Espaçamentos padronizados.
- Animações discretas.
- Contraste adequado.

### Estrutura de navegação

Menu lateral:

- Visão geral.
- Operações.
  - Ordens de serviço.
  - Orçamentos.
- Cadastros.
  - Clientes.
  - Veículos.
  - Funcionários.
  - Serviços.
- Estoque.
- Financeiro.
- Configurações.

Inclua:

- Sidebar recolhível.
- Breadcrumbs.
- Cabeçalho contextual.
- Pesquisa e filtros.
- Perfil do usuário.
- Navegação responsiva.

### Requisitos de interface

Não transforme todas as páginas em conjuntos monótonos de cards.

Cada interface deve possuir uma estrutura adequada à sua finalidade.

Exemplos:

- Dashboard: indicadores e gráficos.
- Clientes: tabela com filtros e página de detalhes.
- Veículos: ficha técnica e timeline de manutenção.
- Ordens de serviço: tabela, Kanban e área operacional detalhada.
- Estoque: tabela de inventário e movimentações.
- Financeiro: indicadores, gráficos e lançamentos.
- Orçamento: interface de inclusão de itens e resumo financeiro.

Utilize componentes reutilizáveis e design tokens para garantir consistência.

Implemente estados de:

- Carregamento, quando aplicável.
- Erro.
- Sucesso.
- Ausência de registros.
- Validação.
- Confirmação de ações destrutivas.

### Usabilidade

Siga as 10 heurísticas de Jakob Nielsen:

1. Visibilidade do estado do sistema.
2. Correspondência entre o sistema e o mundo real.
3. Controle e liberdade do usuário.
4. Consistência e padrões.
5. Prevenção de erros.
6. Reconhecimento em vez de memorização.
7. Flexibilidade e eficiência de uso.
8. Estética e design minimalista.
9. Identificação e recuperação de erros.
10. Ajuda e documentação.

Garanta responsividade em desktop, tablet e celular.

A interface deve ser própria. O Django Admin poderá ser utilizado como ferramenta administrativa complementar, mas não como interface principal do projeto.

---

## 10. Estrutura do repositório

Utilize como referência a seguinte estrutura:

```text
mectech/
├── config/
│   ├── settings.py
│   ├── urls.py
│   ├── asgi.py
│   └── wsgi.py
│
├── apps/
│   ├── core/
│   ├── usuarios/
│   ├── clientes/
│   ├── veiculos/
│   ├── funcionarios/
│   ├── catalogo/
│   ├── ordens_servico/
│   ├── estoque/
│   ├── financeiro/
│   └── dashboard/
│
├── templates/
│   ├── base.html
│   ├── components/
│   ├── includes/
│   └── registration/
│
├── static/
│   ├── css/
│   ├── js/
│   ├── icons/
│   └── images/
│
├── docs/
│   ├── requisitos.md
│   ├── arquitetura.md
│   ├── regras_negocio.md
│   ├── diagrama_classes.md
│   ├── diagrama_classes.mmd
│   ├── modelo_relacional.md
│   ├── poo.md
│   ├── relatorio.md
│   ├── distribuicao_tarefas.md
│   ├── defesa_oral.md
│   ├── testes.md
│   ├── plano_implementacao.md
│   └── ecc_usage.md
│
├── manage.py
├── requirements.txt
├── pyproject.toml
├── .env.example
├── .gitignore
├── AGENTS.md
└── README.md
```

Cada aplicação Django deverá possuir os arquivos e diretórios adequados às suas responsabilidades, como:

- `models.py`
- `views.py`
- `forms.py`
- `services.py`
- `selectors.py`
- `urls.py`
- `admin.py`
- `migrations/`
- `tests/`
- `templates/`

Não crie arquivos vazios ou camadas desnecessárias apenas para cumprir a estrutura sugerida.

Caso já existam arquivos de configuração e instruções do ECC, preserve-os e integre o projeto a eles.

---

## 11. Segurança

Utilize os agentes e skills de segurança do ECC para revisar a aplicação.

Implemente:

- Proteção CSRF.
- Validação server-side.
- Autenticação.
- Autorização por perfil.
- Proteção contra XSS.
- Prevenção de SQL Injection através do ORM.
- Controle de acesso aos objetos.
- Proteção contra IDOR.
- Variáveis de ambiente.
- Configuração segura de sessões.
- Separação entre ambiente de desenvolvimento e produção.
- Tratamento adequado de erros.
- Proteção contra alterações indevidas de valores financeiros.
- Proteção contra envio duplicado de operações críticas.

Não armazene credenciais ou informações sensíveis no GitHub.

Utilize apenas dados fictícios no ambiente de demonstração.

---

## 12. Testes automatizados

Utilize as skills e agentes de TDD, testes e revisão de código do ECC.

Implemente testes unitários e de integração.

Priorize testes para:

- Cadastro de clientes.
- Normalização e validação de placas.
- Cadastro de veículos.
- Abertura de ordens de serviço.
- Transições válidas de status.
- Bloqueio de transições inválidas.
- Cálculo de subtotais.
- Cálculo de descontos.
- Estratégias polimórficas.
- Cálculo do total.
- Preservação de preços históricos.
- Aprovação de orçamentos.
- Baixa de estoque.
- Prevenção de estoque negativo.
- Prevenção de movimentações duplicadas.
- Cancelamento de ordens.
- Registro de pagamentos.
- Pagamentos parciais.
- Permissões de usuários.
- Persistência dos dados.
- Acesso às principais interfaces.

Implemente testes antes ou durante o desenvolvimento das regras críticas.

Não considere uma funcionalidade concluída apenas porque sua interface está funcionando.

Execute a suíte completa de testes ao final de cada fase relevante.

Busque cobertura de pelo menos 80% nas regras críticas de negócio, sem criar testes artificiais apenas para aumentar a métrica.

---

## 13. Dados de demonstração

Crie um management command do Django:

```bash
python manage.py seed_demo
```

O comando deverá cadastrar dados fictícios e realistas:

- Clientes.
- Veículos.
- Mecânicos.
- Serviços.
- Peças.
- Ordens de serviço em diferentes estágios.
- Movimentações de estoque.
- Pagamentos.

O comando deve ser idempotente, evitando duplicação de registros quando executado novamente.

Disponibilize um cenário completo de demonstração para a apresentação acadêmica.

Documente a criação e utilização dos usuários de demonstração, sem incluir senhas reais ou credenciais de produção.

---

## 14. Documentação acadêmica

### Diagrama de classes

Crie um diagrama UML utilizando Mermaid ou PlantUML contendo:

- Classes.
- Atributos.
- Métodos.
- Tipos relevantes.
- Visibilidade conceitual.
- Herança.
- Abstração.
- Associação.
- Agregação.
- Composição.
- Multiplicidade.
- Interfaces e contratos comportamentais.
- Estratégias polimórficas.

O diagrama deverá representar o código efetivamente implementado, e não apenas a modelagem inicialmente planejada.

Atualize-o sempre que a implementação modificar a arquitetura das classes.

### Relatório

Crie o relatório acadêmico em `docs/relatorio.md` com a seguinte estrutura:

1. Título.
2. Identificação dos integrantes.
3. Introdução.
4. Descrição do projeto.
5. Justificativa.
6. Objetivos.
7. Funcionalidades.
8. Temas de POO abordados.
9. Arquitetura do sistema.
10. Diagrama de classes.
11. Persistência de dados.
12. Tecnologias utilizadas.
13. Bibliotecas utilizadas.
14. Testes realizados.
15. Repositório.
16. Distribuição das tarefas.
17. Conclusão.
18. Referências.

Não invente nomes de integrantes, contribuições, links ou resultados de testes.

Utilize campos identificados como pendentes quando alguma informação ainda não estiver disponível.

### Defesa oral

Crie o arquivo `docs/defesa_oral.md` contendo:

- Roteiro de apresentação.
- Sequência recomendada de demonstração.
- Explicação da arquitetura.
- Explicação do diagrama de classes.
- Demonstração dos quatro pilares de POO.
- Explicação do Django ORM.
- Demonstração da persistência.
- Principais decisões técnicas.
- Possíveis perguntas da professora.
- Respostas fundamentadas.
- Caminhos dos arquivos que deverão ser apresentados.
- Trechos de código importantes.

A defesa oral deverá demonstrar que os integrantes compreendem a implementação e suas respectivas responsabilidades.

---

## 15. Plano de implementação

Divida o desenvolvimento nas seguintes fases:

### Fase 0 — Análise do ambiente

- Inspecionar o repositório.
- Identificar as skills e agentes do ECC.
- Ler todas as instruções aplicáveis.
- Identificar dependências.
- Definir estratégias de desenvolvimento.
- Registrar as decisões iniciais.

### Fase 1 — Planejamento e arquitetura

- Levantar requisitos.
- Definir regras de negócio.
- Modelar entidades.
- Elaborar diagrama de classes preliminar.
- Elaborar modelo relacional.
- Definir arquitetura.
- Criar plano de implementação.

### Fase 2 — Fundação

- Configurar Django.
- Configurar SQLite.
- Configurar aplicações.
- Configurar templates.
- Configurar arquivos estáticos.
- Configurar autenticação.
- Criar design system.
- Configurar ferramentas de qualidade.

### Fase 3 — Domínio e cadastros

- Implementar clientes.
- Implementar veículos.
- Implementar funcionários.
- Implementar catálogo de serviços.
- Implementar catálogo de peças.
- Implementar migrations.
- Implementar testes.

### Fase 4 — Operação principal

- Implementar ordens de serviço.
- Implementar orçamentos.
- Implementar regras de transição.
- Implementar cálculo financeiro.
- Implementar conceitos de POO.
- Implementar histórico operacional.
- Implementar testes.

### Fase 5 — Estoque e financeiro

- Implementar movimentações.
- Implementar controle de disponibilidade.
- Implementar baixa e estorno.
- Implementar pagamentos.
- Implementar controle de saldo.
- Validar consistência transacional.

### Fase 6 — Interfaces

- Implementar todas as interfaces previstas.
- Integrar formulários.
- Implementar tabelas e filtros.
- Implementar páginas de detalhes.
- Implementar Kanban.
- Implementar dashboard.
- Validar responsividade e acessibilidade.

As interfaces básicas de cada módulo devem ser desenvolvidas junto às fases anteriores. Esta fase consolida e aprimora a experiência visual.

### Fase 7 — Qualidade e segurança

- Executar testes.
- Realizar revisão de código.
- Realizar auditoria de segurança.
- Identificar problemas de performance.
- Refatorar código.
- Corrigir inconsistências.
- Verificar permissões.
- Revisar consultas ao banco de dados.

### Fase 8 — Documentação e entrega

- Atualizar o diagrama de classes.
- Atualizar a documentação.
- Finalizar o relatório acadêmico.
- Criar roteiro de defesa oral.
- Criar dados demonstrativos.
- Validar instalação em ambiente limpo.
- Revisar todos os critérios de avaliação.

Utilize os agentes especializados e skills correspondentes do ECC em cada fase.

---

## 16. Estratégia de versionamento

Utilize commits pequenos, organizados e semanticamente claros.

Adote Conventional Commits:

- `feat:`
- `fix:`
- `refactor:`
- `docs:`
- `test:`
- `style:`
- `chore:`

Não concentre toda a implementação em um único commit.

Preserve alterações existentes realizadas pelo usuário.

Não execute comandos destrutivos no Git.

Não realize push remoto sem autorização.

Não atribua contribuições fictícias aos integrantes.

---

## 17. Critérios de aceitação

O projeto somente poderá ser considerado concluído quando:

- Todas as funcionalidades essenciais estiverem operacionais.
- As interfaces estiverem integradas ao backend.
- Os dados persistirem após reiniciar o servidor.
- As migrations puderem ser executadas em um banco vazio.
- As regras de negócio estiverem implementadas e testadas.
- Os quatro pilares da POO estiverem demonstrados explicitamente.
- O diagrama de classes corresponder ao código.
- As permissões forem respeitadas.
- O estoque não puder ficar negativo.
- Os cálculos financeiros estiverem consistentes.
- O histórico operacional estiver preservado.
- O dashboard utilizar dados reais.
- As interfaces forem responsivas.
- Não existirem botões fictícios ou funcionalidades simuladas.
- O README permitir a instalação por outra pessoa.
- Os critérios acadêmicos estiverem documentados.
- Os testes críticos estiverem passando.
- A revisão de código e segurança tiver sido realizada.

Valide, sempre que aplicável:

```bash
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py migrate
python manage.py test
python manage.py seed_demo
```

Execute também as ferramentas de lint, formatação e cobertura configuradas no projeto.

Não declare testes aprovados sem executá-los.

---

## 18. Restrições de escopo

O MecTech é um projeto acadêmico com potencial de evolução profissional.

Não implemente nesta primeira versão:

- Microserviços.
- Multi-tenancy.
- Integrações bancárias reais.
- Emissão de notas fiscais.
- Integrações fiscais.
- Aplicativos móveis nativos.
- Inteligência artificial.
- Integrações externas desnecessárias.
- Infraestrutura complexa.
- Funcionalidades que não contribuam para os critérios acadêmicos.

Priorize uma aplicação completa, compreensível, consistente e fácil de defender.

---

## 19. Instruções finais de execução

Inicie imediatamente pela análise do ambiente, das instruções do repositório e das skills e agentes do ECC.

Antes de implementar, produza:

1. Diagnóstico inicial do ambiente.
2. Inventário das skills e agentes disponíveis.
3. Matriz de utilização do ECC por fase.
4. Documento de requisitos.
5. Modelagem preliminar.
6. Diagrama de classes preliminar.
7. Arquitetura proposta.
8. Plano de implementação.
9. Estratégia de testes.
10. Checklist dos critérios acadêmicos.

Salve esses documentos no repositório.

Após o planejamento, prossiga com a implementação de forma incremental, sem interromper o desenvolvimento para solicitar aprovação de decisões técnicas rotineiras.

Solicite esclarecimentos somente quando existir um impedimento real ou uma decisão irreversível que não possa ser tomada com segurança.

Não entregue apenas explicações, exemplos de código ou sugestões. Crie e modifique efetivamente os arquivos necessários no repositório.

Utilize os agentes do ECC para planejamento, implementação, revisão e validação cruzada.

Ao final, apresente:

- Resumo das funcionalidades implementadas.
- Arquitetura definitiva.
- Skills e agentes efetivamente utilizados.
- Testes executados e resultados.
- Cobertura de testes, quando medida.
- Problemas encontrados.
- Correções realizadas.
- Limitações existentes.
- Instruções de instalação.
- Instruções para demonstração.
- Checklist final dos critérios acadêmicos.

O resultado esperado é um sistema funcional, organizado, visualmente moderno, seguro, testável, documentado e adequado à apresentação acadêmica da disciplina de Programação Orientada a Objetos.

**Nome oficial do projeto: MecTech — Sistema de Gestão de Oficinas Mecânicas.**
