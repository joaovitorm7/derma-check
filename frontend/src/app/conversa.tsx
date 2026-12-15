import { router, useLocalSearchParams } from 'expo-router';
import { CircleCheck, Image as IconeImagem, Info, Lock, Stethoscope, UserRound } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraNavegacao } from '../components/barra-navegacao';
import { CabecalhoMensagens } from '../components/cabecalho-mensagens';
import { cores } from '../constants/tema';
import { obterUsuario } from '../services/authService';
import { abrirConversa, enviarMensagem, listarMensagens, Mensagem } from '../services/mensagemService';

const VERDE = '#2F8A57';

function rotuloDia(data: Date) {
  const hoje = new Date();
  const ontem = new Date();
  ontem.setDate(hoje.getDate() - 1);
  if (data.toDateString() === hoje.toDateString()) return 'Hoje';
  if (data.toDateString() === ontem.toDateString()) return 'Ontem';
  return data.toLocaleDateString('pt-BR');
}

const hora = (data: Date) => data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

export default function Conversa() {
  const { vinculoId = '', nome = '', detalhe = '', profissional } = useLocalSearchParams<{
    vinculoId: string;
    nome: string;
    detalhe: string;
    profissional: string;
  }>();

  const [mensagens, setMensagens] = useState<Mensagem[] | null>(null);
  const [meuId, setMeuId] = useState<number>();
  const [negado, setNegado] = useState(!vinculoId);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const rolagem = useRef<ComponentRef<typeof ScrollView>>(null);
  const socket = useRef<Awaited<ReturnType<typeof abrirConversa>>>(null);

  // A mesma mensagem chega pelo ack e pelo broadcast da sala: ignora repetidas.
  const adicionar = useCallback(
    (nova: Mensagem) =>
      setMensagens((atuais) => (atuais?.some((m) => m.id === nova.id) ? atuais : [...(atuais ?? []), nova])),
    []
  );

  const carregar = useCallback(
    () =>
      listarMensagens(vinculoId)
        .then(({ mensagens }) => setMensagens(mensagens))
        .catch((e) => {
          // CA06/CA07: sem permissão (ou link inválido) não mostra nada da conversa.
          const status = (e as { status?: number }).status;
          if (status === 403 || status === 400) setNegado(true);
          else setErro(e instanceof Error ? e.message : 'Não foi possível carregar a conversa.');
        }),
    [vinculoId]
  );

  useEffect(() => {
    if (!vinculoId) return;
    obterUsuario().then((u) => setMeuId(Number(u?.id)));
    carregar();

    let ativo = true;
    abrirConversa(vinculoId, adicionar).then((s) => {
      if (ativo) socket.current = s;
      else s.disconnect();
    });
    return () => {
      ativo = false;
      socket.current?.disconnect();
      socket.current = null;
    };
  }, [vinculoId, carregar, adicionar]);

  async function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;

    setEnviando(true);
    setErro('');
    setConfirmacao('');
    try {
      if (!socket.current) throw new Error('Conectando ao chat, tente novamente em instantes.');
      adicionar(await enviarMensagem(socket.current, vinculoId, conteudo));
      setTexto('');
      setConfirmacao(`Mensagem enviada para ${nome}`);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setEnviando(false);
    }
  }

  if (negado) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <CabecalhoMensagens />
        <View style={styles.conteudo}>
          <View style={styles.cartaoNegado}>
            <View style={styles.cadeado}>
              <Lock size={26} color="#C0392B" />
            </View>
            <Text style={styles.tituloNegado}>Acesso não autorizado</Text>
            <Text style={styles.textoNegado}>
              Você não tem permissão para acessar esta conversa. Ela contém informações pessoais e de saúde
              protegidas e está disponível apenas para o paciente e os profissionais autorizados.
            </Text>
          </View>
          <View style={styles.aviso}>
            <Info size={18} color={cores.azulEscuro} />
            <View style={styles.flex}>
              <Text style={styles.avisoTitulo}>Precisa participar desta conversa?</Text>
              <Text style={styles.avisoTexto}>Peça ao paciente para vincular você ao acompanhamento dele.</Text>
            </View>
          </View>
          <Pressable
            style={styles.botaoPrimario}
            onPress={() => router.replace('/mensagens' as never)}
            accessibilityRole="button"
          >
            <Text style={styles.textoPrimario}>Voltar para Mensagens</Text>
          </Pressable>
        </View>
        <View style={styles.flex} />
        <BarraNavegacao ativo="Mensagens" />
      </SafeAreaView>
    );
  }

  const IconeContato = profissional ? Stethoscope : UserRound;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <CabecalhoMensagens />

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={rolagem}
          contentContainerStyle={styles.conteudo}
          onContentSizeChange={() => rolagem.current?.scrollToEnd({ animated: true })}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.selo}>CONVERSA PROTEGIDA</Text>
          <Text style={styles.subtitulo}>Visível apenas para você e {nome}</Text>

          <View style={styles.contato}>
            <View style={styles.avatar}>
              <IconeContato size={20} color={cores.azulEscuro} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.nome}>{nome}</Text>
              {detalhe ? <Text style={styles.detalhe}>{detalhe}</Text> : null}
            </View>
            {profissional ? <Text style={styles.verificado}>✓ Verificado</Text> : null}
          </View>

          {!mensagens && !erro ? <ActivityIndicator color={cores.azulEscuro} /> : null}
          {mensagens?.length === 0 ? (
            <Text style={styles.vazio}>Nenhuma mensagem ainda. Envie a primeira!</Text>
          ) : null}

          {mensagens?.map((m, i) => {
            const data = new Date(m.criado_em);
            const anterior = mensagens[i - 1];
            const novoDia = !anterior || new Date(anterior.criado_em).toDateString() !== data.toDateString();
            const minha = m.remetente_id === meuId;

            return (
              <View key={m.id} style={styles.grupoMensagem}>
                {novoDia ? <Text style={styles.dia}>{rotuloDia(data)}</Text> : null}
                <View style={[styles.balao, minha ? styles.balaoMeu : styles.balaoOutro]}>
                  {m.lesao_nome ? (
                    <View style={[styles.anexo, minha && styles.anexoMeu]}>
                      <IconeImagem size={16} color={minha ? cores.branco : cores.azulEscuro} />
                      <Text style={[styles.anexoTexto, minha && styles.textoMeu]} numberOfLines={1}>
                        {m.lesao_nome}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[styles.textoBalao, minha && styles.textoMeu]}>{m.conteudo}</Text>
                  <Text style={[styles.horaBalao, minha && styles.horaMinha]}>
                    {hora(data)}
                    {minha ? ` · ${m.lida ? 'Lida' : 'Entregue'} ✓✓` : ''}
                  </Text>
                </View>
              </View>
            );
          })}

          {confirmacao ? (
            <View style={styles.confirmacao}>
              <CircleCheck size={14} color={VERDE} />
              <Text style={styles.textoConfirmacao}>{confirmacao}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={styles.compositor}>
          <Text style={styles.rotulo}>Sua mensagem</Text>
          <TextInput
            style={styles.entrada}
            value={texto}
            onChangeText={setTexto}
            placeholder="Escreva uma mensagem..."
            placeholderTextColor={cores.placeholder}
            multiline
            // Enter envia sem perder o foco; no web, Shift+Enter quebra linha.
            submitBehavior="submit"
            onSubmitEditing={enviar}
            onKeyPress={(e) => {
              const { key, shiftKey } = e.nativeEvent as { key: string; shiftKey?: boolean };
              if (Platform.OS === 'web' && key === 'Enter' && !shiftKey) {
                e.preventDefault();
                enviar();
              }
            }}
            accessibilityLabel="Sua mensagem"
          />
          {erro ? <Text style={styles.erro}>{erro}</Text> : null}
          <Pressable
            style={[styles.botaoPrimario, (!texto.trim() || enviando) && styles.desativado]}
            onPress={enviar}
            disabled={!texto.trim() || enviando}
            accessibilityRole="button"
            accessibilityState={{ disabled: !texto.trim() || enviando, busy: enviando }}
          >
            {enviando ? (
              <ActivityIndicator color={cores.branco} />
            ) : (
              <Text style={styles.textoPrimario}>Enviar mensagem</Text>
            )}
          </Pressable>
          <Text style={styles.rodape}>🔒 Mensagens protegidas: somente participantes autorizados têm acesso.</Text>
        </View>
      </KeyboardAvoidingView>

      <BarraNavegacao ativo="Mensagens" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.fundo },
  flex: { flex: 1 },
  conteudo: { padding: 20, gap: 10 },
  selo: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    fontSize: 11,
    fontWeight: '700',
    color: cores.azulEscuro,
  },
  subtitulo: { fontSize: 13, color: cores.textoSecundario },
  contato: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 20,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: cores.azulSuave,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nome: { fontSize: 15, fontWeight: '700', color: cores.textoPrincipal },
  detalhe: { fontSize: 12, color: cores.textoSecundario },
  verificado: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 100,
    backgroundColor: '#E6F5EC',
    fontSize: 11,
    fontWeight: '700',
    color: VERDE,
  },
  vazio: { textAlign: 'center', fontSize: 13, color: cores.textoSuave },
  grupoMensagem: { gap: 10 },
  dia: {
    alignSelf: 'center',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 100,
    backgroundColor: cores.azulClaro,
    fontSize: 11,
    color: cores.textoSecundario,
  },
  // Balões com raio 18 e canto do lado do remetente 4.
  balao: { maxWidth: '82%', padding: 12, gap: 6, borderRadius: 18 },
  balaoMeu: { alignSelf: 'flex-end', backgroundColor: cores.azulEscuro, borderBottomRightRadius: 4 },
  balaoOutro: {
    alignSelf: 'flex-start',
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderBottomLeftRadius: 4,
  },
  anexo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    borderRadius: 10,
    backgroundColor: cores.azulSuave,
  },
  anexoMeu: { backgroundColor: 'rgba(255,255,255,0.15)' },
  anexoTexto: { flexShrink: 1, fontSize: 12, fontWeight: '600', color: cores.azulEscuro },
  textoBalao: { fontSize: 14, color: cores.textoPrincipal },
  textoMeu: { color: cores.branco },
  horaBalao: { alignSelf: 'flex-end', fontSize: 10, color: cores.textoSuave },
  horaMinha: { color: '#DCEEFF' },
  confirmacao: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 100,
    backgroundColor: '#E6F5EC',
  },
  textoConfirmacao: { fontSize: 12, fontWeight: '600', color: VERDE },
  compositor: {
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: cores.bordaSuave,
    backgroundColor: cores.fundo,
  },
  rotulo: { fontSize: 13, fontWeight: '700', color: cores.textoTitulo },
  entrada: {
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: cores.textoPrincipal,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 14,
  },
  botaoPrimario: {
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.azulEscuro,
    borderRadius: 16,
  },
  textoPrimario: { fontSize: 15, fontWeight: '700', color: cores.branco },
  desativado: { opacity: 0.6 },
  erro: { fontSize: 13, color: '#B42318' },
  rodape: { textAlign: 'center', fontSize: 11, color: cores.textoSuave },
  cartaoNegado: {
    alignItems: 'center',
    gap: 10,
    padding: 22,
    backgroundColor: cores.branco,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 20,
  },
  cadeado: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FDECEC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tituloNegado: { fontSize: 17, fontWeight: '700', color: cores.textoTitulo },
  textoNegado: { textAlign: 'center', fontSize: 13, color: cores.textoSecundario },
  aviso: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    backgroundColor: cores.azulInfo,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 20,
  },
  avisoTitulo: { fontSize: 13, fontWeight: '700', color: cores.azulEscuro },
  avisoTexto: { fontSize: 12, color: cores.textoSecundario },
});
