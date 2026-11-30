"""Chamados por e-mail e notificações.

O envio e a leitura da caixa suporte@ são feitos por um Google Apps Script
(infra/gmail/sisporto-email.gs) rodando na conta do Workspace. Ele conversa com
estas rotas usando o cabeçalho X-Token (segredo INTEGRACAO_TOKEN):

  POST /integracao/email/entrada   e-mail recebido  -> novo chamado ou resposta
  POST /integracao/email/saida     devolve até 20 e-mails pendentes para enviar
  POST /integracao/email/enviados  confirma os ids enviados
"""
from __future__ import annotations

import re
import secrets

from flask import Blueprint, abort, current_app, jsonify, request, url_for

from . import chamados as ch
from .db import db
from .util import data_hora

bp = Blueprint("email", __name__)

RE_NUMERO = re.compile(r"\[#(\d+)\]")
RE_CITACAO = re.compile(
    r"^(?:Em .{5,120} escreveu:|On .{5,120} wrote:|De: .+|From: .+|-----Original Message-----|_{10,})\s*$",
    re.IGNORECASE | re.MULTILINE)


def _autorizar():
    token = current_app.config.get("INTEGRACAO_TOKEN") or ""
    enviado = request.headers.get("X-Token") or ""
    if not token:
        abort(404)
    if not secrets.compare_digest(enviado, token):
        abort(403)


def limpar_resposta(texto: str) -> str:
    """Remove o histórico citado de uma resposta de e-mail."""
    texto = (texto or "").replace("\r\n", "\n")
    m = RE_CITACAO.search(texto)
    if m:
        texto = texto[:m.start()]
    linhas = [l for l in texto.split("\n") if not l.startswith(">")]
    return "\n".join(linhas).strip()


# =============================================================================
# Fila de saída (notificações)
# =============================================================================
def _destinatario(c):
    if c.get("solicitante_id"):
        u = db().one("SELECT email, perfil, ativo FROM usuarios WHERE id = %s", [c["solicitante_id"]])
        if u and u["perfil"] == "cliente" and u["ativo"]:
            return u["email"]
        return None  # chamado aberto pela equipe em nome próprio
    return c.get("solicitante_email")


def _link(numero):
    try:
        return url_for("portal.chamado", numero=numero, _external=True)
    except RuntimeError:
        return ""


def _anexos_email(interacao_id):
    """Linhas com nome e link de cada anexo da mensagem (o download pede login no sistema)."""
    if not interacao_id:
        return ""
    lista = db().all("SELECT id, nome_arquivo FROM chamado_anexos WHERE interacao_id = %s ORDER BY id", [interacao_id])
    linhas = []
    for a in lista:
        try:
            link = url_for("anexos.baixar", anexo_id=a["id"], _external=True)
        except RuntimeError:
            link = ""
        linhas.append(f"- {a['nome_arquivo']}" + (f": {link}" if link else ""))
    return ("\n\nAnexos:\n" + "\n".join(linhas)) if linhas else ""


def notificar(chamado_id: int, evento: str, texto: str | None = None, autor_id: int | None = None,
              interacao_id: int | None = None):
    """Enfileira e-mail. evento: aberto | resposta (equipe → cliente) | resposta_cliente (cliente → responsável)
    | resolvido. O texto da mensagem vai no corpo do e-mail, com os anexos dela."""
    c = db().one("SELECT * FROM vw_chamados_sla WHERE id = %s", [chamado_id])
    if not c:
        return
    from .chamados import lista_copia
    texto = (texto or "").strip()
    anexos = _anexos_email(interacao_id)
    if evento == "resposta_cliente":
        para = db().val("SELECT email FROM usuarios WHERE id = %s AND ativo", [c["responsavel_id"]]) \
            if c.get("responsavel_id") else None
    else:
        para = _destinatario(c)
    if para and autor_id and autor_id in (c.get("solicitante_id"), c.get("responsavel_id")) and \
            db().val("SELECT email FROM usuarios WHERE id = %s", [autor_id]) == para:
        para = None  # quem escreveu não recebe a própria mensagem; a cópia continua recebendo
    copia = [e for e in lista_copia(c) if e != (para or "").lower()]
    if not para and copia:
        para, copia = copia[0], copia[1:]
    if not para:
        return
    assunto = f"[#{c['numero']}] {c['titulo']}"
    link = _link(c["numero"])
    acesso = f"\n\nAcompanhe pelo portal: {link}" if link and c.get("solicitante_id") else ""
    rodape = ("\n\n—\nSuporte Porto Soluções Corporativas\n"
              "Responda este e-mail mantendo o [#número] no assunto para continuar a conversa.")
    autor = db().val("SELECT nome FROM usuarios WHERE id = %s", [autor_id]) if autor_id else None
    if evento == "aberto":
        desc = (c.get("descricao") or "").strip()
        corpo = (f"Olá,\n\nRecebemos seu chamado #{c['numero']}: {c['titulo']}.\n"
                 f"Prioridade: {c['prioridade']}. Previsão de solução: {data_hora(c['prazo_solucao'])}."
                 + (f"\n\nDescrição:\n{desc}" if desc else "") + f"{anexos}{acesso}")
    elif evento == "resposta":
        corpo = (f"Nova mensagem{' de ' + autor if autor else ' da equipe'} no chamado #{c['numero']}:\n\n"
                 f"{texto}{anexos}{acesso}")
    elif evento == "resposta_cliente":
        corpo = (f"Nova mensagem{' de ' + autor if autor else ' do cliente'} no chamado #{c['numero']} "
                 f"({c.get('cliente_nome') or ''}):\n\n{texto}{anexos}")
    elif evento == "resolvido":
        corpo = (f"O chamado #{c['numero']} foi marcado como resolvido."
                 + (f"\n\nMensagem da equipe:\n{texto}" if texto else "") + anexos +
                 f"\n\nSe o problema continuar, responda este e-mail que reabrimos.{acesso}")
    else:
        return
    db().run("""INSERT INTO emails_saida (chamado_id, para, cc, assunto, corpo, evento)
                VALUES (%s,%s,%s,%s,%s,%s)""", [chamado_id, para, ", ".join(copia) or None, assunto,
                                                 corpo + rodape, evento])


