import { Router } from 'express';
import { MensagemController } from '../controllers/mensagemController';
import authMiddleware from '../middlewares/authMiddleware';

const router = Router();

router.use(authMiddleware);

router.get('/:vinculoId', MensagemController.listarMensagens);
router.post('/:vinculoId', MensagemController.enviarMensagem);

export default router;