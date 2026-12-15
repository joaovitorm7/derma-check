import { io, type Socket } from 'socket.io-client';

import { api, chamar } from './api';
import { obterToken } from './authService';

export type Conversa = {
  vinculo_id: number;
  nome: string;
  detalhe: string;
  profissional: boolean;
};

type VinculoMedico = {
  vinculo_id: number;
  status: string;
  medico_nome: string;
  medico_crm: string | null;
  medico_especialidade: string | null;
};

type VinculoPaciente = {
  vinculo_id: number;
  paciente_nome: string;
  total_lesoes: number;
};

export type Mensagem = {
  id: number;
  remetente_id: number;
  lesao_nome: string | null;
  conteudo: string;
  lida: boolean;
  criado_em: string;
};

// O back-end responde "medicos" para paciente e "pacientes" para profissional.
export async function listarConversas(): Promise<Conversa[]> {
  const { medicos, pacientes } = await chamar<{ medicos?: VinculoMedico[]; pacientes?: VinculoPaciente[] }>(
    (headers) => api.get('/api/vinculos', { headers })
  );

  if (pacientes) {
    return pacientes.map((p) => ({
      vinculo_id: p.vinculo_id,
      nome: p.paciente_nome,
      detalhe: `${p.total_lesoes} ${Number(p.total_lesoes) === 1 ? 'lesão registrada' : 'lesões registradas'}`,
      profissional: false,
    }));
  }

  // Convites PENDENTES ainda não permitem conversa.
  return (medicos ?? [])
    .filter((m) => m.status === 'ATIVO')
    .map((m) => ({
      vinculo_id: m.vinculo_id,
      nome: m.medico_nome,
      detalhe: [m.medico_especialidade, m.medico_crm && `CRM ${m.medico_crm}`].filter(Boolean).join(' · '),
      profissional: true,
    }));
}

export function listarMensagens(vinculoId: string) {
  return chamar<{ mensagens: Mensagem[] }>((headers) => api.get(`/api/mensagens/${vinculoId}`, { headers }));
}

// Socket.IO autenticado com o mesmo JWT; entra na sala do vínculo a cada (re)conexão.
export async function abrirConversa(vinculoId: string, aoReceber: (mensagem: Mensagem) => void) {
  const socket = io(api.defaults.baseURL, { auth: { token: await obterToken() } });
  socket.on('connect', () => socket.emit('conversa:entrar', Number(vinculoId)));
  socket.on('mensagem:nova', aoReceber);
  return socket;
}

export function enviarMensagem(socket: Socket, vinculoId: string, conteudo: string) {
  return new Promise<Mensagem>((resolve, reject) =>
    socket
      .timeout(10000)
      .emit(
        'mensagem:enviar',
        { vinculoId: Number(vinculoId), conteudo },
        (falha: Error | null, resposta: { error?: string; mensagem?: Mensagem }) => {
          if (falha) reject(new Error('Não foi possível conectar ao servidor. Verifique a rede e se o backend está ativo.'));
          else if (resposta.error || !resposta.mensagem) reject(new Error(resposta.error || 'Não foi possível enviar a mensagem.'));
          else resolve(resposta.mensagem);
        }
      )
  );
}
