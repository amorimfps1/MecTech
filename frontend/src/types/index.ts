export type StatusOS =
  | 'aberta'
  | 'diagnostico'
  | 'aguardando'
  | 'aprovada'
  | 'execucao'
  | 'concluida'
  | 'entregue'
  | 'cancelada';

export interface UserPermissions {
  pode_cadastrar: boolean;
  pode_executar: boolean;
  pode_estoque: boolean;
  pode_financeiro: boolean;
  pode_configurar: boolean;
  pode_equipe: boolean;
}

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  is_superuser: boolean;
  groups: string[];
  funcionario: {
    id: number;
    nome: string;
    cargo: string;
    especialidade: string;
  } | null;
  permissions: UserPermissions;
}

export interface OrdemResumo {
  id: number;
  numero: string;
  status: StatusOS;
  status_label: string;
  aberto_em: string;
  atualizado_em: string;
  previsao_entrega: string | null;
  concluido_em: string | null;
  quilometragem: number;
  reclamacao: string;
  versao: number;
  versao_aprovada: number | null;
  total: string;
  pago: string;
  saldo: string;
  cliente: {
    id: number;
    nome: string;
    telefone: string;
  };
  veiculo: {
    id: number;
    placa: string;
    marca: string;
    modelo: string;
    ano_modelo: number | null;
  };
  mecanico: {
    id: number;
    nome: string;
    especialidade: string;
  } | null;
}

export interface ItemServico {
  id: number;
  servico_id: number;
  nome: string;
  quantidade: number;
  preco_unitario: string;
  subtotal: string;
  realizado_em: string | null;
  realizado_por: string | null;
}

export interface ItemPeca {
  id: number;
  peca_id: number;
  sku: string;
  estoque_atual: number;
  nome: string;
  quantidade: number;
  preco_unitario: string;
  subtotal: string;
}

export interface EventoOS {
  id: number;
  descricao: string;
  usuario: string;
  criado_em: string;
}

export interface PagamentoOS {
  id: number;
  forma: 'pix' | 'dinheiro' | 'credito' | 'debito';
  forma_label: string;
  valor: string;
  recebido_em: string;
  usuario: string;
}

export interface OrdemDetalhe extends Omit<OrdemResumo, 'cliente' | 'veiculo'> {
  diagnostico: string;
  observacoes: string;
  tipo_desconto: 'nenhum' | 'fixo' | 'percentual';
  valor_desconto: string;
  mao_de_obra: string;
  valor_pecas: string;
  desconto: string;
  cliente: {
    id: number;
    nome: string;
    documento: string | null;
    telefone: string;
    email: string;
  };
  veiculo: {
    id: number;
    placa: string;
    marca: string;
    modelo: string;
    ano_fabricacao: number | null;
    ano_modelo: number | null;
    cor: string;
    motorizacao: string;
    combustivel: string;
    chassi: string;
    quilometragem: number;
  };
  acoes: { slug: StatusOS; rotulo: string }[];
  permissoes: {
    pode_editar_tecnico: boolean;
    pode_atribuir: boolean;
    pode_editar_itens: boolean;
    pode_registrar_servico: boolean;
    pode_pagar: boolean;
    pode_imprimir: boolean;
  };
  itens_servico: ItemServico[];
  itens_peca: ItemPeca[];
  eventos: EventoOS[];
  pagamentos: PagamentoOS[];
}

export interface Indicador {
  key: string;
  rotulo: string;
  valor: string | number;
  valor_formatado?: string;
  tipo?: 'numero' | 'moeda';
  icone: string;
}

export interface DashboardData {
  indicadores: Indicador[];
  recentes: OrdemResumo[];
  alertas: {
    id: number;
    sku: string;
    nome: string;
    categoria: string;
    quantidade: number;
    estoque_minimo: number;
  }[];
  atividades: {
    id: number;
    ordem_id: number;
    ordem_numero: string;
    descricao: string;
    usuario: string;
    criado_em: string;
  }[];
  graficos: {
    meses: string[];
    receitas: string[];
    status: string[];
    contagens: number[];
  };
}

export interface PecaEstoque {
  id: number;
  sku: string;
  nome: string;
  fabricante: string;
  categoria: string;
  categoria_id: number;
  quantidade: number;
  estoque_minimo: number;
  preco_venda: string;
  preco_custo: string;
  ativo: boolean;
  critico: boolean;
}

export interface MovimentoEstoque {
  id: number;
  peca_id: number;
  peca_nome: string;
  peca_sku: string;
  tipo: 'entrada' | 'saida' | 'ajuste' | 'consumo' | 'estorno';
  tipo_label: string;
  variacao: number;
  saldo_apos: number;
  motivo: string;
  usuario: string;
  ordem_id: number | null;
  criado_em: string;
}

export interface EstoqueResponse {
  pecas: PecaEstoque[];
  movimentos: MovimentoEstoque[];
  alertas_count: number;
  pagination: { page: number; num_pages: number; total: number };
}

export interface FinanceiroResponse {
  indicadores: Indicador[];
  pagamentos: {
    id: number;
    ordem_id: number;
    ordem_numero: string;
    cliente: string;
    forma: string;
    forma_label: string;
    valor: string;
    recebido_em: string;
    usuario: string;
  }[];
  pendencias: {
    ordem_id: number;
    ordem_numero: string;
    placa: string;
    cliente: string;
    total: string;
    pago: string;
    saldo: string;
  }[];
  graficos: {
    meses: string[];
    receitas: string[];
    status: string[];
    contagens: number[];
  };
}

export interface BuscaGlobalResponse {
  ordens: {
    id: number;
    numero: string;
    placa: string;
    modelo: string;
    cliente: string;
    status: StatusOS;
    status_label: string;
  }[];
  veiculos: {
    id: number;
    placa: string;
    marca: string;
    modelo: string;
    proprietario: string;
  }[];
  clientes: {
    id: number;
    nome: string;
    documento: string | null;
    telefone: string;
  }[];
}

export type ModuloCadastro =
  | 'clientes'
  | 'veiculos'
  | 'funcionarios'
  | 'servicos'
  | 'pecas'
  | 'categorias-servicos'
  | 'categorias-pecas';
