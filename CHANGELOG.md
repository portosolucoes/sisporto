# SisPorto – histórico de versões

Toda versão informa o **orçamento**: custo mensal estimado, teto (R$ 400) e corte automático (R$ 500),
conforme `infra/gcp/orcamento.conf`. Avisos de custo e travas vão sempre para contato@portosolucoes.com.br.

## 1.9.1 — 30/11/2026 (relatório de vencimentos de contratos)
- **Orçamento:** custo estimado R$ 90/mês · teto R$ 400 · corte automático R$ 500 · impacto desta versão: nenhum.
- Novo relatório **Vencimentos de contratos** (Relatórios; exige "relatórios financeiros"): parcelas por período e cliente, com situação (vencida / vence em até 7 dias / a vencer), parcela n/total, valor e observação; cartões com totais e tabela "Total por cliente". Sem data final, mostra até o fim do próximo mês.
- Exportação em Excel (.xlsx), CSV e PDF, e botão Imprimir (sem o menu lateral). CSV e Imprimir passam a existir em todos os relatórios da lista.

## 1.9.0 — 30/11/2026 (ajustes de atendimento, contratos e painel do cliente)
- **Orçamento:** custo estimado R$ 90/mês · teto R$ 400 · corte automático R$ 500 · impacto desta versão: nenhum (só código e uma tabela pequena).
- **Login:** o campo agora se chama "Usuário ou e-mail".
- **Menu:** Cadastros logo abaixo de Atendimento.
- **Cliente:** link "Ver na listagem de usuários" no quadro de usuários do cliente.
- **Chamado:**
  - ao lançar horas, o sistema sugere o status "Em atendimento" (dá para escolher outro ou manter);
  - lançamento continua bloqueado em chamado sem responsável (mensagem na tela e no servidor);
  - campo Duração trata horas: 2 = 2h, 1,5 = 1h30, 130 = 1h30, 45m = 45 min; ao sair do campo vira h:mm;
  - anexo aparece dentro da mensagem na conversa (não só na lista do topo).
- **E-mails:** o texto da mensagem vai no corpo do e-mail, com nome e link dos anexos; abertura leva a descrição; resolvido leva a mensagem da equipe; resposta do cliente no portal agora avisa o responsável (com cópia para os e-mails em cópia).
- **Contrato:**
  - "Vigência (meses)" → preenche a "Validade" (início + vigência); preencher a validade recalcula a vigência;
  - "Fim / validade" passa a se chamar "Validade"; início sugerido = hoje; validade não pode ser antes do início;
  - "Dia de vencimento" virou a grade **Vencimentos financeiros (parcelas)**, com "Gerar parcelas" (série mensal) e totalizador.
- **Painel do cliente (portal):** filtro por mês; um quadro único **Contratos** (franquia do mensal fixo mesmo sem franquia cadastrada — usa as horas liberadas; saldo dos pacotes/projetos); **Horas aprovadas** por tipo de serviço com total; **Horas pendentes** por contrato com total; barras em % do total (antes a maior barra ficava sempre cheia).
- **Pré-faturamento:** lista também banco de horas e projetos (horas aprovadas no mês) e soma as parcelas que vencem no mês.
- **Relatório de apontamentos:** botão Imprimir (sai só o relatório, sem o menu lateral), exportação CSV além de Excel/PDF, barras em % do total e total por quadro.
- Banco: migração `033_contrato_vencimentos.sql` (coluna `contratos.vigencia_meses` e tabela `contrato_vencimentos`). O antigo `dia_vencimento` fica guardado, sem uso na tela.

