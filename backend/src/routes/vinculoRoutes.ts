import { Router } from 'express';
import { VinculoController } from '../controllers/VinculoController';
import authMiddleware from '../middlewares/authMiddleware';
import { verificarVinculoAtivo } from '../middlewares/VinculoMiddleware';

const router = Router();

router.use(authMiddleware);

// Buscas e gestão de relacionamentos
router.get('/buscar-medicos', VinculoController.buscarMedicos);
router.get('/buscar-pacientes', VinculoController.buscarPacientes);
router.post('/adicionar-paciente', VinculoController.adicionarPaciente);
router.get('/', VinculoController.listarMeusVinculos);
router.get('/pendentes', VinculoController.listarConvitesPendentes);
router.patch('/:id/responder', VinculoController.responderConvite);
router.patch('/:id/encerrar', VinculoController.encerrarVinculo);

// Rotas clínicas protegidas (apenas médico com vínculo ATIVO acessa)
router.get('/pacientes/:pacienteId/lesoes', verificarVinculoAtivo, VinculoController.listarLesoesPaciente);
router.get('/pacientes/:pacienteId/lesoes/:lesaoId', verificarVinculoAtivo, VinculoController.obterDetalhesLesaoPaciente);
router.get('/pacientes/:pacienteId/relatorio', verificarVinculoAtivo, VinculoController.obterRelatorioPaciente);
router.get('/pacientes/:pacienteId/diario', verificarVinculoAtivo, VinculoController.listarDiarioPaciente);

export default router;