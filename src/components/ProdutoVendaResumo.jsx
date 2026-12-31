// src/components/ProdutoVendaResumo.jsx
import { formatarMoeda } from '../utils/formatters';

export default function ProdutoVendaResumo({ produto, quantidade, valorUnitario }) {
  const textoProduto = String(produto || 'Produto não informado');

  if (textoProduto.includes('|')) {
    const itens = textoProduto.split('|').map((i) => i.trim()).filter(Boolean);
    return (
      <div className="flex flex-col">
        <span className="font-extrabold text-gray-900 text-sm">Venda Agrupada</span>
        <div className="mt-1 flex flex-col gap-0.5">
          {itens.map((item, idx) => (
            <span key={idx} className="text-[11px] text-gray-500 font-medium">
              ↳ {item}
            </span>
          ))}
        </div>
      </div>
    );
  }

  const nomeLimpo = textoProduto.replace(/^\d+x\s/, '');
  return (
    <div className="flex flex-col">
      <span className="font-extrabold text-gray-900 text-sm sm:text-base truncate max-w-[200px]">
        {nomeLimpo}
      </span>
      <span className="text-[10px] sm:text-xs font-semibold text-gray-500 mt-0.5">
        Qtd: {quantidade} • Unit: {formatarMoeda(valorUnitario)}
      </span>
    </div>
  );
}
