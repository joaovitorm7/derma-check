import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { verificarToken } from './middlewares/authMiddleware';
import { ErroMensagem, MensagemController } from './controllers/mensagemController';

type Resposta = (resposta: Record<string, unknown>) => void;

const sala = (vinculoId: number) => `vinculo:${vinculoId}`;

function responderErro(erro: unknown, responder: Resposta) {
  if (erro instanceof ErroMensagem) return responder({ status: erro.status, error: erro.message });
  console.error('Erro no socket de mensagens:', erro);
  responder({ status: 500, error: 'Erro interno ao processar a mensagem.' });
}

export function iniciarSocket(servidor: HttpServer) {
  const io = new Server(servidor, { cors: { origin: '*' } });

  // Mesmo JWT da API REST, enviado em socket.handshake.auth.token.
  io.use((socket, next) => {
    try {
      socket.data.usuarioId = verificarToken(String(socket.handshake.auth?.token ?? '')).id;
      next();
    } catch {
      next(new Error('Token inválido ou expirado.'));
    }
  });

  io.on('connection', (socket) => {
    const usuarioId: number = socket.data.usuarioId;
    // Ack é opcional para o cliente; evita crash se ele não mandar callback.
    const ack = (fn: unknown): Resposta => (typeof fn === 'function' ? (fn as Resposta) : () => {});

    socket.on('conversa:entrar', async (vinculoId: unknown, fn: unknown) => {
      try {
        await MensagemController.autorizar(usuarioId, Number(vinculoId));
        await socket.join(sala(Number(vinculoId)));
        ack(fn)({ ok: true });
      } catch (erro) {
        responderErro(erro, ack(fn));
      }
    });

    socket.on('conversa:sair', (vinculoId: unknown) => socket.leave(sala(Number(vinculoId))));

    socket.on('mensagem:enviar', async (dados: any, fn: unknown) => {
      try {
        const vinculoId = Number(dados?.vinculoId);
        const mensagem = await MensagemController.registrar(usuarioId, vinculoId, dados?.conteudo, dados?.lesao_id);
        io.to(sala(vinculoId)).emit('mensagem:nova', mensagem);
        ack(fn)({ ok: true, mensagem });
      } catch (erro) {
        responderErro(erro, ack(fn));
      }
    });
  });

  return io;
}
