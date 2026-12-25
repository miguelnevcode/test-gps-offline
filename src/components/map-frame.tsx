import { useMemo } from 'react';
import { WebView } from 'react-native-webview';

export type MapFrameProps = { html: string; canPan: boolean };

export function MapFrame({ html, canPan }: MapFrameProps) {
  const source = useMemo(() => ({ html }), [html]);
  return (
    <WebView
      source={source}
      originWhitelist={['*']}
      scrollEnabled={false}
      // En Android deja mover el mapa aunque esté dentro de una lista que se desplaza.
      nestedScrollEnabled={canPan}
      setSupportMultipleWindows={false}
    />
  );
}
