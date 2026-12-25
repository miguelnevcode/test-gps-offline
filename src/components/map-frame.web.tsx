import type { MapFrameProps } from '@/components/map-frame';

/** react-native-webview no funciona en web; ahí basta un iframe con la misma página. */
export function MapFrame({ html }: MapFrameProps) {
  return <iframe title="Mapa" srcDoc={html} style={{ border: 0, width: '100%', height: '100%' }} />;
}
