# Alien Stage: Survivors

Jogo estilo Vampire Survivors com tema Alien Stage (fã-jogo sem fins lucrativos).

## Estrutura
- `index.html` – telas (login, menu, level up, game over)
- `css/style.css` – visual
- `js/chars.js` – personagens, skins, armas, habilidades, passivas, telas de morte e áreas clicáveis da imagem de seleção
- `js/fx.js` – transição de estrelas entre telas, animação de clique do mouse e céu estrelado dos menus
- `js/maps.js` – os 5 palcos (fundo desenhado no canvas, cores dos aliens e regra especial de cada um)
- `assets/maps/` – imagens dos palcos; `assets/ui/select.png` – imagem da seleção de personagens
- `assets/chars/` – sprites recortados das folhas de personagem; `assets/ui/` – arte do menu
- `js/api.js` – chamadas ao PHP e modo convidado (só em memória)
- `js/game.js` – motor do jogo (canvas)
- `js/ui.js` – menus, loja de upgrades, ranking
- `php/config.php` e `php/api.php` – backend (login, cadastro, salvar progresso, ranking)
- `database/alienstage.sql` – o banco MySQL (estrutura + cadastros). O jogo importa sozinho na primeira execução; também dá para importar no MySQL Workbench
- `router.php` – protege `database/` e `php/config.php` no servidor embutido do PHP

## Como rodar
Requisitos: **PHP 8+ com a extensão `pdo_mysql`** e um **MySQL/MariaDB ligado** (WAMP, XAMPP, etc.).
1. (Opcional) importe `database/alienstage.sql` no MySQL Workbench. Se pular, o jogo cria o banco `alienstage`, as tabelas e os cadastros sozinho na primeira execução.
2. Se o `root` do MySQL tiver senha (ou a porta não for 3306), copie `php/db.local.example.php` para `php/db.local.php` e edite.
3. Na pasta do jogo: `python run.py` (abre o navegador). Não use o Live Server: ele não tem backend.
4. O `run.py` acha o PHP do PATH ou das pastas do WAMP/XAMPP; senão defina `PHP_BIN` com o caminho do `php.exe`.

## Controles
WASD ou setas (no celular, arraste o dedo). O ataque é automático. **SHIFT** dá um dash (no celular, botão ⇢). **E/Q** usa a habilidade especial e **ESPAÇO/R** a ultimate (no celular, botões ✦ e ★).

## Jogabilidade
- Colete notas ♪ para subir de nível e escolher melodias (armas).
- 6 personagens (Sua, Mizi, Till, Luka, Ivan, Hyuna), cada um com arma e efeito próprios, e 4-5 skins selecionáveis (a skin Headspace foi retirada).
- A cada 90s aparece o Soberano Alien, um chefe gigante.
- Esc ou P pausa o jogo.
- Notas ganhas ao ser eliminado compram upgrades permanentes no menu.
- Conta: progresso no banco MySQL. Convidado ("Jogar sem cadastro"): o progresso fica só na memória da página e **é perdido ao sair ou recarregar**.

## Palcos (menu → Palcos)
- **My Clementis** – cérebro de luz rosa: Ímã de Notas já começa no nível 1.
- **Blink Gone** – túnel neon: +25% de XP, mas aliens 12% mais rápidos.
- **Black Sorrow** – anel de prata: bolhas surgem e dão escudo contra 1 golpe.
- **Ruler of My Heart** – lua gigante: +12 de vida a cada nível.
- **Cure** – plataformas na névoa: pilares de luz caem sobre os aliens, que têm +15% de vida.
- **Karma** – roda do destino em vermelho e ouro: ao sofrer dano, uma onda de *retribuição* devolve golpes aos aliens por perto (eles têm +10% de vida).
- **Unknown** – vazio violeta com constelações e um olho no céu: a cada 25s ocorre uma *anomalia* aleatória (chuva de notas, cura de 18%, aliens lentos por 6s ou uma emboscada).

## Habilidades (ESPAÇO)
Sua – Eco Fantasma | Mizi – Tempestade Rosa | Till – Dash Relâmpago | Luka – Chuva de Estrelas | Ivan – Domo de Cacos | Hyuna – Colapso Cometa. Cada um também tem uma passiva e uma tela de morte própria.

## Observação
O progresso é enviado pelo navegador, então não há proteção anti-trapaça (o servidor só limita valores).


## Novidades v3
- Transição de estrela giratória entre todas as telas e animação de clique (ondas + faíscas).
- Seleção de personagem em tela quase cheia, com inclinação 3D, brilho, contorno animado e explosão de estrelas ao escolher.
- Seleção de palco com o próprio palco animado ao fundo e cards que se expandem.
- Cada palco tem uma espécie de alien diferente (água-viva, cristal neon, orbe de prata, mariposa-lua, disco voador).
- Habilidades e tiros redesenhados, com brilho, rastros, flash de tela e nome da habilidade ao usar.

## v4
- Seleção de personagem refeita com a imagem nova em alta qualidade (735x717), sem fundo preto. Cada caco é uma camada recortada: brilha ao passar o mouse e sobe com brilho colorido ao ser escolhido. Painel de informações em vidro com a cor do personagem. Para trocar quem é quem, edite `poly` em `js/chars.js`.


## Otimizações v4.1
- Busca de alvos mais leve, evitando objetos temporários durante a procura e ignorando inimigos derrotados.
- Seleção aleatória de habilidades e alvos com embaralhamento Fisher–Yates.
- Requisições da API configuradas para não usar cache e enviar cookies de sessão explicitamente.
- Sessões PHP com cookies `HttpOnly`/`SameSite` e renovação do identificador após login/cadastro.
- Respostas JSON com suporte a Unicode e cabeçalho para evitar cache de dados da API.

## v5 — Sinergias, chefes e HUD novo

**Sinergias (poderes combinados)** — ao subir de nível (a partir do nv 3) pode aparecer uma 4ª carta rara de *Sinergia*. Escolhê-la troca a sua ultimate por uma versão combinada com o poder de outro personagem, e o parceiro aparece por um instante na tela (recorte da imagem `assets/combo/*.png`) toda vez que a ultimate é usada. São 30 sinergias (cada personagem × 5 parceiros), com raridade rara/épica/lendária (quanto mais rara, mais forte o efeito do parceiro). O parceiro também empresta parte da sua passiva.
- Só 6 sinergias são visíveis desde o início; as outras 24 ficam **escondidas** (cartas com `???` e silhueta) até você escolhê-las e descobri-las.
- Menu → **Sinergias**: tela só disso, com abas por personagem, silhuetas para as escondidas, nome/efeito/uso das descobertas.
- As cartas de sinergia ainda não descobertas têm um pouco mais de chance de aparecer. Atalhos: teclas `1`–`4` escolhem a carta no level-up.

**Chefes** — cada palco tem um chefe próprio, com desenho e ataques diferentes (primeiro aos 75s, depois a cada 100s, mais fortes a cada vez):
My Clementis → *Soberana Sináptica* · Blink Gone → *Prisma Glitch* · Black Sorrow → *Lágrima Eterna* · Ruler of My Heart → *Imperatriz Lunar* · Cure → *Nave-Mãe*.
Derrotar um chefe cura 30% da vida, dá bônus de notas e é registrado.

**Inimigos mais fortes** — mais vida/dano e crescimento mais rápido, novo tipo *atirador* (dispara orbes), inimigos **elite** (anel dourado, 2,6× vida, mais XP) a partir de 1m40.

**HUD** — retrato com nível, barra de vida e XP em painéis chanfrados, cronômetro entre colchetes, barra de chefe, painel da ultimate/sinergia ativa, chips de armas.

**Banco de dados** — novas tabelas `combos` (sinergias descobertas + usos) e `boss_kills` (chefes derrotados por palco). Criadas automaticamente na próxima requisição (`CREATE TABLE IF NOT EXISTS`), então bancos antigos continuam funcionando. Descobertas e chefes são salvos **na hora**; os usos são somados ao fim da partida. No modo convidado tudo fica no `localStorage`.

## v8 — Áudio e imagens de palco corrigidas (incorporado do pacote "mapas-corrigidos")
- **Áudio** (`assets/audio/`): música de menu (`fundo.mp3`), uma trilha por palco (`clementis`, `blink gone`, `black sorrow`, `cure`, `ruler`), som de clique, som ao apertar botões e som ao escolher uma carta de level-up (vale para as sinergias também). A música muda sozinha ao trocar de palco, pausa junto com o jogo e só começa depois do primeiro clique (regra dos navegadores). **Tecla `M`** liga/desliga o som. Os caminhos são relativos ao `index.html`, então o jogo precisa ser servido por HTTP (`python run.py` ou `php -S`).
- **Imagens dos palcos**: caminhos normalizados (`./assets/maps/...`) e, se uma imagem falhar, o cartão do palco usa um degradê na cor do palco em vez de ficar vazio.
- `prefers-reduced-motion`: animações reduzidas para quem pede isso ao sistema.
- Mantidas as otimizações v4.1 (busca de alvo leve, embaralhamento Fisher–Yates, sessão PHP endurecida), que o pacote novo não tinha.

