export type MapPoint = {
  latitude: number;
  longitude: number;
  /** Margen de error en metros. */
  accuracy: number | null;
  color: string;
  label: string;
};

const TILES = 'https://services.arcgisonline.com/ArcGIS/rest/services';

/**
 * Página con el mapa satelital, los puntos y su círculo de error.
 * Es una página web porque Expo Go ya no incluye Google Maps en Android.
 */
export function buildMapHtml(points: MapPoint[], canPan: boolean) {
  // Se escapa «<» para que ningún texto pueda cerrar la etiqueta script.
  const data = JSON.stringify(points).replace(/</g, '\\u003c');
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="anonymous">
<style>
  html, body, #map { height: 100%; margin: 0; background: #2b3a30; }
  body { font-family: sans-serif; }
  #message { display: none; position: absolute; inset: 0; z-index: 2000; padding: 16px;
    align-items: center; justify-content: center; text-align: center; color: #fff; background: #2b3a30; }
  .leaflet-control-attribution { font-size: 9px; }
</style>
</head>
<body>
<div id="map"></div>
<div id="message">No se pudo cargar el mapa. Revisa tu internet. La posición sí está guardada.</div>
<script>
  function showMessage(visible) {
    document.getElementById('message').style.display = visible ? 'flex' : 'none';
  }
</script>
<script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin="anonymous" onerror="showMessage(true)"></script>
<script>
  if (window.L) {
    var points = ${data};
    var map = L.map('map', { dragging: ${canPan}, maxZoom: 20 });
    map.attributionControl.setPrefix(false);
    L.control.scale({ imperial: false }).addTo(map);

    // Más cerca del nivel 18 hay zonas rurales sin foto: se amplía la del 18.
    var options = { maxNativeZoom: 18, maxZoom: 20 };
    var photo = L.tileLayer('${TILES}/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      Object.assign({ attribution: 'Esri, Vantor, Earthstar Geographics, GIS User Community' }, options)).addTo(map);
    L.tileLayer('${TILES}/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', options).addTo(map);
    L.tileLayer('${TILES}/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', options).addTo(map);

    var loaded = false;
    photo.on('tileload', function () { loaded = true; showMessage(false); });
    photo.on('tileerror', function () { if (!loaded) showMessage(true); });

    var bounds = L.latLngBounds([]);
    points.forEach(function (point) {
      var center = L.latLng(point.latitude, point.longitude);
      bounds.extend(center.toBounds(Math.max(120, (point.accuracy || 0) * 3)));
      if (point.accuracy) {
        L.circle(center, { radius: point.accuracy, color: point.color, weight: 3, fillOpacity: 0.25, interactive: false }).addTo(map);
      }
      var label = document.createElement('div');
      label.innerText = point.label;
      L.circleMarker(center, { radius: 5, color: '#fff', weight: 2, fillColor: '#1a73e8', fillOpacity: 1 })
        .bindPopup(label).addTo(map);
    });
    map.fitBounds(bounds, { maxZoom: 18, animate: false });
  }
</script>
</body>
</html>`;
}
