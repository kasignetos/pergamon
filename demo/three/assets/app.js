import { PanoramaControl } from './model/panorama.js';

const data = window.__THREE_DATA__ || { routes: [] };
const host = document.querySelector('#app');

if (host) {
  const panorama = new PanoramaControl({ routes: data.routes });
  panorama.mount(host);
  window.__mc = { panorama, data };
}
