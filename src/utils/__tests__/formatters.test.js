import { describe, it, expect } from 'vitest';
import {
  gerarId,
  limparNumero,
  formatarMoeda,
  aplicarMascaraMoeda,
  converterMoedaParaNumero,
  obterDataHojeISO,
  obterDataHojeBR,
  formataDataBrasil,
  formataDataIso,
  aplicarMascaraCPF,
  aplicarMascaraTelefone,
} from '../formatters';

describe('formatters', () => {
  it('gera IDs únicos com prefixo de timestamp ordenável', () => {
    const id1 = gerarId();
    const id2 = gerarId();
    expect(id1).toMatch(/^\d{13}-[a-z0-9]{8}$/i);
    expect(id1).not.toBe(id2);
  });

  it('converte diferentes formatos numéricos e monetários com limparNumero', () => {
    expect(limparNumero(42.5)).toBe(42.5);
    expect(limparNumero('R$ 1.250,50')).toBe(1250.5);
    expect(limparNumero('15,50')).toBe(15.5);
    expect(limparNumero('199.90')).toBe(199.9);
    expect(limparNumero('')).toBe(0);
    expect(limparNumero(null)).toBe(0);
    expect(limparNumero(NaN)).toBe(0);
  });

  it('formata moeda em padrão pt-BR', () => {
    expect(formatarMoeda(1250.5)).toBe('R$ 1.250,50');
    expect(formatarMoeda('15,5')).toBe('R$ 15,50');
  });

  it('aplica e remove máscara de moeda corretamente', () => {
    expect(aplicarMascaraMoeda('125050')).toBe('1.250,50');
    expect(aplicarMascaraMoeda('')).toBe('');
    expect(converterMoedaParaNumero('1.250,50')).toBe(1250.5);
  });

  it('formata datas locais sem deslocamento UTC', () => {
    // 23:30 no horário local não pode virar o dia seguinte
    const dataNoite = new Date(2026, 7, 15, 23, 30, 0);
    expect(obterDataHojeISO(dataNoite)).toBe('2026-08-15');
    expect(obterDataHojeBR(dataNoite)).toBe('15/08/2026');
  });

  it('converte entre formatos ISO e BR', () => {
    expect(formataDataBrasil('2026-03-09')).toBe('09/03/2026');
    expect(formataDataBrasil('09/03/2026')).toBe('09/03/2026');
    expect(formataDataIso('09/03/2026')).toBe('2026-03-09');
    expect(formataDataIso('-')).toBe('');
  });

  it('aplica máscaras de CPF e telefone com segurança contra valores nulos', () => {
    expect(aplicarMascaraCPF('12345678901')).toBe('123.456.789-01');
    expect(aplicarMascaraCPF(null)).toBe('');
    expect(aplicarMascaraTelefone('85999998888')).toBe('(85) 99999-8888');
    expect(aplicarMascaraTelefone(undefined)).toBe('');
  });
});
