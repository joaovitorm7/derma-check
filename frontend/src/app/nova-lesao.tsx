
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  ClipboardCheck,
  ImagePlus,
  MapPin,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import api, { anexarFoto, CABECALHO_UPLOAD } from '../services/api';
import { obterToken } from '../services/authService';

const AZUL = '#2463A6';
const AZUL_CLARO = '#EAF3FC';
const FUNDO = '#F5F9FE';
const TEXTO = '#18324F';

type Medico = {
  id: number;
  nome: string;
  crm?: string;
  uf_crm?: string;
  especialidade?: string;
  status?: string;
};

export default function NovaLesao() {
  const params = useLocalSearchParams<{ id?: string; modo?: string }>();
  const editando = params.modo === 'editar' && !!params.id;
  const idEdicao = params.id ? Number(params.id) : null;

  const [nome, setNome] = useState('');
  const [local, setLocal] = useState('');
  const [data, setData] = useState(new Date().toLocaleDateString('pt-BR'));
  const [observacoes, setObservacoes] = useState('');
  const [foto, setFoto] = useState<ImagePicker.ImagePickerAsset | null>(null);

  const [salvando, setSalvando] = useState(false);
  const [lesaoSalva, setLesaoSalva] = useState(false);
  const [lesaoId, setLesaoId] = useState<number | null>(null);

  const [erros, setErros] = useState({
    nome: '',
    local: '',
    data: '',
  });

  const [buscaMedico, setBuscaMedico] = useState('');
  const [medicos, setMedicos] = useState<Medico[]>([]);
  const [medicoSelecionado, setMedicoSelecionado] = useState<Medico | null>(null);
  const [buscandoMedicos, setBuscandoMedicos] = useState(false);
  const [erroBuscaMedico, setErroBuscaMedico] = useState('');

  useEffect(() => {
    if (!editando || !idEdicao) return;

    let ativo = true;

    const carregarLesao = async () => {
      try {
        const token = await obterToken();
        if (!token) throw new Error('Sua sessão expirou. Faça login novamente.');

        const resposta = await api.get(`/api/lesoes/${idEdicao}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const dados = resposta.data;

        if (ativo) {
          setNome(String(dados.nome_identificacao || ''));
          setLocal(String(dados.localizacao_corpo || ''));
          setObservacoes(String(dados.observacoes || ''));
          setLesaoId(idEdicao);

          if (dados.data_registro) {
            const dataRegistro = new Date(dados.data_registro);
            if (!Number.isNaN(dataRegistro.getTime())) {
              setData(dataRegistro.toLocaleDateString('pt-BR'));
            }
          }

          try {
            const medicoArmazenado = await AsyncStorage.getItem(
              `derma-check:medico-lesao:${idEdicao}`
            );
            if (ativo && medicoArmazenado) {
              const medico = JSON.parse(medicoArmazenado) as Medico;
              if (Number.isInteger(medico.id) && medico.id > 0 && medico.nome) {
                setMedicoSelecionado(medico);
                setBuscaMedico(medico.nome);
              }
            }
          } catch (error) {
            console.warn('Não foi possível carregar o médico salvo para esta lesão:', error);
          }
        }
      } catch (error: any) {
        if (ativo) {
          Alert.alert(
            'Não foi possível carregar',
            error?.response?.data?.error ||
              error?.response?.data?.message ||
              error?.message ||
              'Não foi possível abrir esta lesão para edição.'
          );
        }
      }
    };

    carregarLesao();
    return () => {
      ativo = false;
    };
  }, [editando, idEdicao]);

  // Busca médicos por nome ou CRM.
  useEffect(() => {
    const consulta = buscaMedico.trim();

    if (consulta.length < 2) {
      setMedicos([]);
      setBuscandoMedicos(false);
      setErroBuscaMedico('');
      return;
    }

    if (medicoSelecionado && consulta === medicoSelecionado.nome) {
      setMedicos([]);
      setBuscandoMedicos(false);
      return;
    }

    let ativo = true;

    const timeout = setTimeout(async () => {
      try {
        setBuscandoMedicos(true);
        setErroBuscaMedico('');

        const token = await obterToken();

        if (!token) {
          throw new Error('Sua sessão expirou. Faça login novamente.');
        }

        const resposta = await api.get('/api/vinculos/buscar-medicos', {
          params: { q: consulta },
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const dados = resposta.data;

        const lista = Array.isArray(dados)
          ? dados
          : Array.isArray(dados?.medicos)
            ? dados.medicos
            : Array.isArray(dados?.resultados)
              ? dados.resultados
              : Array.isArray(dados?.data)
                ? dados.data
                : [];

        const encontrados: Medico[] = lista
          .map((item: any) => ({
            id: Number(
              item.id ??
              item.medico_id ??
              item.usuario_id ??
              item.id_usuario
            ),
            nome: String(
              item.nome ??
              item.nome_completo ??
              ''
            ),
            crm: item.crm ? String(item.crm) : undefined,
            uf_crm: item.uf_crm ? String(item.uf_crm) : undefined,
            especialidade: item.especialidade
              ? String(item.especialidade)
              : undefined,
          }))
          .filter((item: Medico) => item.id > 0 && !!item.nome);

        if (ativo) {
          setMedicos(encontrados);
        }
      } catch (error: any) {
        if (ativo) {
          setMedicos([]);
          setErroBuscaMedico(
            error?.response?.data?.message ||
            error?.response?.data?.mensagem ||
            error?.message ||
            'Não foi possível buscar médicos.'
          );
        }
      } finally {
        if (ativo) {
          setBuscandoMedicos(false);
        }
      }
    }, 400);

    return () => {
      ativo = false;
      clearTimeout(timeout);
    };
  }, [buscaMedico, medicoSelecionado]);

  const validarData = (valor: string) => {
    const resultado = valor.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

    if (!resultado) return false;

    const dia = Number(resultado[1]);
    const mes = Number(resultado[2]);
    const ano = Number(resultado[3]);

    const dataInformada = new Date(ano, mes - 1, dia);

    return (
      dataInformada.getFullYear() === ano &&
      dataInformada.getMonth() === mes - 1 &&
      dataInformada.getDate() === dia &&
      ano >= 1900 &&
      dataInformada <= new Date()
    );
  };

  const selecionarFoto = async (origem: 'camera' | 'galeria') => {
    try {
      let resultado: ImagePicker.ImagePickerResult;

      if (origem === 'camera') {
        const permissao = await ImagePicker.requestCameraPermissionsAsync();

        if (!permissao.granted) {
          Alert.alert(
            'Permissão necessária',
            'Autorize o acesso à câmera nas configurações do dispositivo para tirar uma fotografia.'
          );
          return;
        }

        resultado = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
      } else {
        const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permissao.granted) {
          Alert.alert(
            'Permissão necessária',
            'Autorize o acesso à galeria para selecionar uma fotografia.'
          );
          return;
        }

        resultado = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          quality: 0.8,
        });
      }

      if (!resultado.canceled && resultado.assets.length > 0) {
        setFoto(resultado.assets[0]);
        setLesaoSalva(false);
        setLesaoId(null);
      }
    } catch {
      Alert.alert(
        'Erro ao selecionar fotografia',
        'Não foi possível abrir a câmera ou a galeria. Tente novamente.'
      );
    }
  };

  const validarFormulario = () => {
    const novosErros = {
      nome: '',
      local: '',
      data: '',
    };

    if (!nome.trim()) {
      novosErros.nome = 'Informe a identificação da lesão.';
    }

    if (!local.trim()) {
      novosErros.local = 'Informe a localização no corpo.';
    }

    if (!data.trim()) {
      novosErros.data = 'Informe a data do registro.';
    } else if (!validarData(data)) {
      novosErros.data =
        'Informe uma data válida no formato DD/MM/AAAA, que não seja futura.';
    }

    setErros(novosErros);

    return !Object.values(novosErros).some(Boolean);
  };

  const salvarLesao = async () => {
    if (lesaoSalva) {
      Alert.alert(
        editando ? 'Lesão já atualizada' : 'Registro já realizado',
        editando
          ? 'As alterações já foram salvas.'
          : 'Esta lesão já foi salva. Utilize o botão de análise demonstrativa.'
      );
      return;
    }

    if (!validarFormulario()) {
      Alert.alert(
        'Verifique os campos',
        'Existem informações obrigatórias que precisam ser corrigidas. Confira os campos destacados.'
      );
      return;
    }

    setSalvando(true);

    try {
      const token = await obterToken();

      if (!token) {
        Alert.alert(
          'Sessão expirada',
          'Faça login novamente para registrar uma lesão.'
        );
        return;
      }

      if (editando && idEdicao) {
        await api.put(
          `/api/lesoes/${idEdicao}`,
          {
            nome_identificacao: nome.trim(),
            localizacao_corpo: local.trim(),
            observacoes: observacoes.trim(),
          },
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );

        const chaveMedico = `derma-check:medico-lesao:${idEdicao}`;
        if (medicoSelecionado) {
          await AsyncStorage.setItem(
            chaveMedico,
            JSON.stringify({ ...medicoSelecionado, status: 'LOCAL' })
          );
        } else {
          await AsyncStorage.removeItem(chaveMedico);
        }

        if (foto) {
          try {
            const dados = new FormData();
            anexarFoto(dados, foto);
            dados.append('observacao_foto', observacoes.trim());
            await api.post(`/api/lesoes/${idEdicao}/fotos`, dados, {
              headers: {
                Authorization: `Bearer ${token}`,
                ...CABECALHO_UPLOAD,
              },
              timeout: 60000,
            });
          } catch {
            Alert.alert(
              'Registro parcial',
              'Os dados da lesão foram atualizados, mas não foi possível adicionar a nova fotografia.'
            );
            setLesaoSalva(true);
            setLesaoId(idEdicao);
            setSalvando(false);
            return;
          }
        }

        setLesaoSalva(true);
        setLesaoId(idEdicao);
        Alert.alert('Sucesso', 'Lesão atualizada com sucesso.');
        return;
      }

      const respostaLesao = await api.post(
        '/api/lesoes',
        {
          nome_identificacao: nome.trim(),
          localizacao_corpo: local.trim(),
          observacoes: observacoes.trim(),
          ...(medicoSelecionado
            ? { medico_id: medicoSelecionado.id }
            : {}),
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const id = Number(respostaLesao.data?.lesaoId);

      if (!id || Number.isNaN(id)) {
        throw new Error(
          'O servidor não retornou um identificador válido para a lesão.'
        );
      }

      if (medicoSelecionado) {
        const statusConvite = respostaLesao.data?.status_convite;
        await AsyncStorage.setItem(
          `derma-check:medico-lesao:${id}`,
          JSON.stringify({
            id: medicoSelecionado.id,
            nome: medicoSelecionado.nome,
            crm: medicoSelecionado.crm,
            especialidade: medicoSelecionado.especialidade,
            status:
              statusConvite === 'JA_VINCULADO'
                ? 'ATIVO'
                : 'PENDENTE',
          })
        );
      }

      setLesaoId(id);

      if (foto) {
        try {
          const dados = new FormData();

          anexarFoto(dados, foto);
          dados.append('observacao_foto', observacoes.trim());

          await api.post(`/api/lesoes/${id}/fotos`, dados, {
            headers: {
              Authorization: `Bearer ${token}`,
              ...CABECALHO_UPLOAD,
            },
            timeout: 60000,
          });
        } catch {
          setLesaoSalva(true);

          Alert.alert(
            'Registro parcial',
            'Os dados da lesão foram salvos, mas não foi possível registrar a referência da fotografia. Você ainda pode visualizar a análise demonstrativa.'
          );

          return;
        }
      }

      setLesaoSalva(true);

      Alert.alert(
        'Registro concluído!',
        foto
          ? 'Os dados da lesão e a referência da fotografia foram registrados.'
          : 'Os dados da lesão foram registrados com sucesso.'
      );
    } catch (error: any) {
      const mensagem =
        error?.response?.data?.error ||
        error?.response?.data?.message ||
        error?.response?.data?.mensagem ||
        error?.message ||
        'Não foi possível salvar a lesão.';

      Alert.alert('Erro ao registrar', mensagem);
    } finally {
      setSalvando(false);
    }
  };

  const visualizarAnalise = () => {
    if (!lesaoId) {
      Alert.alert(
        'Atenção',
        'Salve a lesão antes de visualizar a análise demonstrativa.'
      );
      return;
    }

    router.push({
      pathname: '/analise',
      params: { id: String(lesaoId) },
    });
  };

  const selecionarMedico = (medico: Medico) => {
    setMedicoSelecionado(medico);
    setBuscaMedico(medico.nome);
    setMedicos([]);
    setErroBuscaMedico('');
  };

  const removerMedico = () => {
    setMedicoSelecionado(null);
    setBuscaMedico('');
    setMedicos([]);
    setErroBuscaMedico('');
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.conteudo}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.cabecalho}>
            <Pressable
              style={styles.botaoVoltar}
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.replace('/inicio' as never)
              }
              disabled={salvando}
            >
              <ArrowLeft size={23} color={AZUL} />
            </Pressable>

            <Text style={styles.tituloCabecalho}>
              {editando ? 'Editar lesão' : 'Nova lesão'}
            </Text>

            <View style={{ width: 42 }} />
          </View>

          <Text style={styles.titulo}>
            {editando ? 'Editar lesão' : 'Registrar nova lesão'}
          </Text>

          <Text style={styles.subtitulo}>
            Adicione informações e uma fotografia para acompanhar as
            características da pinta ou mancha ao longo do tempo.
          </Text>

          {lesaoSalva && (
            <View style={styles.sucesso}>
              <ShieldCheck size={21} color="#16804A" />
              <Text style={styles.sucessoTexto}>
                {editando
                  ? 'Alterações salvas com sucesso!'
                  : 'Registro salvo com sucesso!'}
              </Text>
            </View>
          )}

          <Text style={styles.tituloSecao}>Fotografia</Text>

          <View style={styles.areaFoto}>
            {foto ? (
              <View style={styles.previewContainer}>
                <Image
                  source={{ uri: foto.uri }}
                  style={styles.previewFoto}
                  resizeMode="cover"
                />

                <Pressable
                  style={styles.removerFoto}
                  onPress={() => {
                    setFoto(null);
                    setLesaoSalva(false);
                    setLesaoId(null);
                  }}
                  disabled={salvando}
                >
                  <X size={19} color="#FFFFFF" />
                </Pressable>

                <Text style={styles.fotoSelecionada}>
                  Fotografia selecionada
                </Text>
              </View>
            ) : (
              <>
                <View style={styles.iconeFoto}>
                  <ImagePlus size={35} color={AZUL} />
                </View>

                <Text style={styles.fotoTitulo}>
                  Adicione uma fotografia
                </Text>

                <Text style={styles.fotoDescricao}>
                  Escolha uma imagem da sua lesão ou tire uma nova foto.
                </Text>
              </>
            )}

            <View style={styles.botoesFoto}>
              <Pressable
                style={styles.botaoFoto}
                onPress={() => selecionarFoto('camera')}
                disabled={salvando}
              >
                <Camera size={19} color={AZUL} />
                <Text style={styles.botaoFotoTexto}>Tirar foto</Text>
              </Pressable>

              <Pressable
                style={styles.botaoFoto}
                onPress={() => selecionarFoto('galeria')}
                disabled={salvando}
              >
                <ImagePlus size={19} color={AZUL} />
                <Text style={styles.botaoFotoTexto}>
                  Escolher da galeria
                </Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.tituloSecao}>Identificação</Text>

          <View style={styles.campoContainer}>
            <Text style={styles.rotulo}>Nome ou identificação *</Text>

            <TextInput
              style={[styles.input, erros.nome ? styles.inputErro : null]}
              placeholder="Ex.: Lesão 01"
              placeholderTextColor="#8A9BAD"
              value={nome}
              onChangeText={(valor) => {
                setNome(valor);
                setErros((atual) => ({ ...atual, nome: '' }));
                setLesaoSalva(false);
                setLesaoId(null);
              }}
              editable={!salvando && !lesaoSalva}
            />

            {!!erros.nome && (
              <Text style={styles.textoErro}>{erros.nome}</Text>
            )}
          </View>

          <View style={styles.campoContainer}>
            <Text style={styles.rotulo}>Localização no corpo *</Text>

            <View
              style={[
                styles.inputComIcone,
                erros.local ? styles.inputErro : null,
              ]}
            >
              <MapPin size={19} color="#7890A8" />

              <TextInput
                style={styles.inputInterno}
                placeholder="Ex.: braço esquerdo"
                placeholderTextColor="#8A9BAD"
                value={local}
                onChangeText={(valor) => {
                  setLocal(valor);
                  setErros((atual) => ({ ...atual, local: '' }));
                  setLesaoSalva(false);
                  setLesaoId(null);
                }}
                editable={!salvando && !lesaoSalva}
              />
            </View>

            {!!erros.local && (
              <Text style={styles.textoErro}>{erros.local}</Text>
            )}
          </View>

          {/* Busca e seleção opcional de médico */}
          <Text style={styles.tituloSecao}>
            Acompanhamento profissional
          </Text>

          <View style={styles.campoContainer}>
            <Text style={styles.rotulo}>
              Buscar médico (opcional)
            </Text>

            {medicoSelecionado ? (
              <View style={styles.medicoSelecionado}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.medicoNome}>
                    {medicoSelecionado.nome}
                  </Text>

                  <Text style={styles.medicoDetalhe}>
                    {medicoSelecionado.crm
                      ? `CRM ${medicoSelecionado.crm}${
                          medicoSelecionado.uf_crm
                            ? `/${medicoSelecionado.uf_crm}`
                            : ''
                        }`
                      : 'Profissional selecionado'}
                  </Text>

                  {!!medicoSelecionado.especialidade && (
                    <Text style={styles.medicoDetalhe}>
                      {medicoSelecionado.especialidade}
                    </Text>
                  )}
                </View>

                <Pressable
                  onPress={removerMedico}
                  disabled={salvando || lesaoSalva}
                  hitSlop={10}
                >
                  <X size={21} color="#C83C3C" />
                </Pressable>
              </View>
            ) : (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Digite o nome ou CRM do médico"
                  placeholderTextColor="#8A9BAD"
                  value={buscaMedico}
                  onChangeText={setBuscaMedico}
                  editable={!salvando && !lesaoSalva}
                  autoCapitalize="none"
                />

                <Text style={styles.ajudaMedico}>
                  {editando
                    ? 'A seleção será salva neste dispositivo e exibida nos detalhes. Ela não cria convite nem vínculo no servidor.'
                    : 'Você pode vincular um médico agora ou continuar sem selecionar um profissional.'}
                </Text>

                {buscandoMedicos && (
                  <View style={styles.carregandoMedicos}>
                    <ActivityIndicator color={AZUL} size="small" />
                    <Text style={styles.medicoDetalhe}>
                      Buscando médicos...
                    </Text>
                  </View>
                )}

                {!!erroBuscaMedico && (
                  <Text style={styles.textoErro}>
                    {erroBuscaMedico}
                  </Text>
                )}

                {!buscandoMedicos &&
                  !erroBuscaMedico &&
                  buscaMedico.trim().length >= 2 &&
                  medicos.length === 0 && (
                    <Text style={styles.medicoDetalhe}>
                      Nenhum médico encontrado.
                    </Text>
                  )}

                {medicos.map((medico) => (
                  <Pressable
                    key={medico.id}
                    style={styles.opcaoMedico}
                    onPress={() => selecionarMedico(medico)}
                    disabled={salvando || lesaoSalva}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.medicoNome}>
                        {medico.nome}
                      </Text>

                      {!!medico.crm && (
                        <Text style={styles.medicoDetalhe}>
                          CRM {medico.crm}
                          {medico.uf_crm ? `/${medico.uf_crm}` : ''}
                        </Text>
                      )}

                      {!!medico.especialidade && (
                        <Text style={styles.medicoDetalhe}>
                          {medico.especialidade}
                        </Text>
                      )}
                    </View>

                    <Text style={styles.selecionarMedico}>
                      Selecionar
                    </Text>
                  </Pressable>
                ))}
              </>
            )}
          </View>

          <View style={styles.campoContainer}>
            <Text style={styles.rotulo}>Data do registro *</Text>

            <View
              style={[
                styles.inputComIcone,
                erros.data ? styles.inputErro : null,
              ]}
            >
              <CalendarDays size={19} color="#7890A8" />

              <TextInput
                style={styles.inputInterno}
                placeholder="DD/MM/AAAA"
                placeholderTextColor="#8A9BAD"
                value={data}
                onChangeText={(valor) => {
                  setData(valor);
                  setErros((atual) => ({ ...atual, data: '' }));
                  setLesaoSalva(false);
                  setLesaoId(null);
                }}
                keyboardType="numbers-and-punctuation"
                editable={!salvando && !lesaoSalva}
              />
            </View>

            {!!erros.data && (
              <Text style={styles.textoErro}>{erros.data}</Text>
            )}
          </View>

          <Text style={styles.tituloSecao}>Observações</Text>

          <View style={styles.campoContainer}>
            <Text style={styles.rotulo}>
              Descrição da lesão (opcional)
            </Text>

            <TextInput
              style={[styles.input, styles.inputMultiline]}
              placeholder="Descreva características percebidas, como cor, formato, tamanho ou mudanças..."
              placeholderTextColor="#8A9BAD"
              value={observacoes}
              onChangeText={(valor) => {
                setObservacoes(valor);
                setLesaoSalva(false);
                setLesaoId(null);
              }}
              multiline
              textAlignVertical="top"
              editable={!salvando && !lesaoSalva}
            />
          </View>

          <View style={styles.aviso}>
            <ShieldCheck size={22} color={AZUL} />

            <View style={{ flex: 1 }}>
              <Text style={styles.avisoTitulo}>Importante</Text>

              <Text style={styles.avisoDescricao}>
                O registro auxilia no acompanhamento da pele, mas não
                representa um diagnóstico médico.
              </Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.botaoPrincipal,
              pressed && !salvando && styles.pressionado,
              (salvando || lesaoSalva) && styles.botaoDesabilitado,
            ]}
            onPress={salvarLesao}
            disabled={salvando || lesaoSalva}
          >
            {salvando ? (
              <>
                <ActivityIndicator color="#FFFFFF" />
                <Text style={styles.botaoPrincipalTexto}>
                  Salvando...
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.botaoPrincipalTexto}>
                  {lesaoSalva
                    ? editando
                      ? 'Lesão atualizada'
                      : 'Lesão salva'
                    : editando
                      ? 'Salvar alterações'
                      : 'Salvar lesão'}
                </Text>

                <ShieldCheck size={21} color="#FFFFFF" />
              </>
            )}
          </Pressable>

          {lesaoSalva && (
            <Pressable
              style={({ pressed }) => [
                styles.botaoSecundario,
                pressed && styles.pressionadoSecundario,
              ]}
              onPress={visualizarAnalise}
            >
              <ClipboardCheck size={20} color={AZUL} />

              <Text style={styles.botaoSecundarioTexto}>
                Visualizar análise demonstrativa
              </Text>
            </Pressable>
          )}

          <Text style={styles.rodape}>
            * Campos obrigatórios. A análise apresentada é demonstrativa e
            não substitui uma avaliação profissional.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: FUNDO,
  },
  conteudo: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 35,
  },
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  botaoVoltar: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: AZUL_CLARO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloCabecalho: {
    fontSize: 17,
    fontWeight: '700',
    color: AZUL,
  },
  titulo: {
    fontSize: 24,
    fontWeight: '800',
    color: TEXTO,
  },
  subtitulo: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 20,
    marginTop: 7,
    marginBottom: 18,
  },
  tituloSecao: {
    fontSize: 16,
    fontWeight: '700',
    color: TEXTO,
    marginTop: 12,
    marginBottom: 12,
  },
  sucesso: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#E7F6ED',
    padding: 13,
    borderRadius: 12,
    marginBottom: 12,
  },
  sucessoTexto: {
    color: '#16804A',
    fontSize: 13,
    fontWeight: '700',
  },
  areaFoto: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#BBD9F7',
    borderStyle: 'dashed',
    borderRadius: 17,
    padding: 20,
    alignItems: 'center',
  },
  iconeFoto: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: AZUL_CLARO,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  fotoTitulo: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXTO,
  },
  fotoDescricao: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 5,
  },
  previewContainer: {
    width: '100%',
    alignItems: 'center',
  },
  previewFoto: {
    width: '100%',
    height: 220,
    borderRadius: 13,
  },
  removerFoto: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#18324F',
    borderRadius: 20,
    padding: 7,
  },
  fotoSelecionada: {
    color: AZUL,
    fontWeight: '700',
    fontSize: 12,
    marginTop: 10,
  },
  botoesFoto: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 17,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  botaoFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: AZUL_CLARO,
    paddingHorizontal: 13,
    minHeight: 43,
    borderRadius: 11,
  },
  botaoFotoTexto: {
    fontSize: 12,
    fontWeight: '700',
    color: AZUL,
  },
  campoContainer: {
    marginBottom: 15,
  },
  rotulo: {
    fontSize: 13,
    fontWeight: '600',
    color: '#385674',
    marginBottom: 8,
  },
  input: {
    minHeight: 50,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE8F5',
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: TEXTO,
  },
  inputComIcone: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE8F5',
    borderRadius: 12,
    paddingHorizontal: 13,
    minHeight: 50,
    gap: 10,
  },
  inputInterno: {
    flex: 1,
    minHeight: 48,
    fontSize: 14,
    color: TEXTO,
  },
  inputMultiline: {
    height: 115,
    paddingTop: 13,
    lineHeight: 20,
  },
  inputErro: {
    borderColor: '#DC5555',
    borderWidth: 1.5,
  },
  textoErro: {
    fontSize: 11,
    color: '#C83C3C',
    marginTop: 5,
    marginLeft: 3,
  },
  aviso: {
    flexDirection: 'row',
    backgroundColor: AZUL_CLARO,
    padding: 14,
    borderRadius: 13,
    gap: 11,
    alignItems: 'flex-start',
    marginTop: 5,
  },
  avisoTitulo: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXTO,
  },
  avisoDescricao: {
    fontSize: 12,
    lineHeight: 18,
    color: '#52677D',
    marginTop: 3,
  },
  botaoPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AZUL,
    minHeight: 53,
    borderRadius: 14,
    marginTop: 20,
    paddingHorizontal: 18,
    gap: 8,
  },
  botaoPrincipalTexto: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  botaoDesabilitado: {
    opacity: 0.7,
  },
  botaoSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: AZUL_CLARO,
    minHeight: 50,
    borderRadius: 14,
    marginTop: 11,
    paddingHorizontal: 15,
    gap: 7,
  },
  botaoSecundarioTexto: {
    color: AZUL,
    fontSize: 13,
    fontWeight: '700',
  },
  rodape: {
    fontSize: 11,
    color: '#8494A5',
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 13,
  },
  pressionado: {
    opacity: 0.8,
  },
  pressionadoSecundario: {
    opacity: 0.75,
  },
  medicoSelecionado: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E7F6ED',
    borderWidth: 1,
    borderColor: '#A8D9BB',
    borderRadius: 12,
    padding: 13,
  },
  opcaoMedico: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCE8F5',
    borderRadius: 12,
    padding: 13,
    marginTop: 8,
  },
  medicoNome: {
    fontSize: 14,
    fontWeight: '700',
    color: TEXTO,
  },
  medicoDetalhe: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 4,
  },
  selecionarMedico: {
    fontSize: 12,
    fontWeight: '700',
    color: AZUL,
    marginLeft: 10,
  },
  ajudaMedico: {
    fontSize: 11,
    color: '#8494A5',
    marginTop: 6,
    lineHeight: 17,
  },
  carregandoMedicos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
});
