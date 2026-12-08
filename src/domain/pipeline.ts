import { S } from './state';
import { montarPosicao, data } from '../parsers/btg';
import { montarClientes } from './calculations';
import { somaLista } from './precision';
import { numero, chaveConta, inteiro, brl, dataBR } from '../components/formatters';
import { salvarFontes, registrar, usuario } from './storage';
import { $ } from '../components/dom';
import type { FonteExtrato, Posicao } from '../types';

let callbacks: {
  renderFontes?: () => void;
  irPara?: (aba: string, primeira?: boolean) => void;
  render?: () => void;
} = {};

export function registrarCallbacksUI(cb: typeof callbacks) {
  callbacks = { ...callbacks, ...cb };
}

export function adicionarFonte(f: Partial<FonteExtrato> & { id: string; inst: string; registros: any[] }) {
  if (f.id !== 'EXEMPLO') S.fontes.delete('EXEMPLO');
  f.total = somaLista(f.registros, r => numero(r.bruto) || 0);
  if (f.id !== 'EXEMPLO') {
    f.enviadoEm = new Date().toISOString();
    f.enviadoPor = usuario();
    if (f.combinado) {
      delete f.combinado;
      S.fontes.set(f.id, f as FonteExtrato);
      salvarFontes();
      recalcular();
      return;
    }
    const antes = S.fontes.get(f.id);
    const desc =
      f.id === 'BTG'
        ? `${f.arquivo || ''} · ${f.rotulo}${f.dataRef ? ` · posição de ${f.dataRef}` : ''}`
        : `${f.inst} · ${f.rotulo} · ${brl(f.total)}${f.dataRef ? ` · referência ${f.dataRef}` : ''} · ${f.arquivo || ''}`;
    registrar(
      f.id === 'BTG' ? 'Planilha do BTG carregada' : antes ? 'Extrato substituído' : 'Extrato incluído',
      antes && f.id !== 'BTG' ? `${desc} (antes: ${antes.arquivo || '–'}${antes.dataRef ? `, referência ${antes.dataRef}` : ''})` : desc
    );
  }
  S.fontes.set(f.id, f as FonteExtrato);
  salvarFontes();
  recalcular();
  if (f.id === 'BTG') {
    const el = $('#aviso-antigo');
    if (el) el.hidden = true;
  }
}

export function removerFonte(id: string) {
  const f = S.fontes.get(id);
  if (f && id !== 'EXEMPLO') registrar('Fonte removida', `${f.inst} · ${f.rotulo || ''} · ${f.arquivo || ''}`);
  S.fontes.delete(id);
  salvarFontes();
  if (!S.fontes.size) {
    location.reload();
    return;
  }
  recalcular();
}

// Planilha do BTG com 2+ escritórios (ex.: assessoria + carteira administrada): tira só a de um escritório
export function removerPlanilhaBTG(escritorio: string) {
  const f = S.fontes.get('BTG');
  if (!f) return;
  const fica = (f.registros as any[]).filter(r => String(r.escritorio ?? '').trim() !== escritorio);
  if (!fica.length) return removerFonte('BTG');
  const arquivos = { ...(f.arquivos || {}) };
  const saiu = arquivos[escritorio] || escritorio;
  delete arquivos[escritorio];
  const nomes = [...new Set(Object.values(arquivos))].filter(Boolean);
  const ds = fica.map(r => data(r.data)).filter(Boolean) as Date[];
  Object.assign(f, {
    registros: fica,
    arquivos,
    arquivo: nomes.join(' + ') || f.arquivo,
    rotulo: `${new Set(fica.map(r => r.conta)).size} contas`,
    total: somaLista(fica, r => numero(r.bruto) || 0),
    dataRef: ds.length ? dataBR(new Date(Math.max(...ds.map(d => +d)))) : f.dataRef
  });
  registrar('Fonte removida', `BTG · ${escritorio} · ${saiu}`);
  salvarFontes();
  recalcular();
}

// Tira tudo o que foi carregado (planilhas e extratos)
export function removerTudo() {
  const n = [...S.fontes.keys()].filter(k => k !== 'EXEMPLO').length;
  if (n) registrar('Fonte removida', `Todos os extratos e planilhas (${n})`);
  S.fontes.clear();
  salvarFontes();
  location.reload();
}

export function recalcular() {
  const primeira = !S.posicoes.length;
  const contasComExtrato = new Set(
    [...S.fontes.values()].filter(f => f.contaBTG).map(f => chaveConta(f.contaBTG))
  );
  const regs = [...S.fontes.values()].flatMap(f =>
    f.registros
      .filter(r => !(f.id === 'BTG' && contasComExtrato.has(chaveConta(r.conta))))
      .map(r => ({ instituicao: f.inst, ...r }))
  );
  const posicoes = regs.map(montarPosicao).filter((p): p is Posicao => p !== null);
  const exemplo = S.fontes.has('EXEMPLO');
  Object.assign(S, { posicoes, exemplo });
  const { clientes, familias, porConta } = montarClientes(posicoes, exemplo);
  Object.assign(S, { clientes, familias, clientePorConta: porConta });

  const insts = [...new Set(posicoes.map(p => p.instituicao))];
  const fonteEl = $('#fonte');
  if (fonteEl) {
    fonteEl.textContent = `${insts.join(' + ')} · ${inteiro(S.clientes.size)} ${
      S.clientes.size === 1 ? 'cliente' : 'clientes'
    }`;
  }
  const erroEl = $('#erro');
  if (erroEl) erroEl.hidden = true;
  const vazioEl = $('#vazio');
  if (vazioEl) vazioEl.hidden = true;
  const painelEl = $('#painel');
  if (painelEl) painelEl.hidden = false;
  const controlesEl = $('#controles');
  if (controlesEl) controlesEl.hidden = false;
  const abasEl = $('#abas');
  if (abasEl) abasEl.hidden = false;
  const faixaExemploEl = $('#faixa-exemplo');
  if (faixaExemploEl) faixaExemploEl.hidden = !exemplo;

  if (callbacks.renderFontes) callbacks.renderFontes();
  if (callbacks.irPara) callbacks.irPara(primeira ? 'carteira' : S.aba, primeira);
}