## v9 — Recortes novos e efeito de brilho das sinergias
- **Recorte refeito** (`assets/combo/*.png`): o fundo branco foi removido com *alpha matting* (closed-form) + estimativa de cor de frente, em vez de máscara dura. Resultado: cabelo e bordas suaves sem franja branca, sem respingos dos cabos de microfone/guitarra, 2× de resolução com nitidez.
- **Aparição estilo "benção combinada" (Hades 2)**: o parceiro surge num clarão com halo de luz e feixes verticais, pulsa por um instante e então **some devagar enquanto brilha mais** (bloom crescente, sobe levemente e solta faíscas de luz). Duração ~1,9s ao usar a ultimate e ~2,9s na descoberta de uma sinergia nova.

## v10 — Kits das fichas, sinergias e cartas de tarô
Tudo baseado nas fichas enviadas (personalidade → efeito, cor e formato de cada poder).

**Cada personagem agora tem 3 poderes**: *arma básica* (automática), *habilidade especial* (tecla **E** ou **Q**, botão ✦ no celular) e *ultimate* (tecla **ESPAÇO** ou **R**, botão ★).
| Personagem | Arma | Especial | Ultimate |
|---|---|---|---|
| Hyuna | Pistola da Rebelião | Liderança Protetora (granadas de fumaça e fomento) | Sacrifício Final (absorve dano → onda de choque) |
| Sua | Notas de Clematis (pétalas que ricocheteiam) | Vingança Evasiva (barreira de vidro) | Canto Compartilhado (ilusão de palco) |
| Ivan | Lâmina Sombria (golpes circulares) | Sorriso Fatalista (escudo → espinhos) | O Beijo da Despedida (tempo congelado + cruz) |
| Luka | Violino de Cristal (ondas que perfuram) | Manipulação Psicológica (inimigos brigam entre si) | Síndrome de Luka (frenesi, bolas roxas teleguiadas) |
| Till | Guitarra Holográfica (acordes que empurram) | Fúria Indisciplinada (adrenalina e crítico) | Transfusão Caótica (zona de tinta/fogo que fortalece) |
| Mizi | Brilho de Estrela (leque de fogos de artifício) | Lágrimas de Esperança (chuva que desacelera e cura) | A Ira da Bruxa (feixe que varre 360°) |
Novos status nos inimigos: atordoar, congelar, veneno, queimadura, confusão e charme; armadura (tanques/elites/chefes) e dano crítico.

**Sinergias (5 duplas, valem para os dois lados)**: Hyuna & Luka *Passado Cruzado*, Mizi & Sua *Promessa de Clematis*, Till & Ivan *Eco de Conexão*, Hyuna & Mizi *Aliança da Rebelião*, Till & Luka *Duelo Final*. Escolher a carta de sinergia troca a **arma** e a **ultimate** pelas versões combinadas, e o parceiro aparece na tela (recortes em `assets/combo/`, agora com os nomes corretos). A maioria começa escondida.

**Cartas de tarô** (`assets/tarot/`, `js/tarot.js`): uma por personagem (Força, Alta Sacerdotisa, Enforcado, Diabo, Louco, Estrela). Desbloqueie jogando com o personagem (progresso é acumulado entre partidas e salvo) e, dentro da partida, suba a carta pelas cartas de level-up: nível 1 passiva → nível 2 ativa (dispara sozinha) → nível 3 evolução final. Veja a tela **Cartas de Tarô** no menu.

**Banco**: nova tabela `tarot` (progresso, desbloqueada, maior nível); `combos` passa a guardar as 5 duplas (ids antigos de versões anteriores são ignorados).
**Correção**: os recortes da imagem de personagens estavam com o nome trocado (a ordem real é Mizi, Sua, Luka / Hyuna, Ivan, Till); refeitos conforme as fichas.
**Desempenho**: o jogo limita projéteis/partículas e desliga o brilho dos tiros quando há muitos na tela.

## v11 — Otimização
Medido num cenário pesado (Hyuna, ~150 inimigos na tela + habilidade ativa, renderização por *software*, o pior caso): **30 → 40 FPS** só com as otimizações de desenho e **~57 FPS** com a escala adaptativa.
- **Desenho**: inimigos/tiros/partículas/gemas fora da tela não são mais desenhados; gemas num único traçado; o brilho (`shadowBlur`, que é caro) só vai para os 36 primeiros inimigos por frame; textos de partículas limitados; canvas opaco (`alpha:false`).
- **Qualidade adaptativa**: se o FPS cair abaixo de ~38, a resolução de render desce sozinha (até 55%) e os brilhos são reduzidos; quando sobra folga ela sobe de volta. Aperte **F3** para ver o FPS e a % de render.
- **Menu**: o brilho das estrelas de fundo usa sprites pré-renderizados em vez de `shadowBlur` por frame.
- **Download**: de ~44 MB para ~23 MB (áudio 35 → 21 MB). Áudio: as 5 trilhas de palco eram **vídeos MP4 renomeados para .mp3** (áudio AAC + vídeo h264); extraí só o áudio (cópia direta, sem perda) para `.m4a` — `blink gone` foi de 14,5 MB para 3,2 MB. Imagens grandes (tarô, recortes, palcos, telas) foram para **WebP** (5,9 MB → 0,9 MB). As músicas dos palcos só baixam quando o palco é usado.
- **Servidor (`run.py` sem PHP)**: multi-thread e HTTP/1.1, cache de 1h para imagens/áudio (código sempre revalida), gzip nos textos (~4x menores) e suporte a `Range` para o áudio. Antes mandava `no-store`, rebaixando tudo a cada recarga. Sprites dos personagens continuam em PNG.

## v12 — Mira no cursor, 10 chefes novos e correções
- **Mira com o mouse**: o personagem atira para onde está o cursor (aparece uma mira no jogo). O ataque continua automático e ocorre quando há inimigos; o golpe circular do Ivan dispara com inimigo perto e a adaga dele vai para o cursor. No celular (toque) continua mirando no inimigo mais próximo. Arrastar o mouse não move mais o personagem (só o toque); o brilho/ondas do cursor ficam desligados durante a partida.
- **Seleção de personagem corrigida**: o caco sob o cursor agora é calculado por geometria (ponto dentro do polígono) sobre uma área parada. Antes o hover aumentava o recorte e a imagem inclinava em 3D, então o alvo mudava sozinho perto das bordas. A inclinação 3D continua, mas só visual. Trocar de skin não recria mais os botões.
- **Cartas de tarô corrigidas**: clicar numa carta recriava toda a grade (as cartas "entravam" de novo animando sob o cursor). Agora a grade é criada uma vez, clicar só troca a seleção, e o efeito de subir é só no desenho — a caixa clicável nunca se move.
- **Nova partida sempre do zero**: a partida anterior é descartada ao iniciar, as teclas presas são limpas, e a **música do palco volta ao início** (retomar do pause continua de onde parou). Se você sair para o menu enquanto a partida ainda carrega, ela não inicia sozinha.
- **10 chefes novos (3 por palco, em rotação: 75s → +100s → +100s → volta ao 1º, cada vez mais forte)**:
  - My Clementis: *Clematis Eterna* (flor; espiral de pétalas, leque, raízes) e *Axônio Desperto* (neurônio; raio sináptico em linha, anéis).
  - Blink Gone: *Varredura Zero* (monólito; parede de dados com brecha, grade que fecha) e *Sinal Fantasma* (triângulos RGB; investida com rastro, ecos).
  - Black Sorrow: *Anel do Lamento* (anéis de prata com brecha, bolhas que estouram) e *Gota Primordial* (lágrima que salta sobre você e faz chover gotas).
  - Ruler of My Heart: *Coração de Osso* (batimento duplo, fitas giratórias) e *Ceifadora Crescente* (foices em órbita, arcos de luz, eclipses).
  - Cure: *Farol da Névoa* (feixe giratório visível, pilares de luz) e *Serafim Cinzento* (chuva de penas, halo que se fecha).
  O cartão do palco lista os 3 chefes. Os dados ficam em `BOSSES` (`js/maps.js`), a IA em `bossAI` e o desenho em `BOSS` (`js/game.js`).
- **Otimização (sem mudar o jogo)**: `Math.hypot` (lento) trocado por raiz direta em todo o motor; gradientes de tela cheia dos palcos e a lua do Ruler (que redesenhava um blur de 70px a cada quadro) agora são pré-renderizados uma vez por tamanho e só copiados; sem DOM de brilho do cursor durante a partida. F3 mostra FPS e % de render.