## 1.8.1 — 29/11/2026 (e-mails em cópia no chamado)
- **Orçamento:** custo estimado R$ 90/mês · teto R$ 400 · corte automático R$ 500 · impacto desta versão: nenhum.
- Novo campo **E-mails em cópia** no chamado (até 10, separados por ponto e vírgula; vírgula também é aceita). Cada e-mail é conferido antes de salvar.
- Portal: o cliente informa as cópias ao abrir o chamado e pode alterá-las depois na tela do chamado (enquanto não estiver fechado).
- Equipe: campo na abertura interna e na caixa **Atualizar**; aparece em Detalhes.
- Os e-mails do chamado (abertura, respostas da equipe, resolvido) vão também para quem está em cópia. Quem está em cópia pode responder por e-mail, mesmo com domínio diferente do cliente.
- Banco: migração `032_emails_copia.sql` (coluna `chamados.emails_copia` e `emails_saida.cc`).
- **Ação manual após publicar:** atualizar o Apps Script do suporte@ com o novo `infra/gmail/sisporto-email.gs` (envio com cópia). Sem isso, as cópias não são enviadas.

## 1.8.0 — 26/10/2026 (nova identidade visual)
- **Orçamento:** custo estimado R$ 90/mês · teto R$ 400 · corte automático R$ 500 · impacto desta versão: nenhum (só aparência).
- Nova marca do SisPorto (identidade "Porto Soluções · produto"): símbolo com onda e pixels turquesa, nome SISPORTO e selo "by Porto Soluções".
- Cores: azul-marinho #021E45 (menu e entrada), azul #0A2F66 (textos), turquesa #22C0B2 (botões e destaques), fundo #F2F8F8; selos de status nas cores do modelo; barra de saldo em degradê azul→turquesa.
- Tipografia: Exo 2 nos títulos e Inter nos textos (Inter incluída no próprio sistema).
- Tela de entrada escura, menu lateral com ícones desenhados (sem emoji), ícone da aba (favicon) e ícone de atalho no celular.
- Logo padrão dos PDFs trocado pela nova marca. Se houver logo enviado em Configurações → Logo da empresa, ele continua valendo nos PDFs ("Voltar ao logo padrão" usa a nova marca).

## 1.7.1 — 26/10/2026 (domínio próprio + novo orçamento)
- **Orçamento:** custo estimado R$ 90/mês · **teto R$ 400** (avisos em R$ 200, 320, 360 e 400) · **corte automático R$ 500** · impacto desta versão: + R$ 0 a 5/mês (Firebase Hosting na frente do sistema; grátis até 10 GB e 360 MB/dia de tráfego).
- Endereço oficial **https://sistema.portosolucoes.com.br** (Firebase Hosting → Cloud Run). O endereço run.app continua funcionando.
- Script `infra/gcp/configurar-dominio.sh` (liga o domínio, mostra os registros DNS do Registro.br, confere e conclui).
- Links de e-mails e login Google passam a usar o domínio oficial (variável URL_PUBLICA).
- Segurança: páginas marcadas como "não guardar em cache" (o CDN nunca guarda telas de usuários); limite de tentativas usa o IP real atrás do Firebase.
- Cookie de login renomeado para `__session` (exigência do Firebase): **todos precisam entrar de novo uma vez** após a atualização.

## 1.7.0 — 24/10/2026 (Ajustes 02 + limpeza)
- **Orçamento:** custo estimado R$ 85/mês · teto R$ 200 · corte automático R$ 400 · impacto desta versão: **reduz** o crescimento do banco (anexos antigos e históricos saem sozinhos).
- Cliente: dados do cliente no topo; contratos e usuários abaixo. **Valores (R$) dos contratos só para quem tem acesso a Contratos** — técnicos veem apenas as horas.
- Chamado: **status, prioridade e responsável editáveis por toda a equipe**; trocar o **contrato** continua exigindo a permissão "Alterar o contrato vinculado aos chamados".
- Limpeza automática diária: anexos com mais de 90 dias já copiados ao Drive saem do banco (equipe abre pelo Drive; cliente é orientado a pedir cópia); e-mails enviados > 6 meses, consultas > 1 ano, auditoria > 2 anos.
- Limite de tentativas: login (8 erros por usuário ou 20 por origem em 15 min) e "esqueci minha senha" (10 por hora por origem).
- Travas: alerta de "sistema fora do ar" corrigido; script para logo se o Cloud Shell estiver sem login.

