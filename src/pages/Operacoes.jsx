import { useState, useEffect, useContext, useCallback, useMemo } from 'react';
import {
  Settings,
  RefreshCw,
  Users,
  CheckCircle2,
  AlertTriangle,
  Search,
  Pencil,
  Trash2,
  Loader2,
  X,
} from 'lucide-react';
import { AppContext } from '../utils/AppContext';
import { useNavigate } from 'react-router-dom';
import AlertaFlutuante from '../components/AlertaFlutuante';
import ModalConfirmacao from '../components/ModalConfirmacao';
import { SkeletonLista } from '../components/SkeletonLoader';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { API_URL } from '../config/api';
import { formataDataBrasil } from '../utils/formatters';

export default function Operacoes() {
  const navigate = useNavigate();
  const { tokenGoogle, limparSessao } = useContext(AppContext);

  const [usuarios, setUsuarios] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [termoBusca, setTermoBusca] = useState('');

  const [editandoUsuario, setEditandoUsuario] = useState(null);
  const [formEdicao, setFormEdicao] = useState({ plano: '', status_pagamento: '', data_vencimento: '' });
  const [salvando, setSalvando] = useState(false);
  const [emailParaExcluir, setEmailParaExcluir] = useState(null);
  const [excluindo, setExcluindo] = useState(false);

  const [alerta, setAlerta] = useState({ visivel: false, mensagem: '', tipo: 'sucesso' });
  const mostrarAlerta = useCallback((mensagem, tipo = 'sucesso') => {
    setAlerta({ visivel: true, mensagem, tipo });
  }, []);
  const fecharAlerta = useCallback(() => {
    setAlerta((prev) => ({ ...prev, visivel: false }));
  }, []);

  useEscapeKey(Boolean(editandoUsuario) && !salvando, () => setEditandoUsuario(null));

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenGoogle}`,
    }),
    [tokenGoogle]
  );

  const buscarUsuarios = useCallback(async () => {
    if (!tokenGoogle) return;
    setCarregando(true);
    try {
      const response = await fetch(`${API_URL}/api/admin/usuarios`, {
        headers: { Authorization: `Bearer ${tokenGoogle}` },
      });

      if (response.status === 401) {
        limparSessao(true);
        navigate('/', { replace: true });
        return;
      }
      if (response.status === 403) {
        mostrarAlerta('Acesso restrito a administradores.', 'erro');
        navigate('/dashboard', { replace: true });
        return;
      }
      if (!response.ok) throw new Error('Erro ao buscar dados');

      const data = await response.json();
      setUsuarios(Array.isArray(data) ? data : []);
    } catch (erro) {
      console.error(erro);
      mostrarAlerta('Erro ao conectar com o banco central.', 'erro');
    } finally {
      setCarregando(false);
    }
  }, [tokenGoogle, limparSessao, navigate, mostrarAlerta]);

  useEffect(() => {
    if (!tokenGoogle) {
      navigate('/', { replace: true });
      return;
    }
    buscarUsuarios();
  }, [tokenGoogle, navigate, buscarUsuarios]);

  const abrirModalEdicao = (usuario) => {
    setEditandoUsuario(usuario);
    setFormEdicao({
      plano: usuario.plano || 'Nenhum',
      status_pagamento: usuario.status_pagamento || 'inativo',
      data_vencimento: usuario.data_vencimento || '',
    });
  };

  const handleMudancaForm = (e) => {
    setFormEdicao((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSalvarEdicao = async (e) => {
    e.preventDefault();
    setSalvando(true);
    fecharAlerta();

    try {
      const response = await fetch(`${API_URL}/api/admin/atualizar-cliente`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          email: editandoUsuario.email,
          novoStatus: formEdicao.status_pagamento,
          novaData: formEdicao.data_vencimento || null,
          novoPlano: formEdicao.plano,
        }),
      });

      if (response.status === 401) {
        limparSessao(true);
        navigate('/', { replace: true });
        return;
      }

      if (!response.ok) {
        const erroDados = await response.json().catch(() => ({}));
        throw new Error(erroDados.erro || 'Falha ao atualizar');
      }

      mostrarAlerta('Assinatura atualizada com sucesso!');
      setEditandoUsuario(null);
      buscarUsuarios();
    } catch (erro) {
      console.error(erro);
      mostrarAlerta(erro.message || 'Erro ao salvar as alterações.', 'erro');
    } finally {
      setSalvando(false);
    }
  };

  const confirmarExclusaoUsuario = async () => {
    if (!emailParaExcluir) return;
    setExcluindo(true);
    fecharAlerta();

    try {
      const response = await fetch(`${API_URL}/api/admin/excluir-cliente`, {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ email: emailParaExcluir }),
      });

      if (response.status === 401) {
        limparSessao(true);
        navigate('/', { replace: true });
        return;
      }

      if (!response.ok) {
        const erroDados = await response.json().catch(() => ({}));
        throw new Error(erroDados.erro || 'Falha ao excluir');
      }

      mostrarAlerta('Cliente apagado com sucesso!');
      setEmailParaExcluir(null);
      buscarUsuarios();
    } catch (erro) {
      console.error(erro);
      mostrarAlerta(erro.message || 'Erro ao apagar o cliente.', 'erro');
    } finally {
      setExcluindo(false);
    }
  };

  const usuariosFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    if (!termo) return usuarios;
    return usuarios.filter(
      (u) =>
        String(u.email || '').toLowerCase().includes(termo) ||
        String(u.plano || '').toLowerCase().includes(termo)
    );
  }, [usuarios, termoBusca]);

  const totalUsuarios = usuarios.length;
  const ativos = usuarios.filter((u) => u.status_pagamento === 'ativo').length;
  const inativos = totalUsuarios - ativos;

  return (
    <div className="font-sans relative max-w-7xl mx-auto space-y-6 sm:space-y-8 p-4 sm:p-6 lg:p-8 w-full">
      {alerta.visivel && (
        <AlertaFlutuante mensagem={alerta.mensagem} tipo={alerta.tipo} onClose={fecharAlerta} />
      )}

      <ModalConfirmacao
        aberto={Boolean(emailParaExcluir)}
        titulo="Apagar assinante definitivamente"
        mensagem={`Tem certeza que deseja excluir "${emailParaExcluir || ''}"? O acesso ao sistema será removido imediatamente e a ação não pode ser desfeita.`}
        textoConfirmar="Apagar conta"
        variante="perigo"
        carregando={excluindo}
        onConfirmar={confirmarExclusaoUsuario}
        onCancelar={() => setEmailParaExcluir(null)}
      />

      {/* HEADER PAGE */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl shadow-sm border border-gray-100 flex flex-col md:flex-row justify-between md:items-center gap-5 w-full">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-gray-100 text-gray-700 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </span>
            Controle de Operações
          </h2>
          <p className="text-sm sm:text-base text-gray-500 mt-1">
            Gerencie as assinaturas e acessos do seu ERP SaaS.
          </p>
        </div>

        <button
          type="button"
          onClick={buscarUsuarios}
          disabled={carregando}
          className="px-5 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold rounded-xl transition-colors shadow-sm text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${carregando ? 'animate-spin' : ''}`} />
          Atualizar Dados
        </button>
      </div>

      {/* ESTATÍSTICAS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 w-full">
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Cadastrados</p>
            <p className="text-2xl font-black text-gray-900 tabular-nums">{totalUsuarios}</p>
          </div>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Lojistas Ativos</p>
            <p className="text-2xl font-black text-emerald-600 tabular-nums">{ativos}</p>
          </div>
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Inativos / Vencidos</p>
            <p className="text-2xl font-black text-orange-600 tabular-nums">{inativos}</p>
          </div>
        </div>
      </div>

      {/* BARRA DE BUSCA */}
      <div className="bg-white px-4 py-3 rounded-xl border border-gray-200 shadow-sm flex items-center gap-3">
        <Search className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <input
          type="text"
          placeholder="Buscar por e-mail ou plano..."
          value={termoBusca}
          onChange={(e) => setTermoBusca(e.target.value)}
          className="w-full bg-transparent border-none focus:outline-none text-gray-800 font-medium placeholder-gray-400 text-sm"
        />
      </div>

      {/* LISTA / TABELA DE ASSINANTES */}
      {carregando && usuarios.length === 0 ? (
        <SkeletonLista linhas={5} />
      ) : usuariosFiltrados.length === 0 ? (
        <div className="bg-white rounded-2xl shadow-sm border border-dashed border-gray-200 p-10 text-center text-gray-400 font-medium text-sm">
          Nenhum usuário encontrado.
        </div>
      ) : (
        <>
          {/* CARDS NO MOBILE */}
          <div className="md:hidden space-y-3">
            {usuariosFiltrados.map((user) => (
              <div
                key={user.email}
                className="bg-white rounded-2xl p-4 border border-gray-200 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-extrabold text-gray-900 text-sm truncate">{user.email}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <span className="text-xs font-bold text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md">
                        {user.plano}
                      </span>
                      {user.is_admin ? (
                        <span className="bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                          Admin
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 text-[10px] font-bold rounded-lg uppercase flex-shrink-0 ${
                      user.status_pagamento === 'ativo'
                        ? 'bg-emerald-100 text-emerald-800'
                        : user.status_pagamento === 'vencido'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {user.status_pagamento}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-xs font-semibold text-gray-500">
                    Venc: {user.data_vencimento ? formataDataBrasil(user.data_vencimento) : 'Sem validade'}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => abrirModalEdicao(user)}
                      className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Gerir
                    </button>
                    {!user.is_admin && (
                      <button
                        type="button"
                        onClick={() => setEmailParaExcluir(user.email)}
                        aria-label="Apagar assinante"
                        className="p-2 bg-red-50 text-red-600 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* TABELA NO DESKTOP */}
          <div className="hidden md:block bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden w-full">
            <div className="overflow-x-auto w-full">
              <table className="min-w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-xs uppercase tracking-widest text-gray-500 font-bold">
                    <th className="p-5">Conta / E-mail</th>
                    <th className="p-5 text-center">Plano</th>
                    <th className="p-5 text-center">Status</th>
                    <th className="p-5 text-center">Vencimento</th>
                    <th className="p-5 text-center">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {usuariosFiltrados.map((user) => (
                    <tr key={user.email} className="hover:bg-gray-50 transition-colors">
                      <td className="p-5">
                        <p className="font-extrabold text-gray-900 text-sm">{user.email}</p>
                        {user.is_admin ? (
                          <span className="inline-block mt-1 bg-purple-100 text-purple-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                            Administrador
                          </span>
                        ) : null}
                      </td>
                      <td className="p-5 text-center">
                        <span className="text-xs font-bold text-gray-700 bg-gray-100 px-2.5 py-1 rounded-md">
                          {user.plano}
                        </span>
                      </td>
                      <td className="p-5 text-center">
                        <span
                          className={`inline-block px-3 py-1 text-xs font-bold rounded-lg tracking-wide uppercase ${
                            user.status_pagamento === 'ativo'
                              ? 'bg-emerald-100 text-emerald-800'
                              : user.status_pagamento === 'vencido'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {user.status_pagamento}
                        </span>
                      </td>
                      <td className="p-5 text-center text-sm font-semibold text-gray-600 tabular-nums">
                        {user.data_vencimento ? formataDataBrasil(user.data_vencimento) : 'Sem validade'}
                      </td>
                      <td className="p-5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => abrirModalEdicao(user)}
                            className="px-3.5 py-2 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-bold transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" /> Gerir
                          </button>
                          {!user.is_admin && (
                            <button
                              type="button"
                              onClick={() => setEmailParaExcluir(user.email)}
                              aria-label="Apagar assinante"
                              className="p-2 bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition-colors shadow-sm cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* MODAL DE EDIÇÃO DE ASSINATURA */}
      {editandoUsuario && (
        <div
          className="fixed inset-0 bg-gray-900/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4 pt-safe pb-safe"
          onClick={() => {
            if (!salvando) setEditandoUsuario(null);
          }}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl w-full max-w-md max-h-[88dvh] overflow-y-auto animate-fade-in-down"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 sm:p-7 border-b border-gray-100 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="text-xl font-black text-gray-900">Gerenciar Assinatura</h3>
                <p className="text-sm font-medium text-gray-500 mt-1 truncate">{editandoUsuario.email}</p>
              </div>
              <button
                type="button"
                disabled={salvando}
                onClick={() => setEditandoUsuario(null)}
                aria-label="Fechar"
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="p-6 sm:p-7 space-y-5 bg-gray-50">
              <div className="flex flex-col w-full">
                <label className="mb-2 text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Status da Conta
                </label>
                <select
                  name="status_pagamento"
                  value={formEdicao.status_pagamento}
                  onChange={handleMudancaForm}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 transition-shadow shadow-sm outline-none"
                >
                  <option value="ativo">Ativo (Liberado)</option>
                  <option value="inativo">Inativo (Bloqueado)</option>
                  <option value="vencido">Vencido (Bloqueado / Cobrar)</option>
                </select>
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-2 text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Plano Vigente
                </label>
                <select
                  name="plano"
                  value={formEdicao.plano}
                  onChange={handleMudancaForm}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 transition-shadow shadow-sm outline-none"
                >
                  <option value="Dono">Dono (Vitalício)</option>
                  <option value="Teste 30 Dias">Teste 30 Dias</option>
                  <option value="Teste">Plano de Teste</option>
                  <option value="Mensal">Mensal</option>
                  <option value="Trimestral">Trimestral</option>
                  <option value="Anual">Anual</option>
                  <option value="Nenhum">Nenhum</option>
                </select>
              </div>

              <div className="flex flex-col w-full">
                <label className="mb-2 text-xs font-bold text-gray-700 uppercase tracking-wider">
                  Data de Vencimento
                </label>
                <input
                  type="date"
                  name="data_vencimento"
                  value={formEdicao.data_vencimento}
                  onChange={handleMudancaForm}
                  className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 font-bold text-gray-900 transition-shadow shadow-sm outline-none"
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-gray-200 mt-6">
                <button
                  type="button"
                  onClick={() => setEditandoUsuario(null)}
                  disabled={salvando}
                  className="w-full sm:w-auto px-5 py-3 text-gray-600 font-bold text-sm hover:bg-gray-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full sm:w-auto px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl shadow-md transition-transform transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {salvando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Salvando...
                    </>
                  ) : (
                    'Salvar Alterações'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}