# SisPorto

Sistema de gestão da **Porto Soluções Corporativas** (versão no ar: veja `VERSAO` em `app/__init__.py`
e o rodapé do menu; histórico em [CHANGELOG.md](CHANGELOG.md)).

Endereço oficial: **https://sistema.portosolucoes.com.br** (Firebase Hosting → Cloud Run `sisporto`,
projeto `porto-sisporto-2610`, região São Paulo).

## O que o sistema faz

| Equipe Porto | Portal do cliente |
|---|---|
| Chamados com SLA em horário útil, conversa, nota interna, respostas prontas, e-mails em cópia | Abrir chamado (portal ou e-mail), acompanhar, responder, e-mails em cópia, avaliar |
| Cronômetro e lançamento de horas; aprovação, apontamentos, saldos e fechamento de período | Painel do mês: contratos, horas aprovadas e pendentes, histórico |
| Clientes, contratos (5 modalidades, itens, vigência e parcelas), usuários e acessos por rotina | Relatório de horas (Excel/PDF) |
| Horas extras aprovadas pelo cliente, avisos de saldo (80%/100%) | Aprovar ou recusar horas extras |
| Base de conhecimento, e-mails não processados, agenda Google | Ajuda (artigos públicos) |
| Relatórios (apontamentos, SLA, chamados, produtividade, contratos, satisfação, pré-faturamento, vencimentos, rentabilidade) com Excel, CSV, PDF e impressão | |
| Dashboard gerencial, consultas SQL somente leitura, dicionário de dados | |

Segurança: senhas com hash, verificação em 2 etapas, proteção CSRF, cookies seguros, limite de tentativas,
cada cliente só vê os próprios dados, auditoria no banco.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `app/` | Aplicação Flask (rotas, telas, regras) |
| `db/` | Banco PostgreSQL 16: migrações `NNN_nome.sql`, regras de SLA, visões |
| `tests/` | Testes de ponta a ponta (96) com PostgreSQL de verdade |
| `infra/gcp/` | Publicação, travas de custo (`orcamento.conf`), domínio, login Google |
| `infra/gmail/` | Apps Script do suporte@ (e-mails, agenda, Drive) |
| `docs/` | Dicionário de dados em PDF |
| `tools/` | Empacotamento das entregas (`empacotar.sh`) |

## Publicar / atualizar

Ver [infra/COMO-ATUALIZAR.md](infra/COMO-ATUALIZAR.md). Resumo: subir só o zip `sisporto-vX.Y.Z.zip` na
raiz do repositório; o GitHub Actions confere, testa e publica. Mudanças só em `*.md` e `docs/` não
publicam nada.

**Orçamento:** toda publicação confere as travas de custo (`infra/gcp/orcamento.conf`: teto R$ 400,
corte automático R$ 500). Avisos de custo vão para contato@portosolucoes.com.br.

## Rodar localmente

```bash
pip install -r requirements.txt
export DATABASE_URL="host=/tmp user=postgres dbname=sisporto" SECRET_KEY=dev COOKIE_SEGURO=0
flask --app app banco-criar
flask --app app demo            # opcional: dados de exemplo (senha demo-sisporto-2026)
flask --app app run
TEST_DATABASE_ADMIN="host=/tmp user=postgres dbname=postgres" python -m unittest -v tests.test_app
```

## Comandos de manutenção

- `flask --app app banco-criar` – cria tabelas e dados iniciais numa base vazia
- `flask --app app definir-senha EMAIL` – gera senha temporária
- `flask --app app demo` – dados de exemplo (só teste)