## 1.6.2 — 24/10/2026 (travas de custo v2)
- **Orçamento:** custo estimado R$ 85/mês · teto R$ 200 · corte automático R$ 400 · impacto desta versão: nenhum.
- Travas v2: teto R$ 200 com avisos, corte automático em R$ 400, alertas de disco e de sistema fora do ar, limpeza de versões antigas, cotas de VM/GPU zeradas, chaves de contas de serviço proibidas.
- Toda publicação confere as travas: sem a trava de corte, com valor diferente do aprovado ou com o sistema bloqueado por custo, a publicação não acontece.

## 1.6.1 — 24/10/2026
- Correção da publicação da 1.6.0 (pacote incompleto no servidor).
- **Conferência do pacote**: MANIFESTO.sha256 com a impressão digital de cada arquivo; a publicação para se algum arquivo não bater.
- **Verificação de rotas e telas no build**: se faltar algum módulo, a imagem não é gerada e a versão anterior continua no ar.
- **Publicação automática pelo GitHub Actions**: testes com PostgreSQL de verdade + publicação no Cloud Run a cada atualização; entrega por um único zip.

## 1.6.0 — 24/10/2026
- **Tickets por responsável**: quem não é administrador vê os chamados sem responsável e os atribuídos a si; os de outros recursos ficam ocultos (lista, painel, tela, anexos, cronômetro).
- **Avisos de saldo (80% e 100%)** por e-mail ao cliente (e-mail financeiro + usuários marcados "Avisos de saldo") e ao gestor da conta, e no Google Chat. Um aviso por nível e período.
- **Horas extras aprovadas pelo cliente**: a equipe solicita (tela Horas extras ou de dentro do chamado quando o saldo está acabando); o cliente aprova ou recusa no portal; aprovadas somam ao saldo na hora (no mensal fixo, só no mês). E-mails para os dois lados.
- **Respostas prontas** no chamado, com {cliente}, {solicitante}, {numero}, {titulo} e {recurso}.
- **Base de conhecimento**: artigos internos ou públicos, busca, "ajudou?", artigos relacionados no chamado, **Ajuda** no portal e sugestões automáticas enquanto o cliente digita o assunto do chamado.
- **Fechamento de período**: o administrador fecha um período de horas já aprovado; o banco passa a recusar inclusão, alteração ou exclusão de lançamentos nesse intervalo até a reabertura.
- Número da versão no rodapé do menu.

## 1.5.0 — 24/10/2026 (Ajustes 001)
- Contrato com itens (vários tipos de serviço), validações (vigência, vencimento 1–31, reajuste 1–12) e sugestões (valor mensal, horas liberadas). Mensal fixo com saldo por mês.
- Chamado: cronômetro acima dos detalhes, detalhes acompanham a caixa Atualizar, Atualizar acima da Agenda, permissão para alterar contrato/responsável/status/prioridade, bloqueio sem contrato com saldo.
- Cronômetros concorrentes no mesmo saldo, aviso a 10 minutos e parada no fim do saldo.
- E-mail ao recurso e ao aprovador na aprovação/rejeição de horas.
- Filtros e exportação Excel/PDF em Minhas horas, Aprovação, Apontamentos e Saldos.

## 1.4.0 — 24/10/2026
- Menu em pastas, contratos separados de clientes, aprovação de horas só pelo admin, privacidade entre usuários, consultas SQL, dicionário de dados em PDF, senha provisória, relatório analítico do cliente, dashboard gerencial, PDF nos relatórios.

## 1.3.0 — 23/10/2026
- Cronômetro no chamado, saldos de horas rateados, apontamentos pelo admin, administrador master.

## 1.2.0 / 1.1.0 / 1.0.0 — 23/10/2026
- Relatórios, cadastros completos, NPS, Google Chat/Agenda/Drive, Looker Studio, 2FA; celular, tipos de serviço, acessos por rotina, anexos; base do sistema (chamados, SLA, portal, horas, contratos).
