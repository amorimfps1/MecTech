# Uso do ECC no MecTech

A pasta começou com `prompt.md`, sem Git ou instruções locais. A instalação ECC 2.2.3 contém 328 entradas em `skills`, 72 em `agents`, 99 em `commands`, 23 em `rules`, 8 em `hooks` e 6 em `.codex`. O inventário da sessão e os perfis locais orientaram a seleção abaixo. Os perfis foram aplicados por subagentes do Codex. A pasta inicial tinha Git no PATH e apenas atalhos Windows de Python. O Python 3.13 foi instalado pelo WinGet e as dependências ficaram em `.venv`.

| Fases | Skills e perfis usados | Entrega ou verificação |
| --- | --- | --- |
| 0–1 | `blueprint` | Diagnóstico, requisitos, modelo inicial, plano e checklist por etapa |
| 2–3 | `django-patterns`, `django-tdd`; perfil `django-reviewer` | Modelos, formulários, integridade dos cadastros e testes |
| 4–5 | `django-patterns`, `django-tdd`; perfil `tdd-guide` | Fluxos, estoque, financeiro e testes Django TestCase de integração |
| 6 | `frontend-design-direction`; subagente de frontend | Sistema visual, templates, menu responsivo, Kanban e gráficos |
| 7 | `django-security`, `django-verification`; perfis `security-reviewer` e `architect` | Revisão cruzada de acesso por objeto, aprovação obsoleta, reenvios, registro de serviços, migrações e testes |
| 8 | `git-workflow`, `source-command-update-docs`; perfil `doc-updater` | Histórico Git local, documentação acadêmica, guia de POO, UML e defesa |

O prompt exigiu Django TestCase e renderização server-side. As recomendações de ferramentas nas skills foram adaptadas a essa base. [Resultados da verificação](testes.md)