## v13 — Palcos renovados + Karma e Unknown
Todos os palcos foram redesenhados a partir de screenshots de cada cena (tudo desenhado no canvas, sem imagens novas; gradientes, luas, esferas e brilhos são pré-renderizados e só copiados a cada quadro):
- **My Clementis**: céu azul-petróleo virando coral, bokeh de várias cores, feixes de luz verticais e diagonal, e a esfera de traços girando.
- **Blink Gone**: arena neon azul/verde/roxa — túnel de retângulos, feixes radiais, globo de espelhos, painel de LED em meio-tom e plateia com bastões de luz.
- **Black Sorrow**: céu azul-marinho, chuva de meteoros diagonais, feixes cruzados em X, anel de prata no palco e esferas metálicas.
- **Ruler of My Heart**: lua enorme com mares e crateras (halo pulsando), arco de coluna vertebral e terraços de ossos em parallax.
- **Cure**: breu esfumaçado, chuva fina, discos achatados de borda branca, pilares de luz e feixes pálidos.
- **Karma** (novo, `#ff5a2a`): palco em chamas — céu negro-avermelhado, treliças de metal, línguas de fogo, brasas e lava pingando. Regra: *Retribuição* (ao sofrer dano, uma onda devolve golpes aos aliens por perto; aliens com +10% de vida). Aliens: espíritos de fogo. Chefes: Roda do Retorno, Tecelã de Fios, Juiz Carmesim. Trilha `assets/audio/karma.m4a`.
- **Unknown** (novo, `#38e0d0`): arena escura com plateia de milhares de luzes, névoa e feixes verde-azulados, lasers vermelhos, barras de neon e glifos brancos. Regra: *Anomalia* a cada 25s (chuva de notas, cura de 18%, aliens lentos por 6s ou emboscada). Aliens: orbes escuros com olho em fenda. Chefes: Olho do Vazio, Glifo Errante, Estática. Trilha `assets/audio/unknown.m4a`.
- As músicas vieram em `.mp3` e foram convertidas para `.m4a` (AAC). Os cards de Karma e Unknown (`assets/maps/*.webp`) foram gerados a partir do próprio fundo do palco.
- Os novos palcos entram no fim da lista, então a escolha de palco já salva continua válida.
- **Correção**: a linha de cards da seleção de palco estourava 51px para a direita; agora fica centralizada e cabem os 7 cards.
- Backend: `MAP_IDS` em `php/api.php` aceita `karma` e `unknown`. Nenhuma tabela nova.


## v14 — Dash, flor de cura, mais inimigos e chefes mais difíceis
- **Cursor no level up**: o cursor agora aparece na tela inteira ao escolher a carta (antes só dentro dos quadrados).
- **Dash (Shift)**: desliza ~135px na direção em que você anda (parado, para onde está olhando), com invulnerabilidade curta e rastro. Recarga de 1,5s, mostrada no HUD ao lado das armas.
- **XP não cura mais**: removida a cura da passiva de tarô da Mizi (a cada 5 gemas), a cura total da melhoria *Fôlego* (agora só +25 de vida máxima e +25 de vida atual) e a cura por nível do palco Ruler of My Heart (agora +12 de vida **máxima** por nível, sem curar).
- **Flor vermelha brilhante**: surge espalhada pelo mapa (3 no começo, depois uma a cada ~11–16s, no máximo 6 ao mesmo tempo, somem em ~80s) e recupera **50 de vida** ao encostar. Só é pega se faltar vida. Com a vida abaixo de 70%, uma seta na borda da tela aponta a mais próxima.
- **Skin Headspace** removida de todos os personagens (as skins `Headspace` e `Headspace (AG)`). A skin *Headspace Round 5* da Luka foi mantida. Os arquivos `0.png` foram apagados e `spr()` em `chars.js` usa o arquivo `k+1`.
- **Convidado sem salvamento**: o modo "Jogar sem cadastro" não grava mais nada no `localStorage`; ao sair ou recarregar tudo é perdido. Contas continuam salvando no banco.
- **6 inimigos novos em todos os palcos** (cada palco favorece alguns; entram a partir de 25–75s): *Investida* (para, mostra uma faixa vermelha e dispara em linha reta), *Kamikaze* (acende o pavio perto de você e explode em área), *Divisor* (ao morrer solta 3 enxames), *Zigue-zague* (avança em ondas), *Enxame* (aparece em bando de pequenos) e *Atirador* (mantém distância, mira com laser e dispara um tiro rápido). Dados em `typeOf`/`behave` (`js/game.js`) e pesos por palco em `MW`.
- **Chefes com mais ataques**: todos os 21 chefes ganharam 2 ataques extras próprios (escolhidos entre *cata-vento*, *orbes teleguiados*, *cerco* com uma brecha, *invocação* dos inimigos novos, *investida* com faixa de aviso e *muralha lateral*) — o segundo entra abaixo de 80% da vida — mais uma *nova final* abaixo de 50%. Tabela em `BXT`, lógica em `bossAI` (a IA antiga virou `bossBase`).

## v15 — Missões, treino ampliado, inimigos novos e chefes mais difíceis

- **Inimigos legíveis**: cada inimigo ganhou base escura difusa e contorno duplo (escuro por fora, claro por dentro), com cores que contrastam com o fundo de cada palco (Ruler em vinho/dourado, Karma em fogo azul, Unknown em lilás claro, Blink Gone em rosa quente, Cure em ciano, etc.).
- **Cada tipo tem corpo próprio**: grunt (blob), fast (dardo), tank (hexágono), shooter (canhão), charger (chifres), exploder (estrela pulsante), splitter (dois lóbulos), weaver (ondulado), swarm (losango) e sniper (flecha longa). O palco define o material/enfeites (tentáculos, glitch, bolhas, asas, luzes, chamas, ruído).
- **Ataques inimigos visíveis**: tiros com halo vermelho pulsante, rastro e anel escuro; zonas de perigo com preenchimento vermelho e contorno tracejado; faixas de investida, laser do sniper (com mira em você) e pavio do exploder bem marcados.
- **Mira do cursor** maior, com contorno escuro, marcadores girando e linha tracejada até o personagem.
- **Ruler of My Heart**: o chão não cobre mais o mapa ao descer (parallax vertical limitado). Mesmo limite aplicado a Unknown, Blink Gone e Karma.
- **Blink Gone**: quadrados verdes suavizados (linhas finas, translúcidas, cantos redondos, centro apagado).
- **Karma** redesenhado: Roda do Karma no céu, ruínas em silhueta, chão de lava com rachaduras, chamas com degradê, brasas e feixes de luz.
- **Chefes mais difíceis**: +75% de vida, dano que cresce com chefes derrotados e tempo, ataques mais rápidos, 3 fases com aviso e reforços, e 8 ataques novos (laser, meteoros, orbes, onda de choque, campo minado, espiral, pinça, teletransporte). Cada chefe ganha 2 deles (abaixo de 72% e de 42% da vida).
- **Missões** (menu → Missões): 7 de chefões (3 por palco, cada chefe conta uma vez), 500 aliens em My Clementis com a Mizi, 67 dashes com a Hyuna e 22 usos do especial do Ivan. Aviso dourado ao completar; progresso salvo na conta (tabela `missions`).
- **Treino**: 12 melhorias (dano, vida, velocidade, ritmo de ataque, crítico, armadura, regeneração, ímã, XP, recarga de habilidades, recarga do dash, sorte de notas), até nível 10, com preço crescente (cerca de 3× mais caro que antes). Colunas antigas + tabela `upgrades`.
- Arquivo novo: `js/missions.js`. Tabelas novas em `database/schema.sql` (criadas automaticamente).

## v16 — Palco secreto, inimigos por palco, treino novo e histórias
- **Palco Secreto** (`id: secreto`): aparece em Palcos só depois de concluir **todas as missões** (um aviso dourado surge ao cumprir a última, e a tela de Missões mostra o quanto falta). Versão simples por enquanto: +30% de XP, fundo dourado, os 3 chefes de Unknown e a música do menu. As regras finais entram depois (é só mexer no objeto `secreto` em `js/maps.js`).
- **Inimigos diferentes em cada palco:** cada palco tem uma família de silhuetas (águas-vivas, cristais, gotas e esferas, luas crescentes, discos voadores, chamas, olhos, estrelas) e uma **espécie nativa** com ataque próprio: Medusa (anéis de pulsos), Glitch (teletransporte), Lágrima (gotas), Mariposa-lua (circula e atira), Disco (pilar de luz), Brasa (rastro de fogo) e Vigia (raio). Os nomes e descrições aparecem no card do palco (`NATIVES` em `js/maps.js`). O comportamento está em `nativeAI` e os desenhos em `FAMS`/`NATB` (`js/game.js`).
- **Treino renovado:** cartas com ícone e cor, brilho que segue o mouse, níveis em barras, valor atual → próximo, contador de notas animado, barra de poder total com rank, e animação de faíscas ao treinar. Esc volta ao menu.
- **Histórias** (Personagens → *Ver história*): tela com a imagem dos seis personagens; clicar (ou usar ← →) abre a história do escolhido. Os textos ficam em `js/stories.js` e estão **vazios** por enquanto (aparece "ainda não foi escrita"). A imagem é `assets/ui/historia.jpg` e a faixa clicável de cada personagem está em `STORY_IMG`.
- As imagens de sinergia (`assets/combo/*.png`) são as novas, com fundo transparente.

