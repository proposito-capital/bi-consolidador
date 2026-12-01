import * as XLSX from 'xlsx';
import { $ } from '../dom';
import { esc, brl, brlCurto, inteiro, pct, norm } from '../formatters';
import { somaPrecisa, divPrecisa, somaLista } from '../../domain/precision';
import { S } from '../../domain/state';
import { valor } from '../../domain/calculations';
import { kpi } from '../kpi';
import { TERMOS_ALERTA } from '../../domain/constants';
import { registrar } from '../../domain/storage';
import type { Posicao } from '../../types';

/* ---------- Ativos em alerta: contas com pelo menos um ativo das gestoras/emissores em alerta ----------
   Regra (handoff de 01/12/2026): o termo aparece no Produto ou no Emissor, ou no código do Ativo quando ele não tem hífen
   (código interno de renda fixa com hífen, ex. "CDB-CDB005RAPXR", contém "APX" só por acaso). */
export function ehAtivoAlerta(p: Partial<Posicao>, termos: string[] = TERMOS_ALERTA): boolean {
  if (p.caixa || p.receber || p.transito) return false;  // saldo, resgate em trânsito e derivativos não são exposição
  const tem = (s: any) => { const n = norm(s); return !!n && termos.some(t => n.includes(t)); };
  const ativo = String(p.ativo || '');
  return tem(p.produto) || tem(p.emissor) || (!ativo.includes('-') && tem(ativo));
}

