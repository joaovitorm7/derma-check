import { Request, Response } from 'express';
import { VinculoModel } from '../models/vinculoModel';
import { LesaoModel } from '../models/lesaoModel';
import { RelatorioModel } from '../models/relatorioModel';

function mascararCpf(cpf: string | null): string | null {
  if (!cpf) return null;
  const digitos = cpf.replace(/\D/g, '');
  if (digitos.length !== 11) return '***.***.***-**';
  return `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**`;
}

export class VinculoController {
  // Paciente busca médicos por Nome ou CRM
  static async buscarMedicos(req: Request, res: Response): Promise<Response> {
    try {
      const tipoUsuario = (req as any).tipoUsuario;
      if (tipoUsuario !== 'CLIENTE') {
        return res.status(403).json({ error: 'Apenas pacientes podem buscar médicos.' });
      }

      const termo = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (termo.length < 2) {
        return res
          .status(400)
          .json({ error: 'Informe ao menos 2 caracteres para buscar pelo nome ou CRM.' });
      }

      const medicos = await VinculoModel.buscarMedicos(termo);
      return res.status(200).json({ medicos });
    } catch (error) {
      console.error('Erro ao buscar médicos:', error);
      return res.status(500).json({ error: 'Erro interno ao buscar médicos.' });
    }
  }

  // Médico busca pacientes por Nome ou CPF
  static async buscarPacientes(req: Request, res: Response): Promise<Response> {
    try {
      const tipoUsuario = (req as any).tipoUsuario;
      if (tipoUsuario !== 'PROFISSIONAL') {
        return res
          .status(403)
          .json({ error: 'Apenas profissionais de saúde podem buscar pacientes.' });
      }

      const termo = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (termo.length < 2) {
        return res
          .status(400)
          .json({ error: 'Informe ao menos 2 caracteres para buscar pelo nome ou CPF.' });
      }

      const pacientesBrutos = await VinculoModel.buscarPacientes(termo);
      const pacientes = pacientesBrutos.map((p) => ({
        id: p.id,
        nome: p.nome,
        cpf_mascarado: mascararCpf(p.cpf)
      }));

      return res.status(200).json({ pacientes });
    } catch (error) {
      console.error('Erro ao buscar pacientes:', error);
      return res.status(500).json({ error: 'Erro interno ao buscar pacientes.' });
    }
  }

  // Médico adiciona paciente diretamente (vínculo ATIVO automático)
  static async adicionarPaciente(req: Request, res: Response): Promise<Response> {
    try {
      const medicoId = (req as any).usuarioId;
      const tipoUsuario = (req as any).tipoUsuario;

      if (tipoUsuario !== 'PROFISSIONAL') {
        return res
          .status(403)
          .json({ error: 'Apenas profissionais de saúde podem adicionar pacientes.' });
      }

      const pacienteId = Number(req.body.paciente_id);
      if (Number.isNaN(pacienteId)) {
        return res.status(400).json({ error: 'ID do paciente inválido.' });
      }

      const paciente = await VinculoModel.buscarUsuarioAtivoPorTipo(pacienteId, 'CLIENTE');
      if (!paciente) {
        return res.status(404).json({ error: 'Paciente não encontrado.' });
      }

      const vinculoExistente = await VinculoModel.buscarVinculoAberto(pacienteId, medicoId);

      if (vinculoExistente) {
        if (vinculoExistente.status === 'ATIVO') {
          return res.status(409).json({ error: 'Este paciente já está vinculado a você.' });
        }

        // Se havia um convite PENDENTE enviado pelo paciente, ativa imediatamente
        await VinculoModel.atualizarStatus(vinculoExistente.id, 'ATIVO');
        return res.status(200).json({
          message: 'Vínculo ativado com sucesso.',
          vinculoId: vinculoExistente.id
        });
      }

      const vinculoId = await VinculoModel.criar({
        paciente_id: pacienteId,
        medico_id: medicoId,
        origem: 'MEDICO',
        status: 'ATIVO'
      });

      return res.status(201).json({
        message: 'Paciente vinculado com sucesso.',
        vinculoId
      });
    } catch (error) {
      console.error('Erro ao vincular paciente:', error);
      return res.status(500).json({ error: 'Erro interno ao vincular paciente.' });
    }
  }

  // Listar vínculos do usuário logado (pacientes do médico ou médicos do paciente)
  static async listarMeusVinculos(req: Request, res: Response): Promise<Response> {
    try {
      const usuarioId = (req as any).usuarioId;
      const tipoUsuario = (req as any).tipoUsuario;

      if (tipoUsuario === 'PROFISSIONAL') {
        const pacientes = await VinculoModel.listarPacientesDoMedico(usuarioId);
        return res.status(200).json({ pacientes });
      }

      const medicos = await VinculoModel.listarMedicosDoPaciente(usuarioId);
      return res.status(200).json({ medicos });
    } catch (error) {
      console.error('Erro ao listar vínculos:', error);
      return res.status(500).json({ error: 'Erro interno ao buscar vínculos.' });
    }
  }

  // Listar convites pendentes para o médico (tela de notificações)
  static async listarConvitesPendentes(req: Request, res: Response): Promise<Response> {
    try {
      const medicoId = (req as any).usuarioId;
      const tipoUsuario = (req as any).tipoUsuario;

      if (tipoUsuario !== 'PROFISSIONAL') {
        return res
          .status(403)
          .json({ error: 'Apenas profissionais de saúde possuem convites pendentes.' });
      }

      const convites = await VinculoModel.listarConvitesPendentesMedico(medicoId);
      return res.status(200).json({ convites });
    } catch (error) {
      console.error('Erro ao listar convites pendentes:', error);
      return res.status(500).json({ error: 'Erro interno ao listar convites.' });
    }
  }

