import { api, chamar } from './api';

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
  lida: number;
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

export function enviarMensagem(vinculoId: string, conteudo: string) {
  return chamar((headers) => api.post(`/api/mensagens/${vinculoId}`, { conteudo }, { headers }));
}
