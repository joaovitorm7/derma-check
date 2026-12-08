
import { router } from 'expo-router';
import { Bell, Check, ChevronLeft, Search, UserPlus, Users, X } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    Pressable,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';

import { BarraNavegacao } from '../components/barra-navegacao';
import { cores } from '../constants/tema';
import { api, chamar } from '../services/api';

type Convite = {
  vinculo_id: number;
  status: string;
  criado_em: string;
  paciente_id: number;
  paciente_nome: string;
  paciente_email: string;
  lesao_id: number | null;
  lesao_nome: string | null;
  lesao_localizacao: string | null;
};

type Paciente = {
  vinculo_id: number;
  origem: string;
  status: string;
  vinculado_em: string;
  paciente_id: number;
  nome?: string;
  paciente_nome: string;
  paciente_email: string;
  paciente_telefone: string | null;
  total_lesoes: number;
};

type ResultadoBusca = {
  id: number;
  nome: string;
  cpf_mascarado: string | null;
};

type Aba = 'convites' | 'pacientes';

type ModalInfo = {
  titulo: string;
  mensagem: string;
  tipo: 'confirmacao' | 'resultado';
  textoConfirmacao?: string;
  destrutiva?: boolean;
  aoConfirmar?: () => void;
};

export default function GestaoPacientes() {
  const [aba, setAba] = useState<Aba>('convites');
  const [convites, setConvites] = useState<Convite[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [termo, setTermo] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [buscando, setBuscando] = useState(false);
  const [atualizando, setAtualizando] = useState(false);
  const [acaoId, setAcaoId] = useState<number | null>(null);
  const [erro, setErro] = useState('');
  const [modalInfo, setModalInfo] = useState<ModalInfo | null>(null);

  function mostrarAlerta(titulo: string, mensagem: string) {
    setModalInfo({
      titulo,
      mensagem,
      tipo: 'resultado',
    });
  }

  function confirmarAcao(
    titulo: string,
    mensagem: string,
    textoConfirmacao: string,
    aoConfirmar: () => void,
    destrutiva = false
  ) {
    setModalInfo({
      titulo,
      mensagem,
      tipo: 'confirmacao',
      textoConfirmacao,
      destrutiva,
      aoConfirmar,
    });
  }

  function executarConfirmacao() {
    const acao = modalInfo?.aoConfirmar;
    setModalInfo(null);

    if (acao) {
      acao();
    }
  }

  const carregarDados = useCallback(async () => {
    setErro('');
    try {
      const [dadosConvites, dadosPacientes] = await Promise.all([
        chamar<{ convites: Convite[] }>((headers) =>
          api.get('/api/vinculos/pendentes', { headers })
        ),
        chamar<{ pacientes: Paciente[] }>((headers) =>
          api.get('/api/vinculos', { headers })
        ),
      ]);

      setConvites(dadosConvites.convites ?? []);
      setPacientes(dadosPacientes.pacientes ?? []);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar os dados.');
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useEffect(() => {
    carregarDados();
  }, [carregarDados]);

  useEffect(() => {
    const busca = termo.trim();

    if (aba !== 'pacientes' || busca.length < 2) {
      setResultados([]);
      setBuscando(false);
      return;
    }

    let cancelado = false;

    const timeout = setTimeout(async () => {
      setBuscando(true);
      try {
        const dados = await chamar<{ pacientes: ResultadoBusca[] }>((headers) =>
          api.get('/api/vinculos/buscar-pacientes', {
            headers,
            params: { q: busca },
          })
        );

        if (!cancelado) setResultados(dados.pacientes ?? []);
      } catch (e) {
        if (!cancelado) {
          setResultados([]);
          setErro(e instanceof Error ? e.message : 'Erro ao buscar pacientes.');
        }
      } finally {
        if (!cancelado) setBuscando(false);
      }
    }, 400);

    return () => {
      cancelado = true;
      clearTimeout(timeout);
    };
  }, [termo, aba]);

  async function responderConvite(id: number, acao: 'ACEITAR' | 'RECUSAR') {
    const titulo = acao === 'ACEITAR' ? 'Aceitar convite' : 'Recusar convite';
    const mensagem = acao === 'ACEITAR'
      ? 'Deseja aceitar o vínculo com este paciente?'
      : 'Deseja recusar este convite?';

    confirmarAcao(
      titulo,
      mensagem,
      acao === 'ACEITAR' ? 'Aceitar' : 'Recusar',
      async () => {
        setAcaoId(id);
        try {
          await chamar((headers) =>
            api.patch(`/api/vinculos/${id}/responder`, { acao }, { headers })
          );

          mostrarAlerta(
            'Sucesso',
            acao === 'ACEITAR' ? 'Convite aceito.' : 'Convite recusado.'
          );

          await carregarDados();
        } catch (e) {
          mostrarAlerta(
            'Erro',
            e instanceof Error ? e.message : 'Não foi possível responder ao convite.'
          );
        } finally {
          setAcaoId(null);
        }
      },
      acao === 'RECUSAR'
    );
  }

  async function adicionarPaciente(paciente: ResultadoBusca) {
    confirmarAcao(
      'Adicionar paciente',
      `Deseja vincular ${paciente.nome} à sua lista de pacientes?`,
      'Adicionar',
      async () => {
        setAcaoId(paciente.id);
        try {
          await chamar((headers) =>
            api.post(
              '/api/vinculos/adicionar-paciente',
              { paciente_id: paciente.id },
              { headers }
            )
          );

          mostrarAlerta('Sucesso', 'Paciente vinculado com sucesso.');
          setTermo('');
          setResultados([]);
          await carregarDados();
        } catch (e) {
          mostrarAlerta(
            'Não foi possível adicionar',
            e instanceof Error ? e.message : 'Tente novamente.'
          );
        } finally {
          setAcaoId(null);
        }
      }
    );
  }

  function formatarData(data: string) {
    if (!data) return '';
    const valor = new Date(data);
    return Number.isNaN(valor.getTime())
      ? ''
      : valor.toLocaleDateString('pt-BR');
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.voltar}>
          <ChevronLeft size={24} color={cores.azulEscuro} />
        </Pressable>
        <View style={styles.headerTexto}>
          <Text style={styles.titulo}>Gestão de pacientes</Text>
          <Text style={styles.subtitulo}>Gerencie seus vínculos profissionais</Text>
        </View>
      </View>

      <View style={styles.abas}>
        <Pressable
          style={[styles.aba, aba === 'convites' && styles.abaAtiva]}
          onPress={() => setAba('convites')}
        >
          <Bell size={18} color={aba === 'convites' ? '#FFFFFF' : cores.azulEscuro} />
          <Text style={[styles.abaTexto, aba === 'convites' && styles.abaTextoAtivo]}>
            Convites ({convites.length})
          </Text>
        </Pressable>

        <Pressable
          style={[styles.aba, aba === 'pacientes' && styles.abaAtiva]}
          onPress={() => setAba('pacientes')}
        >
          <Users size={18} color={aba === 'pacientes' ? '#FFFFFF' : cores.azulEscuro} />
          <Text style={[styles.abaTexto, aba === 'pacientes' && styles.abaTextoAtivo]}>
            Pacientes ({pacientes.length})
          </Text>
        </Pressable>
      </View>

      {aba === 'pacientes' && (
        <View style={styles.buscaContainer}>
          <Search size={20} color={cores.textoSuave} />
          <TextInput
            style={styles.buscaInput}
            placeholder="Buscar por nome ou CPF"
            placeholderTextColor={cores.placeholder}
            value={termo}
            onChangeText={setTermo}
            autoCapitalize="none"
          />
          {buscando && <ActivityIndicator color={cores.azulEscuro} />}
        </View>
      )}

      {carregando ? (
        <View style={styles.centro}>
          <ActivityIndicator size="large" color={cores.azulEscuro} />
          <Text style={styles.auxiliar}>Carregando informações...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.conteudo}
          refreshControl={
            <RefreshControl
              refreshing={atualizando}
              onRefresh={() => {
                setAtualizando(true);
                carregarDados();
              }}
              tintColor={cores.azulEscuro}
            />
          }
        >
          {!!erro && <Text style={styles.erro}>{erro}</Text>}

          {aba === 'convites' ? (
            <>
              {convites.length === 0 ? (
                <View style={styles.vazio}>
                  <Bell size={36} color={cores.azul} />
                  <Text style={styles.vazioTitulo}>Nenhum convite pendente</Text>
                  <Text style={styles.vazioTexto}>
                    Quando um paciente solicitar vínculo, ele aparecerá aqui.
                  </Text>
                </View>
              ) : (
                convites.map((convite) => (
                  <View key={convite.vinculo_id} style={styles.card}>
                    <View style={styles.cardTopo}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarTexto}>
                          {convite.paciente_nome?.charAt(0)?.toUpperCase() ?? 'P'}
                        </Text>
                      </View>
                      <View style={styles.cardIdentificacao}>
                        <Text style={styles.nome}>{convite.paciente_nome}</Text>
                        <Text style={styles.email}>{convite.paciente_email}</Text>
                      </View>
                    </View>

                    <View style={styles.detalhes}>
                      <Text style={styles.detalhe}>
                        Solicitação: {formatarData(convite.criado_em)}
                      </Text>
                      {convite.lesao_nome && (
                        <Text style={styles.detalhe}>
                          Lesão: {convite.lesao_nome}
                        </Text>
                      )}
                      {convite.lesao_localizacao && (
                        <Text style={styles.detalhe}>
                          Localização: {convite.lesao_localizacao}
                        </Text>
                      )}
                    </View>

                    <View style={styles.acoes}>
                      <Pressable
                        style={[styles.botao, styles.botaoRecusar]}
                        disabled={acaoId === convite.vinculo_id}
                        onPress={() => responderConvite(convite.vinculo_id, 'RECUSAR')}
                      >
                        {acaoId === convite.vinculo_id ? (
                          <ActivityIndicator color="#B42318" />
                        ) : (
                          <>
                            <X size={17} color="#B42318" />
                            <Text style={styles.textoRecusar}>Recusar</Text>
                          </>
                        )}
                      </Pressable>

                      <Pressable
                        style={[styles.botao, styles.botaoAceitar]}
                        disabled={acaoId === convite.vinculo_id}
                        onPress={() => responderConvite(convite.vinculo_id, 'ACEITAR')}
                      >
                        {acaoId === convite.vinculo_id ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Check size={17} color="#FFFFFF" />
                            <Text style={styles.textoAceitar}>Aceitar</Text>
                          </>
                        )}
                      </Pressable>
                    </View>
                  </View>
                ))
              )}
            </>
          ) : (
            <>
              {termo.trim().length >= 2 && (
                <View style={styles.resultados}>
                  <Text style={styles.tituloSecao}>Resultados da busca</Text>
                  {buscando ? (
                    <ActivityIndicator color={cores.azulEscuro} />
                  ) : resultados.length === 0 ? (
                    <Text style={styles.auxiliar}>Nenhum paciente encontrado.</Text>
                  ) : (
                    resultados.map((paciente) => (
                      <View key={paciente.id} style={styles.cardResultado}>
                        <View style={styles.cardIdentificacao}>
                          <Text style={styles.nome}>{paciente.nome}</Text>
                          <Text style={styles.email}>
                            CPF: {paciente.cpf_mascarado || 'Não informado'}
                          </Text>
                        </View>
                        <Pressable
                          style={styles.botaoAdicionar}
                          disabled={acaoId === paciente.id}
                          onPress={() => adicionarPaciente(paciente)}
                        >
                          {acaoId === paciente.id ? (
                            <ActivityIndicator color="#FFFFFF" />
                          ) : (
                            <UserPlus size={19} color="#FFFFFF" />
                          )}
                        </Pressable>
                      </View>
                    ))
                  )}
                </View>
              )}

              {termo.trim().length < 2 && (
                <>
                  <Text style={styles.tituloSecao}>Meus pacientes</Text>
                  {pacientes.length === 0 ? (
                    <View style={styles.vazio}>
                      <Users size={36} color={cores.azul} />
                      <Text style={styles.vazioTitulo}>Nenhum paciente vinculado</Text>
                      <Text style={styles.vazioTexto}>
                        Pesquise pelo nome ou CPF para adicionar um paciente.
                      </Text>
                    </View>
                  ) : (
                    pacientes.map((paciente) => (
                      <View key={paciente.vinculo_id} style={styles.card}>
                        <View style={styles.cardTopo}>
                          <View style={styles.avatar}>
                            <Text style={styles.avatarTexto}>
                              {paciente.paciente_nome?.charAt(0)?.toUpperCase() ?? 'P'}
                            </Text>
                          </View>
                          <View style={styles.cardIdentificacao}>
                            <Text style={styles.nome}>{paciente.paciente_nome}</Text>
                            <Text style={styles.email}>{paciente.paciente_email}</Text>
                          </View>
                        </View>
                        <View style={styles.detalhes}>
                          <Text style={styles.detalhe}>
                            {paciente.total_lesoes} {Number(paciente.total_lesoes) === 1 ? 'lesão registrada' : 'lesões registradas'}
                          </Text>
                          <Text style={styles.detalhe}>
                            Vínculo desde {formatarData(paciente.vinculado_em)}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </>
              )}
            </>
          )}
        </ScrollView>
      )}

      <Modal
        visible={modalInfo !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModalInfo(null)}
      >
        <View style={styles.modalFundo}>
          <View style={styles.modalContainer}>
            <View
              style={[
                styles.modalIcone,
                modalInfo?.destrutiva && styles.modalIconeDestrutivo,
              ]}
            >
              {modalInfo?.tipo === 'confirmacao' ? (
                modalInfo.destrutiva ? (
                  <X size={26} color="#B42318" />
                ) : (
                  <Check size={26} color={cores.azulEscuro} />
                )
              ) : (
                <Bell size={26} color={cores.azulEscuro} />
              )}
            </View>

            <Text style={styles.modalTitulo}>
              {modalInfo?.titulo}
            </Text>

            <Text style={styles.modalMensagem}>
              {modalInfo?.mensagem}
            </Text>

            {modalInfo?.tipo === 'confirmacao' ? (
              <View style={styles.modalAcoes}>
                <Pressable
                  style={styles.modalBotaoCancelar}
                  onPress={() => setModalInfo(null)}
                >
                  <Text style={styles.modalTextoCancelar}>Cancelar</Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.modalBotaoConfirmar,
                    modalInfo.destrutiva && styles.modalBotaoRecusar,
                  ]}
                  onPress={executarConfirmacao}
                >
                  <Text style={styles.modalTextoConfirmar}>
                    {modalInfo.textoConfirmacao}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.modalBotaoOk}
                onPress={() => setModalInfo(null)}
              >
                <Text style={styles.modalTextoConfirmar}>Entendi</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>

      <BarraNavegacao ativo="Perfil" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.fundo },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  voltar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTexto: { flex: 1 },
  titulo: { fontSize: 20, fontWeight: '700', color: cores.azulEscuro },
  subtitulo: { fontSize: 12, color: cores.textoSecundario, marginTop: 3 },
  abas: {
    flexDirection: 'row',
    marginHorizontal: 16,
    padding: 4,
    borderRadius: 13,
    backgroundColor: cores.azulClaro,
    gap: 4,
  },
  aba: {
    flex: 1,
    minHeight: 43,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  abaAtiva: { backgroundColor: cores.azulEscuro },
  abaTexto: { color: cores.azulEscuro, fontSize: 13, fontWeight: '600' },
  abaTextoAtivo: { color: '#FFFFFF' },
  buscaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: 16,
    marginBottom: 4,
    paddingHorizontal: 13,
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 13,
    gap: 10,
  },
  buscaInput: { flex: 1, color: cores.textoPrincipal, fontSize: 14 },
  conteudo: { padding: 16, paddingBottom: 25, gap: 12 },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  auxiliar: { color: cores.textoSecundario, fontSize: 13, textAlign: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 16,
    padding: 15,
    gap: 12,
  },
  cardTopo: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: cores.azulClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: { color: cores.azulEscuro, fontSize: 18, fontWeight: '700' },
  cardIdentificacao: { flex: 1, gap: 3 },
  nome: { color: cores.textoTitulo, fontSize: 15, fontWeight: '700' },
  email: { color: cores.textoSecundario, fontSize: 12 },
  detalhes: { gap: 5 },
  detalhe: { color: cores.textoSecundario, fontSize: 12 },
  acoes: { flexDirection: 'row', gap: 10 },
  botao: {
    flex: 1,
    minHeight: 43,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  botaoRecusar: { backgroundColor: '#FFF1F0', borderWidth: 1, borderColor: '#FECACA' },
  botaoAceitar: { backgroundColor: cores.azulEscuro },
  textoRecusar: { color: '#B42318', fontWeight: '600', fontSize: 13 },
  textoAceitar: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  vazio: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 16,
    padding: 25,
    gap: 10,
    marginTop: 8,
  },
  vazioTitulo: { color: cores.textoTitulo, fontWeight: '700', fontSize: 15 },
  vazioTexto: { color: cores.textoSecundario, fontSize: 13, textAlign: 'center', lineHeight: 19 },
  tituloSecao: { fontSize: 16, fontWeight: '700', color: cores.azulEscuro, marginBottom: 4 },
  resultados: { gap: 12 },
  cardResultado: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
    padding: 13,
    gap: 12,
  },
  botaoAdicionar: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: cores.azulEscuro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  erro: { color: '#B42318', fontSize: 13 },

  modalFundo: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 14,
    elevation: 8,
  },
  modalIcone: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: cores.azulClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconeDestrutivo: {
    backgroundColor: '#FFF1F0',
  },
  modalTitulo: {
    fontSize: 19,
    fontWeight: '700',
    color: cores.azulEscuro,
    textAlign: 'center',
  },
  modalMensagem: {
    fontSize: 14,
    color: cores.textoSecundario,
    textAlign: 'center',
    lineHeight: 21,
  },
  modalAcoes: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  modalBotaoCancelar: {
    flex: 1,
    minHeight: 46,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTextoCancelar: {
    color: cores.textoSecundario,
    fontSize: 14,
    fontWeight: '600',
  },
  modalBotaoConfirmar: {
    flex: 1,
    minHeight: 46,
    borderRadius: 11,
    backgroundColor: cores.azulEscuro,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modalBotaoRecusar: {
    backgroundColor: '#B42318',
  },
  modalBotaoOk: {
    width: '100%',
    minHeight: 46,
    borderRadius: 11,
    backgroundColor: cores.azulEscuro,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  modalTextoConfirmar: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