  // Médico aceita ou recusa o convite enviado pelo paciente
  static async responderConvite(req: Request, res: Response): Promise<Response> {
    try {
      const medicoId = (req as any).usuarioId;
      const tipoUsuario = (req as any).tipoUsuario;
      const vinculoId = Number(req.params.id);
      const acao = typeof req.body.acao === 'string' ? req.body.acao.toUpperCase() : '';

      if (tipoUsuario !== 'PROFISSIONAL') {
        return res
          .status(403)
          .json({ error: 'Apenas profissionais de saúde podem responder convites.' });
      }

      if (Number.isNaN(vinculoId) || (acao !== 'ACEITAR' && acao !== 'RECUSAR')) {
        return res
          .status(400)
          .json({ error: 'Informe uma ação válida: ACEITAR ou RECUSAR.' });
      }

      const vinculo = await VinculoModel.buscarPorId(vinculoId);
      if (!vinculo || vinculo.medico_id !== medicoId) {
        return res.status(404).json({ error: 'Convite não encontrado.' });
      }

      if (vinculo.status !== 'PENDENTE') {
        return res.status(400).json({ error: 'Este convite já foi respondido.' });
      }

      const novoStatus = acao === 'ACEITAR' ? 'ATIVO' : 'RECUSADO';
      await VinculoModel.atualizarStatus(vinculoId, novoStatus);

      return res.status(200).json({
        message:
          acao === 'ACEITAR'
            ? 'Convite aceito. O paciente agora está vinculado a você.'
            : 'Convite recusado.',
        status: novoStatus
      });
    } catch (error) {
      console.error('Erro ao responder convite:', error);
      return res.status(500).json({ error: 'Erro interno ao responder convite.' });
    }
  }

  // Encerrar vínculo ativo (pode ser feito pelo médico ou pelo paciente)
  static async encerrarVinculo(req: Request, res: Response): Promise<Response> {
    try {
      const usuarioId = (req as any).usuarioId;
      const vinculoId = Number(req.params.id);

      if (Number.isNaN(vinculoId)) {
        return res.status(400).json({ error: 'ID do vínculo inválido.' });
      }

      const vinculo = await VinculoModel.buscarPorId(vinculoId);
      if (
        !vinculo ||
        (vinculo.paciente_id !== usuarioId && vinculo.medico_id !== usuarioId)
      ) {
        return res.status(404).json({ error: 'Vínculo não encontrado ou acesso negado.' });
      }

      await VinculoModel.atualizarStatus(vinculoId, 'ENCERRADO');
      return res.status(200).json({ message: 'Vínculo encerrado com sucesso.' });
    } catch (error) {
      console.error('Erro ao encerrar vínculo:', error);
      return res.status(500).json({ error: 'Erro interno ao encerrar vínculo.' });
    }
  }

  // --- CONSULTA CLÍNICA DO PACIENTE PELO MÉDICO VINCULADO ---

  static async listarLesoesPaciente(req: Request, res: Response): Promise<Response> {
    try {
      const pacienteId = Number(req.params.pacienteId);
      const lesoes = await LesaoModel.listarPorUsuario(pacienteId);
      return res.status(200).json({ lesoes });
    } catch (error) {
      console.error('Erro ao listar lesões do paciente:', error);
      return res.status(500).json({ error: 'Erro interno ao consultar lesões do paciente.' });
    }
  }

  static async obterDetalhesLesaoPaciente(req: Request, res: Response): Promise<Response> {
    try {
      const pacienteId = Number(req.params.pacienteId);
      const lesaoId = Number(req.params.lesaoId);

      const lesao = await LesaoModel.buscarPorIdEUsuario(lesaoId, pacienteId);
      if (!lesao) {
        return res.status(404).json({ error: 'Lesão não encontrada para este paciente.' });
      }

      const fotos = await LesaoModel.buscarFotosPorLesao(lesaoId);
      return res.status(200).json({ ...lesao, fotos });
    } catch (error) {
      console.error('Erro ao obter detalhes da lesão do paciente:', error);
      return res.status(500).json({ error: 'Erro interno ao consultar detalhes da lesão.' });
    }
  }

  static async obterRelatorioPaciente(req: Request, res: Response): Promise<Response> {
    try {
      const pacienteId = Number(req.params.pacienteId);
      const dados = await RelatorioModel.obterDadosCompletos(pacienteId);

      if (!dados) {
        return res.status(404).json({ error: 'Paciente não encontrado.' });
      }

      return res.status(200).json({
        titulo: 'Relatório DermaCheck - Acompanhamento Profissional',
        modo_demonstrativo: true,
        aviso_legal:
          'ESTE DOCUMENTO É APENAS UMA DEMONSTRAÇÃO VISUAL DO ACOMPANHAMENTO E NÃO REPRESENTA UM LAUDO CLÍNICO.',
        ...dados
      });
    } catch (error) {
      console.error('Erro ao gerar relatório do paciente:', error);
      return res.status(500).json({ error: 'Erro interno ao consultar relatório do paciente.' });
    }
  }

  static async listarDiarioPaciente(req: Request, res: Response): Promise<Response> {
    try {
      const pacienteId = Number(req.params.pacienteId);
      const registros = await VinculoModel.listarDiarioPaciente(pacienteId);
      return res.status(200).json({ registros });
    } catch (error) {
      console.error('Erro ao listar diário do paciente:', error);
      return res.status(500).json({ error: 'Erro interno ao consultar diário do paciente.' });
    }
  }
}