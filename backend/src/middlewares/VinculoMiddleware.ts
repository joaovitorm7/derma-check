import { Request, Response, NextFunction } from 'express';
import { VinculoModel } from '../models/vinculoModel';

export const verificarVinculoAtivo = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<Response | void> => {
  try {
    const medicoId = (req as any).usuarioId;
    const tipoUsuario = (req as any).tipoUsuario;
    const pacienteId = Number(req.params.pacienteId);

    if (tipoUsuario !== 'PROFISSIONAL') {
      return res
        .status(403)
        .json({ error: 'Acesso restrito a profissionais de saúde.' });
    }

    if (Number.isNaN(pacienteId)) {
      return res.status(400).json({ error: 'ID do paciente inválido.' });
    }

    const vinculo = await VinculoModel.verificarVinculoAtivo(medicoId, pacienteId);

    if (!vinculo) {
      return res.status(403).json({
        error: 'Acesso negado. Você não possui vínculo ativo com este paciente.'
      });
    }

    (req as any).vinculo = vinculo;
    return next();
  } catch (error) {
    console.error('Erro ao validar vínculo médico-paciente:', error);
    return res
      .status(500)
      .json({ error: 'Erro interno ao verificar permissões de acesso clínico.' });
  }
};