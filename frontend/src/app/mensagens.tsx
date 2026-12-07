import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Info, Stethoscope, UserRound } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BarraNavegacao } from '../components/barra-navegacao';
import { CabecalhoMensagens } from '../components/cabecalho-mensagens';
import { cores } from '../constants/tema';
import { obterUsuario } from '../services/authService';
import { Conversa, listarConversas } from '../services/mensagemService';

export default function Mensagens() {
  const [conversas, setConversas] = useState<Conversa[] | null>(null);
  const [souProfissional, setSouProfissional] = useState(false);
  const [erro, setErro] = useState('');

  // Recarrega ao voltar de uma conversa.
  useFocusEffect(
    useCallback(() => {
      obterUsuario().then((u) => setSouProfissional(u?.tipo_usuario === 'PROFISSIONAL'));
      listarConversas()
        .then((lista) => {
          setConversas(lista);
          setErro('');
        })
        .catch((e) => setErro(e instanceof Error ? e.message : 'Não foi possível carregar as conversas.'));
    }, [])
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <CabecalhoMensagens />

      <ScrollView contentContainerStyle={styles.conteudo}>
        <Text style={styles.selo}>CONVERSAS PROTEGIDAS</Text>
        <Text style={styles.subtitulo}>
          {souProfissional
            ? 'Somente pacientes vinculados ao seu acompanhamento'
            : 'Somente profissionais autorizados no seu acompanhamento'}
        </Text>

        <Text style={styles.secao}>Conversas</Text>

        {erro ? <Text style={styles.erro}>{erro}</Text> : null}
        {!conversas && !erro ? <ActivityIndicator color={cores.azulEscuro} /> : null}

        {conversas?.map((c) => {
          const Icone = c.profissional ? Stethoscope : UserRound;
          return (
            <Pressable
              key={c.vinculo_id}
              style={styles.cartao}
              onPress={() =>
                router.push({
                  pathname: '/conversa' as never,
                  params: { vinculoId: c.vinculo_id, nome: c.nome, detalhe: c.detalhe, profissional: c.profissional ? '1' : '' },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`Abrir conversa com ${c.nome}`}
            >
              <View style={styles.avatar}>
                <Icone size={20} color={cores.azulEscuro} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.nome}>{c.nome}</Text>
                {c.detalhe ? (
                  <Text style={styles.detalhe} numberOfLines={1}>
                    {c.detalhe}
                  </Text>
                ) : null}
              </View>
              <ChevronRight size={20} color={cores.textoSuave} />
            </Pressable>
          );
        })}

        <View style={styles.aviso}>
          <Info size={18} color={cores.azulEscuro} />
          <View style={styles.flex}>
            <Text style={styles.avisoTitulo}>
              {souProfissional ? 'Não encontrou seu paciente?' : 'Não encontrou seu profissional?'}
            </Text>
            <Text style={styles.avisoTexto}>
              {souProfissional
                ? 'Somente pacientes vinculados ao seu acompanhamento podem conversar com você. Adicione o paciente para iniciar uma conversa.'
                : 'Somente profissionais vinculados ao seu acompanhamento podem conversar com você. Compartilhe seu acompanhamento para iniciar uma conversa.'}
            </Text>
          </View>
        </View>
      </ScrollView>

      <BarraNavegacao ativo="Mensagens" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: 20, gap: 10 },
  flex: { flex: 1 },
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
  secao: { marginTop: 6, fontSize: 14, fontWeight: '700', color: cores.textoTitulo },
  cartao: {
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
  erro: { fontSize: 13, color: '#B42318' },
});
