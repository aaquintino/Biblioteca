import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const getEmptyForm = () => ({
  titulo: '',
  subtitulo: '',
  isbn: '',
  editora_id: '',
  categoria_id: '',
  ano_publicacao: '',
  edicao: '',
  idioma: 'Português',
  paginas: '',
  sinopse: '',
  autores: [],
  autores_nomes_texto: '',
  capa_url: '',
  capa_small_url: '',
  capa_medium_url: '',
  capa_large_url: '',
  openlibrary_id: '',
  cadastrado_via_isbn: false,
  editora_nome_nova: '',
  categoria_nome_nova: '',
  num_exemplares: 1
});

const Livros = () => {
  const [todosLivros, setTodosLivros] = useState([]);
  const [livrosFiltrados, setLivrosFiltrados] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showAddExemplaresModal, setShowAddExemplaresModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [saving, setSaving] = useState(false);
  const [isbnLoading, setIsbnLoading] = useState(false);
  const [editingLivro, setEditingLivro] = useState(null);
  const [autores, setAutores] = useState([]);
  const [editoras, setEditoras] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [formData, setFormData] = useState(getEmptyForm());
  const [isbnLookupInfo, setIsbnLookupInfo] = useState(null);
  const [addExemplaresLivro, setAddExemplaresLivro] = useState(null);
  const [addExemplaresQuantidade, setAddExemplaresQuantidade] = useState(1);
  const [addingExemplares, setAddingExemplares] = useState(false);

  const { user } = useAuth();
  const canEdit = ['admin', 'coordenador', 'bibliotecario'].includes(user?.tipo);

  const cleanIsbn = (isbn) => String(isbn || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  const parseAutoresTexto = (texto) => String(texto || '').split(';').map((s) => s.trim()).filter(Boolean);

  useEffect(() => {
    if (!showModal && !showAddExemplaresModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [showModal, showAddExemplaresModal]);

  useEffect(() => {
    fetchLivros();
    fetchSelectData();
  }, []);

  useEffect(() => {
    const termo = searchTerm.trim().toLowerCase();
    if (!termo) {
      setLivrosFiltrados(todosLivros);
      return;
    }

    setLivrosFiltrados(
      todosLivros.filter((livro) => {
        const titulo = livro.titulo?.toLowerCase() || '';
        const subtitulo = livro.subtitulo?.toLowerCase() || '';
        const isbn = livro.isbn?.toLowerCase() || '';
        const editora = livro.editora_nome?.toLowerCase() || '';
        const categoria = livro.categoria_nome?.toLowerCase() || '';
        const autoresNomes = livro.autores_nomes?.toLowerCase() || '';
        return [titulo, subtitulo, isbn, editora, categoria, autoresNomes].some((campo) => campo.includes(termo));
      })
    );
  }, [searchTerm, todosLivros]);

  const fetchLivros = async () => {
    try {
      setLoading(true);
      const response = await api.get('/livros');
      setTodosLivros(response.data || []);
      setLivrosFiltrados(response.data || []);
    } catch (error) {
      console.error('Erro ao buscar livros:', error);
      alert('Erro ao carregar livros: ' + (error.response?.data?.error || error.message));
    } finally {
      setLoading(false);
    }
  };

  const fetchSelectData = async () => {
    try {
      const [autoresRes, editorasRes, categoriasRes] = await Promise.all([
        api.get('/autores'),
        api.get('/editoras'),
        api.get('/categorias')
      ]);
      setAutores(autoresRes.data || []);
      setEditoras(editorasRes.data || []);
      setCategorias(categoriasRes.data || []);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
    }
  };


  const buildIsbnSummary = (dados, sugestoes = {}) => {
    const autoresConectados = (sugestoes.autores_ids || []).length;
    const autoresNovos = (sugestoes.autores_nomes_novos || []).length;
    const editoraStatus = sugestoes.editora_id ? 'Editora conectada a um cadastro existente.' : (sugestoes.editora_nome_nova ? 'Editora será criada ao salvar, se você mantiver este nome.' : 'Nenhuma editora sugerida.');
    const categoriaStatus = sugestoes.categoria_id ? 'Categoria conectada a um cadastro existente.' : (sugestoes.categoria_nome_nova ? 'Categoria será criada ao salvar, se você mantiver este nome.' : 'Nenhuma categoria sugerida.');
    return {
      fonte: dados.from_cache ? `${dados.fonte} (cache local)` : (dados.fonte || 'consulta externa'),
      mensagem: `ISBN localizado. ${autoresConectados} autor(es) conectado(s); ${autoresNovos} autor(es) novo(s) serão criados se você salvar. ${editoraStatus} ${categoriaStatus}`
    };
  };

  const applyIsbnLookupToForm = (dados) => {
    const sugestoes = dados.sugestoes || {};
    const autoresNovosTexto = Array.isArray(sugestoes.autores_nomes_novos) && sugestoes.autores_nomes_novos.length > 0
      ? sugestoes.autores_nomes_novos.join('; ')
      : (Array.isArray(dados.autores) ? dados.autores.join('; ') : '');

    setFormData((prev) => ({
      ...prev,
      titulo: dados.titulo ?? prev.titulo,
      subtitulo: dados.subtitulo ?? prev.subtitulo,
      ano_publicacao: dados.ano_publicacao ?? prev.ano_publicacao,
      paginas: dados.paginas ?? prev.paginas,
      sinopse: dados.sinopse ?? prev.sinopse,
      capa_url: dados.capa_url ?? prev.capa_url,
      capa_small_url: dados.capa_small_url ?? prev.capa_small_url,
      capa_medium_url: dados.capa_medium_url ?? prev.capa_medium_url,
      capa_large_url: dados.capa_large_url ?? prev.capa_large_url,
      openlibrary_id: dados.openlibrary_id ?? prev.openlibrary_id,
      cadastrado_via_isbn: true,
      autores: Array.isArray(sugestoes.autores_ids) ? sugestoes.autores_ids : prev.autores,
      autores_nomes_texto: autoresNovosTexto || prev.autores_nomes_texto,
      editora_id: sugestoes.editora_id ? String(sugestoes.editora_id) : '',
      editora_nome_nova: sugestoes.editora_id ? '' : (sugestoes.editora_nome_nova || dados.editora || ''),
      categoria_id: sugestoes.categoria_id ? String(sugestoes.categoria_id) : '',
      categoria_nome_nova: sugestoes.categoria_id ? '' : (sugestoes.categoria_nome_nova || (Array.isArray(dados.categorias) ? dados.categorias[0] : '') || '')
    }));

    setIsbnLookupInfo(buildIsbnSummary(dados, sugestoes));
  };

  const resetForm = () => {
    setEditingLivro(null);
    setFormData(getEmptyForm());
    setIsbnLookupInfo(null);
    setShowModal(false);
  };

  const closeAddExemplaresModal = () => {
    setAddExemplaresLivro(null);
    setAddExemplaresQuantidade(1);
    setShowAddExemplaresModal(false);
  };

  const openCreateModal = () => {
    setEditingLivro(null);
    setFormData(getEmptyForm());
    setIsbnLookupInfo(null);
    setShowModal(true);
  };

  const openAddExemplaresModal = async (livroRef) => {
    try {
      const livroId = typeof livroRef === 'object' ? livroRef.id : livroRef;
      const response = await api.get(`/livros/${livroId}`);
      setAddExemplaresLivro(response.data);
      setAddExemplaresQuantidade(1);
      setShowAddExemplaresModal(true);
    } catch (error) {
      console.error('Erro ao carregar livro para adicionar exemplares:', error);
      alert('Não foi possível carregar o livro para adicionar exemplares.');
    }
  };

  const handleEdit = async (livro) => {
    try {
      const response = await api.get(`/livros/${livro.id}`);
      const livroCompleto = response.data;
      setEditingLivro(livroCompleto);
      setFormData({
        titulo: livroCompleto.titulo || '',
        subtitulo: livroCompleto.subtitulo || '',
        isbn: livroCompleto.isbn || '',
        editora_id: livroCompleto.editora_id ? String(livroCompleto.editora_id) : '',
        categoria_id: livroCompleto.categoria_id ? String(livroCompleto.categoria_id) : '',
        ano_publicacao: livroCompleto.ano_publicacao || '',
        edicao: livroCompleto.edicao || '',
        idioma: livroCompleto.idioma || 'Português',
        paginas: livroCompleto.paginas || '',
        sinopse: livroCompleto.sinopse || '',
        autores: Array.isArray(livroCompleto.autores_ids) ? livroCompleto.autores_ids : [],
        autores_nomes_texto: livroCompleto.autores_nomes || '',
        capa_url: livroCompleto.capa_url || '',
        capa_small_url: livroCompleto.capa_small_url || '',
        capa_medium_url: livroCompleto.capa_medium_url || '',
        capa_large_url: livroCompleto.capa_large_url || '',
        openlibrary_id: livroCompleto.openlibrary_id || '',
        cadastrado_via_isbn: !!livroCompleto.cadastrado_via_isbn,
        editora_nome_nova: '',
        categoria_nome_nova: '',
        num_exemplares: livroCompleto.total_exemplares || livroCompleto.exemplares || 1
      });
      setIsbnLookupInfo(null);
      setShowModal(true);
    } catch (error) {
      console.error('Erro ao carregar livro para edição:', error);
      alert('Não foi possível carregar o livro para edição.');
    }
  };

  const handleBuscarPorIsbn = async () => {
    const isbn = cleanIsbn(formData.isbn);
    if (!isbn) {
      alert('Digite um ISBN válido antes de buscar.');
      return;
    }

    const livroExistente = todosLivros.find((livro) => cleanIsbn(livro.isbn) === isbn);
    if (livroExistente) {
      const querAdicionar = window.confirm(
        `Este ISBN já está cadastrado.

Livro: ${livroExistente.titulo}
ISBN: ${livroExistente.isbn || '-'}
Exemplares atuais: ${livroExistente.total_exemplares || livroExistente.exemplares || 0}

Pressione OK para adicionar exemplares a este cadastro.
Pressione Cancelar para abrir o livro existente para edição.`
      );

      if (querAdicionar) {
        setShowModal(false);
        await openAddExemplaresModal(livroExistente);
      } else {
        await handleEdit(livroExistente);
      }
      return;
    }

    try {
      setIsbnLoading(true);
      const res = await api.get(`/isbn/${isbn}`);
      const d = res.data || {};

      if (d.found_in_library && d.livro_existente) {
        const querAdicionar = window.confirm(
          `Este ISBN já está cadastrado na biblioteca.

Livro: ${d.livro_existente.titulo}
ISBN: ${d.livro_existente.isbn || '-'}

Pressione OK para adicionar exemplares a este cadastro.
Pressione Cancelar para abrir o livro existente para edição.`
        );

        if (querAdicionar) {
          setShowModal(false);
          await openAddExemplaresModal(d.livro_existente);
        } else {
          await handleEdit(d.livro_existente);
        }
        return;
      }

      applyIsbnLookupToForm(d);
      alert(`Dados carregados do ISBN (${d.from_cache ? 'cache local' : (d.fonte || 'internet')}). Confira as sugestões antes de salvar.`);
    } catch (error) {
      console.error('Erro ao buscar ISBN:', error);
      alert(error.response?.data?.error || 'Não foi possível buscar pelo ISBN.');
    } finally {
      setIsbnLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...formData,
        editora_nome_nova: formData.editora_id ? '' : formData.editora_nome_nova,
        categoria_nome_nova: formData.categoria_id ? '' : formData.categoria_nome_nova,
        autores_nomes: parseAutoresTexto(formData.autores_nomes_texto)
      };

      if (editingLivro) {
        await api.put(`/livros/${editingLivro.id}`, payload);
        await fetchLivros();
        resetForm();
        alert('Livro atualizado com sucesso!');
      } else {
        await api.post('/livros', payload);
        await fetchLivros();
        resetForm();
        alert('Livro cadastrado com sucesso!');
      }
    } catch (error) {
      console.error('Erro ao salvar livro:', error);
      const existingLivro = error.response?.data?.livro_existente;
      if (!editingLivro && error.response?.status === 409 && existingLivro) {
        const querAdicionar = window.confirm(
          `Já existe um livro cadastrado com este ISBN.\n\nLivro: ${existingLivro.titulo}\nISBN: ${existingLivro.isbn || '-'}\n\nPressione OK para adicionar exemplares ao cadastro existente.\nPressione Cancelar para abrir o cadastro existente para edição.`
        );
        if (querAdicionar) {
          resetForm();
          await openAddExemplaresModal(existingLivro);
        } else {
          await handleEdit(existingLivro);
        }
      } else {
        alert(error.response?.data?.error || 'Erro ao salvar livro');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAutorChange = (e) => {
    const selectedOptions = Array.from(e.target.selectedOptions, (option) => parseInt(option.value, 10));
    setFormData({ ...formData, autores: selectedOptions });
  };

  const handleAdicionarExemplares = async (e) => {
    e.preventDefault();

    const quantidade = Number(addExemplaresQuantidade);
    if (!addExemplaresLivro || !quantidade || quantidade < 1) {
      alert('Informe uma quantidade válida de exemplares.');
      return;
    }

    const atuais = Number(addExemplaresLivro.total_exemplares || addExemplaresLivro.exemplares || 0);
    const disponiveis = Number(addExemplaresLivro.exemplares_disponiveis || 0);
    const novoTotal = atuais + quantidade;
    const novaDisponibilidade = disponiveis + quantidade;

    const confirmado = window.confirm(
      `Confirme os dados antes de adicionar os exemplares:\n\nLivro: ${addExemplaresLivro.titulo}\nISBN: ${addExemplaresLivro.isbn || '-'}\nAutor(es): ${addExemplaresLivro.autores_nomes || '-'}\nExemplares atuais: ${atuais}\nDisponíveis hoje: ${disponiveis}\nQuantidade a adicionar: ${quantidade}\nNovo total previsto: ${novoTotal}\nNova disponibilidade prevista: ${novaDisponibilidade}`
    );

    if (!confirmado) return;

    try {
      setAddingExemplares(true);
      await api.post(`/livros/${addExemplaresLivro.id}/exemplares`, { quantidade });
      await fetchLivros();
      closeAddExemplaresModal();
      alert(`${quantidade} exemplar(es) adicionado(s) com sucesso!`);
    } catch (error) {
      console.error('Erro ao adicionar exemplares:', error);
      alert(error.response?.data?.error || 'Erro ao adicionar exemplares.');
    } finally {
      setAddingExemplares(false);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <div>
          <h1 style={styles.title}>Livros</h1>
          <p style={styles.subtitle}>Gerenciamento do acervo bibliográfico</p>
        </div>

        {canEdit && (
          <button onClick={openCreateModal} style={styles.btnAdd}>
            <span style={{ fontSize: '20px' }}>+</span>
            Novo Livro
          </button>
        )}
      </div>

      <div style={styles.searchBox}>
        <input type="text" placeholder="Digite título, autor, ISBN, editora ou categoria..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={styles.searchInput} />
        {searchTerm && <button onClick={() => setSearchTerm('')} style={styles.clearBtn}>✕</button>}
      </div>

      {loading ? (
        <div style={styles.loading}>Carregando livros...</div>
      ) : (
        <div style={styles.tableContainer}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Título</th>
                <th style={styles.th}>Autor(es)</th>
                <th style={styles.th}>ISBN</th>
                <th style={styles.th}>Editora</th>
                <th style={styles.th}>Categoria</th>
                <th style={styles.th}>Exemplares</th>
                {canEdit && <th style={styles.th}>Ações</th>}
              </tr>
            </thead>
            <tbody>
              {livrosFiltrados.length === 0 ? (
                <tr><td colSpan={canEdit ? 7 : 6} style={styles.emptyState}>{searchTerm ? `Nenhum livro encontrado com "${searchTerm}"` : 'Nenhum livro cadastrado'}</td></tr>
              ) : livrosFiltrados.map((livro) => (
                <tr key={livro.id} style={styles.tr}>
                  <td style={styles.td}><strong>{livro.titulo}</strong>{livro.subtitulo && <div style={styles.subInfo}>{livro.subtitulo}</div>}</td>
                  <td style={styles.td}>{livro.autores_nomes || '-'}</td>
                  <td style={styles.td}>{livro.isbn || '-'}</td>
                  <td style={styles.td}>{livro.editora_nome || '-'}</td>
                  <td style={styles.td}>{livro.categoria_nome || '-'}</td>
                  <td style={styles.td}><span style={Number(livro.exemplares_disponiveis) > 0 ? styles.badgeSuccess : styles.badgeDanger}>{livro.exemplares_disponiveis || 0}/{livro.total_exemplares || 0}</span></td>
                  {canEdit && (
                    <td style={styles.td}>
                      <div style={styles.actionsWrap}>
                        <button style={styles.btnEdit} onClick={() => handleEdit(livro)}>Editar</button>
                        <button style={styles.btnAddCopies} onClick={() => openAddExemplaresModal(livro)}>Exemplares</button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && resetForm()}>
          <div style={styles.modalContent}>
            <div style={styles.modalHeader}>
              <h2>{editingLivro ? 'Editar Livro' : 'Novo Livro'}</h2>
              <button onClick={resetForm} style={styles.btnClose}>×</button>
            </div>

            <form onSubmit={handleSubmit} style={styles.form}>
              <div style={styles.inputGroup}>
                <label style={styles.label}>Título *</label>
                <input type="text" value={formData.titulo} onChange={(e) => setFormData({ ...formData, titulo: e.target.value })} required style={styles.input} />
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Subtítulo</label>
                <input type="text" value={formData.subtitulo} onChange={(e) => setFormData({ ...formData, subtitulo: e.target.value })} style={styles.input} />
              </div>
              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>ISBN</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="text" value={formData.isbn} onChange={(e) => setFormData({ ...formData, isbn: e.target.value })} style={{ ...styles.input, flex: 1 }} />
                    <button type="button" onClick={handleBuscarPorIsbn} disabled={isbnLoading} style={{ ...styles.btnSecondary, opacity: isbnLoading ? 0.7 : 1 }}>{isbnLoading ? 'Buscando…' : 'Buscar'}</button>
                  </div>
                </div>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Ano de Publicação</label>
                  <input type="number" value={formData.ano_publicacao} onChange={(e) => setFormData({ ...formData, ano_publicacao: e.target.value })} style={styles.input} min="1500" max="2100" />
                </div>
              </div>

              {isbnLookupInfo && (
                <div style={styles.lookupInfoCard}>
                  <div style={styles.lookupInfoTitle}>Consulta ISBN: {isbnLookupInfo.fonte}</div>
                  <div style={styles.lookupInfoText}>{isbnLookupInfo.mensagem}</div>
                </div>
              )}

              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Editora</label>
                  <select value={formData.editora_id} onChange={(e) => setFormData({ ...formData, editora_id: e.target.value, editora_nome_nova: e.target.value ? '' : formData.editora_nome_nova })} style={styles.input}>
                    <option value="">Selecione uma editora</option>
                    {editoras.map((editora) => <option key={editora.id} value={editora.id}>{editora.nome}</option>)}
                  </select>
                  <div style={styles.helperText}>Se não encontrar, digite abaixo e o sistema criará a editora ao salvar.</div>
                  <input type="text" value={formData.editora_nome_nova} onChange={(e) => setFormData({ ...formData, editora_nome_nova: e.target.value, editora_id: '' })} style={styles.input} placeholder="Nova editora" />
                </div>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Categoria</label>
                  <select value={formData.categoria_id} onChange={(e) => setFormData({ ...formData, categoria_id: e.target.value, categoria_nome_nova: e.target.value ? '' : formData.categoria_nome_nova })} style={styles.input}>
                    <option value="">Selecione uma categoria</option>
                    {categorias.map((categoria) => <option key={categoria.id} value={categoria.id}>{categoria.nome}</option>)}
                  </select>
                  <div style={styles.helperText}>Se não encontrar, digite abaixo e o sistema criará a categoria ao salvar.</div>
                  <input type="text" value={formData.categoria_nome_nova} onChange={(e) => setFormData({ ...formData, categoria_nome_nova: e.target.value, categoria_id: '' })} style={styles.input} placeholder="Nova categoria" />
                </div>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Autor(es) - segure Ctrl para selecionar múltiplos</label>
                <select multiple value={formData.autores} onChange={handleAutorChange} style={{ ...styles.input, minHeight: '100px' }}>
                  {autores.map((autor) => <option key={autor.id} value={autor.id}>{autor.nome}</option>)}
                </select>
                <div style={styles.helperText}>{formData.autores.length > 0 && `${formData.autores.length} autor(es) selecionado(s)`}</div>
                <label style={styles.label}>Autores a criar/conectar (texto) - separe por ";"</label>
                <input type="text" value={formData.autores_nomes_texto} onChange={(e) => setFormData({ ...formData, autores_nomes_texto: e.target.value })} style={styles.input} placeholder="Autor 1; Autor 2; Autor 3" />
                <div style={styles.helperText}>Os autores digitados aqui serão procurados primeiro; se não existirem, serão criados ao salvar.</div>
              </div>
              <div style={styles.row}>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Edição</label>
                  <input type="text" value={formData.edicao} onChange={(e) => setFormData({ ...formData, edicao: e.target.value })} style={styles.input} />
                </div>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Idioma</label>
                  <select value={formData.idioma} onChange={(e) => setFormData({ ...formData, idioma: e.target.value })} style={styles.input}>
                    <option value="Português">Português</option>
                    <option value="Inglês">Inglês</option>
                    <option value="Espanhol">Espanhol</option>
                    <option value="Francês">Francês</option>
                    <option value="Alemão">Alemão</option>
                    <option value="Outro">Outro</option>
                  </select>
                </div>
                <div style={styles.inputGroup}>
                  <label style={styles.label}>Páginas</label>
                  <input type="number" value={formData.paginas} onChange={(e) => setFormData({ ...formData, paginas: e.target.value })} style={styles.input} min="1" />
                </div>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Número de Exemplares *</label>
                <input type="number" value={formData.num_exemplares} onChange={(e) => setFormData({ ...formData, num_exemplares: e.target.value })} required disabled={!!editingLivro} style={{ ...styles.input, opacity: editingLivro ? 0.7 : 1 }} min="1" max="100" />
                <div style={styles.helperText}>
                  {editingLivro ? 'A quantidade inicial não é alterada nesta edição. Use a ação "Exemplares" para acrescentar novas cópias com confirmação.' : `Serão criados ${formData.num_exemplares} exemplar(es) deste livro.`}
                </div>
                {editingLivro && (
                  <div style={{ marginTop: '10px' }}>
                    <button type="button" onClick={() => { setShowModal(false); openAddExemplaresModal(editingLivro); }} style={styles.btnAddCopiesInline}>
                      Adicionar exemplares a este livro
                    </button>
                  </div>
                )}
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Sinopse</label>
                <textarea value={formData.sinopse} onChange={(e) => setFormData({ ...formData, sinopse: e.target.value })} style={{ ...styles.input, minHeight: '100px', resize: 'vertical' }} />
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={resetForm} style={styles.btnCancel} disabled={saving}>Cancelar</button>
                <button type="submit" style={styles.btnSave} disabled={saving}>{saving ? 'Salvando...' : editingLivro ? 'Salvar alterações' : 'Cadastrar Livro'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddExemplaresModal && addExemplaresLivro && (
        <div style={styles.modal} onClick={(e) => e.target === e.currentTarget && closeAddExemplaresModal()}>
          <div style={styles.modalSmallContent}>
            <div style={styles.modalHeader}>
              <h2>Adicionar exemplares</h2>
              <button onClick={closeAddExemplaresModal} style={styles.btnClose}>×</button>
            </div>

            <form onSubmit={handleAdicionarExemplares} style={styles.form}>
              <div style={styles.summaryCard}>
                <div><strong>Livro:</strong> {addExemplaresLivro.titulo}</div>
                <div><strong>ISBN:</strong> {addExemplaresLivro.isbn || '-'}</div>
                <div><strong>Autor(es):</strong> {addExemplaresLivro.autores_nomes || '-'}</div>
                <div><strong>Exemplares atuais:</strong> {addExemplaresLivro.total_exemplares || addExemplaresLivro.exemplares || 0}</div>
                <div><strong>Disponíveis:</strong> {addExemplaresLivro.exemplares_disponiveis || 0}</div>
              </div>

              <div style={styles.inputGroup}>
                <label style={styles.label}>Quantidade a adicionar *</label>
                <input
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={addExemplaresQuantidade}
                  onChange={(e) => setAddExemplaresQuantidade(e.target.value)}
                  style={styles.input}
                />
                <div style={styles.helperText}>
                  O sistema vai criar novos códigos sequenciais e pedir sua confirmação antes de gravar.
                </div>
              </div>

              <div style={styles.modalFooter}>
                <button type="button" onClick={closeAddExemplaresModal} style={styles.btnCancel} disabled={addingExemplares}>Cancelar</button>
                <button type="submit" style={styles.btnSave} disabled={addingExemplares}>{addingExemplares ? 'Adicionando...' : 'Confirmar e adicionar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

const styles = {
  page: { padding: '24px', maxWidth: '1400px', margin: '0 auto' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' },
  title: { fontSize: '28px', color: '#1B5E4E', marginBottom: '4px' },
  subtitle: { color: '#64748b', fontSize: '14px' },
  btnAdd: { background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: 'white', border: 'none', padding: '12px 24px', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '15px' },
  btnSecondary: { background: '#e2e8f0', color: '#0f172a', border: '1px solid #cbd5e1', padding: '12px 14px', borderRadius: '8px', fontWeight: '700', cursor: 'pointer', fontSize: '13px' },
  searchBox: { background: 'white', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', border: '2px solid #e2e8f0' },
  searchInput: { flex: 1, border: 'none', outline: 'none', fontSize: '15px', color: '#0f172a' },
  clearBtn: { border: 'none', background: 'none', cursor: 'pointer', color: '#64748b', fontSize: '18px' },
  loading: { background: 'white', borderRadius: '12px', padding: '24px', color: '#64748b' },
  tableContainer: { background: 'white', borderRadius: '12px', overflow: 'hidden', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  table: { width: '100%', borderCollapse: 'collapse' },
  th: { padding: '16px', textAlign: 'left', background: '#f8fafc', color: '#475569', fontSize: '13px', fontWeight: '600', borderBottom: '1px solid #e2e8f0' },
  td: { padding: '16px', borderBottom: '1px solid #f1f5f9', color: '#334155', verticalAlign: 'top' },
  tr: { transition: 'background 0.2s' },
  emptyState: { textAlign: 'center', padding: '40px', color: '#94a3b8' },
  subInfo: { fontSize: '12px', color: '#64748b', marginTop: '2px' },
  badgeSuccess: { background: '#dcfce7', color: '#166534', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '700' },
  badgeDanger: { background: '#fee2e2', color: '#b91c1c', padding: '4px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: '700' },
  actionsWrap: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
  btnEdit: { border: '1px solid #cbd5e1', background: '#fff', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 600 },
  btnAddCopies: { border: '1px solid #1B5E4E', color: '#1B5E4E', background: '#ecfdf5', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700 },
  btnAddCopiesInline: { border: '1px solid #1B5E4E', color: '#1B5E4E', background: '#ecfdf5', padding: '10px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: 700 },
  modal: { position: 'fixed', inset: 0, background: 'rgba(15,23,42,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', zIndex: 30, overflowY: 'auto' },
  modalContent: { background: 'white', borderRadius: '16px', width: '100%', maxWidth: '900px', maxHeight: '90vh', overflowY: 'auto' },
  modalSmallContent: { background: 'white', borderRadius: '16px', width: '100%', maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' },
  modalHeader: { padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  btnClose: { border: 'none', background: 'transparent', fontSize: '28px', cursor: 'pointer', lineHeight: 1 },
  form: { padding: '24px', display: 'flex', flexDirection: 'column', gap: '18px' },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 },
  row: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' },
  label: { fontSize: '14px', fontWeight: '600', color: '#1B5E4E' },
  input: { padding: '12px', border: '1px solid #cbd5e1', borderRadius: '10px', fontSize: '14px' },
  helperText: { fontSize: '12px', color: '#64748b' },
  lookupInfoCard: { background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '12px', padding: '14px 16px', color: '#1e3a8a' },
  lookupInfoTitle: { fontSize: '13px', fontWeight: 700, marginBottom: '6px' },
  lookupInfoText: { fontSize: '13px', lineHeight: 1.5 },
  summaryCard: { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px', display: 'grid', gap: '8px', color: '#334155' },
  modalFooter: { display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' },
  btnCancel: { padding: '12px 18px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' },
  btnSave: { padding: '12px 18px', borderRadius: '10px', border: 'none', background: 'linear-gradient(135deg, #1B5E4E 0%, #2B8A7B 100%)', color: '#fff', fontWeight: 600, cursor: 'pointer' }
};

export default Livros;