## v17 — Camarim, configurações e ajustes de jogo
- **Menu principal enxuto:** Camarim, Missões, Treino, Configurações, Ranking e Sair.
- **Camarim:** Subir no palco, Palcos, Personagens, Cartas de Tarô (e Sinergias, que antes ficavam no menu).
- **Configurações:** volume e mudo da música; teclas personalizáveis (2 por ação; Esc sempre pausa; Backspace limpa). Salvo no navegador (`js/settings.js`).
- **Skins bloqueadas:** a 1ª é livre; as outras abrem por abates jogando com o próprio personagem (`SKIN_KILLS` em `js/chars.js`: 100/350/800/1500). Contagem salva na tabela `char_stats` (conta) ou na memória (convidado).
- **Level-up:** 4 melodias + carta/sinergia; 9 melhorias novas (dano, ataque, crítico, armadura, regeneração, XP, dash, recarga, cura).
- **XP em notas musicais:** 4 tamanhos/cores; inimigos mais difíceis dão mais XP e crescem com o tempo. Chefe derrotado solta notas gigantes (≈2-3 níveis).
- **Limite do palco** (`ARENA` em `game.js`): My Clementis = plateia; Karma = fim do palco + plateia em chamas; outros = barreira de neon.
- **Dash:** imune só enquanto dura. **Flores de cura:** mais frequentes, com halo, coluna de luz e "+50".
- **Inimigos:** máximo de 67 (`MAXEN`); durante o chefe surgem poucos e só fortes.
- **História:** fundo animado, zoom, retratos, texto que se escreve.
- Corrigido: anéis/escudos do jogador (imunidade, bolha do Black Sorrow, pétalas) eram desenhados fora de posição.

## v18 — Mapa maior, sala de teste, 3 melodias por nível e visual renovado
- **Mapa maior** (`ARENA` 1700 → 2700) e **borda afastada**: ninguém pisa nos últimos 170px (`GAP`), então a borda fica longe do chão pisável. Borda nova: barreira de energia com postes de luz e setas correndo (palcos neon), lâmpadas de camarim (My Clementis), rampa em brasa (Karma) e pilares de luz nos cantos.
- **Plateia sempre presente** em My Clementis e Karma (`drawAmbient`): bastões de luz/brasas e silhuetas de plateia na base da tela, mesmo longe da borda.
- **Level-up com 3 opções** sorteadas entre todas (melhorias, carta de tarô e sinergia). 6 melhorias novas: Voz Vampírica, Espinhos de Palco, Eco Ampliado, Sorte de Estrela, Alcance de Palco e Ovação. Teclas 1–3.
- **Flor de cura** sem o texto "+50" em cima.
- **Dano**: números de dano flutuantes (crítico em amarelo, golpes rápidos se somam). Inimigos mostram só a **barra de vida** (nunca o número), com rastro do dano recente.
- **Inimigos mais alienígenas**: antenas luminosas, olhos com pupila em fenda e piscadas, pele com veias e pintas bioluminescentes, gloss, dentes e respiração.
- **Chefes**: halo, raios, anéis de runas contrarrotativos, orbes de luz, faíscas e fúria abaixo de 50%; barra de chefe com brilho e pontas.
- **Efeitos das melhorias**: aura da Onda de Voz, Holofotes Orbitais com feixe e trilha, escudo hexagonal, ondas com halo.
- **Qualidade**: resolução acompanha a tela (até 1.75×), suavização alta e sprite em pixel art reamostrado sem serrilhado.
- **Camarim**: a personagem agora está dentro de um espelho de moldura dourada, com reflexo no chão de vidro, luzes e brilho passando.
- **Personagens**: nova imagem de seleção (`assets/ui/select.webp`) com áreas clicáveis recalculadas a partir do recorte.
- **Sala de Teste** (Personagens › Sala de Teste): palco vazio com um alvo de vida infinita; vida volta sozinha, recargas 3× mais rápidas, nada conta para missões/progresso (`TEST_MAP` em `maps.js`).
- **Sinergias**: todas começam secretas até serem descobertas.
- **Convidado não salva nada**: último palco, personagem/skin, volume, música mutada e teclas só são lembrados por contas. No modo "Jogar sem cadastro" tudo volta ao padrão ao recarregar (`Settings.setPersist` em `settings.js`, `applyPrefs` em `ui.js`).
- **Otimização**: sombras, gloss e íris dos inimigos viraram sprites prontos (sem criar gradientes a cada quadro); brilhos pesados só nos 36 inimigos mais próximos; cores em cache; resolução máxima limitada a 1.5× (a adaptativa continua baixando sozinha se o FPS cair).

## v19 — Bestiário alienígena, chefes orgânicos e sala de teste silenciosa
- **Inimigos totalmente diferentes em cada palco** (todos os tipos: comum, rápido, tanque, atirador, nativo, investida, explosivo, divisor, tecelão, enxame e franco-atirador):
  My Clementis → *sinaptozoários* (sino translúcido com lobos de cérebro e tentáculos luminosos) · Blink Gone → *cristais fantasma* (gema facetada com eco RGB, estilhaços em órbita e olho ciclope) · Black Sorrow → *lacrimais* (gotas de mercúrio que choram) · Ruler of My Heart → *mariposas-lunares* (asas com ocelos dourados, antenas plumosas) · Cure → *larvas-halo* (vermes segmentados com patas âmbar, mandíbulas e auréola) · Karma → *ígnis* (demônios de fogo azul com chifres e presas) · Unknown → *vigias* (globos oculares venosos com pedúnculos óticos) · Palco Secreto → *estrelas-cristal*. Os olhos acompanham o jogador. A marca de perigo de cada tipo continua visível.
- **Chefes**: tentáculos com olhos nas pontas, membrana viva com poros luminosos e esporos no lugar dos anéis de runas, olhos extras e veias bioluminescentes no corpo, e respiração.
- **Sala de Teste**: nenhuma música (nem a do menu nem a do palco), inclusive ao pausar e retomar.
- Código: `SPC`, `bossBack/bossFront/bossAura` em `js/game.js` (a arte antiga continua como `drawEnemyOld`, usada em palcos sem espécie nova).

## v20 — Premissa, histórias trancadas, fotos de perfil e status
- **Premissa** na tela inicial (ao lado do login) e no botão **Premissa** do menu principal. Texto em `PREMISE` (`js/stories.js`).
- **Histórias** (Camarim › Personagens › Ver história): o texto de cada personagem foi dividido em parágrafos ("trechos"). Todos começam **trancados**, menos o 1º. Para abrir o próximo é preciso **jogar com o personagem**: os abates acumulados com ele (os mesmos que liberam as skins) abrem cada trecho. Limiar do trecho *i*: `storyNeed(i)` em `js/stories.js` (ex.: trecho 2 = 10 abates, 5 = 125, 10 = 400). Ao cruzar um limiar no fim da partida aparece o aviso "HISTÓRIA DESBLOQUEADA". O progresso é salvo na conta (convidado perde ao recarregar, como as skins).
- **Foto de perfil** oficial de cada personagem (`assets/profile/`) substitui os retratos antigos: lista de histórias, cartão do perfil e HUD da partida.
- **Status**: cada perfil tem as abas *História* / *Status*. A aba Status é um radar animado com as 6 notas das fichas (`STATS` em `js/chars.js`) e os multiplicadores de palco; ao trocar de personagem os valores deslizam para os novos.

## v21 — Servidor sem PHP, fundo dinâmico, status animado e imagens nítidas
- **Servidor**: `run.py` agora traz a API completa em Python (`python/api_server.py`): login, cadastro, progresso e ranking sem PHP. `--php` continua disponível. `database/`, `php/` e `python/` deixam de ser servidos pela rede (o banco tem hashes de senha). `php/api.php` também aceita as senhas novas (`pbkdf2$`).
- **Premissa**: aparece só na tela inicial; o botão e o painel foram removidos do menu principal.
- **Fundo dos menus**: nebulosas à deriva, holofotes de palco, notas musicais subindo, equalizador no rodapé e paralaxe das estrelas com o mouse (respeita `prefers-reduced-motion`).
- **Status**: radar hexagonal e barras animadas por personagem, sem a foto (`assets/stats/` removida). As barras da seleção também animam.
- **Inimigos**: nascem sempre fora da tela (`offscreenPos` em `js/game.js`), inclusive perto da borda da arena, chefes e emboscadas.
- **Imagens**: sprites dos menus em 6x (`assets/chars_hd/`, o jogo segue com `assets/chars/`), `select.webp` e `historia.jpg` ampliados 2x e canvas até 2x em telas de alta densidade.

