import { describe, it, expect } from 'vitest';
import {
  parseStatusParcelas,
  calcularVencimentos,
  getFluxosDeCaixa,
  calcularValoresDaVenda,
  calcularSaldoDevedorVenda,
  vendaEstaQuitada,
} from '../financeiro';

describe('financeiro', () => {
  it('interpreta corretamente statusPago em todos os formatos', () => {
    expect(parseStatusParcelas('SIM', 3)).toEqual(['SIM', 'SIM', 'SIM']);
    expect(parseStatusParcelas('NÃO', 3)).toEqual(['NÃO', 'NÃO', 'NÃO']);
    expect(parseStatusParcelas('2', 4)).toEqual(['SIM', 'SIM', 'NÃO', 'NÃO']);
    expect(parseStatusParcelas('10/03/2026|NÃO|NÃO', 3)).toEqual(['10/03/2026', 'NÃO', 'NÃO']);
    expect(parseStatusParcelas(undefined, 2)).toEqual(['NÃO', 'NÃO']);
  });

  it('calcula vencimentos mensais sem pular fevereiro em datas de fim de mês', () => {
    expect(calcularVencimentos('31/01/2026', 4)).toEqual([
      '31/01/2026',
      '28/02/2026',
      '31/03/2026',
      '30/04/2026',
    ]);
    // Ano bissexto
    expect(calcularVencimentos('31/01/2028', 2)).toEqual(['31/01/2028', '29/02/2028']);
  });

  it('calcula fluxos de caixa de venda à vista e crediário com entrada e parcelas parciais', () => {
    const vendaAvista = {
      data: '10/05/2026',
      quantidade: 2,
      valorUnitario: 50,
      total: 100,
      formaPagamento: 'Pix',
      statusPago: 'SIM',
    };
    expect(getFluxosDeCaixa(vendaAvista)).toEqual([{ data: '10/05/2026', valor: 100 }]);
    expect(vendaEstaQuitada(vendaAvista)).toBe(true);

    const vendaCrediario = {
      data: '10/05/2026',
      quantidade: 1,
      valorUnitario: 400,
      total: 400,
      formaPagamento: 'Crediário',
      parcelasCartao: '3',
      valorEntrada: 100,
      statusPago: '10/06/2026|NÃO|NÃO',
    };

    expect(vendaEstaQuitada(vendaCrediario)).toBe(false);
    expect(getFluxosDeCaixa(vendaCrediario)).toEqual([
      { data: '10/05/2026', valor: 100 },
      { data: '10/06/2026', valor: 100 },
    ]);

    expect(calcularValoresDaVenda(vendaCrediario)).toEqual({
      valorCaixa: 200,
      valorPendente: 200,
      totalVenda: 400,
    });
    expect(calcularSaldoDevedorVenda(vendaCrediario)).toBe(200);
  });

  it('reconhece crediário quitado tanto com SIM quanto com todas as datas pagas preservando fluxo mensal', () => {
    const quitadaLegada = {
      data: '10/05/2026',
      quantidade: 1,
      valorUnitario: 300,
      total: 300,
      formaPagamento: 'Crediário',
      parcelasCartao: '3',
      valorEntrada: 0,
      statusPago: 'SIM',
    };
    expect(vendaEstaQuitada(quitadaLegada)).toBe(true);
    expect(calcularSaldoDevedorVenda(quitadaLegada)).toBe(0);
    expect(calcularValoresDaVenda(quitadaLegada).valorCaixa).toBe(300);

    const quitadaComDatas = {
      data: '10/01/2026',
      quantidade: 1,
      valorUnitario: 300,
      total: 300,
      formaPagamento: 'Crediário',
      parcelasCartao: '3',
      valorEntrada: 0,
      statusPago: '10/02/2026|10/03/2026|10/04/2026',
    };
    expect(vendaEstaQuitada(quitadaComDatas)).toBe(true);
    expect(calcularSaldoDevedorVenda(quitadaComDatas)).toBe(0);
    expect(getFluxosDeCaixa(quitadaComDatas)).toEqual([
      { data: '10/02/2026', valor: 100 },
      { data: '10/03/2026', valor: 100 },
      { data: '10/04/2026', valor: 100 },
    ]);
  });
});
