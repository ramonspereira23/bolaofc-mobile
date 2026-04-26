/**
 * Helper único para animar mudanças de layout em listas.
 *
 * Chamado antes de um `setState` que insere/remove/substitui itens visíveis.
 * Faz o bootstrap do `setLayoutAnimationEnabledExperimental` no Android
 * (obrigatório para o `LayoutAnimation` funcionar).
 *
 * Mantenha os preset padrão (`easeInEaseOut`) para evitar inconsistências
 * visuais entre telas — quando um handler quiser algo custom, passe o preset
 * desejado diretamente (`LayoutAnimationConfig`).
 */
import { LayoutAnimation, Platform, UIManager, type LayoutAnimationConfig } from 'react-native';

let androidReady = false;

function ensureAndroidEnabled(): void {
  if (Platform.OS !== 'android' || androidReady) return;
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
  androidReady = true;
}

/**
 * Aplica uma animação suave na próxima mutação de layout. Default:
 * `LayoutAnimation.Presets.easeInEaseOut`.
 */
export function configureListAnimation(preset?: LayoutAnimationConfig): void {
  ensureAndroidEnabled();
  try {
    LayoutAnimation.configureNext(preset ?? LayoutAnimation.Presets.easeInEaseOut);
  } catch {
    /* no-op (testes/ambientes sem view manager) */
  }
}
