
import { router } from 'expo-router';
import { Bell, Check, ChevronLeft, UserPlus, Users, X } from 'lucide-react-native';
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

type Aba = 'convites' | 'pacientes';
type PacienteCriado = { id: number; nome: string };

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
  const [formularioAberto, setFormularioAberto] = useState(false);
  const [nomeNovoPaciente, setNomeNovoPaciente] = useState('');
  const [emailNovoPaciente, setEmailNovoPaciente] = useState('');
  const [senhaNovoPaciente, setSenhaNovoPaciente] = useState('');
  const [confirmacaoSenha, setConfirmacaoSenha] = useState('');
  const [consentimentoPaciente, setConsentimentoPaciente] = useState(false);
  const [pacienteCriado, setPacienteCriado] = useState<PacienteCriado | null>(null);
  const [salvandoPaciente, setSalvandoPaciente] = useState(false);
  const [erroFormulario, setErroFormulario] = useState('');
  const [carregando, setCarregando] = useState(true);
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

  async function responderConvite(convite: Convite, acao: 'ACEITAR' | 'RECUSAR') {
    const titulo = acao === 'ACEITAR'
      ? 'Iniciar acompanhamento'
      : 'Recusar solicitação';
    const mensagem = acao === 'ACEITAR'
      ? `Ao aceitar, ${convite.paciente_nome} será adicionado à sua lista de pacientes. Deseja confirmar o vínculo?`
      : `Deseja recusar a solicitação de ${convite.paciente_nome}? O vínculo não será ativado.`;

    confirmarAcao(
      titulo,
      mensagem,
      acao === 'ACEITAR' ? 'Aceitar e acompanhar' : 'Recusar solicitação',
      async () => {
        setAcaoId(convite.vinculo_id);
        try {
          await chamar((headers) =>
            api.patch(`/api/vinculos/${convite.vinculo_id}/responder`, { acao }, { headers })
          );

          mostrarAlerta(
            acao === 'ACEITAR' ? 'Acompanhamento iniciado' : 'Solicitação recusada',
            acao === 'ACEITAR'
              ? `${convite.paciente_nome} agora está na sua lista de pacientes.`
              : `A solicitação de ${convite.paciente_nome} foi recusada.`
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

  function iniciarCadastroPaciente() {
    if (pacienteCriado) {
      confirmarAcao(
        'Concluir vínculo do paciente',
        `A conta de ${pacienteCriado.nome} já foi criada. Deseja ativar agora o vínculo de acompanhamento?`,
        'Ativar vínculo',
        cadastrarEVincularPaciente
      );
      return;
    }

    const nome = nomeNovoPaciente.trim();
    const email = emailNovoPaciente.trim().toLowerCase();
    const erros: string[] = [];

    if (nome.length < 3) erros.push('Informe o nome completo do paciente.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      erros.push('Informe um e-mail válido.');
    }
    if (senhaNovoPaciente.length < 8 || !/[A-Za-zÀ-ÿ]/.test(senhaNovoPaciente) || !/\d/.test(senhaNovoPaciente)) {
      erros.push('A senha deve ter pelo menos 8 caracteres, com letras e números.');
    }
    if (senhaNovoPaciente !== confirmacaoSenha) {
      erros.push('A confirmação de senha não corresponde.');
    }
    if (!consentimentoPaciente) {
      erros.push('O paciente precisa confirmar o consentimento para criar a conta.');
    }

    if (erros.length > 0) {
      setErroFormulario(erros[0]);
      return;
    }

    setErroFormulario('');
    confirmarAcao(
      'Criar conta e iniciar acompanhamento',
      `Será criada uma conta para ${nome} (${email}) e o vínculo ficará ativo imediatamente. Confirme que o paciente está presente, escolheu a senha e autorizou o cadastro.`,
      'Criar e vincular',
      cadastrarEVincularPaciente
    );
  }

  async function cadastrarEVincularPaciente() {
    setSalvandoPaciente(true);
    setErroFormulario('');
    let novoPaciente = pacienteCriado;
    let contaCriadaNestaTentativa = false;

    try {
      if (!novoPaciente) {
        const respostaCadastro = await api.post('/api/auth/cadastrar', {
          nome: nomeNovoPaciente.trim(),
          email: emailNovoPaciente.trim().toLowerCase(),
          senha: senhaNovoPaciente,
          tipo_usuario: 'CLIENTE',
          consentimento_dados: true,
        });

        const pacienteId = Number(respostaCadastro.data?.usuario?.id);
        if (!Number.isSafeInteger(pacienteId) || pacienteId <= 0) {
          throw new Error('O servidor não retornou o identificador da conta criada.');
        }

        novoPaciente = { id: pacienteId, nome: nomeNovoPaciente.trim() };
        contaCriadaNestaTentativa = true;
        setPacienteCriado(novoPaciente);
        setSenhaNovoPaciente('');
        setConfirmacaoSenha('');
        setConsentimentoPaciente(false);
      }

      const pacienteParaVincular = novoPaciente;
      if (!pacienteParaVincular) {
        throw new Error('Não foi possível identificar a conta do paciente.');
      }

      await chamar((headers) =>
        api.post(
          '/api/vinculos/adicionar-paciente',
          { paciente_id: pacienteParaVincular.id },
          { headers }
        )
      );

      mostrarAlerta(
        'Acompanhamento iniciado',
        `${pacienteParaVincular.nome} agora tem uma conta e foi adicionado à sua lista de pacientes.`
      );
      setPacienteCriado(null);
      setNomeNovoPaciente('');
      setEmailNovoPaciente('');
      setFormularioAberto(false);
      await carregarDados();
    } catch (error: any) {
      const mensagem =
        error?.response?.data?.mensagem ||
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.message ||
        'Não foi possível cadastrar o paciente.';

      if (novoPaciente && (contaCriadaNestaTentativa || pacienteCriado)) {
        setPacienteCriado(novoPaciente);
        setErroFormulario(
          `A conta de ${novoPaciente.nome} foi criada, mas o vínculo não foi concluído. ${mensagem} Toque em “Tentar ativar vínculo” para concluir.`
        );
      } else {
        setErroFormulario(mensagem);
      }
    } finally {
      setSalvandoPaciente(false);
    }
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
        <View style={styles.adicionarPaciente}>
          <Pressable
            style={styles.botaoAbrirFormulario}
            onPress={() => {
              if (!pacienteCriado) setFormularioAberto(!formularioAberto);
            }}
            disabled={salvandoPaciente || !!pacienteCriado}
            accessibilityRole="button"
            accessibilityLabel="Cadastrar um novo paciente"
            accessibilityState={{
              expanded: formularioAberto,
              disabled: salvandoPaciente || !!pacienteCriado,
            }}
          >
            <View style={styles.adicionarIcone}>
              <UserPlus size={19} color={cores.azulEscuro} />
            </View>
            <View style={styles.adicionarTexto}>
              <Text style={styles.adicionarTitulo}>Cadastrar novo paciente</Text>
              <Text style={styles.adicionarDescricao}>
                Criar uma conta e iniciar o acompanhamento.
              </Text>
            </View>
            <Text style={styles.textoAbrirFormulario}>
              {pacienteCriado
                ? 'Vínculo pendente'
                : formularioAberto
                  ? 'Fechar'
                  : 'Cadastrar'}
            </Text>
          </Pressable>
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
          {aba === 'pacientes' && formularioAberto && (
            <View style={styles.formularioPaciente}>
              {pacienteCriado ? (
                <View style={styles.pacientePendente}>
                  <Text style={styles.pacientePendenteTitulo}>Conta criada</Text>
                  <Text style={styles.pacientePendenteTexto}>
                    A conta de {pacienteCriado.nome} existe, mas o vínculo ainda não foi ativado.
                  </Text>
                </View>
              ) : (
                <>
                  <Text style={styles.instrucaoCadastro}>
                    Preencha junto com o paciente. Ele deve escolher a própria senha e confirmar o consentimento.
                  </Text>

                  <View style={styles.campoCadastro}>
                    <Text style={styles.rotuloCadastro}>Nome completo</Text>
                    <TextInput
                      style={styles.inputCadastro}
                      value={nomeNovoPaciente}
                      onChangeText={(valor) => {
                        setNomeNovoPaciente(valor);
                        setErroFormulario('');
                      }}
                      placeholder="Nome do paciente"
                      placeholderTextColor={cores.placeholder}
                      autoCapitalize="words"
                      editable={!salvandoPaciente}
                      accessibilityLabel="Nome completo do novo paciente"
                    />
                  </View>

                  <View style={styles.campoCadastro}>
                    <Text style={styles.rotuloCadastro}>E-mail</Text>
                    <TextInput
                      style={styles.inputCadastro}
                      value={emailNovoPaciente}
                      onChangeText={(valor) => {
                        setEmailNovoPaciente(valor);
                        setErroFormulario('');
                      }}
                      placeholder="paciente@exemplo.com"
                      placeholderTextColor={cores.placeholder}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!salvandoPaciente}
                      accessibilityLabel="E-mail do novo paciente"
                    />
                  </View>

                  <View style={styles.campoCadastro}>
                    <Text style={styles.rotuloCadastro}>Senha escolhida pelo paciente</Text>
                    <TextInput
                      style={styles.inputCadastro}
                      value={senhaNovoPaciente}
                      onChangeText={(valor) => {
                        setSenhaNovoPaciente(valor);
                        setErroFormulario('');
                      }}
                      placeholder="Mínimo de 8 caracteres, com letras e números"
                      placeholderTextColor={cores.placeholder}
                      secureTextEntry
                      autoCapitalize="none"
                      editable={!salvandoPaciente}
                      accessibilityLabel="Senha escolhida pelo paciente"
                    />
                  </View>

                  <View style={styles.campoCadastro}>
                    <Text style={styles.rotuloCadastro}>Confirmar senha</Text>
                    <TextInput
                      style={styles.inputCadastro}
                      value={confirmacaoSenha}
                      onChangeText={(valor) => {
                        setConfirmacaoSenha(valor);
                        setErroFormulario('');
                      }}
                      placeholder="Digite novamente a senha"
                      placeholderTextColor={cores.placeholder}
                      secureTextEntry
                      autoCapitalize="none"
                      editable={!salvandoPaciente}
                      accessibilityLabel="Confirmar senha do novo paciente"
                    />
                  </View>

                  <Pressable
                    style={styles.consentimentoPaciente}
                    onPress={() => {
                      setConsentimentoPaciente(!consentimentoPaciente);
                      setErroFormulario('');
                    }}
                    disabled={salvandoPaciente}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: consentimentoPaciente }}
                  >
                    <View
                      style={[
                        styles.caixaConsentimento,
                        consentimentoPaciente && styles.caixaConsentimentoAtiva,
                      ]}
                    >
                      {consentimentoPaciente && <Check size={15} color="#FFFFFF" />}
                    </View>
                    <Text style={styles.textoConsentimentoPaciente}>
                      O paciente confirma que leu e autoriza o uso dos dados para utilizar o aplicativo.
                    </Text>
                  </Pressable>
                </>
              )}

              {!!erroFormulario && (
                <Text style={styles.erroFormulario} accessibilityRole="alert">
                  {erroFormulario}
                </Text>
              )}

              <Pressable
                style={styles.botaoCriarPaciente}
                onPress={iniciarCadastroPaciente}
                disabled={salvandoPaciente}
                accessibilityRole="button"
                accessibilityState={{ disabled: salvandoPaciente, busy: salvandoPaciente }}
              >
                {salvandoPaciente ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <UserPlus size={18} color="#FFFFFF" />
                )}
                <Text style={styles.textoBotaoCriarPaciente}>
                  {salvandoPaciente
                    ? 'Criando e vinculando...'
                    : pacienteCriado
                      ? 'Tentar ativar vínculo'
                      : 'Criar conta e adicionar'}
                </Text>
              </Pressable>
            </View>
          )}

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
                        onPress={() => responderConvite(convite, 'RECUSAR')}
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
                        onPress={() => responderConvite(convite, 'ACEITAR')}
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
              <Text style={styles.tituloSecao}>Pacientes sob meu acompanhamento</Text>
              {pacientes.length === 0 ? (
                <View style={styles.vazio}>
                  <Users size={36} color={cores.azul} />
                  <Text style={styles.vazioTitulo}>Nenhum paciente vinculado</Text>
                  <Text style={styles.vazioTexto}>
                    Use “Cadastrar novo paciente” para criar uma conta e iniciar o acompanhamento.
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
                          <Text style={styles.detalhe}>Acompanhamento ativo</Text>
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
  adicionarPaciente: { marginHorizontal: 16, marginTop: 14, gap: 9 },
  botaoAbrirFormulario: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    minHeight: 68,
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
  },
  adicionarIcone: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adicionarTexto: { flex: 1, gap: 2 },
  adicionarTitulo: { color: cores.textoTitulo, fontSize: 14, fontWeight: '700' },
  textoAbrirFormulario: {
    color: '#FFFFFF',
    backgroundColor: cores.azulEscuro,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12,
    fontWeight: '700',
  },
  adicionarDescricao: {
    color: cores.textoSecundario,
    fontSize: 12,
    lineHeight: 17,
  },
  formularioPaciente: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  instrucaoCadastro: {
    color: cores.textoSecundario,
    fontSize: 12,
    lineHeight: 18,
  },
  campoCadastro: { gap: 6 },
  rotuloCadastro: {
    color: cores.textoTitulo,
    fontSize: 12,
    fontWeight: '600',
  },
  inputCadastro: {
    minHeight: 45,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingHorizontal: 12,
    color: cores.textoPrincipal,
    fontSize: 14,
    backgroundColor: '#FFFFFF',
  },
  consentimentoPaciente: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 3,
  },
  caixaConsentimento: {
    width: 21,
    height: 21,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: cores.borda,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caixaConsentimentoAtiva: {
    backgroundColor: cores.azulEscuro,
    borderColor: cores.azulEscuro,
  },
  textoConsentimentoPaciente: {
    flex: 1,
    color: cores.textoSecundario,
    fontSize: 12,
    lineHeight: 18,
  },
  erroFormulario: {
    color: '#B42318',
    fontSize: 12,
    lineHeight: 18,
  },
  botaoCriarPaciente: {
    minHeight: 46,
    borderRadius: 11,
    backgroundColor: cores.azulEscuro,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  textoBotaoCriarPaciente: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  pacientePendente: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#FFF7E6',
    gap: 4,
  },
  pacientePendenteTitulo: {
    color: '#80520E',
    fontSize: 13,
    fontWeight: '700',
  },
  pacientePendenteTexto: {
    color: '#795C2E',
    fontSize: 12,
    lineHeight: 18,
  },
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