## v22 — Áudio, upgrades por personagem, seleção reorganizada e sprites limpos
- **Áudio**: "Mutar música" agora só silencia as trilhas; cliques e sons de opções continuam. Novo controle **Volume dos efeitos** (0–100%) em Configurações.
- **HUD**: os nomes das teclas de especial, ultimate e dash na partida (e nos botões de toque) seguem o mapeamento das Configurações.
- **Chefes**: −18% de dano nos ataques (`s.bm`) e contato 34 → 28.
- **Atributos** (`hp/spd/dm/cdm` em `js/chars.js`): agora bem diferentes. Till 1,45 de vida e lento; Luka 0,70 de vida e 1,35 de dano; Sua 1,25 de velocidade; Hyuna dispara muito mais rápido (ritmo ×1,28); Ivan 1,30 de vida e 1,18 de velocidade.
- **Estilo e upgrades** (`CHAR_UPS` em `js/chars.js`): cada personagem tem pesos próprios para as melhorias comuns (Ivan nunca recebe "Alcance de Palco") e 3 upgrades exclusivos de 5 níveis, marcados com ★ no level-up. Efeitos em `exMods()`/`PAS` no `game.js`.
- **Seleção de personagem**: painel em blocos (cabeçalho, atributos, poderes em 2 colunas, skins), sem sobreposição nem texto cortado; mostra estilo e upgrades exclusivos.
- **Sprites**: sem suavização. Paleta reduzida, franja de borda e pixels soltos removidos; menus ampliam em múltiplos inteiros com `image-rendering: pixelated` (`assets/chars_hd/` é 6x).
- **Pendente**: arte de personagem em resolução maior para a tela de seleção (`assets/ui/select.webp`).


## v23 — Premissa pós-login, espelho menor e otimização
- **Premissa**: saiu da tela de login. Aparece numa tela própria (`#premise`) logo depois de entrar, criar conta ou jogar sem cadastro. Enter/Espaço ou o botão levam ao menu. Texto em `PREMISE` (`js/stories.js`).
- **Camarim**: espelho bem menor (`.hero.vanity .mirror`), com a personagem em escala inteira menor (`SPR_T` em `js/ui.js`).
- **Otimização**:
  - fundo do palco: com o jogo lento (>22 ms/quadro) vira um canvas auxiliar de resolução menor, atualizado a cada 2 quadros;
  - tiros: brilho em sprite em vez de `shadowBlur` (que custava ~4 ms por tiro sem GPU) e orbe padrão em sprite em cache;
  - partículas agrupadas por cor/opacidade num único traçado;
  - HUD: tamanho de texto que cabe guardado em cache (sem `measureText` por quadro);
  - plateia (Clementis/Karma) desenhada em lote;
  - qualidade adaptativa desce mais rápido quando o FPS está muito baixo.

## v24 — Chefes corrigidos, seta do chefe, plateias por palco e novo level-up
- **Correção crítica dos chefes**: em `bossAI` (`js/game.js`) um comentário `//` engolia `const r = bossAI0(e, dt); ...; return r;`, então o chefe nunca andava nem atacava. Cada instrução voltou para a sua linha.
- **Seta do chefe**: quando ele está fora da tela, uma seta na borda (com caveira, halo e distância em metros) aponta a direção (`drawBossHint`). Fica numa área segura, longe da barra do chefe e dos botões.
- **Aviso ao sair**: "Menu principal" na pausa pede confirmação (`#confirmQuit`): a partida e o progresso dela são perdidos. Esc cancela. A Sala de Teste sai direto.
- **Camarim**: espelho com o visual de moldura dourada de antes, mas dimensionado pelo tamanho do personagem (variáveis CSS `--ch`/`--cw`, definidas em `fitSprite`), com o personagem maior.
- **Plateias por palco** (`CROWD` em `game.js`): cores, luz de contorno e adereços próprios — bastões (Clementis, Blink Gone), velas (Black Sorrow), orbes dourados (Ruler), celulares (Cure), fogo (Karma), olhos brilhantes (Unknown) e estrelas (Secreto). Vale para a plateia de primeiro plano (3 fileiras, braços levantados, luz de contorno) e para a borda da arena (palcos de barreira agora têm plateia atrás dela).
- **Level-up**: cartas com ícone, categoria colorida (Arma/Ofensiva/Defesa/Utilidade/Exclusiva), nível em losangos, número da tecla, entrada animada e brilho ao passar o mouse.
- **Blink Gone**: piso em perspectiva com grade neon, lasers, luzes do globo de espelhos, bokeh e equalizador; plateia própria do mapa removida (usa a nova).
- **Inimigos**: aura e anel no chão na cor do palco (`HALO`, `enemyHalo`) para se destacarem do fundo.
- **Chefes**: círculo de runas no chão (uma ponta a mais por fase), cristais orbitando e barra de vida com subtítulo e "FASE n / 3".

## v25 — Plateia, camarim, Cure, vitória e Modo Infinito
- **Plateia das bordas**: pessoas com cabelo e tons de pele variados, braços e mãos levantados, luz de contorno voltada ao palco, flashes de câmera e uma lavagem de luz na cor do palco sobre o público.
- **Camarim maior**: painel lateral mais largo, botões e título maiores, espelho e personagem bem maiores (`.hero.vanity .mirror` e `SPR_T.dressImg`).
- **Cure** redesenhado: céu azul-petróleo com aurora e lua, névoa colorida, mais feixes de luz, discos com brilho por baixo, pilares com halo e anel de luz, vaga-lumes e névoa rasteira.
- **Vitória**: ao derrotar os 3 chefões do palco a partida termina numa tela de vitória (+100 notas de bônus). Não vale na Sala de Teste nem no Modo Infinito.
- **Modo Infinito**: liberado ao concluir as 7 missões de chefão (3 chefões de cada palco, contados pelo sistema de missões já existente). Liga/desliga em Palcos (botão ∞); sem fim, os chefes continuam vindo mais fortes. A escolha fica salva para contas.
- **Chefões**: cada um agora "veste" a silhueta da espécie do seu palco (medusa, cristal, gota, mariposa-lua, larva-halo, ígnis, vigia), maior e translúcida atrás do corpo (`bossKin` em `game.js`).

## v26 — Salvamento corrigido, plateia cheia e chefões com um modelo só
- **Salvamento de contas**: (1) o servidor Python guardava o login só na memória, então reiniciar o `run.py` derrubava a sessão e os salvamentos seguintes eram recusados em silêncio; agora as sessões ficam na tabela `sessions` do banco (e o cookie dura 30 dias). (2) Derrotar um chefe do **Palco Secreto** fazia o banco recusar a gravação inteira (`secreto` não estava na tabela `maps`) e o progresso daquela partida se perdia; o palco foi adicionado ao catálogo e é garantido ao salvar. (3) O jogo agora confere a resposta do servidor: se não conseguir salvar, avisa na tela, guarda uma cópia no navegador (`as_backup_<usuário>`) e a reenvia no próximo login.
- **Plateia da borda**: 7 fileiras (antes 4; 4 se o FPS cair), pessoas mais juntas (passo de 21 px em vez de 29), mais braços levantados e mais bastões/velas/celulares/orbes/estrelas/fogo acesos. Ajuste em `drawEdge` (`rows`, `step`, `d`).
- **Chefões**: removidas as camadas genéricas que se fundiam ao modelo próprio (silhueta da espécie do palco `bossKin`, tentáculos `bossBack`, olhos/veias extras `bossFront`, aura/coroa/faíscas/runas). Cada chefe é desenhado só por `BOSS[bid]`, com uma base escura, sombra no chão e o anel vermelho de fúria abaixo de 50% de vida (`bossShadow`).

## v30 — música abafada, chefões redesenhados e inimigos por tipo

- **Pausa com música abafada:** ao pausar no meio da partida a trilha do palco continua tocando, mas passa por um filtro passa-baixa (Web Audio) e fica mais baixa; ao retomar, volta ao normal com transição suave. Em `file://` (sem Web Audio) cai para só reduzir o volume. Na Sala de Teste continua sem música.
- **21 chefões novos (`js/bosses.js`):** cada um tem visual próprio e um conjunto de ataques que nenhum outro usa (3 fases: a 2ª abaixo de 66% de vida e a 3ª abaixo de 33%). Os tiros agora aceitam um comportamento por frame (`b.f`), o que permite curvas, bumerangues, divisão, retomada de mira etc. Os dicas (`hint`) em `maps.js` descrevem cada kit.
- **Inimigos comuns por tipo:** a espécie do palco continua dando a "pele", mas cada tipo ganhou anatomia própria (`kindArt` em `bosses.js`): rápido (aletas e rastro), tanque (carapaça com espinhos), atirador (canhão que acende), investidor (chifres e fogo), explosivo (rachaduras e pavio), divisor (fenda e dois núcleos), tecelão (cauda fantasma e espiral), enxame (inseto) e atirador de elite (luneta e tripé).

