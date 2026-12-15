import { supabase } from '../config/supabase';

export interface IMensagem {
  id: number;
  vinculo_id: number;
  remetente_id: number;
  lesao_id: number | null;
  lesao_nome: string | null;
  conteudo: string;
  lida: boolean;
  criado_em: string;
}

// Mensagens ficam no Supabase (Postgres); vínculos, usuários e lesões continuam no MySQL.
export class MensagemModel {
  // Lista o histórico do vínculo e marca como lidas as mensagens recebidas pelo leitor.
  static async listar(vinculoId: number, leitorId: number): Promise<IMensagem[]> {
    const { error: erroLeitura } = await supabase
      .from('mensagens')
      .update({ lida: true })
      .eq('vinculo_id', vinculoId)
      .neq('remetente_id', leitorId)
      .eq('lida', false);
    if (erroLeitura) throw erroLeitura;

    const { data, error } = await supabase
      .from('mensagens')
      .select('*')
      .eq('vinculo_id', vinculoId)
      .order('criado_em', { ascending: true });
    if (error) throw error;
    return data;
  }

  static async criar(dados: {
    vinculo_id: number;
    remetente_id: number;
    lesao_id: number | null;
    lesao_nome: string | null;
    conteudo: string;
  }): Promise<IMensagem> {
    const { data, error } = await supabase.from('mensagens').insert(dados).select().single();
    if (error) throw error;
    return data;
  }
}