# =============================================================================
# Rotas da integração
# =============================================================================
@bp.post("/entrada")
def entrada():
    _autorizar()
    d = request.get_json(silent=True) or {}
    msg_id = (d.get("message_id") or "").strip()
    thread_id = (d.get("thread_id") or "").strip() or None
    de = (d.get("de") or "").strip().lower()
    assunto = (d.get("assunto") or "").strip()
    texto = d.get("texto") or ""
    if not msg_id or "@" not in de:
        abort(400)

    # já processado?
    if db().val("""SELECT 1 FROM chamado_interacoes WHERE email_message_id = %s
                   UNION ALL SELECT 1 FROM chamados WHERE email_message_id = %s
                   UNION ALL SELECT 1 FROM emails_recusados WHERE message_id = %s""", [msg_id, msg_id, msg_id]):
        return jsonify(acao="duplicado")

    contas = db().all("""SELECT id, perfil, cliente_id FROM usuarios WHERE email = %s AND ativo
                          ORDER BY (perfil = 'cliente') DESC, id""", [de])
    recurso = next((c for c in contas if c["perfil"] != "cliente"), None)
    usuarios_cli = [c for c in contas if c["perfil"] == "cliente"]

    # resposta a chamado existente: pelo [#número] no assunto ou pela conversa do Gmail
    alvo = None
    m = RE_NUMERO.search(assunto)
    if m:
        alvo = db().one("SELECT id, numero, cliente_id, status FROM chamados WHERE numero = %s", [int(m.group(1))])
    if not alvo and thread_id:
        alvo = db().one("SELECT id, numero, cliente_id, status FROM chamados WHERE email_thread_id = %s",
                        [thread_id])
    if alvo:
        dominio = de.split("@")[1]
        cliente_dom = db().val("SELECT dominio_email FROM clientes WHERE id = %s", [alvo["cliente_id"]])
        do_cliente = next((c for c in usuarios_cli if c["cliente_id"] == alvo["cliente_id"]), None)
        autor = do_cliente or recurso
        em_copia = de in ch.lista_copia(db().one("SELECT emails_copia FROM chamados WHERE id = %s", [alvo["id"]]))
        permitido = autor is not None or em_copia or (cliente_dom and dominio == cliente_dom)
        if not permitido:
            return _recusar(msg_id, de, assunto, "remetente não pertence ao cliente do chamado")
        corpo = limpar_resposta(texto) or "(mensagem sem texto)"
        db().run("""INSERT INTO chamado_interacoes (chamado_id, autor_id, autor_email, tipo, texto, email_message_id)
                    VALUES (%s,%s,%s,'publica',%s,%s)""",
                 [alvo["id"], autor["id"] if autor else None, None if autor else de, corpo, msg_id])
        if alvo["status"] == "resolvido" and not (autor and autor["perfil"] != "cliente"):
            db().run("UPDATE chamados SET status = 'em_atendimento' WHERE id = %s", [alvo["id"]])
        if autor and autor["perfil"] != "cliente":
            notificar(alvo["id"], "resposta", corpo, autor["id"])
        return jsonify(acao="resposta", numero=alvo["numero"])

    # novo chamado
    if usuarios_cli:
        autor = usuarios_cli[0]
        cliente_id, solicitante_id, solicitante_email = autor["cliente_id"], autor["id"], None
    elif recurso:
        return _recusar(msg_id, de, assunto, "e-mail de recurso da Porto sem [#número] no assunto")
    else:
        cliente_id = db().val("SELECT id FROM clientes WHERE dominio_email = %s AND ativo", [de.split("@")[1]])
        solicitante_id, solicitante_email = None, de
    if not cliente_id:
        return _recusar(msg_id, de, assunto, "remetente desconhecido")
    novo = ch.criar(cliente_id=cliente_id, solicitante_id=solicitante_id, solicitante_email=solicitante_email,
                    titulo=(assunto or "(sem assunto)")[:200], descricao=limpar_resposta(texto) or "(sem texto)",
                    prioridade="media", origem="email")
    db().run("UPDATE chamados SET email_message_id = %s, email_thread_id = %s WHERE id = %s",
             [msg_id, thread_id, novo["id"]])
    notificar(novo["id"], "aberto")
    return jsonify(acao="novo", numero=novo["numero"])


def _recusar(msg_id, de, assunto, motivo):
    db().run("""INSERT INTO emails_recusados (message_id, de, assunto, motivo) VALUES (%s,%s,%s,%s)
                ON CONFLICT (message_id) DO NOTHING""", [msg_id, de, assunto, motivo])
    return jsonify(acao="recusado", motivo=motivo)


@bp.post("/saida")
def saida():
    _autorizar()
    pend = db().all("""SELECT id, para, cc, assunto, corpo FROM emails_saida
                        WHERE enviado_em IS NULL ORDER BY id LIMIT 20""")
    return jsonify(emails=pend)


@bp.post("/enviados")
def enviados():
    _autorizar()
    ids = [int(i) for i in (request.get_json(silent=True) or {}).get("ids", []) if str(i).isdigit()]
    n = 0
    for i in ids:
        n += db().run("UPDATE emails_saida SET enviado_em = now() WHERE id = %s AND enviado_em IS NULL", [i])
    return jsonify(confirmados=n)
