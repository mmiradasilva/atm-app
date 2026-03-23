const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR  = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'pedidos.json');

// ensure data directory and file exist on first run
if (!fs.existsSync(DATA_DIR))  fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]');

app.use(express.json());
app.get('/', (req, res) => res.redirect('/formulario.html'));
app.use(express.static(__dirname));

/* ── helpers ── */
function readPedidos() {
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function writePedidos(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

/* ── valid state transitions ── */
const TRANSITIONS = {
  RASCUNHO:   ['SUBMETIDO'],
  SUBMETIDO:  ['EM_REVISAO'],
  EM_REVISAO: ['APROVADO', 'REJEITADO'],
  APROVADO:   [],
  REJEITADO:  [],
};

/* ── POST /api/pedidos — create ── */
app.post('/api/pedidos', (req, res) => {
  const pedidos = readPedidos();
  const novo = {
    id: Date.now().toString(),
    estado: 'SUBMETIDO',
    criadoEm: new Date().toISOString(),
    atualizadoEm: new Date().toISOString(),
    historico: [{ estado: 'SUBMETIDO', em: new Date().toISOString() }],
    dados: req.body,
  };
  pedidos.push(novo);
  writePedidos(pedidos);
  res.status(201).json(novo);
});

/* ── GET /api/pedidos — list ── */
app.get('/api/pedidos', (req, res) => {
  res.json(readPedidos());
});

/* ── GET /api/pedidos/:id — detail ── */
app.get('/api/pedidos/:id', (req, res) => {
  const pedido = readPedidos().find(p => p.id === req.params.id);
  if (!pedido) return res.status(404).json({ erro: 'Não encontrado' });
  res.json(pedido);
});

/* ── PATCH /api/pedidos/:id/estado — transition ── */
app.patch('/api/pedidos/:id/estado', (req, res) => {
  const { novoEstado, nota } = req.body;
  const pedidos = readPedidos();
  const pedido = pedidos.find(p => p.id === req.params.id);

  if (!pedido) return res.status(404).json({ erro: 'Não encontrado' });

  const allowed = TRANSITIONS[pedido.estado] || [];
  if (!allowed.includes(novoEstado)) {
    return res.status(400).json({
      erro: `Transição inválida: ${pedido.estado} → ${novoEstado}`,
      permitidas: allowed,
    });
  }

  pedido.estado = novoEstado;
  pedido.atualizadoEm = new Date().toISOString();
  pedido.historico.push({ estado: novoEstado, em: new Date().toISOString(), nota: nota || null });

  writePedidos(pedidos);
  res.json(pedido);
});

app.listen(PORT, () => {
  console.log(`Servidor a correr em http://localhost:${PORT}`);
  console.log(`  Formulário: http://localhost:${PORT}/formulario.html`);
  console.log(`  Dashboard:  http://localhost:${PORT}/dashboard.html`);
});