## v31 — Atmosfera de chefe, ataques novos, teleporte com efeito e novo chefe de Unknown
- **O palco muda quando o chefe chega** (transição suave de ~1,7 s) **e volta ao normal quando ele morre**: My Clementis fica rosa acinzentado; Blink Gone vira tela verde com chuva de código; Cure e Black Sorrow ganham chuva (fina e clara em Cure; pesada, escura e com gotas grandes em Black Sorrow); Karma pega fogo (chamas no chão e na base da tela, brasas, fumaça); Unknown fica vermelho (alarme, batimento, ruído).
- **Cada palco tem 3 inimigos nativos com habilidades próprias** (marcados com um símbolo: nenhum, losango giratório ou órbitas): ex. Clementis (Medusa, Sinapse, Fascinação), Blink Gone (Glitch, Prisma RGB, Eco), Black Sorrow (Lágrima, Chuva de lágrimas, Soluço), Ruler (Mariposa, Pó lunar, Rasante), Cure (Disco, Tríade de luz, Rajada), Karma (Brasa, Cometa, Pira), Unknown (Vigia, Anomalia, Piscadela).
- **Cada chefão ganhou 2 ataques extras** (o nome do ataque aparece sob a barra de vida): cadeias, anéis que se fecham, chuvas, raios em estrela, hélices, portais, satélites, poços de gravidade, bumerangues, muros com brecha, cortes de fenda, mira travada.
- **Teleporte com efeito** (coluna de luz que se fecha, anéis, fatias de glitch na saída; clarão, anéis e estrela na chegada). Vale para inimigos e chefes: qualquer salto repentino de posição dispara o efeito.
- **Chefões mais alienígenas**: coroa de energia, fitas bioluminescentes, anel de runas, poros luminosos e esporos em órbita.
- **Efeitos das habilidades mais bonitos**: ondas com cristais, aura com ondas sonoras e estrelas, holofotes com cone em degradê e reflexo de lente, escudo iridescente, tiros com halo duplo e faíscas, partículas em estrela.
- **Plateia da base da tela redesenhada**: névoa escura, feixes de luz e bokeh, cabelo, braços com mãos, flashes de câmera e uma fileira escura à frente para dar profundidade.
- **Bug corrigido em Unknown**: ao piscar, o inimigo pintava um disco preto sobre o rosto inteiro; agora é só uma pálpebra fina.
- **Novo segundo chefe de Unknown: Ceifador de Fendas** (substitui o Glifo Errante): aracnídeo de vidro negro, com ataques de corte de fenda, estacas, portais, salto atrás de você e jaula de vazio.

## v32 — Efeito de morte, chefões por palco, atmosfera só no cenário e retrato pixel
- **Efeito especial quando um inimigo morre**, no tema do palco: pétalas (Clementis), pixels (Blink Gone), gotas e ondulação (Black Sorrow), lua e poeira estelar (Ruler), coluna de luz (Cure), chamas e brasas (Karma), implosão do vazio (Unknown). Inimigos de elite têm a versão maior.
- **Chefões em destaque e combinando com o palco**: coluna de luz atrás, círculo de invocação no chão, coroa de energia, runas, e um motivo por palco (tentáculos de água-viva, anel de dados com glitch, coroa de lágrimas, luas crescentes, halo angelical, anel de chamas, espirais e olhos do vazio).
- **Atmosfera de chefe só no cenário**: o filtro de cor, a chuva e o fogo agora são desenhados atrás de inimigos, personagem, tiros e efeitos, que mantêm as cores normais.
- **My Clementis**: removidas, dentro da partida, as luzes da base da tela (brilho rosa, feixes, bokeh e bastões da plateia). O menu continua igual.
- **HUD da partida**: o retrato do personagem agora é o sprite pixel dele, em vez da foto de perfil.

## v33 — My Clementis mais rosa
- Fundo do palco em degradê de roxo-rosado para magenta, brilhos rosa no lugar do azul-petróleo, bokeh em tons de rosa e vinheta rosada.

## v34 — Correção da trava na luta contra o segundo chefe de Unknown
- **Causa:** o brilho por `shadowBlur` do novo Ceifador de Fendas era caríssimo (cerca de 25 desenhos com sombra por quadro). Em computadores sem placa de vídeo forte o quadro passava de 120 ms, e a qualidade adaptativa **ignorava** quadros acima de 120 ms, então nunca baixava a resolução: o jogo ficava em câmera lenta e parecia travado.
- O Ceifador agora usa sprites de brilho (baratos) no lugar do `shadowBlur`; nos outros chefes o `shadowBlur` é pulado quando o quadro está pesado.
- A qualidade adaptativa agora conta quadros lentos (só ignora pausas acima de 500 ms, como aba em segundo plano), então a resolução baixa sozinha quando o PC não dá conta.
- O filtro de cor da atmosfera de chefe é pré-renderizado uma vez e desenhado numa só operação por quadro (antes eram várias camadas de tela cheia).
- **Rede de segurança:** um erro isolado em um efeito, ataque de chefe ou desenho não interrompe mais o laço do jogo. O item com erro é descartado e a partida segue; se o erro se repetir, efeitos, tiros e zonas são limpos.
- Medido em 1080p com renderização por software: 150 ms por quadro caiu para ~33 ms.

## v35 — Inimigos comuns do bestiário (6 palcos)
Os 3 inimigos comuns de cada palco do documento de bestiário agora existem no jogo. Eles substituem as 3 variantes da antiga espécie nativa (`nv` 0, 1 e 2) nos palcos **Black Sorrow, Ruler of My Heart, Cure, Blink Gone, Karma e Unknown**. My Clementis e o palco secreto continuam como antes (o documento não os cobre).

| Palco | Inimigo 1 | Inimigo 2 | Inimigo 3 |
|---|---|---|---|
| Black Sorrow | Fragmento Estelar: atira estilhaços, fica mais rápido com pouca vida e racha em dois menores ao morrer | Observador do Vazio: vira partículas, reaparece e lança um olhar azul | Parasita Cósmico: esporos azuis que perseguem |
| Ruler of My Heart | Marionete Real: fios dourados em linha até você, anda aos trancos | Guarda Imperial: avisa e crava a lança numa investida (resistente) | Ilusionista: deixa uma ilusão que explode, reaparece e abre um leque de fitas |
| Cure | Paciente Infectado: poças tóxicas pelo caminho | Enfermeiro Mecânico: investida rápida e três bisturis | Parasita Cirúrgico: pequeno, salta em cima de você |
| Blink Gone | Pixel Corrompido: some e reaparece perto, movimento brusco | Drone de Vigilância: trava a mira (lente vermelha) e dispara um raio | Dançarino Neon: arranca veloz e solta um Flash ao parar |
| Karma | Cinzento: marcas de cinzas queimando | Soldado da Opressão: tiros de energia e granada incendiária | Devorador de Chamas: investida que deixa fogo |
| Unknown | Errante: no Frenesi (menos de 50% de vida) corre muito mais | Eco Perdido: deixa uma cópia que explode e reaparece com anel de tiros | Caçador de Humanos: mira e lança um arpão veloz |

- `js/enemies.js` (novo): desenho dos 18 inimigos no canvas, seguindo as descrições do documento. O desenho usa só sprites de brilho (sem `shadowBlur`), por causa do desempenho.
- `js/game.js`: `docAI` (comportamento), `VST` (tamanho, vida e velocidade por variante) e a divisão do Fragmento Estelar em `onKill`. Os avisos de investida, sumiço e mira reaproveitam os que já existiam.
- `js/maps.js` e `js/ui.js`: o card do palco lista os 3 inimigos com o que cada um faz.
- Os chefões do documento não foram tocados neste passo.

## v36 — Mais variedade e os chefões do bestiário
**Inimigos comuns:** nos 6 palcos do bestiário os inimigos genéricos (grunt, fast, tank, shooter e os especiais) caíram para uma fração dos nascimentos. Os 3 inimigos do palco agora são a maioria (cerca de 80%), aparecem já nos primeiros segundos, alternam entre si (sorteio em "sacola": as 3 variantes saem sempre misturadas) e estão 30% maiores. My Clementis e o palco secreto seguem como antes.

**Chefões (3 por palco, no lugar dos antigos; vencer os 3 dá a vitória, como sempre):**

| Palco | Chefão 1 | Chefão 2 | Chefão 3 |
|---|---|---|---|
| Black Sorrow | Nêmesis, o Coração do Vazio | Astra, a Última Estrela | O Último Espectro |
| Ruler of My Heart | Imperador Veyron | Madame Marionete | O Ídolo Perfeito |
| Cure | Doutor Malachi | Paciente Zero | Coração Artificial |
| Blink Gone | Glitch, o Erro Vivo | SENTINELA-09 | Diva do Esquecimento |
| Karma | Inferno, o Julgamento | General Abaddon | Fênix Carmesim |
| Unknown | O Predador Sem Nome | O Reflexo de Till | O Último Experimento |

- Cada um tem desenho próprio (seguindo a descrição do documento), 4 a 5 ataques e comportamento diferente nas 3 fases (a fase vem da vida: abaixo de 66% e abaixo de 33%). Exemplos: o núcleo do Nêmesis fica vermelho na fase 2; a armadura do Veyron racha e vaza energia roxa; a coluna do Malachi se abre; o Glitch vira 3 versões (verde, azul e roxa); o Predador some e só ficam as marcas vermelhas; a Fênix Renasce na fase final; o Último Experimento cresce a cada fase.
- `js/bosses2.js` (novo): desenho e ataques dos 18. Usa as ferramentas de `bosses.js` (`BossKit` agora as expõe em `T`). Os ids novos são `bs_*`, `ru_*`, `cu_*`, `bg_*`, `ka_*` e `un_*`.
- `js/maps.js`: lista de chefes dos 6 palcos. O palco secreto continua com os 3 chefes antigos de Unknown (`BOSSES.unknown_old`).
- Os chefes antigos desses 5 palcos continuam no código (`bosses.js`) mas não aparecem mais.

