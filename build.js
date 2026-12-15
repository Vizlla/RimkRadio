// Build do Render (Static Site): copia os arquivos do site para dist/ e gera
// dist/supabase-config.json a partir das variáveis de ambiente.
// A chave "anon" do Supabase é pública por natureza; quem protege os dados é o RLS do banco.
const fs = require('fs');
const path = require('path');

const isHttp = (v) => /^https?:\/\//i.test(v);
const url = [process.env.SUPABASE_URL, process.env.SUPABASE_DATABASE_URL]
  .map((v) => (v || '').trim())
  .find(isHttp) || '';
const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();

if (!url || !anonKey) {
  console.error('\nERRO: faltam variáveis de ambiente no Render.');
  console.error('Crie em Environment:');
  console.error('  SUPABASE_URL      = https://xxxx.supabase.co  (Project Settings > API > Project URL)');
  console.error('  SUPABASE_ANON_KEY = chave "anon public"        (Project Settings > API Keys)\n');
  process.exit(1);
}

const out = path.join(__dirname, 'dist');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

for (const f of ['index.html', 'script.js', 'avatar.js', 'profile.js', 'radio.js', 'feed.js', 'cinema.js', 'fullscreen.js', 'room-actions.js', 'layout.js', 'christmas.js', 'christmas.css', 'emotes.js', 'emotes.css', 'i18n.js', 'friends.js', 'friends.css', 'styles.css', 'tailwind-config.js', 'logo.png', 'logo-text.png', 'logo-zunk.svg', 'logo-alien.png', 'rimk-like.png', 'zunk-dislike.png']) {
  fs.copyFileSync(path.join(__dirname, f), path.join(out, f));
}
// Avatares: PNGs das camadas (alien, acessórios, fundos e ícones)
// Avatares: aceita as pastas dentro de avatar/ OU soltas na raiz do repositório (base, item, icon, bg)
for (const sub of ['base', 'item', 'bg']) {
  const src = [path.join(__dirname, 'avatar', sub), path.join(__dirname, sub)].find((p) => fs.existsSync(p) && fs.statSync(p).isDirectory());
  if (src) fs.cpSync(src, path.join(out, 'avatar', sub), { recursive: true });
  else console.warn('AVISO: pasta de avatar "' + sub + '" não encontrada no repositório (os avatares podem não aparecer).');
}
fs.writeFileSync(path.join(out, 'supabase-config.json'), JSON.stringify({ url, anonKey }));

// Chave da YouTube Data API (opcional): melhora busca, playlists e detecção de lives.
// Também é pública no navegador — restrinja por domínio (HTTP referrer) e só à YouTube Data API v3 no Google Cloud.
const ytKey = (process.env.YOUTUBE_API_KEY || '').trim();
if (ytKey) {
  fs.writeFileSync(path.join(out, 'youtube-config.json'), JSON.stringify({ key: ytKey }));
  console.log('Chave do YouTube: configurada.');
} else {
  console.log('Chave do YouTube: não configurada (opcional — defina YOUTUBE_API_KEY no Render para busca mais estável).');
}
// Bunny Stream (cinema): ID da biblioteca (opcional se quem abre o filme colar o link completo do Bunny) + lista de filmes.
// BUNNY_LIBRARY_ID = número da biblioteca (Stream > sua biblioteca > API/Embed). filmes.json = [{ "titulo": "Nome do filme", "id": "GUID-do-video" }]
const libId = (process.env.BUNNY_LIBRARY_ID || '').trim();
let filmes = [];
try { filmes = JSON.parse(fs.readFileSync(path.join(__dirname, 'filmes.json'), 'utf8')); } catch (e) { /* sem lista: tudo bem */ }
if (!Array.isArray(filmes)) filmes = [];
fs.writeFileSync(path.join(out, 'bunny-config.json'), JSON.stringify({ libraryId: /^\d+$/.test(libId) ? libId : '', filmes }));
console.log('Bunny: biblioteca ' + (libId || '(não definida — use o link completo do vídeo)') + ', ' + filmes.length + ' filme(s) na lista.');
console.log('Build ok. Supabase URL:', url);
