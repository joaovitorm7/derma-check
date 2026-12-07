import { router } from 'expo-router';
import { ChevronLeft, Settings } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ROTAS } from '../constants/rotas';
import { cores } from '../constants/tema';

// CA09: seta volta para a tela anterior. CA10: engrenagem abre Configurações.
export function CabecalhoMensagens() {
  return (
    <View style={styles.cabecalho}>
      <Pressable
        style={styles.botao}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(ROTAS.inicio))}
        accessibilityRole="button"
        accessibilityLabel="Voltar"
      >
        <ChevronLeft size={24} color={cores.azulEscuro} />
      </Pressable>
      <Text style={styles.titulo} accessibilityRole="header">
        Mensagens
      </Text>
      <Pressable
        style={[styles.botao, styles.engrenagem]}
        onPress={() => router.push('/configuracoes' as never)}
        accessibilityRole="button"
        accessibilityLabel="Configurações"
      >
        <Settings size={22} color={cores.branco} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  cabecalho: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  botao: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: cores.azulClaro,
    alignItems: 'center',
    justifyContent: 'center',
  },
  engrenagem: { borderRadius: 22, backgroundColor: cores.azulEscuro },
  titulo: { fontSize: 17, fontWeight: '700', color: cores.azulEscuro },
});