const assessorDe = (ps: Posicao[]) => {
  const c = new Map<string, number>();
  for (const p of ps) if (p.assessor) c.set(p.assessor, (c.get(p.assessor) || 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || 'Sem assessor';
};

export function contasAlerta() {
  const porConta = new Map<string, Posicao[]>();
  for (const p of S.posicoes) {
    let l = porConta.get(p.conta);
    if (!l) porConta.set(p.conta, (l = []));
    l.push(p);
  }
  const contas = [...porConta.entries()].map(([conta, ps]) => {
    const pl = somaLista(ps, valor);
    const mapa = new Map<string, number>();
    for (const p of ps.filter(x => ehAtivoAlerta(x))) mapa.set(p.nomeAtivo || 'Sem nome', somaPrecisa(mapa.get(p.nomeAtivo || 'Sem nome'), valor(p)));
    const ativos = [...mapa.entries()].map(([nome, v]) => ({ nome, v, p: divPrecisa(v, pl || 1) })).sort((a, b) => b.v - a.v);
    const exposto = somaLista(ativos, a => a.v);
    return { conta, nome: ps[0].clienteNome || ps[0].nome, banker: assessorDe(ps), pl, ativos, exposto, pExp: divPrecisa(exposto, pl || 1), com: ativos.length > 0 };
  });
  return contas.filter(c => !S.alerta.plMin || c.pl >= S.alerta.plMin).sort((a, b) => b.pl - a.pl);
}

function filtradas(todas: ReturnType<typeof contasAlerta>) {
  const f = S.alerta, b = norm(f.busca);
  return todas.filter(c => (!f.banker || c.banker === f.banker) && (f.situacao === 'todas' || (f.situacao === 'com') === c.com)
    && (!b || norm(`${c.conta} ${c.nome} ${c.banker} ${c.ativos.map(a => a.nome).join(' ')}`).includes(b)));
}

export function renderAlerta() {
  const todas = contasAlerta();
  const bankers = [...new Set(todas.map(c => c.banker))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  if (S.alerta.banker && !bankers.includes(S.alerta.banker)) S.alerta.banker = '';
  const sel = $('#sel-banker') as HTMLSelectElement | null;
  if (sel) {
    sel.innerHTML = `<option value="">Todos os bankers (${bankers.length})</option>` + bankers.map(b => `<option value="${esc(b)}">${esc(b)}</option>`).join('');
    sel.value = S.alerta.banker;
  }
  document.querySelectorAll('#seg-situacao button').forEach(x => x.setAttribute('aria-pressed', String((x as HTMLElement).dataset.v === S.alerta.situacao)));
  const termos = $('#alerta-termos');
  if (termos) termos.innerHTML = TERMOS_ALERTA.map(t => `<span class="chip">${esc(t.toUpperCase())}</span>`).join('');
  const plSel = $('#sel-pl-min') as HTMLSelectElement | null;
  if (plSel) plSel.value = String(S.alerta.plMin);

  // Recorte do banker (KPIs e quadros seguem o banker escolhido; a situação e a busca filtram só a lista de contas)
  const doBanker = todas.filter(c => !S.alerta.banker || c.banker === S.alerta.banker);
  const com = doBanker.filter(c => c.com), plTot = somaLista(doBanker, c => c.pl), plCom = somaLista(com, c => c.pl), exp = somaLista(com, c => c.exposto);
  const k = $('#kpi-alerta');
  if (k) k.innerHTML = kpi('Contas', inteiro(doBanker.length), `PL ${brlCurto(plTot)}${S.alerta.plMin ? ` • só PL acima de ${brlCurto(S.alerta.plMin)}` : ''}`, brl(plTot)) +
    kpi('Com ativo em alerta', inteiro(com.length), `${pct(divPrecisa(com.length, doBanker.length || 1), 1)} das contas • PL ${brlCurto(plCom)}`) +
    kpi('Livres', inteiro(doBanker.length - com.length), `PL ${brlCurto(plTot - plCom)}`) +
    kpi('Valor nos ativos em alerta', brlCurto(exp), `${pct(divPrecisa(exp, plTot || 1), 2)} do PL`, brl(exp));

  // Por banker
  const porB = bankers.map(b => {
    const cs = todas.filter(c => c.banker === b), cc = cs.filter(c => c.com);
    const pl = somaLista(cs, c => c.pl), e = somaLista(cc, c => c.exposto);
    return { b, n: cs.length, nCom: cc.length, pl, e, p: divPrecisa(e, pl || 1) };
  }).sort((a, b) => b.e - a.e || b.pl - a.pl);
  const tb = $('#tab-alerta-banker');
  if (tb) tb.innerHTML = `<div class="tabela-wrap"><table><thead><tr><th>Banker</th><th class="n">Contas</th><th class="n">Com ativo</th><th class="n">Livres</th><th class="n">PL</th><th class="n">Em ativos em alerta</th><th class="n">% do PL</th></tr></thead><tbody>${porB.map(r =>
    `<tr class="${r.b === S.alerta.banker ? 'sel' : ''}"><td><button class="btn-link" data-banker="${esc(r.b)}">${esc(r.b)}</button></td><td class="n">${r.n}</td><td class="n">${r.nCom ? `<span class="pill alerta">${r.nCom}</span>` : '–'}</td><td class="n">${r.n - r.nCom}</td><td class="n">${esc(brlCurto(r.pl))}</td><td class="n">${r.e ? esc(brl(r.e)) : '–'}</td><td class="n">${r.e ? esc(pct(r.p, 2)) : '–'}</td></tr>`).join('')}</tbody></table></div>`;

  // Por ativo (clique abre o ativo em Ativo e alocação)
  const porA = new Map<string, { n: number; v: number }>();
  for (const c of com) for (const a of c.ativos) { const x = porA.get(a.nome) || { n: 0, v: 0 }; x.n++; x.v = somaPrecisa(x.v, a.v); porA.set(a.nome, x); }
  const ta = $('#tab-alerta-ativos');
  if (ta) ta.innerHTML = porA.size ? `<div class="tabela-wrap"><table><thead><tr><th>Ativo</th><th class="n">Contas</th><th class="n">Valor</th><th class="n">% do total em alerta</th></tr></thead><tbody>${[...porA.entries()].sort((a, b) => b[1].v - a[1].v).map(([n, x]) =>
    `<tr><td><button class="btn-link" data-acao="ativo:${esc(n)}" title="Ver quem tem em Ativo e alocação">${esc(n)}</button></td><td class="n">${x.n}</td><td class="n">${esc(brl(x.v))}</td><td class="n">${esc(pct(divPrecisa(x.v, exp || 1), 2))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Nenhuma conta com ativo em alerta.</p>';

  // Contas, da maior para a menor em PL, com o detalhe dos ativos (clique na linha)
  const lista = filtradas(todas);
  const tit = $('#alerta-titulo');
  if (tit) tit.textContent = `Contas (${inteiro(lista.length)})`;
  const linha = (c: any) => {
    const aberta = S.abertas.has('al:' + c.conta);
    const det = aberta && c.com ? `<tr class="al-det"><td colspan="8"><table class="al-ativos"><thead><tr><th>Ativo em alerta</th><th class="n">Valor</th><th class="n">% do PL da conta</th></tr></thead><tbody>${c.ativos.map((a: any) =>
      `<tr><td>${esc(a.nome)}</td><td class="n">${esc(brl(a.v))}</td><td class="n">${esc(pct(a.p, 2))}</td></tr>`).join('')}<tr class="tot"><td>Total em ativos em alerta</td><td class="n">${esc(brl(c.exposto))}</td><td class="n">${esc(pct(c.pExp, 2))}</td></tr></tbody></table></td></tr>` : '';
    return `<tr ${c.com ? `data-acao="abrir:al:${esc(c.conta)}" class="al-linha" title="Clique para ver os ativos"` : ''}>
      <td>${c.com ? `<span class="al-seta">${aberta ? '▾' : '▸'}</span>` : ''}${esc(c.conta)}</td><td>${esc(c.nome)}</td><td class="sec">${esc(c.banker)}</td><td class="n">${esc(brl(c.pl))}</td>
      <td>${c.com ? '<span class="pill alerta">Com ativo</span>' : '<span class="pill ok">Livre</span>'}</td><td class="n">${c.com ? c.ativos.length : '–'}</td>
      <td class="n">${c.com ? esc(brl(c.exposto)) : '–'}</td><td class="n">${c.com ? esc(pct(c.pExp, 2)) : '–'}</td></tr>${det}`;
  };
  const mostrar = lista.slice(0, S.alerta.limite);
  const tc = $('#tab-alerta-contas');
  if (tc) tc.innerHTML = lista.length ? `<div class="tabela-wrap" style="max-height:none"><table><thead><tr><th>Conta</th><th>Nome</th><th>Banker</th><th class="n">PL ▼</th><th>Situação</th><th class="n">Ativos</th><th class="n">Em ativos em alerta</th><th class="n">% do PL</th></tr></thead><tbody>${mostrar.map(linha).join('')}</tbody></table></div>`
    + (lista.length > mostrar.length ? `<p style="margin-top:10px"><button class="btn" id="alerta-mais">Mostrar mais ${inteiro(Math.min(300, lista.length - mostrar.length))} de ${inteiro(lista.length - mostrar.length)} restantes</button></p>` : '')
    : '<p class="muted">Nenhuma conta com esses filtros.</p>';
}

export function exportarAlerta() {
  const todas = contasAlerta(), lista = filtradas(todas);
  const contas = lista.map(c => ({
    Conta: c.conta, Nome: c.nome, Banker: c.banker, 'PL (R$)': c.pl, Situação: c.com ? 'COM ativo em alerta' : 'Livre',
    'Qtd. ativos em alerta': c.ativos.length, 'Ativos em alerta': c.ativos.map(a => a.nome).join(' | '), 'Valor nesses ativos (R$)': c.exposto, '% do PL': c.pExp
  }));
  const detalhe = lista.flatMap(c => c.ativos.map(a => ({ Conta: c.conta, Nome: c.nome, Banker: c.banker, 'PL (R$)': c.pl, Ativo: a.nome, 'Valor (R$)': a.v, '% do PL': a.p })));
  const wb = XLSX.utils.book_new();
  for (const [nome, dados] of [['Contas', contas], ['Detalhe por ativo', detalhe]] as [string, any[]][]) {
    const ws = XLSX.utils.json_to_sheet(dados.length ? dados : [{ '': 'Sem contas' }]);
    const cab = Object.keys(dados[0] || {}), r = XLSX.utils.decode_range(ws['!ref']!);
    for (let i = 1; i <= r.e.r; i++) cab.forEach((n, j) => { const cel = ws[XLSX.utils.encode_cell({ r: i, c: j })]; if (cel && typeof cel.v === 'number') cel.z = /%/.test(n) ? '0.00%' : /Qtd/.test(n) ? '0' : '"R$" #,##0.00'; });
    ws['!cols'] = cab.map(n => ({ wch: Math.max(12, n.length + 4) }));
    XLSX.utils.book_append_sheet(wb, ws, nome);
  }
  XLSX.writeFile(wb, `Ativos_em_alerta${S.alerta.banker ? '_' + S.alerta.banker.split(' ')[0] : ''}${S.alerta.plMin ? '_PL_acima_' + S.alerta.plMin : ''}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  registrar('Ativos em alerta baixado (Excel)', `${lista.length} contas${S.alerta.banker ? ' · ' + S.alerta.banker : ''}`);
}
