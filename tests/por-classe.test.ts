import { describe, it, expect, beforeEach } from 'vitest';
import { S } from '../src/domain/state';
import { posicaoClasse, opcoesClasse } from '../src/components/views/ativo';

const p = (conta: string, clienteId: string, classe: string, subclasse: string, estrategia: string, nomeAtivo: string, bruto: number, o: any = {}) =>
  ({ conta, nome: 'X', clienteId, classe, subclasse, estrategia, nomeAtivo, bruto, liquido: bruto, ...o });

describe('Ativo e alocação: visão por classe', () => {
  beforeEach(() => {
    S.campoValor = 'bruto';
    S.posicoes = [
      p('1', 'p:a', 'Renda Variável', 'ACAO', 'Renda Variável', 'AAAA3', 100),
      p('1', 'p:a', 'Renda Variável', 'FII', 'Alternativo', 'BBBB11', 300),
      p('1', 'p:a', 'Renda Fixa', 'BANCARIO', 'Pós-fixado', 'CDB X', 500),
      p('1', 'p:a', 'Conta Corrente', 'CC', 'Caixa', 'Conta Corrente', 100, { caixa: true }),
      p('2', 'p:b', 'Renda Variável', 'ACAO', 'Renda Variável', 'AAAA3', 200),
      p('2', 'p:b', 'Fundos', 'FN', 'Renda Variável', 'FUNDO FIA', 200),
      p('2', 'p:b', 'Renda Fixa', 'BANCARIO', 'Pós-fixado', 'CDB X', 600),
    ] as any;
    S.clientes = new Map([['p:a', { id: 'p:a', nome: 'Cliente A', contas: ['1'] }], ['p:b', { id: 'p:b', nome: 'Cliente B', contas: ['2'] }]]) as any;
  });

  it('soma a classe por ativo, subclasse e cliente, e fecha com o total', () => {
    const R = posicaoClasse('c:Renda Variável');
    expect(R.v).toBe(600);
    expect(R.ativos.map(a => [a.nome, a.v, a.nCli]).sort()).toEqual([['AAAA3', 300, 2], ['BBBB11', 300, 1]]);
    expect(R.grupos.find(g => g.nome === 'FII / Fiagro')?.p).toBeCloseTo(0.5, 6);
    expect(R.linhas.reduce((a, l) => a + l.total, 0)).toBe(600);
    const a = R.linhas.find(l => l.key === 'p:a')!;
    expect(a.total).toBe(400);
    expect(a.pTotal).toBeCloseTo(0.4, 6);
    expect(a.nAtivos).toBe(2);
    expect(R.media).toBeCloseTo(0.3, 6);
  });

  it('por estratégia pega o fundo de ações e deixa o FII de fora', () => {
    const R = posicaoClasse('e:Renda Variável');
    expect(R.v).toBe(500);
    expect(R.ativos.map(a => a.nome).sort()).toEqual(['AAAA3', 'FUNDO FIA']);
  });

  it('saldo em conta não entra nas opções nem na classe', () => {
    const { classes } = opcoesClasse();
    expect(classes.map(([k]) => k)).not.toContain('Conta Corrente');
  });
});
