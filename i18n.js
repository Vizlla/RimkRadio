/* ============================================================
   RimkRadio: IDIOMAS (Português / English)
   - O site foi escrito em português. Quando o idioma é "en", este arquivo traduz a tela:
       1) textos e atributos (title, placeholder, aria-label, alt) que já existem na página;
       2) tudo que o resto do código desenha depois (lista de salas, avisos, janelas...),
          porque um MutationObserver traduz o que for aparecendo.
     Voltar para português restaura os textos originais.
   - Dicionário: EXACT (frase inteira) e PATTERNS (frases com nome/número no meio).
     Frase que não está no dicionário simplesmente continua em português.
   - NUNCA traduz conteúdo de pessoas: mensagens do chat, títulos de música, bios, mensagens privadas
     (blocos marcados com translate="no" ou as classes de SKIP abaixo).
   - Para textos novos feitos em JS, use RimkI18n.t('chave', { vars }) com RimkI18n.add({ pt:{...}, en:{...} }).
   - A escolha fica salva no navegador (localStorage "rimk:lang"); sem escolha, usa o idioma do navegador.
   ============================================================ */
(function () {
    'use strict';
    const KEY = 'rimk:lang';
    const LANGS = ['pt', 'en'];

    /* ---------- Dicionário: frase inteira (PT -> EN) ---------- */
    const EXACT = {
        // cabeçalho / geral
        'Sala': 'Room', 'Sair da sala': 'Leave room', 'Sair da conta': 'Log out',
        'Copiar link da sala': 'Copy room link', 'Pessoas conectadas na sala': 'People connected in the room',
        'Pessoas online': 'People online', 'Personalizar seu perfil': 'Customize your profile',
        'Abrir o seu perfil para personalizar avatar, nome e bio': 'Open your profile to customize avatar, name and bio',
        'Ir para o site RIMKERAMA (jogos)': 'Go to the RIMKERAMA site (games)',
        'PORTAL DA ALIANÇA': 'ALLIANCE PORTAL', 'REGISTROS OFICIAIS': 'OFFICIAL RECORDS',
        'Logo RimkRadio': 'RimkRadio logo', 'Fechar': 'Close', 'Cancelar': 'Cancel', 'Confirmar': 'Confirm',
        'Aviso': 'Notice', 'online': 'online', 'Online': 'Online', 'Convidado': 'Guest',
        'Anfitrião': 'Host', 'Sub-host': 'Co-host', '(você)': '(you)', '(opcional)': '(optional)',
        'Categoria da sala': 'Room category', 'Mudar a categoria da sala': 'Change the room category',
        // login
        'Entrar na sua conta': 'Log in to your account', 'Criar sua conta': 'Create your account',
        'Seu nome de usuário é o seu nickname nas salas.': 'Your username is your nickname in the rooms.',
        'Entrar': 'Log in', 'Criar conta': 'Sign up', 'Nome de usuário': 'Username', 'Senha': 'Password',
        'Repita a senha': 'Repeat password', 'Mínimo de 6 caracteres': 'At least 6 characters',
        'SINTONIZANDO': 'TUNING IN', 'Ex: SynthRider': 'e.g. SynthRider',
        'Esse nome já está em uso. Escolha outro.': 'That name is already taken. Pick another one.',
        'O Supabase está exigindo confirmação por e-mail. No painel, desligue “Confirm email” em Authentication > Sign In / Providers > Email.': 'Supabase is requiring email confirmation. In the dashboard, turn off “Confirm email” under Authentication > Sign In / Providers > Email.',
        'Senha fraca demais. Use uma senha mais longa.': 'Password too weak. Use a longer one.',
        'Criar contas está desativado no Supabase.': 'Creating accounts is disabled in Supabase.',
        'Muitas tentativas. Espere um pouco e tente de novo.': 'Too many attempts. Wait a bit and try again.',
        'O Supabase recusou o cadastro (e-mail interno inválido). Confira as configurações de Auth.': 'Supabase refused the sign-up (invalid internal email). Check the Auth settings.',
        'Esse nome já está em uso ou não é válido. Tente outro.': 'That name is already taken or not valid. Try another one.',
        'Seu navegador não suporta criptografia aqui. Abra o site por HTTPS.': 'Your browser does not support encryption here. Open the site over HTTPS.',
        'O nome precisa ter de 3 a 20 caracteres: letras, números, _ . ou -': 'The name must be 3 to 20 characters: letters, numbers, _ . or -',
        'A senha precisa ter pelo menos 6 caracteres.': 'The password must be at least 6 characters long.',
        'Não consegui falar com o servidor. Confira a configuração do Supabase e recarregue a página.': 'Could not reach the server. Check the Supabase configuration and reload the page.',
        'As senhas não conferem.': 'The passwords do not match.',
        'Não consegui criar a conta. Tente de novo.': 'Could not create the account. Try again.',
        'Muitas tentativas erradas. Espere 1 minuto.': 'Too many wrong attempts. Wait 1 minute.',
        'Nome ou senha incorretos.': 'Wrong name or password.',
        'Algo deu errado. Tente de novo.': 'Something went wrong. Try again.',
        'Sua sessão terminou. Entre de novo.': 'Your session ended. Log in again.',
        'Entre na sua conta para criar o seu avatar.': 'Log in to create your avatar.',
        // lobby
        'Você entra como': 'You join as', 'Criar uma sala': 'Create a room', 'Criar nova sala': 'Create new room',
        'Dê um nome, ponha uma senha se quiser e chame o pessoal.': 'Give it a name, add a password if you like, and invite everyone.',
        'Nome da sala': 'Room name', 'Ex: Sexta do rock': 'e.g. Rock Friday', 'Senha da sala': 'Room password',
        'Deixe vazio para sala aberta': 'Leave empty for an open room', 'Senha (se tiver)': 'Password (if any)',
        'Salas abertas': 'Open rooms', 'Salas abertas agora': 'Open rooms right now',
        'Clique numa sala para entrar. Salas com cadeado pedem senha. Sua sala aparece aqui enquanto você estiver nela.': 'Click a room to join. Locked rooms ask for a password. Your room shows up here while you are in it.',
        'Procurando salas abertas...': 'Looking for open rooms...',
        'Tem um código? Entre direto na sala:': 'Have a code? Jump straight into the room:', 'Código': 'Code',
        'Código da sala': 'Room code', 'Nenhuma sala aberta agora.': 'No open rooms right now.', 'Crie a primeira!': 'Create the first one!',
        'Não consegui carregar a lista de salas agora.': 'Could not load the room list right now.',
        'Você ainda pode entrar com um código.': 'You can still join with a code.',
        'Sala sem nome': 'Unnamed room', 'Código da sala: ': 'Room code: ',
        // categorias
        'Música': 'Music', 'Podcast': 'Podcast', 'Vídeos': 'Videos', 'Jogos': 'Games', 'Filmes': 'Movies',
        'Aulas': 'Classes', 'Notícias': 'News', 'Esportes': 'Sports', 'Humor': 'Comedy',
        // sala
        'Playlist': 'Playlist', 'PLAYLIST': 'PLAYLIST', 'Chat': 'Chat', 'Pessoas': 'People', 'Ranking': 'Ranking',
        'Ranking RIMK': 'RIMK Ranking', 'Painéis da sala': 'Room panels', 'Playlist e ranking da sala': 'Room playlist and ranking',
        'Abrir a playlist': 'Open the playlist', 'Fechar a playlist': 'Close the playlist',
        'Recolher ou fixar a playlist': 'Collapse or pin the playlist',
        'Adicionar música': 'Add song', 'Adicione uma faixa na playlist.': 'Add a track to the playlist.',
        'Nome, link de vídeo, live ou playlist...': 'Name, video link, live or playlist...', 'Buscar': 'Search',
        'Limpar a playlist': 'Clear the playlist', 'Nenhuma faixa na fila.': 'No tracks in the queue.',
        'Quem mais acumulou likes nesta sala': 'Who collected the most likes in this room',
        'Ninguém recebeu likes nesta sala ainda. Curta a música que está tocando!': 'Nobody has received likes in this room yet. Like the song that is playing!',
        'Tocando agora': 'Now playing', 'Nenhuma música tocando': 'No song playing', 'Aguardando...': 'Waiting...',
        'Conectando...': 'Connecting...', 'Reprodução': 'Playback', 'Ferramentas do player': 'Player tools',
        'Tocar ou pausar': 'Play or pause', 'Faixa anterior': 'Previous track', 'Próxima faixa': 'Next track',
        'Curtir esta música': 'Like this song', 'Não curti esta música': 'Dislike this song', 'Avaliar a música': 'Rate the song',
        'Reações': 'Reactions', 'Reações da sala': 'Room reactions', 'Reações (foguete, tomate, fogo, vaia, palmas)': 'Reactions (rocket, tomato, fire, boo, clap)',
        'Sincronizar com a sala': 'Sync with the room', 'Levar todo mundo para esse minuto': 'Take everyone to this minute',
        'Minuto do vídeo para levar a sala': 'Video minute to take the room to', 'Ex.: 1:30 ou 1:02:03': 'e.g. 1:30 or 1:02:03', 'min:seg': 'min:sec',
        'Tela cheia (com o chat)': 'Full screen (with chat)', 'Tela cheia com o chat': 'Full screen with chat', 'Sair da tela cheia': 'Exit full screen',
        'Travar': 'Lock', 'Só anfitriões controlam': 'Only hosts control', 'Todos controlam': 'Everyone controls',
        'Liberar os controles para todos': 'Let everyone control the player', 'Travar os controles (só anfitriões controlam)': 'Lock the controls (only hosts control)',
        'Os anfitriões travaram os controles do player.': 'The hosts locked the player controls.',
        'Só os anfitriões controlam o player agora.': 'Only the hosts control the player now.', 'Todos podem controlar o player de novo.': 'Everyone can control the player again.',
        'Membros da sessão': 'Session members', 'Pessoas conectadas': 'People connected', 'Conversa ao vivo': 'Live chat',
        'Conexão estabelecida': 'Connection established', 'Esconder o chat': 'Hide the chat',
        'Sua mensagem': 'Your message', 'Sua mensagem...': 'Your message...', 'Enviar': 'Send', 'Enviar mensagem': 'Send message',
        'Responder': 'Reply', 'Respondendo a': 'Replying to', 'Cancelar resposta': 'Cancel reply',
        'Cor do seu nome': 'Your name color', 'Cor do seu nome no chat': 'Your name color in the chat',
        'Escolher a cor do seu nome no chat': 'Choose your name color in the chat', '18 cores neon': '18 neon colors',
        'Cores apagadas já estão sendo usadas por outra pessoa na sala.': 'Dimmed colors are already used by someone else in the room.',
        'Seu nome': 'Your name', 'Sons ligados (clique para silenciar)': 'Sounds on (click to mute)', 'Sons desligados (clique para ligar)': 'Sounds off (click to turn on)',
        'Tema de Natal ligado (clique para desligar)': 'Christmas theme on (click to turn off)', 'Tema de Natal desligado (clique para ligar)': 'Christmas theme off (click to turn on)',
        'Fixar a playlist ao lado do vídeo': 'Pin the playlist next to the video', 'Recolher a playlist (dá mais espaço ao vídeo)': 'Collapse the playlist (more room for the video)',
        'Toque para adicionar': 'Tap to add', 'Nenhum resultado.': 'No results.', 'Playlist do YouTube': 'YouTube playlist',
        'Busca indisponível agora.': 'Search unavailable right now.',
        'Cole o link do vídeo, da live ou da playlist do YouTube, ou configure YOUTUBE_API_KEY no código para uma busca estável.': 'Paste the YouTube video, live or playlist link, or set YOUTUBE_API_KEY in the code for a stable search.',
        'Não consegui ler essa playlist.': 'Could not read that playlist.',
        'Mixes automáticos do YouTube não são playlists de verdade.': 'YouTube auto-generated mixes are not real playlists.',
        'Ela pode ser privada, ter sido apagada ou estar indisponível agora.': 'It may be private, deleted or unavailable right now.',
        'Não há músicas que já tocaram': 'There are no songs that already played',
        'Só o anfitrião pode limpar a playlist.': 'Only the host can clear the playlist.',
        'Link da sala copiado!': 'Room link copied!',
        'Rádio ao vivo': 'Live radio', 'Remover': 'Remove', 'Tocar': 'Play',
        'Algúem': 'Someone', 'Alguém': 'Someone', 'curtiu': 'liked', 'não curtiu': 'disliked',
        'Rimk dando joinha': 'Rimk giving a thumbs up', 'Zunk dando deslike': 'Zunk giving a thumbs down',
        // confirmações
        'Encerrar a sala?': 'Close the room?', 'Sair da sala?': 'Leave the room?',
        'Você é o único na sala: se sair, a sala é encerrada.': 'You are the only one in the room: if you leave, the room closes.',
        'Você é o anfitrião: ao sair, o sub-host da sala vira o anfitrião.': 'You are the host: if you leave, the room co-host becomes the host.',
        'Você é o anfitrião: ao sair, uma pessoa aleatória da sala vira o anfitrião.': 'You are the host: if you leave, a random person in the room becomes the host.',
        'Dar poderes de anfitrião?': 'Give host powers?', 'Expulsar da sala?': 'Remove from the room?',
        // avisos
        'A sala foi encerrada.': 'The room was closed.', 'Você foi expulso da sala pelo anfitrião.': 'You were removed from the room by the host.',
        'Não consegui expulsar essa pessoa.': 'Could not remove that person.', 'Não consegui passar o anfitrião.': 'Could not pass the host role.',
        'Não consegui alterar o sub-host.': 'Could not change the co-host.',
        'Não consegui conectar ao servidor. Verifique a configuração do Supabase.': 'Could not connect to the server. Check the Supabase configuration.',
        'Faça login primeiro': 'Log in first', 'Digite o código da sala': 'Enter the room code', 'Sala não encontrada!': 'Room not found!',
        'Senha só funciona com o servidor conectado — esta sala foi aberta sem senha.': 'Passwords only work with the server connected — this room was opened without a password.',
        'Erro ao criar sala. Verifique sua conexão.': 'Error creating the room. Check your connection.',
        'Essa sala tem senha. Digite a senha e tente de novo.': 'This room has a password. Enter it and try again.',
        'Já existe alguém na sala com esse nick. Peça para a pessoa sair ou use outra conta.': 'Someone in the room already has that nickname. Ask them to leave or use another account.',
        'Você foi expulso dessa sala. Tente de novo mais tarde.': 'You were removed from this room. Try again later.',
        'Essa sala está cheia.': 'This room is full.', 'Muitas tentativas. Espere um minuto e tente de novo.': 'Too many attempts. Wait a minute and try again.',
        'Entrada negada pelo anfitrião.': 'Entry denied by the host.',
        'Não consegui conectar. Verifique sua conexão e tente de novo.': 'Could not connect. Check your connection and try again.',
        'Trocando de anfitrião...': 'Switching host...', 'Você agora é o anfitrião da sala.': 'You are now the room host.',
        'O anfitrião deu poderes de anfitrião para você (sub-host).': 'The host gave you host powers (co-host).', 'Você não é mais sub-host.': 'You are no longer a co-host.',
        'Não consegui reconectar à sala depois da troca de anfitrião.': 'Could not reconnect to the room after the host change.',
        'Essa sala não está mais aberta.': 'That room is no longer open.',
        'Nenhuma música tocando para avaliar.': 'No song playing to rate.', 'Você não pode avaliar a sua própria música 😉': 'You cannot rate your own song 😉',
        'Avatar salvo na sua conta!': 'Avatar saved to your account!', 'Perfil salvo na sua conta!': 'Profile saved to your account!',
        'Transmissão ao vivo sem barra de progresso não tem minutagem.': 'A live stream without a progress bar has no timestamps.',
        'Esse minuto passa do fim do vídeo.': 'That minute is past the end of the video.', 'Sincronizado com a sala.': 'Synced with the room.',
        'Não consegui abrir uma rádio ao vivo agora. Adicione uma música na playlist.': 'Could not open a live radio right now. Add a song to the playlist.',
        'Essa live não abriu — sorteando outra rádio.': 'That live did not open — picking another radio.',
        'Esse vídeo não pode ser tocado aqui — pulando para o próximo.': 'This video cannot be played here — skipping to the next one.',
        'Esse vídeo não pode ser tocado aqui (bloqueado pelo dono).': 'This video cannot be played here (blocked by the owner).',
        'Adicione uma música primeiro': 'Add a song first', 'A playlist chegou ao limite de 200 faixas.': 'The playlist reached its 200-track limit.',
        'Erro ao adicionar': 'Error adding', 'Erro ao adicionar a playlist': 'Error adding the playlist',
        'Abra a live e cole o link do vídeo dela (youtube.com/watch?v=… ou /live/…)': 'Open the live and paste its video link (youtube.com/watch?v=… or /live/…)',
        'Link inválido': 'Invalid link', 'Só links do YouTube — ou pesquise pelo nome': 'YouTube links only — or search by name',
        'Erro ao enviar mensagem': 'Error sending message', 'Essa mensagem não está mais no chat.': 'That message is no longer in the chat.',
        'Esse post não está mais no feed.': 'That post is no longer in the feed.', 'Ver o post no feed': 'See the post in the feed',
        'ÉGUA, mano. te acalma! bicho agoniado': 'Whoa, dude. Calm down!',
        'A playlist terminou.': 'The playlist ended.', 'Link da sala': 'Room link',
        // perfil / avatar
        'Você ainda não escreveu uma bio.': 'You have not written a bio yet.', 'Sem bio ainda.': 'No bio yet.',
        'Editar perfil': 'Edit profile', 'like recebido': 'like received', 'likes recebidos': 'likes received', 'Na sala agora': 'In the room now',
        'Personalize seu perfil': 'Customize your profile', 'Perfil': 'Profile', 'aparece no seu card quando clicam na sua foto': 'shown on your card when someone clicks your photo',
        'Nome de exibição': 'Display name', 'Bio': 'Bio', 'Como você quer ser chamado(a)': 'How you want to be called', 'Conte algo sobre você…': 'Tell us something about you…',
        'Seu login (@usuário) continua o mesmo; o nome de exibição aparece só no card do perfil.': 'Your login (@username) stays the same; the display name only shows on the profile card.',
        'Sortear': 'Randomize', 'Salvar perfil': 'Save profile', 'Seções do avatar': 'Avatar sections', 'Nenhum': 'None', 'Sem fundo': 'No background', 'Fundo': 'Background',
        'Cor do alien': 'Alien color', 'pode combinar vários': 'you can combine several', 'Não consegui salvar.': 'Could not save.',
        'Cabelo': 'Hair', 'Chapéus': 'Hats', 'Antenas': 'Antennae', 'Óculos e olhos': 'Glasses and eyes', 'Bocas': 'Mouths', 'Bigodes': 'Mustaches',
        'Roupas': 'Clothes', 'Cicatrizes e marcas': 'Scars and marks', 'Fone': 'Headphones',
        'Moicano': 'Mohawk', 'Azul': 'Blue', 'Longo preto': 'Long black', 'Vermelho': 'Red', 'Chef': 'Chef', 'Zezinho': 'Zezinho',
        'Papel alumínio': 'Tin foil', 'Turbante': 'Turban', 'Coroa': 'Crown', 'Verde': 'Green', 'Amarela': 'Yellow', 'Vermelha': 'Red', 'Branca': 'White', 'Roxa': 'Purple',
        'Cílios': 'Lashes', 'Monóculo': 'Monocle', 'Óculos cool': 'Cool shades', 'Tapa-olho': 'Eye patch', 'Dentuça': 'Buck teeth', 'Linguinha': 'Little tongue', 'Sorrindo': 'Smiling',
        'Jaleco': 'Lab coat', 'Roupa de chef': 'Chef outfit', 'Bandana': 'Bandana', 'Astronauta': 'Astronaut', 'Traje de rei': 'King outfit',
        'Costura': 'Stitches', 'Garras': 'Claw marks', 'Risco': 'Scratch', 'Corte': 'Cut', 'Rachadura 1': 'Crack 1', 'Rachadura 2': 'Crack 2', 'Rachadura 3': 'Crack 3',
        'Fone de ouvido': 'Headphones', 'Rimkópolis': 'Rimkópolis', 'Kaal-7': 'Kaal-7', 'Nereida': 'Nereid', 'Nereids': 'Nereids', 'Reino': 'Kingdom', 'Faroeste': 'Wild West', 'Cozinha': 'Kitchen',
        // cores
        'Magenta': 'Magenta', 'Ciano': 'Cyan', 'Verde neon': 'Neon green', 'Amarelo': 'Yellow', 'Laranja': 'Orange', 'Roxo': 'Purple', 'Rosa choque': 'Hot pink', 'Menta': 'Mint',
        'Limão': 'Lime', 'Rosa': 'Pink', 'Azul céu': 'Sky blue', 'Verde-limão': 'Lime green', 'Índigo': 'Indigo', 'Âmbar': 'Amber', 'Verde primavera': 'Spring green', 'Violeta': 'Violet',
        // reações
        'Foguete': 'Rocket', 'Tomate': 'Tomato', 'Fogo': 'Fire', 'Vaia': 'Boo', 'Palmas': 'Clap',
        // feed
        'Nada por aqui ainda.': 'Nothing here yet.', 'Cole um link lá embaixo.': 'Paste a link below.', 'Cole um link: X, YouTube, Instagram, TikTok, foto…': 'Paste a link: X, YouTube, Instagram, TikTok, photo…',
        'Postar': 'Post', 'Cole um link https:// válido.': 'Paste a valid https:// link.', 'Esse link já está no feed.': 'That link is already in the feed.',
        'Calma! Espere uns segundos para postar de novo.': 'Easy! Wait a few seconds before posting again.', 'O feed da sala está cheio (100 posts).': 'The room feed is full (100 posts).', 'Não consegui postar.': 'Could not post.',
        'Post do X': 'X post',
        // cinema
        'Sincronizar': 'Sync', 'Sair': 'Leave', 'Encerrar': 'End', 'Sair do filme (só para mim)': 'Leave the movie (just for me)', 'Encerrar para todos': 'End for everyone',
        'Escolha um filme da lista ou cole o link/ID do vídeo do Bunny.': 'Pick a movie from the list or paste the Bunny video link/ID.',
        'Link do Bunny ou ID do vídeo': 'Bunny link or video ID', 'Título (opcional)': 'Title (optional)', 'Iniciar para a sala': 'Start for the room', 'Escolher da lista…': 'Pick from the list…',
        'Cole o link do Bunny (ou o ID do vídeo, se a biblioteca estiver configurada) ou escolha um filme da lista.': 'Paste the Bunny link (or the video ID, if the library is configured) or pick a movie from the list.',
        'Esse vídeo não é da biblioteca configurada para este site.': 'This video is not from the library configured for this site.',
        'Não foi possível carregar o player do Bunny': 'Could not load the Bunny player', 'Verifique a conexão e tente de novo.': 'Check your connection and try again.',
        'Tentar de novo': 'Try again', 'Erro no vídeo': 'Video error', 'Você encerrou o filme para todos.': 'You ended the movie for everyone.',
        'Só o anfitrião controla o filme agora.': 'Only the host controls the movie now.', 'Toque para entrar no filme': 'Tap to join the movie',
        'O navegador não deixou o vídeo começar sozinho.': 'The browser did not let the video start on its own.', 'Entrar na sessão': 'Join the session',
        'Sincronizando com a sala…': 'Syncing with the room…', 'O "Assistir junto" só funciona em salas de Filmes.': '"Watch together" only works in Movies rooms.',
        // interno
        'Não consegui carregar o perfil agora. O arquivo supabase-perfil.sql já foi rodado no Supabase?': 'Could not load the profile right now. Was the supabase-perfil.sql file already run in Supabase?'
    };

    /* ---------- Dicionário: frases com pedaços variáveis ---------- */
    // r(): traduz de novo um pedaço capturado (ex.: nome de categoria dentro de uma frase maior)
    const PATTERNS = [
        [/^(.+) entrou na sala$/, (m) => `${m[1]} joined the room`],
        [/^(.+) saiu da sala$/, (m) => `${m[1]} left the room`],
        [/^(.+) deu play$/, (m) => `${m[1]} pressed play`],
        [/^(.+) pausou a música$/, (m) => `${m[1]} paused the song`],
        [/^(.+) passou para a próxima música: (.+)$/, (m) => `${m[1]} skipped to the next song: ${m[2]}`],
        [/^(.+) voltou para a música anterior: (.+)$/, (m) => `${m[1]} went back to the previous song: ${m[2]}`],
        [/^(.+) escolheu (“.+”)$/, (m) => `${m[1]} picked ${m[2]}`],
        [/^(.+) moveu (.+) para a posição (\d+)$/, (m) => `${m[1]} moved ${m[2]} to position ${m[3]}`],
        [/^(.+) removeu (.+) da playlist$/, (m) => `${m[1]} removed ${m[2]} from the playlist`],
        [/^(.+) limpou a playlist$/, (m) => `${m[1]} cleared the playlist`],
        [/^(.+) adicionou (\d+) (música|músicas)(?: da playlist (“.+”))?$/, (m) => `${m[1]} added ${m[2]} ${m[2] === '1' ? 'song' : 'songs'}${m[4] ? ` from the playlist ${m[4]}` : ''}`],
        [/^(.+) foi expulso da sala por (.+)\.$/, (m) => `${m[1]} was removed from the room by ${m[2]}.`],
        [/^(.+) agora é o anfitrião\. Reconectando\.\.\.$/, (m) => `${m[1]} is now the host. Reconnecting...`],
        [/^(.+) deixa de ser sub-host e volta a ser convidado\.$/, (m) => `${m[1]} stops being a co-host and goes back to being a guest.`],
        [/^(.+) vira sub-host: pode controlar o player, travar os controles e expulsar pessoas, igual a você\. Se você sair da sala, (.+) vira o anfitrião\.$/, (m) => `${m[1]} becomes a co-host: can control the player, lock the controls and remove people, just like you. If you leave the room, ${m[2]} becomes the host.`],
        [/^(.+) será removido da sala e não poderá voltar por 5 minutos\.$/, (m) => `${m[1]} will be removed from the room and won't be able to come back for 5 minutes.`],
        [/^(.+) mudou a categoria da sala para (.+)$/, (m, r) => `${m[1]} changed the room category to ${r(m[2])}`],
        [/^Sala de (.+)$/, (m) => `${m[1]}'s room`],
        [/^Conectado à sala (.+)$/, (m) => `Connected to room ${m[1]}`],
        [/^Código da sala: (.+?) · (.+)$/, (m, r) => `Room code: ${m[1]} · ${r(m[2])}`],
        [/^Código da sala: (.+)$/, (m) => `Room code: ${m[1]}`],
        [/^Categoria da sala: (.+)$/, (m, r) => `Room category: ${r(m[1])}`],
        [/^Entre na sua conta para participar de (“.+”)\.$/, (m) => `Log in to join ${m[1]}.`],
        [/^(“.+”) tem senha\. Digite e clique em Entrar\.$/, (m) => `${m[1]} has a password. Type it and click Log in.`],
        [/^Dar poderes de anfitrião para (.+)$/, (m) => `Give host powers to ${m[1]}`],
        [/^Tirar (.+) de sub-host$/, (m) => `Remove ${m[1]} as co-host`],
        [/^Expulsar (.+)$/, (m) => `Remove ${m[1]}`],
        [/^Ver o perfil de (.+)$/, (m) => `View ${m[1]}'s profile`],
        [/^Perfil de (.+)$/, (m) => `${m[1]}'s profile`],
        [/^Responder (.+)$/, (m) => `Reply to ${m[1]}`],
        [/^Post de (.+) no feed$/, (m) => `${m[1]}'s post in the feed`],
        [/^Likes que as músicas pedidas por (.+) já receberam$/, (m) => `Likes received by the songs ${m[1]} requested`],
        [/^(\d+) pessoas?$/, (m) => (m[1] === '1' ? '1 person' : `${m[1]} people`)],
        [/^(\d+) músicas? curtidas?$/, (m) => (m[1] === '1' ? '1 liked song' : `${m[1]} liked songs`)],
        [/^(\d+) (?:faixa|faixas)(?: · cabem só (\d+) \(limite de (\d+) por sala\))?$/, (m) => `${m[1]} ${m[1] === '1' ? 'track' : 'tracks'}${m[2] ? ` · only ${m[2]} fit (limit of ${m[3]} per room)` : ''}`],
        [/^A playlist chegou ao limite de (\d+) faixas\.$/, (m) => `The playlist reached its ${m[1]}-track limit.`],
        [/^Buscando títulos\.\.\. (\d+)\/(\d+)$/, (m) => `Fetching titles... ${m[1]}/${m[2]}`],
        [/^Limpar as músicas que já tocaram \((\d+) (?:música|músicas)\)$/, (m) => `Clear the songs that already played (${m[1]} ${m[1] === '1' ? 'song' : 'songs'})`],
        [/^1 música antes da atual será removida\. A música que está tocando e as próximas ficam\.$/, () => '1 song before the current one will be removed. The song that is playing and the next ones stay.'],
        [/^(\d+) músicas antes da atual serão removidas\. A música que está tocando e as próximas ficam\.$/, (m) => `${m[1]} songs before the current one will be removed. The song that is playing and the next ones stay.`],
        [/^A sala começou tocando uma rádio ao vivo: (.+)$/, (m) => `The room started playing a live radio: ${m[1]}`],
        [/^Vídeo ([\w-]{6,})$/, (m) => `Video ${m[1]}`],
        [/^(.+) (curtiu|não curtiu)$/, (m) => `${m[1]} ${m[2] === 'curtiu' ? 'liked' : 'disliked'}`],
        [/^(.+) (lançou um foguete|jogou um tomate|botou fogo|vaiou|aplaudiu)$/, (m) => `${m[1]} ${({ 'lançou um foguete': 'launched a rocket', 'jogou um tomate': 'threw a tomato', 'botou fogo': 'set it on fire', 'vaiou': 'booed', 'aplaudiu': 'clapped' })[m[2]]}`],
        [/^(.+) \(sua cor\)$/, (m, r) => `${r(m[1])} (your color)`],
        [/^(.+) \(em uso por (.+)\)$/, (m, r) => `${r(m[1])} (in use by ${m[2]})`],
        [/^Filme aberto na sala: (.+)$/, (m) => `Movie opened in the room: ${m[1]}`],
        [/^(.+) não pode usar, então tirei: (.+)\.$/, (m) => `${m[1]} can't use that, so I removed: ${m[2]}.`],
        [/^(.+) não pode usar (.+)\.$/, (m, r) => `${r(m[1])} can't use ${r(m[2])}.`],
        [/^Vídeo (.+)$/, (m) => `Video ${m[1]}`],
        [/^(\d+) mensagens? nova?s?$/, (m) => `${m[1]} new`]
    ];

    /* ---------- Textos de módulos novos (usar com RimkI18n.t) ---------- */
    const MSG = { pt: {}, en: {} };

    /* ---------- Estado ---------- */
    let lang = 'pt';
    try { const s = localStorage.getItem(KEY); if (LANGS.includes(s)) lang = s; else lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en'; }
    catch (e) { lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en'; }

    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    function tr(str) {
        if (lang !== 'en' || typeof str !== 'string') return str;
        const lead = (str.match(/^\s*/) || [''])[0], trail = (str.match(/\s*$/) || [''])[0];
        const core = norm(str);
        if (!core) return str;
        // só tenta traduzir se houver letras
        if (!/[A-Za-zÀ-ÿ]/.test(core)) return str;
        let out = Object.prototype.hasOwnProperty.call(EXACT, core) ? EXACT[core] : null;
        if (out === null) {
            for (let i = 0; i < PATTERNS.length; i++) {
                const m = PATTERNS[i][0].exec(core);
                if (m) { out = PATTERNS[i][1](m, tr); break; }
            }
        }
        if (out === null) return str;
        return lead + out + trail;
    }

    /* ---------- DOM ---------- */
    const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE', 'PRE', 'SVG', 'IFRAME']);
    // conteúdo de gente (chat, música, feed, mensagens privadas): nunca traduzir
    const SKIP_DEEP = '[translate="no"], .song-row, #feed-list, .reply-quote > div + div, .rank-name, .member-name, #current-song-title, #current-song-requester, .fr-user';
    const SKIP_DIRECT = '.msg .rounded-2xl';        // o texto solto do balão de chat (os filhos, como o cabeçalho da resposta, ainda são traduzidos)
    const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
    const textOrig = new WeakMap();   // nó de texto -> { o: original, t: traduzido }
    const attrOrig = new WeakMap();   // elemento -> { attr: { o, t } }

    function skipped(el) {
        if (!el || el.nodeType !== 1) return false;
        if (SKIP_TAGS.has(el.tagName.toUpperCase())) return true;
        try { return !!(el.closest(SKIP_DEEP) || el.matches(SKIP_DIRECT)); } catch (e) { return false; }
    }

    function doText(node) {
        const p = node.parentNode;
        if (!p || skipped(p)) return;
        const rec = textOrig.get(node);
        if (rec && node.data === rec.t) return;               // é o texto que nós mesmos colocamos
        const t = tr(node.data);
        if (t !== node.data) { textOrig.set(node, { o: node.data, t }); node.data = t; }
        else if (rec) textOrig.delete(node);
    }
    function doAttrs(el) {
        if (skipped(el)) return;
        let rec = attrOrig.get(el);
        for (const a of ATTRS) {
            if (!el.hasAttribute(a)) continue;
            const v = el.getAttribute(a), r = rec && rec[a];
            if (r && v === r.t) continue;
            const t = tr(v);
            if (t !== v) { if (!rec) { rec = {}; attrOrig.set(el, rec); } rec[a] = { o: v, t }; el.setAttribute(a, t); }
            else if (r) delete rec[a];
        }
    }
    function walk(root) {
        if (!root) return;
        if (root.nodeType === 3) return doText(root);
        if (root.nodeType !== 1) return;
        if (SKIP_TAGS.has(root.tagName.toUpperCase())) return;
        doAttrs(root);
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else if (!SKIP_TAGS.has(n.tagName.toUpperCase())) doAttrs(n); }
    }
    function restore(root) {
        const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
        let n;
        while ((n = w.nextNode())) {
            if (n.nodeType === 3) {
                const rec = textOrig.get(n);
                if (rec && n.data === rec.t) n.data = rec.o;
                textOrig.delete(n);
            } else {
                const rec = attrOrig.get(n);
                if (rec) { for (const a in rec) if (n.getAttribute(a) === rec[a].t) n.setAttribute(a, rec[a].o); attrOrig.delete(n); }
            }
        }
        const rr = attrOrig.get(root);
        if (rr) { for (const a in rr) if (root.getAttribute && root.getAttribute(a) === rr[a].t) root.setAttribute(a, rr[a].o); attrOrig.delete(root); }
    }

    let obs = null, busy = false;
    function startObserver() {
        if (obs || !window.MutationObserver) return;
        obs = new MutationObserver((list) => {
            if (lang !== 'en' || busy) return;
            busy = true;
            try {
                for (const m of list) {
                    if (m.type === 'characterData') doText(m.target);
                    else if (m.type === 'attributes') doAttrs(m.target);
                    else m.addedNodes.forEach(n => { if (n.nodeType === 1 || n.nodeType === 3) walk(n); });
                }
            } finally { busy = false; obs.takeRecords(); }
        });
        obs.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    }

    /* ---------- API ---------- */
    function fmt(s, vars) { return String(s).replace(/\{(\w+)\}/g, (a, k) => (vars && vars[k] != null ? vars[k] : a)); }
    function t(key, vars) {
        const s = (MSG[lang] && MSG[lang][key]) ?? MSG.pt[key] ?? MSG.en[key] ?? key;
        return fmt(s, vars);
    }
    function add(d) { Object.keys(d || {}).forEach(l => { if (MSG[l]) Object.assign(MSG[l], d[l]); }); }

    function paintToggle() {
        document.querySelectorAll('[data-lang-btn]').forEach(b => {
            const on = b.getAttribute('data-lang-btn') === lang;
            b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on));
        });
        const w = document.getElementById('lang-toggle');
        if (w) w.setAttribute('aria-label', lang === 'en' ? 'Language' : 'Idioma');
    }

    function apply(initial) {
        busy = true;
        try {
            document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
            if (lang === 'en') walk(document.body); else restore(document.body);
            document.title = lang === 'en' ? tr(document.title) : (document.title);
        } finally { busy = false; if (obs) obs.takeRecords(); }
        paintToggle();
        if (!initial) document.dispatchEvent(new CustomEvent('rimk:lang', { detail: lang }));
    }
    function set(l) {
        if (!LANGS.includes(l) || l === lang) return;
        lang = l;
        try { localStorage.setItem(KEY, l); } catch (e) { /* sem storage: vale só nesta visita */ }
        apply(false);
    }

    window.RimkI18n = { get lang() { return lang; }, set, t, add, tr, walk: (n) => { if (lang === 'en') walk(n || document.body); } };

    function init() {
        document.querySelectorAll('[data-lang-btn]').forEach(b => b.addEventListener('click', () => set(b.getAttribute('data-lang-btn'))));
        startObserver();
        apply(true);
        document.dispatchEvent(new CustomEvent('rimk:lang', { detail: lang }));
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