## v37 — Chefões redesenhados (mais alienígenas e bonitos)
O visual dos 18 chefões do bestiário foi refeito em `js/bossart.js` (novo). Os ataques continuam em `js/bosses2.js`, que agora tem só o comportamento.
- Silhuetas orgânicas em curvas (em vez de polígonos), degradê de luz de cima para baixo e luz de borda por dentro do corpo.
- Anatomia alienígena: olhos de fenda luminosos, tentáculos e fitas que afinam e balançam, cristais, placas de carapaça, órgãos e veias bioluminescentes, anéis e coroas orbitando.
- Efeitos: corpos com estrelas por dentro (Nêmesis, Astra), brasas e fumaça (Inferno, Fênix), bolhas no vidro do Coração Artificial, aberração cromática e linhas de varredura no Glitch, notas musicais na Diva, partículas flutuando em quase todos.
- As mudanças de fase e de estado continuam visíveis: núcleo vermelho do Nêmesis, rachaduras roxas do Veyron, coluna aberta do Malachi, 3 versões do Glitch, lente vermelha e núcleo exposto da SENTINELA-09, invisibilidade do Predador, esfera de fogo da Fênix, cabeça-flor do Experimento que cresce.
- Só há um chefe na tela por vez, então o desenho usa sprites de brilho e degradês (sem `shadowBlur`).

## v38 — Chefões ainda mais bonitos, com rostos
- **Sombreado de volume:** todos os corpos agora têm luz vinda de cima à esquerda (brilho no alto, sombra embaixo à direita), luz de borda por dentro e contorno escuro. Isso dá corpo a todos os 18, mesmo os que não têm rosto.
- **Rosto novo (`face()` em `js/bossart.js`):** pele em degradê com sombra no queixo, bochechas coradas, nariz, sobrancelhas, olhos amendoados com íris, pupila, dois reflexos e sombra da pálpebra, cílios e lábios com brilho. Os rostos são 20% maiores. Cada chefe tem o seu estilo: olhos de brilho puro (Nêmesis), íris azul-clara (Astra), olhos ocos com faíscas e boca costurada (Espectro), olhos rubi de fenda (Veyron), olhos enormes e lábios rubros com rachaduras de ouro (Madame), olhos dourados e sorriso perfeito (Ídolo), máscara holográfica iridescente que muda de expressão (Diva), olho amarelo mais olho artificial vermelho numa meia-máscara (Abaddon), um olho vermelho e outro branco com fendas de luz (Till).
- **Mais alienígenas:** orelhas longas e pontudas (Astra, Veyron, Madame, Abaddon, Diva), antenas de luz com orbes (Nêmesis, Ídolo), joias e gemas na testa, mandíbulas laterais no Abaddon, veias douradas nas têmporas do Veyron, listras luminosas na pele do Abaddon, barbatanas luminosas no lugar das orelhas da Diva, crânio alongado com arcos de osso no Predador.
- Correções: o rosto da Diva não vaza mais um retângulo colorido; o cabelo do Till não cobre mais os olhos.

## v39 — Chefões assustadores e dinâmicos, inimigos mais alienígenas e marcados
**Chefões (`js/bossart.js`)**
- **Expressões raivosas:** sobrancelhas franzidas, pálpebras em ângulo de ódio, olhos de fenda mais finos, veias de sangue, olheiras e rachaduras de luz no rosto. Tudo cresce com a fúria (vida perdida e fase). Astra e Ídolo demoram mais a se enfurecer e continuam sinistros (sorriso largo demais, cheio de dentinhos).
- **Boca nova:** rosnado com presas em cima e embaixo que abre e fecha; a boca costurada do Espectro continua.
- **Menos geométricos:** todo polígono (asas, lâminas, coroas, cristais) agora tem cantos arredondados e vértices que ondulam; os contornos suaves também respiram. A cabeça balança e treme quando o chefe está furioso, e o corpo "arfa" cada vez mais forte.
- **Camada de pavor em todos os 18:** tentáculos vivos atrás do corpo (mais rápidos e longos com a fúria; os maiores abrem um olho na ponta) e veias de luz que correm por cima e acendem com a fúria.

**Inimigos (todos os palcos)**
- **Mais marcados no mapa:** contorno escuro mais grosso com luz de borda, volume com luz em cima à esquerda, halo e anel no chão mais fortes (`aFin` e `enemyHalo` em `js/game.js`, `fin` em `js/enemies.js`).
- **Mais alienígenas:** filamentos vivos que saem do corpo e se contorcem, com ponta luminosa, e pintas bioluminescentes que pulsam (`fringe` e `lumens` em `js/game.js`; o brilho só nos primeiros 36 inimigos, como antes).

### v40 — golpes dos inimigos comuns conforme o documento de design
A maior parte já existia (teleporte do Observador, Frenesi do Errante, Cópia do Eco, Flash do Dançarino, lente vermelha do Drone, rastros do Paciente/Cinzento etc.). Adicionado o que faltava:
- **Pixel Corrompido:** solta quadradinhos verdes ao levar dano.
- **Dançarino Neon:** duas arrancadas rápidas e precisas seguidas, e só então o Flash.
- **Caçador de Humanos:** além do arpão, lança dispositivos de captura (zonas de perigo) em volta do jogador.

## v41 — cada tipo de ataque inimigo tem o seu próprio efeito (`js/attackfx.js`)
Antes todos os tiros eram a mesma bolinha vermelha, todas as zonas o mesmo círculo e todos os raios e ondas o mesmo desenho. Agora forma, movimento, aviso e impacto mudam conforme o **tipo de ataque** e o **palco**:
- **Tiros** (5 tipos por palco: comum, anel, teleguiado, rápido e pesado). Black Sorrow: cristal giratório, estrela, cometa. Ruler: adaga dourada, losango, fita. Cure: seringa, gota, esporo. Blink Gone: bloco com divisão de cor RGB e pixels. Karma: bola de fogo e brasa. Unknown: olho que pisca, espectro. My Clementis: bolha. O rápido ganha rastro longo (no Unknown, o arpão continua lança) e o pesado ganha aura que pulsa.
- **Impacto:** cada tiro se desfaz de um jeito (cacos de cristal, brilhos dourados, cruzes, respingos, quadradinhos digitais, brasas subindo, olho que estoura).
- **Zonas de perigo:** vazio com estrelas orbitando, selo dourado giratório, bolhas, grade com varredura, chamas e boca com dentes que se fecha, cada uma com explosão própria. O anel que fecha e o contorno escuro continuam avisando o perigo.
- **Raios:** raio elétrico, feixes dourados, onda, faixas digitais, chamas e tentáculos entrelaçados.
- **Ondas de choque:** pontos de estrela, selo com marcas, bolhas, anel segmentado, espinhos de fogo e dentes.

## v42 — tentáculos refeitos e visual mais alienígena (`js/limbs.js`)
- **Tentáculos novos** (inimigos e chefões): grossos na base e afilando até a ponta, com volume, faixa de luz no dorso, ventosas, pontos de luz que correm pela pele e ponta luminosa. Os tentáculos dos próprios desenhos dos chefões (`tendril`) também usam o formato novo.
- **Chefões:** crista de 7 chifres curvos atrás do corpo, 2 tentáculos grandes saindo dos ombros e 5 pendurados (mais 2 com a fúria); os maiores abrem um olho na ponta. Rostos ganharam **terceiro olho** vertical na testa e **pintas bioluminescentes** nas maçãs do rosto (Madame, Ídolo e Till ficam sem o terceiro olho por serem humanoides/bonecos).
- **Inimigos, por palco:** tentáculos com ventosas que arrastam atrás do corpo (Cure, Unknown, Secreto; no Unknown a ponta tem um olho), fitas (Ruler), fiapos de vazio (Black Sorrow), crista de chifres (Blink Gone, Karma) e franjas de água-viva (My Clementis). Todos respiram.

## v43 — inimigos e chefões mais assustadores e com cara de personagem
- **Fim dos bonecos de palito:** todos os braços e pernas dos inimigos comuns viraram membros robustos, com contorno escuro, luz no dorso, articulações e mãos/pés (`limb` em `js/enemies.js`).
- **Rostos ameaçadores:** olhos furiosos que brilham, sobrancelhas franzidas e boca de presas (`menace`) no Marionete Real, Paciente Infectado, Cinzento e Errante (que ainda ganhou mais corpo; no Frenesi os olhos ficam vermelhos).
- **Todos os olhos alienígenas das espécies de todos os palcos** ganharam pálpebra furiosa e brilho (`aEye` em `js/game.js`).
- **Chefões:** aura que pulsa (e cresce com a fúria), gotas de ichor escuro que escorrem do corpo e menos tentáculos (4 grossos e escuros em vez de 9), para o personagem ser lido primeiro.

