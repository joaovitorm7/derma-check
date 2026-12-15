import { Request, Response } from 'express';
import { VinculoModel } from '../models/vinculoModel';
import { LesaoModel } from '../models/lesaoModel';
import { IMensagem, MensagemModel } from '../models/mensagemModel';

// Erro com status HTTP, reaproveitado pela rota REST e pelo Socket.IO.
export class ErroMensagem extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export class MensagemController {
  // Garante que o usuário participa do vínculo; devolve o vínculo.
  static async autorizar(usuarioId: number, vinculoId: number) {
    if (!Number.isInteger(vinculoId)) throw new ErroMensagem(400, 'ID do vínculo inválido.');

    const vinculo = await VinculoModel.buscarPorId(vinculoId);
    if (!vinculo || (vinculo.paciente_id !== usuarioId && vinculo.medico_id !== usuarioId)) {
      throw new ErroMensagem(403, 'Acesso negado a esta conversa.');
    }
    return vinculo;
  }

  // Valida e grava uma nova mensagem no Supabase (envio feito pelo Socket.IO).
  static async registrar(
    usuarioId: number,
    vinculoId: number,
    conteudoBruto: unknown,
    lesaoIdBruto: unknown
  ): Promise<IMensagem> {
    const conteudo = typeof conteudoBruto === 'string' ? conteudoBruto.trim() : '';
    const lesaoId = lesaoIdBruto ? Number(lesaoIdBruto) : null;

    const vinculo = await MensagemController.autorizar(usuarioId, vinculoId);

    if (!conteudo) throw new ErroMensagem(400, 'O conteúdo da mensagem não pode estar vazio.');

    if (vinculo.status !== 'ATIVO') {
      throw new ErroMensagem(403, 'Só é possível enviar mensagens quando o vínculo estiver ativo.');
    }

    // Se uma lesão foi referenciada na mensagem, valida que pertence ao paciente do vínculo
    let lesaoNome: string | null = null;
    if (lesaoId && !Number.isNaN(lesaoId)) {
      const lesao = await LesaoModel.buscarPorIdEUsuario(lesaoId, vinculo.paciente_id);
      if (!lesao) throw new ErroMensagem(400, 'A lesão referenciada não pertence a este paciente.');
      lesaoNome = lesao.nome_identificacao;
    }

    return MensagemModel.criar({
      vinculo_id: vinculoId,
      remetente_id: usuarioId,
      lesao_id: lesaoNome ? lesaoId : null,
      lesao_nome: lesaoNome,
      conteudo,
    });
  }

  // Listar histórico de mensagens do vínculo
  static async listarMensagens(req: Request, res: Response): Promise<Response> {
    try {
      const usuarioId = (req as any).usuarioId;
      const vinculoId = Number(req.params.vinculoId);

      await MensagemController.autorizar(usuarioId, vinculoId);
      const mensagens = await MensagemModel.listar(vinculoId, usuarioId);
      return res.status(200).json({ mensagens });
    } catch (error) {
      if (error instanceof ErroMensagem) return res.status(error.status).json({ error: error.message });
      console.error('Erro ao listar mensagens:', error);
      return res.status(500).json({ error: 'Erro interno ao buscar mensagens.' });
    }
  }
}
