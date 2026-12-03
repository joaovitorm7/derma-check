import { Request, Response } from 'express';
import { VinculoModel } from '../models/vinculoModel';
import { LesaoModel } from '../models/lesaoModel';

export class MensagemController {
  // Listar histórico de mensagens do vínculo ativo
  static async listarMensagens(req: Request, res: Response): Promise<Response> {
    try {
      const usuarioId = (req as any).usuarioId;
      const vinculoId = Number(req.params.vinculoId);

      if (Number.isNaN(vinculoId)) {
        return res.status(400).json({ error: 'ID do vínculo inválido.' });
      }

      const vinculo = await VinculoModel.buscarPorId(vinculoId);
      if (
        !vinculo ||
        (vinculo.paciente_id !== usuarioId && vinculo.medico_id !== usuarioId)
      ) {
        return res.status(403).json({ error: 'Acesso negado a esta conversa.' });
      }

      const mensagens = await VinculoModel.listarMensagens(vinculoId, usuarioId);
      return res.status(200).json({ mensagens });
    } catch (error) {
      console.error('Erro ao listar mensagens:', error);
      return res.status(500).json({ error: 'Erro interno ao buscar mensagens.' });
    }
  }

  // Enviar nova mensagem dentro de um vínculo ATIVO
  static async enviarMensagem(req: Request, res: Response): Promise<Response> {
    try {
      const usuarioId = (req as any).usuarioId;
      const vinculoId = Number(req.params.vinculoId);
      const conteudo = typeof req.body.conteudo === 'string' ? req.body.conteudo.trim() : '';
      const lesaoId = req.body.lesao_id ? Number(req.body.lesao_id) : null;

      if (Number.isNaN(vinculoId)) {
        return res.status(400).json({ error: 'ID do vínculo inválido.' });
      }

      if (!conteudo) {
        return res.status(400).json({ error: 'O conteúdo da mensagem não pode estar vazio.' });
      }

      const vinculo = await VinculoModel.buscarPorId(vinculoId);
      if (
        !vinculo ||
        (vinculo.paciente_id !== usuarioId && vinculo.medico_id !== usuarioId)
      ) {
        return res.status(403).json({ error: 'Acesso negado a esta conversa.' });
      }

      if (vinculo.status !== 'ATIVO') {
        return res.status(403).json({
          error: 'Só é possível enviar mensagens quando o vínculo estiver ativo.'
        });
      }

      // Se uma lesão foi referenciada na mensagem, valida que pertence ao paciente do vínculo
      if (lesaoId && !Number.isNaN(lesaoId)) {
        const lesao = await LesaoModel.buscarPorIdEUsuario(lesaoId, vinculo.paciente_id);
        if (!lesao) {
          return res
            .status(400)
            .json({ error: 'A lesão referenciada não pertence a este paciente.' });
        }
      }

      const mensagemId = await VinculoModel.criarMensagem({
        vinculo_id: vinculoId,
        remetente_id: usuarioId,
        lesao_id: lesaoId,
        conteudo
      });

      return res.status(201).json({
        message: 'Mensagem enviada com sucesso.',
        mensagemId
      });
    } catch (error) {
      console.error('Erro ao enviar mensagem:', error);
      return res.status(500).json({ error: 'Erro interno ao enviar mensagem.' });
    }
  }
}