## v44 — rostos de terror (sem cara de anime), tentáculos na cor de cada chefe, chefes tecnológicos sem tentáculos
- **Chefões (`face()` em `js/bossart.js`):** acabou o rubor rosa, o olho branco com reflexos brilhantes, os cílios e os lábios. Agora há órbitas fundas, olho amarelado com veias de sangue e íris menor, bochechas encovadas, rugas na testa, sulcos, pés de galinha, cicatriz costurada sobre o olho, narinas em fenda, maxilar mais longo e magro, e boca com dentes amarelados e irregulares.
- **Inimigos comuns (`menace` em `js/enemies.js`):** órbitas fundas com pupilas pequenas acesas, sobrancelha pesada, narinas em fenda e boca rasgada, mais larga que o rosto, de dentes irregulares e quebrados, com pontos nos cantos. Os olhos das espécies de cada palco (`aEye`) perderam o reflexo brilhante.
- **Cor dos tentáculos:** cada chefe tem tentáculos e chifres da própria cor (Nêmesis azul, Espectro lilás, Veyron dourado, Madame vermelha, Inferno laranja, Experimento verde-limão...), com pontas luminosas menores.
- **Sem tentáculos nos chefes de tecnologia** (lista `TECH` em `js/bossart.js`): Glitch, SENTINELA-09, Diva do Esquecimento, Doutor Malachi, Coração Artificial, Ídolo Perfeito e General Abaddon.

## v45 — olhos de monstro, rostos detalhados e jogo mais leve (`js/faces.js`)
- **Olhos de todas as espécies (`aEye`):** acabou o olho de anime. Agora é um olho amendoado estreito numa órbita funda, de esclera amarelada com veias de sangue, íris pequena avermelhada com anel escuro, pupila em fenda que segue o jogador, pálpebra pesada e franzida, bolsa embaixo e sobrancelha, sem reflexo brilhante. O globo ocular do Vigia ganhou pálpebra pesada.
- **Rostos detalhados:** os inimigos humanoides (Marionete, Paciente, Cinzento, Errante) têm órbitas com dobras, olhos injetados, sobrancelha pesada, nariz com narinas, bochechas encovadas, rugas, cicatriz costurada e boca de monstro. As 7 espécies de palco (água-viva, cristal, gota, mariposa, larva, demônio de fogo e globo ocular) ganharam uma boca de monstro que abre e fecha: lábios rasgados, gengiva, duas fileiras de dentes irregulares (alguns quebrados), língua, baba e pontos nos cantos.
- **Desempenho:** rostos e bocas são desenhados uma vez e só colados a cada quadro (antes, o rosto era refeito traço a traço em todo quadro); tentáculos sem alocação de memória e com cor chapada; tentáculos, chifres e luzes extras só nos 36 inimigos mais próximos, com menos segmentos; menos pintas de luz; halo menor; o olho não gera mais um brilho por olho. No perfil, a parte dos inimigos caiu de ~24% para ~17% do tempo de desenho.

## v46 — Sprites novos dos personagens
- `assets/chars/` (jogo) e `assets/chars_hd/` (menus, 6x sem suavizar) agora usam os sprites novos 24×34 de `Sprites/news` (antes ~67×96). Mapeamento: `default` → `1.png`, `skin 1` → `2.png`, `skin 2` → `3.png`, `skin 3` → `4.png` (Till também `skin 4` → `5.png`). Quadro 1 = olhos abertos (`<skin>.png`); quadros 2–5 = piscar (`<skin>_2.png` … `<skin>_5.png`, o 6 é igual ao 1).
- Os sprites antigos foram removidos de vez (inclusive `tools/extract_sprites.py`, que os regenerava). As URLs dos sprites levam `?v=47` (`SPR_V` em `js/chars.js`) para o navegador não mostrar as imagens antigas que ficaram em cache; aumente o número se trocar os sprites de novo.
- **Animação de piscar:** `blinkFrame(t)` em `js/chars.js` (olhos abertos quase o tempo todo; a cada 3,4 s o piscar dura ~0,28 s, 70 ms por quadro; `BLINK_PERIOD`/`BLINK_STEP` ajustam). Na partida, `game.js` troca o quadro do personagem e do retrato do HUD a cada frame (`frames`/`rawFrames`, recebidos de `ui.js`). Nos menus, um temporizador em `ui.js` troca o `src` de toda `<img>` de `assets/chars_hd/` (seleção, camarim, perfil, tela de morte), com os quadros pré-carregados. Desligado com `prefers-reduced-motion`. A skin 2 da Sua não tem diferença entre os quadros, então não pisca.

## v48 — Excluir conta (Configurações)
- **Configurações › ⚠ Conta › Excluir conta permanentemente** (só aparece para quem entrou com conta; convidado não tem o que excluir). É um único botão, sem pedir senha nem confirmação; apaga a conta e todo o progresso (notas, treino, skins/abates, tarô, sinergias, missões, chefes, sessões) e volta para a tela de login. Não dá para desfazer.
- Backend: nova ação `delete_account` em `python/api_server.py` (`act_delete_account`) e em `php/api.php`. Responde 401 sem login; o cookie de sessão é apagado como no logout. O navegador também limpa o backup local e as preferências dessa conta.

## v50 — Palco Secreto da v49 trazido para a v50
A v50 saiu de uma linha sem o Palco Secreto novo (v47–v49). Tudo dele foi portado para cá, sem tocar nas mudanças da v50 (sprites novos com piscar, olhos/rostos de `js/faces.js`, excluir conta).
- **Imagens e música:** `assets/secreto/` (fundo, usuario, tiro, boss1–3), `assets/maps/secreto.webp` (cartão em Palcos) e `assets/audio/secreto.m4a` (`stageFiles.secreto` em `js/fx.js`).
- **Cenário, chefes e tiro:** objeto `SECRETO` e fundo com a imagem em `js/maps.js`; chefes Uriel, Rafaelly e Heloiza (fotos, mesma vida e ataques de antes) e tiro com `tiro.png` em `js/game.js` (`secBoss`, `drawShot`); o jogador usa `usuario.png` (sem animação de piscar).
- **Laryssa:** `LARYSSA` em `js/chars.js`; arma Raio Azul, especial Olhar Elétrico e ultimate Tempestade Azul em `js/game.js`; telas de fim de partida e vitória próprias e estatísticas salvas à parte (`larRun` em `js/ui.js`).
- **Banco/servidor:** `laryssa` em `CHAR_IDS` (`python/api_server.py`, `php/api.php`), em `schema.sql` e na tabela `characters` do `alienstage.db` da v50 (os 4 usuários e o progresso foram mantidos).
- **Não portado de propósito:** `js/horror.js` e `tools/` da v49 (a v50 usa `js/faces.js`). As versões dos scripts no `index.html` foram aumentadas para `?v=50` para o navegador não usar cache antigo.

## MySQL / MariaDB
- O jogo usa **só MySQL/MariaDB** (o SQLite e o servidor Python foram removidos). O banco é um arquivo só: `database/alienstage.sql`.
- `php/config.php` cria o banco `alienstage` e importa esse arquivo sozinho na primeira execução. Credenciais em `php/db.local.php` (modelo: `php/db.local.example.php`; padrão 127.0.0.1:3306, `root`, senha vazia).
- Requer a extensão `pdo_mysql` ativa no `php.ini`.


## v53.1 — Correção do upgrade "Ouvido Absoluto"
- Em `js/game.js` (`start`), um comentário `//` na mesma linha tinha desativado `s.xpm *= 1 + .05 * (up.xp || 0)`, então o upgrade de treino de +5% de XP por nível não era aplicado em nenhuma partida. A linha foi separada e o upgrade volta a funcionar (inclusive para a Laryssa no Palco Secreto). `game.js` agora carrega com `?v=52` para evitar cache antigo.

## v53.2 — Palco Secreto e Laryssa removidos
- Removidos o **Palco Secreto** e a personagem **Laryssa** (arma Raio Azul, Olhar Elétrico, Tempestade Azul), junto com os chefes Uriel, Rafaelly e Heloiza, a Estrela Dourada (inimigo do palco), o fundo, o tiro e a faixa "Palco Secreto" da tela de Missões.
- Código: `SECRETO` e o palco em `js/maps.js`; `LARYSSA` em `js/chars.js`; arma/especial/ultimate, `secBoss`, o tiro com foto e os desenhos da espécie em `js/game.js`; `secretOpen`/`larRun` em `js/ui.js`; trilha em `js/fx.js`; `laryssa`/`secreto` em `php/api.php`; estilos `.mapCard.secret` e `#msSecret` em `css/style.css`; `#msSecret` em `index.html`.
- Arquivos apagados: `assets/secreto/`, `assets/maps/secreto.webp`, `assets/audio/secreto.m4a`.
- `database/alienstage.sql` não cadastra mais `laryssa` nem `secreto` (personagens, palcos e chefes derrotados). Em um banco já criado, as linhas antigas ficam sem uso e são ignoradas pelo jogo.
- As versões dos scripts alterados no `index.html` subiram (`?v=51`/`?v=52`) para o navegador não usar cache antigo. As missões continuam as mesmas; concluir todas só deixa de desbloquear algo.
