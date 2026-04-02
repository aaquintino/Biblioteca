const express = require('express');
const ExcelJS = require('exceljs');
const pool = require('../config/database');

const router = express.Router();

router.get('/membros', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('membros');

  const { rows } = await pool.query(
    `SELECT
       id,
       biblioteca_id,
       nome_completo,
       email,
       telefone,
       celular,
       cpf,
       professor_ebd,
       ativo
     FROM membros
     WHERE biblioteca_id = $1
     ORDER BY nome_completo`,
    [biblioteca_id]
  );

  ws.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Biblioteca ID', key: 'biblioteca_id', width: 14 },
    { header: 'Nome', key: 'nome_completo', width: 40 },
    { header: 'E-mail', key: 'email', width: 28 },
    { header: 'Telefone', key: 'telefone', width: 16 },
    { header: 'Celular', key: 'celular', width: 16 },
    { header: 'CPF', key: 'cpf', width: 16 },
    { header: 'Professor EBD', key: 'professor_ebd', width: 16 },
    { header: 'Ativo', key: 'ativo', width: 10 }
  ];

  rows.forEach((row) => ws.addRow(row));

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="membros.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

router.get('/livros', async (req, res) => {
  const biblioteca_id = req.usuario?.biblioteca_id || 1;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('livros');

  const { rows } = await pool.query(
    `SELECT
       l.id,
       l.biblioteca_id,
       l.tipo,
       l.codigo,
       l.titulo,
       l.subtitulo,
       l.isbn,
       l.ano_publicacao AS ano,
       l.edicao,
       STRING_AGG(DISTINCT a.nome, ', ' ORDER BY a.nome) AS autores,
       ed.nome AS editora,
       c.nome AS categoria,
       l.sinopse,
       l.idioma,
       l.openlibrary_id,
       l.cadastrado_via_isbn,
       COALESCE(COUNT(DISTINCT ex.id), 0)::int AS exemplares,
       COALESCE(COUNT(DISTINCT ex.id) FILTER (WHERE ex.disponivel = true), 0)::int AS exemplares_disponiveis,
       l.ativo,
       l.paginas
     FROM livros l
     LEFT JOIN livro_autores la ON la.livro_id = l.id
     LEFT JOIN autores a ON a.id = la.autor_id
     LEFT JOIN editoras ed ON ed.id = l.editora_id
     LEFT JOIN categorias c ON c.id = l.categoria_id
     LEFT JOIN exemplares ex ON ex.livro_id = l.id
     WHERE l.biblioteca_id = $1
     GROUP BY l.id, ed.nome, c.nome
     ORDER BY l.titulo`,
    [biblioteca_id]
  );

  ws.columns = [
    { header: 'ID', key: 'id', width: 10 },
    { header: 'Biblioteca ID', key: 'biblioteca_id', width: 14 },
    { header: 'Tipo', key: 'tipo', width: 14 },
    { header: 'Código', key: 'codigo', width: 16 },
    { header: 'Título', key: 'titulo', width: 42 },
    { header: 'Subtítulo', key: 'subtitulo', width: 28 },
    { header: 'ISBN', key: 'isbn', width: 18 },
    { header: 'Ano', key: 'ano', width: 10 },
    { header: 'Edição', key: 'edicao', width: 12 },
    { header: 'Autor(es)', key: 'autores', width: 32 },
    { header: 'Editora', key: 'editora', width: 22 },
    { header: 'Categoria', key: 'categoria', width: 22 },
    { header: 'Sinopse', key: 'sinopse', width: 60 },
    { header: 'Idioma', key: 'idioma', width: 14 },
    { header: 'OpenLibrary ID', key: 'openlibrary_id', width: 18 },
    { header: 'Cadastrado via ISBN', key: 'cadastrado_via_isbn', width: 18 },
    { header: 'Exemplares', key: 'exemplares', width: 12 },
    { header: 'Exemplares Disponíveis', key: 'exemplares_disponiveis', width: 20 },
    { header: 'Ativo', key: 'ativo', width: 10 },
    { header: 'Páginas', key: 'paginas', width: 10 }
  ];

  rows.forEach((row) => ws.addRow(row));

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="livros.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

module.exports = router;
