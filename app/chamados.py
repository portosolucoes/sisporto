"""Regras de chamados compartilhadas entre a equipe e o portal do cliente."""
from __future__ import annotations

from flask import abort

from .db import db

PRIORIDADES = ["critica", "alta", "media", "baixa"]
STATUS = ["novo", "em_atendimento", "aguardando_cliente", "resolvido", "fechado"]
ABERTOS = ("novo", "em_atendimento", "aguardando_cliente")
MAX_COPIA = 10
_RE_EMAIL = __import__("re").compile(r"^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$")


def normalizar_copia(texto) -> list[str]:
    """Lista de e-mails em cópia a partir do texto digitado (ponto e vírgula, vírgula, espaço ou linha).
    Lança ValueError com os inválidos. Remove repetidos e mantém a ordem."""
    import re
    itens = [i.strip().lower() for i in re.split(r"[,;\s]+", texto or "") if i.strip()]
    invalidos = [i for i in itens if not _RE_EMAIL.match(i)]
    if invalidos:
        raise ValueError("E-mail em cópia inválido: " + ", ".join(invalidos[:3]) + ".")
    lista = list(dict.fromkeys(itens))
    if len(lista) > MAX_COPIA:
        raise ValueError(f"Informe no máximo {MAX_COPIA} e-mails em cópia.")
    return lista


def copia_texto(lista) -> str | None:
    return "; ".join(lista) or None


def lista_copia(c) -> list[str]:
    """E-mails em cópia de um chamado (registro do banco)."""
    import re
    return [e.strip() for e in re.split(r"[;,]", c.get("emails_copia") or "") if e.strip()]


def salvar_copia(chamado_id, texto) -> list[str]:
    lista = normalizar_copia(texto)
    db().run("UPDATE chamados SET emails_copia = %s WHERE id = %s", [copia_texto(lista), chamado_id])
    return lista


def buscar(numero: int, cliente_id: int | None = None):
    """Chamado com situação de SLA. Com cliente_id, garante que pertence ao cliente."""
    sql = "SELECT * FROM vw_chamados_sla WHERE numero = %s"
    params = [numero]
    if cliente_id is not None:
        sql += " AND cliente_id = %s"
        params.append(cliente_id)
    ch = db().one(sql, params)
    if not ch:
        abort(404)
    return ch


def visivel(c, usuario=None) -> bool:
    """Equipe: admin vê todos; os demais veem chamados sem responsável ou atribuídos a si."""
    from flask import g
    u = usuario or g.usuario
    return u["perfil"] == "admin" or not c.get("responsavel_id") or c["responsavel_id"] == u["id"]


def filtro_visivel(alias=""):
    """Trecho SQL + parâmetros com a mesma regra de visível() para listas."""
    from flask import g
    if g.usuario["perfil"] == "admin":
        return "TRUE", []
    p = f"{alias}." if alias else ""
    return f"({p}responsavel_id IS NULL OR {p}responsavel_id = %s)", [g.usuario["id"]]


def buscar_equipe(numero: int):
    """Chamado para a equipe, respeitando a visibilidade por responsável."""
    from flask import abort
    c = buscar(numero)
    if not visivel(c):
        abort(403)
    return c


def criar(*, cliente_id, titulo, descricao, prioridade, origem, solicitante_id=None,
          solicitante_email=None, contrato_id=None, categoria=None, responsavel_id=None, emails_copia=None):
    copia = copia_texto(normalizar_copia(emails_copia))
    titulo, descricao = (titulo or "").strip(), (descricao or "").strip()
    if not titulo or not descricao:
        raise ValueError("Informe título e descrição.")
    if prioridade not in PRIORIDADES:
        raise ValueError("Prioridade inválida.")
    if contrato_id:
        ok = db().val("SELECT 1 FROM contratos WHERE id = %s AND cliente_id = %s", [contrato_id, cliente_id])
        if not ok:
            raise ValueError("Contrato não pertence ao cliente.")
    else:  # cliente com um único contrato válido: vincula automaticamente
        from .saldos import situacao_contrato
        validos = [r["id"] for r in db().all("SELECT id FROM contratos WHERE cliente_id = %s AND ativo", [cliente_id])
                   if situacao_contrato(r["id"])["ok"]]
        contrato_id = validos[0] if len(validos) == 1 else None
    novo = db().one(
        """INSERT INTO chamados (cliente_id, contrato_id, solicitante_id, solicitante_email, responsavel_id,
                                titulo, descricao, categoria, prioridade, origem, emails_copia)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING id, numero""",
        [cliente_id, contrato_id or None, solicitante_id, solicitante_email, responsavel_id or None,
         titulo, descricao, (categoria or "").strip() or None, prioridade, origem, copia])
    if prioridade == "critica":
        from .integracoes import alerta_critico
        alerta_critico(novo["id"])
    return novo


def responder(chamado_id, autor_id, texto, interna=False):
    texto = (texto or "").strip()
    if not texto:
        raise ValueError("Escreva a mensagem.")
    return db().val("""INSERT INTO chamado_interacoes (chamado_id, autor_id, tipo, texto)
                       VALUES (%s,%s,%s,%s) RETURNING id""",
                    [chamado_id, autor_id, "interna" if interna else "publica", texto])


def linha_do_tempo(chamado_id, incluir_internas=True):
    """Mensagens + mudanças de status em ordem cronológica."""
    filtro = "" if incluir_internas else "AND i.tipo = 'publica'"
    msgs = db().all(f"""
        SELECT 'msg' AS tipo_item, i.id, i.criado_em AS em, i.tipo, i.texto,
               coalesce(u.nome, i.autor_email, 'Sistema') AS autor, u.perfil
          FROM chamado_interacoes i LEFT JOIN usuarios u ON u.id = i.autor_id
         WHERE i.chamado_id = %s {filtro}""", [chamado_id])
    anexos = {}
    for a in db().all("""SELECT id, interacao_id, nome_arquivo, tamanho_bytes FROM chamado_anexos
                          WHERE chamado_id = %s AND interacao_id IS NOT NULL ORDER BY id""", [chamado_id]):
        anexos.setdefault(a["interacao_id"], []).append(a)
    for m in msgs:
        m["anexos"] = anexos.get(m["id"], [])
    hist = db().all("""
        SELECT 'status' AS tipo_item, h.em, h.de::text AS de, h.para::text AS para,
               coalesce(u.nome, 'Sistema') AS autor
          FROM chamado_status_historico h LEFT JOIN usuarios u ON u.id = h.usuario_id
         WHERE h.chamado_id = %s AND h.de IS NOT NULL""", [chamado_id])
    return sorted(msgs + hist, key=lambda x: x["em"])
