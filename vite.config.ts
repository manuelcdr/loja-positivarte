import { defineConfig, type Plugin } from 'vite';

/** Junta o CSS e o JS dentro do index.html: a loja abre com um pedido só e fica fácil de hospedar em qualquer lugar. */
function paginaUnica(): Plugin {
  return {
    name: 'pagina-unica',
    enforce: 'post',
    generateBundle(_, bundle) {
      const pagina = bundle['index.html'];
      if (pagina?.type != 'asset') return;
      let html = String(pagina.source);
      for (const [nome, arquivo] of Object.entries(bundle)) {
        if (nome.endsWith('.css') && arquivo.type == 'asset') {
          const css = String(arquivo.source);
          html = html.replace(new RegExp(`<link[^>]*${nome}[^>]*>`), () => `<style>${css}</style>`);
        } else if (arquivo.type == 'chunk') {
          const js = arquivo.code.replaceAll('</script', '<\\/script');
          html = html
            .replace(new RegExp(`<script[^>]*${nome}[^>]*></script>\\s*`), '')
            .replace('</body>', () => `<script type="module">${js}</script></body>`);
        } else continue;
        delete bundle[nome];
      }
      pagina.source = html;
    },
  };
}

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    // o CSS sai como foi escrito: o otimizador poderia tirar prefixos que alguns celulares ainda usam
    cssMinify: false,
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0,
    assetsDir: '',
  },
  plugins: [paginaUnica()],
});
