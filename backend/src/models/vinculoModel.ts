import { ResultSetHeader, RowDataPacket } from 'mysql2';
import { pool } from '../config/database';

export type StatusVinculo = 'PENDENTE' | 'ATIVO' | 'RECUSADO' | 'ENCERRADO';
export type OrigemVinculo = 'PACIENTE' | 'MEDICO';

export interface IVinculo {
  id: number;
  paciente_id: number;
  medico_id: number;
  origem: OrigemVinculo;
  status: StatusVinculo;
  lesao_origem_id: number | null;
  criado_em: Date | string;
  atualizado_em: Date | string;
}

export class VinculoModel {
  // Buscar médicos ativos por nome ou CRM (para o paciente convidar)
  static async buscarMedicos(termo: string): Promise<RowDataPacket[]> {
    const likeTermo = `%${termo}%`;
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, nome, crm, especialidade
       FROM usuarios
       WHERE tipo_usuario = 'PROFISSIONAL'
         AND ativo = 1
         AND (nome LIKE ? OR crm LIKE ?)
       ORDER BY nome ASC
       LIMIT 20`,
      [likeTermo, likeTermo]
    );
    return rows;
  }

  // Buscar pacientes ativos por nome ou CPF (para o médico adicionar)
  static async buscarPacientes(termo: string): Promise<RowDataPacket[]> {
    const likeNome = `%${termo}%`;
    const cpfDigitos = termo.replace(/\D/g, '');

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, nome, cpf
       FROM usuarios
       WHERE tipo_usuario = 'CLIENTE'
         AND ativo = 1
         AND (nome LIKE ? OR (? != '' AND cpf = ?))
       ORDER BY nome ASC
       LIMIT 20`,
      [likeNome, cpfDigitos, cpfDigitos]
    );
    return rows;
  }

  // Validar se o ID pertence a um usuário ativo do tipo esperado
  static async buscarUsuarioAtivoPorTipo(
    usuarioId: number,
    tipo: 'CLIENTE' | 'PROFISSIONAL'
  ): Promise<RowDataPacket | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, nome, email, tipo_usuario, crm, especialidade
       FROM usuarios
       WHERE id = ? AND tipo_usuario = ? AND ativo = 1`,
      [usuarioId, tipo]
    );
    return rows[0] ?? null;
  }

  // Verificar vínculo PENDENTE ou ATIVO já existente entre o par paciente-médico
  static async buscarVinculoAberto(
    pacienteId: number,
    medicoId: number
  ): Promise<IVinculo | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM vinculos_paciente_medico
       WHERE paciente_id = ? AND medico_id = ? AND status IN ('PENDENTE', 'ATIVO')
       ORDER BY id DESC
       LIMIT 1`,
      [pacienteId, medicoId]
    );
    return rows.length > 0 ? (rows[0] as IVinculo) : null;
  }

  // Verificar se existe vínculo ATIVO (usado para liberar acesso clínico do médico)
  static async verificarVinculoAtivo(
    medicoId: number,
    pacienteId: number
  ): Promise<IVinculo | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM vinculos_paciente_medico
       WHERE medico_id = ? AND paciente_id = ? AND status = 'ATIVO'
       LIMIT 1`,
      [medicoId, pacienteId]
    );
    return rows.length > 0 ? (rows[0] as IVinculo) : null;
  }

  // Buscar vínculo pelo ID
  static async buscarPorId(vinculoId: number): Promise<IVinculo | null> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT * FROM vinculos_paciente_medico WHERE id = ?`,
      [vinculoId]
    );
    return rows.length > 0 ? (rows[0] as IVinculo) : null;
  }

  // Criar novo registro de vínculo (PENDENTE quando paciente convida, ATIVO quando médico adiciona)
  static async criar(dados: {
    paciente_id: number;
    medico_id: number;
    origem: OrigemVinculo;
    status: StatusVinculo;
    lesao_origem_id?: number | null;
  }): Promise<number> {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO vinculos_paciente_medico (paciente_id, medico_id, origem, status, lesao_origem_id)
       VALUES (?, ?, ?, ?, ?)`,
      [
        dados.paciente_id,
        dados.medico_id,
        dados.origem,
        dados.status,
        dados.lesao_origem_id || null
      ]
    );
    return result.insertId;
  }

  // Atualizar status do vínculo (ATIVO, RECUSADO ou ENCERRADO)
  static async atualizarStatus(vinculoId: number, status: StatusVinculo): Promise<boolean> {
    const [result] = await pool.query<ResultSetHeader>(
      `UPDATE vinculos_paciente_medico SET status = ? WHERE id = ?`,
      [status, vinculoId]
    );
    return result.affectedRows > 0;
  }

  // Listar convites pendentes recebidos pelo médico (tela de notificações)
  static async listarConvitesPendentesMedico(medicoId: number): Promise<RowDataPacket[]> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT v.id AS vinculo_id,
              v.status,
              v.criado_em,
              p.id AS paciente_id,
              p.nome AS paciente_nome,
              p.email AS paciente_email,
              l.id AS lesao_id,
              l.nome_identificacao AS lesao_nome,
              l.localizacao_corpo AS lesao_localizacao
       FROM vinculos_paciente_medico v
       INNER JOIN usuarios p ON v.paciente_id = p.id
       LEFT JOIN lesoes l ON v.lesao_origem_id = l.id
       WHERE v.medico_id = ? AND v.status = 'PENDENTE'
       ORDER BY v.criado_em DESC`,
      [medicoId]
    );
    return rows;
  }

  // Listar pacientes ativos do médico
  static async listarPacientesDoMedico(medicoId: number): Promise<RowDataPacket[]> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT v.id AS vinculo_id,
              v.origem,
              v.status,
              v.atualizado_em AS vinculado_em,
              p.id AS paciente_id,
              p.nome AS paciente_nome,
              p.email AS paciente_email,
              p.telefone AS paciente_telefone,
              (SELECT COUNT(*) FROM lesoes l WHERE l.usuario_id = p.id) AS total_lesoes
       FROM vinculos_paciente_medico v
       INNER JOIN usuarios p ON v.paciente_id = p.id
       WHERE v.medico_id = ? AND v.status = 'ATIVO'
       ORDER BY p.nome ASC`,
      [medicoId]
    );
    return rows;
  }

  // Listar médicos vinculados (ativos ou pendentes) do paciente
  static async listarMedicosDoPaciente(pacienteId: number): Promise<RowDataPacket[]> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT v.id AS vinculo_id,
              v.origem,
              v.status,
              v.criado_em,
              m.id AS medico_id,
              m.nome AS medico_nome,
              m.crm AS medico_crm,
              m.especialidade AS medico_especialidade,
              m.email AS medico_email
       FROM vinculos_paciente_medico v
       INNER JOIN usuarios m ON v.medico_id = m.id
       WHERE v.paciente_id = ? AND v.status IN ('ATIVO', 'PENDENTE')
       ORDER BY v.atualizado_em DESC`,
      [pacienteId]
    );
    return rows;
  }

  // Buscar registros do diário da pele de um paciente específico
  static async listarDiarioPaciente(pacienteId: number): Promise<RowDataPacket[]> {
    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT id, data_registro, mudancas_percebidas, sintomas, exposicao_solar, url_foto
       FROM diario_pele
       WHERE usuario_id = ?
       ORDER BY data_registro DESC`,
      [pacienteId]
    );
    return rows;
  }

  // Listar mensagens de um vínculo e marcar mensagens recebidas como lidas
  static async listarMensagens(vinculoId: number, leitorId: number): Promise<RowDataPacket[]> {
    await pool.query(
      `UPDATE mensagens
       SET lida = 1
       WHERE vinculo_id = ? AND remetente_id != ? AND lida = 0`,
      [vinculoId, leitorId]
    );

    const [rows] = await pool.query<RowDataPacket[]>(
      `SELECT m.id,
              m.vinculo_id,
              m.remetente_id,
              u.nome AS remetente_nome,
              u.tipo_usuario AS remetente_tipo,
              m.lesao_id,
              l.nome_identificacao AS lesao_nome,
              m.conteudo,
              m.lida,
              m.criado_em
       FROM mensagens m
       INNER JOIN usuarios u ON m.remetente_id = u.id
       LEFT JOIN lesoes l ON m.lesao_id = l.id
       WHERE m.vinculo_id = ?
       ORDER BY m.criado_em ASC`,
      [vinculoId]
    );
    return rows;
  }

  // Enviar nova mensagem no vínculo
  static async criarMensagem(dados: {
    vinculo_id: number;
    remetente_id: number;
    lesao_id?: number | null;
    conteudo: string;
  }): Promise<number> {
    const [result] = await pool.query<ResultSetHeader>(
      `INSERT INTO mensagens (vinculo_id, remetente_id, lesao_id, conteudo)
       VALUES (?, ?, ?, ?)`,
      [dados.vinculo_id, dados.remetente_id, dados.lesao_id || null, dados.conteudo]
    );
    return result.insertId;
  }
}